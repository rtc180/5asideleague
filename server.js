// Web server: serves the website and the database API
const express = require("express"),
  crypto = require("crypto"),
  { Pool, types } = require("pg");
// Return dates as plain text so time zones never shift them
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1114, (v) => v); // keep dates exactly as entered
const URL_ = process.env.DATABASE_URL || "",
  local = /@(localhost|127\.0\.0\.1)/.test(URL_);
// Small pool and SSL for hosted databases (Supabase); a normal pool for a local one
const db = new Pool({
  connectionString: URL_,
  max: process.env.VERCEL ? 1 : 10,
  ssl: local ? false : { rejectUnauthorized: false },
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000,
}),
  app = express(),
  fails = new Map();
app.set("trust proxy", 1);
app.disable("x-powered-by");
const PASS = process.env.ADMIN_PASSWORD;
if (!PASS) throw new Error("Set ADMIN_PASSWORD in .env");
// Login tokens are signed, not stored, so they work on serverless hosting (Vercel) too
const SECRET = process.env.SESSION_SECRET || PASS,
  sign = (exp) => crypto.createHmac("sha256", SECRET).update(String(exp)).digest("hex"),
  makeToken = () => {
    const exp = Date.now() + 288e5;
    return exp + "." + sign(exp);
  },
  validToken = (t) => {
    const [exp, sig = ""] = String(t || "").split("."),
      good = sign(exp);
    return +exp > Date.now() && sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
  };
// Only these tables and columns can be written to
const TABLE_COLUMNS = {
  teams: ["name", "logo", "manager", "phone", "notes"],
  team_entries: ["team_id", "competition"],
  friendlies: [
    "kind",
    "kickoff",
    "venue",
    "home_id",
    "away_id",
    "home_score",
    "away_score",
    "notes",
  ],
  players: ["name", "team_id", "position"],
  fixtures: [
    "gameweek",
    "kickoff",
    "home_id",
    "away_id",
    "home_score",
    "away_score",
  ],
  match_stats: ["fixture_id", "player_id", "goals", "clean_sheet"],
  tournaments: [
    "name",
    "event_date",
    "venue",
    "team_count",
    "details",
    "poster",
  ],
  finance: [
    "team_id",
    "registration_amount",
    "amount_paid",
    "payment_status",
    "payment_date",
    "reference",
    "notes",
    "entry_type",
    "tournament_id",
  ],
  users: ["username", "password_hash", "role"],
  tournament_teams: ["tournament_id", "team_id", "group_name"],
  tournament_matches: [
    "tournament_id",
    "stage",
    "home_id",
    "away_id",
    "home_score",
    "away_score",
    "home_pens",
    "away_pens",
  ],
  sponsors: ["name", "role", "logo"],
  news: ["title", "summary", "body", "image", "published"],
};
// Read JSON bodies and serve the files in /public
app.use(express.json({ limit: "3mb" }), express.static("public", {
    // CSS/JS carry ?v= in index.html, so they can be cached; the page itself is always re-checked
    maxAge: "7d",
    setHeaders: (res, f) => f.endsWith(".html") && res.set("Cache-Control", "no-cache"),
  }));
// Image columns are served from their own cached URLs, so the data stays small and fast
const IMG = { teams: ["logo"], tournaments: ["poster"], sponsors: ["logo"], news: ["image"] };
let SELECTS;
async function selects() {
  if (SELECTS) return SELECTS;
  const r = await db.query(
    "SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema='public' AND table_name=ANY($1) ORDER BY table_name, ordinal_position",
    [Object.keys(TABLE_COLUMNS)],
  );
  const by = {};
  for (const { t, c } of r.rows) (by[t] ||= []).push(c);
  for (const t in by)
    by[t] = by[t]
      .map((c) =>
        IMG[t]?.includes(c)
          ? `CASE WHEN ${c} LIKE 'data:%' THEN '/api/img/${t}/${c}/'||id||'?v='||left(md5(${c}),8) ELSE ${c} END AS ${c}`
          : c,
      )
      .join(",");
  return (SELECTS = by);
}
// Public API: private finance and user records are excluded unless an admin is authenticated.
app.get("/api/data", async (req, res) => {
  const admin = validToken(req.get("x-token")),
    tables = Object.keys(TABLE_COLUMNS).filter((t) => admin || (t !== "users" && t !== "finance")),
    out = {};
  try {
    // one round trip for every table
    const sel = await selects(),
      rs = await db.query(tables.map((t) => `SELECT ${sel[t] || "*"} FROM ${t} ORDER BY id;`).join(" "));
    tables.forEach((t, i) => (out[t] = rs[i].rows));
  } catch {
    // a missing table must not break the whole site
    await Promise.all(tables.map(async (t) => (out[t] = await db.query(`SELECT * FROM ${t} ORDER BY id`).then((r) => r.rows, () => []))));
  }
  res.set("Vary", "x-token");
  res.set("Cache-Control", admin ? "private, no-store" : "public, max-age=0, s-maxage=30, stale-while-revalidate=600");
  res.json(out);
});
app.get("/api/img/:table/:col/:id", async (req, res) => {
  const { table, col, id } = req.params;
  if (!IMG[table]?.includes(col) || !/^\d+$/.test(id)) return res.sendStatus(404);
  const r = await db.query(`SELECT ${col} v FROM ${table} WHERE id=$1`, [id]),
    m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s.exec(r.rows[0]?.v || "");
  if (!m) return res.sendStatus(404);
  // the URL carries a version, so a changed picture gets a new URL and this can be cached for good
  res.set({ "Content-Type": m[1], "Cache-Control": "public, max-age=31536000, immutable" }).send(Buffer.from(m[2], "base64"));
});
// Admin login: limited to 5 wrong attempts per 15 minutes.
app.post("/api/login", async (req, res) => {
  let f = fails.get(req.ip);
  if (!f || Date.now() > f.until) f = { n: 0, until: Date.now() + 9e5 };
  if (f.n >= 5)
    return res
      .status(429)
      .json({ error: "Too many attempts. Try again in 15 minutes." });
  const h = (s) => crypto.createHash("sha256").update(String(s)).digest();
  let okU = false,
    okP = false;
  try {
    const user = await db.query(
      "SELECT username,password_hash FROM users WHERE username=$1",
      [req.body?.username],
    );
    if (user.rows.length) {
      okU = crypto.timingSafeEqual(
        h(req.body?.username),
        h(user.rows[0].username),
      );
      okP = crypto.timingSafeEqual(
        h(req.body?.password),
        h(user.rows[0].password_hash),
      );
    }
  } catch (e) {
    // The environment account remains available if the users table is unavailable.
  }
  if (!okU) {
    okU = crypto.timingSafeEqual(
      h(req.body?.username),
      h(process.env.ADMIN_USERNAME || "admin"),
    );
    okP = crypto.timingSafeEqual(h(req.body?.password), h(PASS));
  }
  if (!(okU && okP)) {
    f.n++;
    fails.set(req.ip, f);
    return res.status(401).json({ error: "Wrong username or password" });
  }
  res.json({ token: makeToken() });
});
// Blocks requests that do not carry a valid login token
const auth = (req, res, next) =>
  validToken(req.get("x-token"))
    ? next()
    : res.status(401).json({ error: "Please log in again" });
// Ends the admin session
app.post("/api/logout", (req, res) => {
  res.json({ ok: true });
});
// Teams must be entered in a competition before they can play in it
const COMPETITION_NAMES = { league: "the league", friendlies: "friendlies" };
async function notEntered(competition, ids) {
  const r = await db.query(
    "SELECT team_id FROM team_entries WHERE competition=$1 AND team_id=ANY($2::int[])",
    [competition, ids.map(Number)],
  );
  return new Set(ids.map(Number)).size !== r.rows.length;
}
// Returns an error message when a record breaks the league / friendlies / tournament separation
async function checkRules(table, body, id) {
  const b = body;
  if (table === "team_entries" && !["league", "friendlies"].includes(b.competition))
    return "Choose league or friendlies";
  if (table === "fixtures" || table === "friendlies") {
    if (b.home_id == b.away_id) return "A team cannot play itself";
    const comp = table === "fixtures" ? "league" : "friendlies";
    if (await notEntered(comp, [b.home_id, b.away_id]))
      return `Both teams must be entered in ${COMPETITION_NAMES[comp]} first`;
  }
  if (table === "tournament_matches") {
    if (b.home_id == b.away_id) return "A team cannot play itself";
    const r = await db.query(
      "SELECT team_id FROM tournament_teams WHERE tournament_id=$1 AND team_id=ANY($2::int[])",
      [b.tournament_id, [b.home_id, b.away_id].map(Number)],
    );
    if (r.rows.length !== 2)
      return "Both teams must be entered in this tournament first";
  }
  if (table === "finance") {
    b.entry_type = ["League", "Tournament", "Friendlies"].includes(b.entry_type)
      ? b.entry_type
      : "League";
    if (b.entry_type === "Tournament" && !b.tournament_id)
      return "Choose which tournament this payment is for";
    if (b.entry_type !== "Tournament") b.tournament_id = null;
    const due = +b.registration_amount || 0,
      paid = +b.amount_paid || 0;
    if (due < 0 || paid < 0) return "Amounts cannot be negative";
    // Status follows the money, except that an unpaid balance can be marked Overdue
    b.payment_status =
      due > 0 && paid >= due
        ? "Paid"
        : paid > 0
          ? b.payment_status === "Overdue"
            ? "Overdue"
            : "Partial"
          : b.payment_status === "Overdue"
            ? "Overdue"
            : "Pending";
  }
}
// Adds a new record, or updates one when an id is given
async function save(req, res) {
  const { table, id } = req.params;
  if (table === "users") {
    if (req.body.password) {
      req.body.password_hash = crypto
        .createHash("sha256")
        .update(String(req.body.password))
        .digest("hex");
    }
    delete req.body.password;
  }
  if (table === "users" && id && !req.body.password_hash) {
    const existing = await db.query(
      "SELECT password_hash FROM users WHERE id=$1",
      [id],
    );
    if (existing.rows.length)
      req.body.password_hash = existing.rows[0].password_hash;
  }
  if (table === "users" && !id && !req.body.password_hash)
    return res
      .status(400)
      .json({ error: "Password is required for a new user" });
  if (!TABLE_COLUMNS[table]) return res.sendStatus(404);
  // an image that still points at its /api/img/ address has not changed, so leave it as it is
  const cols = TABLE_COLUMNS[table].filter((c) => !String(req.body[c] || "").startsWith("/api/img/"));
  for (const k of cols) if (req.body[k] === "") req.body[k] = null;
  const problem = await checkRules(table, req.body, id);
  if (problem) return res.status(400).json({ error: problem });
  const vals = cols.map((c) =>
    req.body[c] === "" ? null : (req.body[c] ?? null),
  );
  for (const c of ["logo", "poster", "image"]) {
    const v = req.body[c];
    if (v && !/^(data:image\/(png|jpeg|webp);base64,|img\/|\/api\/img\/)/.test(v))
      return res.status(400).json({ error: "Use a PNG, JPG or WebP image" });
  }
  if (table === "tournament_teams" && !id) {
    const r = await db.query(
      "SELECT team_count,(SELECT count(*) FROM tournament_teams WHERE tournament_id=$1) used FROM tournaments WHERE id=$1",
      [req.body.tournament_id],
    );
    if (r.rows[0] && +r.rows[0].used >= r.rows[0].team_count)
      return res.status(400).json({ error: "This tournament is full" });
  }
  // omit empty fields on insert so database defaults apply
  const use = cols
    .map((c, i) => [c, vals[i]])
    .filter(([, v]) => id || v !== null);
  const sql = id
    ? `UPDATE ${table} SET ${use.map(([c], i) => `${c}=$${i + 1}`)} WHERE id=$${use.length + 1}`
    : `INSERT INTO ${table}(${use.map((u) => u[0])}) VALUES(${use.map((u, i) => "$" + (i + 1))})`;
  const done = await db.query(
    id ? sql : sql + " RETURNING id",
    [...use.map((u) => u[1]), ...(id ? [id] : [])],
  );
  res.json({ ok: true, id: id || done.rows[0].id });
}
app.post("/api/:table", auth, save);
app.put("/api/:table/:id", auth, save);
// Delete a record
app.delete("/api/:table/:id", auth, async (req, res) => {
  if (!TABLE_COLUMNS[req.params.table]) return res.sendStatus(404);
  // Do not leave matches behind for a team that is being taken out of a competition
  const gone = (
    await db.query(
      `SELECT * FROM ${req.params.table} WHERE id=$1`,
      [req.params.id],
    )
  ).rows[0];
  const used = async (sql, p) => +(await db.query(sql, p)).rows[0].n > 0;
  if (gone && req.params.table === "team_entries") {
    const m =
      gone.competition === "league"
        ? "SELECT count(*) n FROM fixtures WHERE home_id=$1 OR away_id=$1"
        : "SELECT count(*) n FROM friendlies WHERE home_id=$1 OR away_id=$1";
    if (await used(m, [gone.team_id]))
      return res.status(400).json({
        error: `This team has ${gone.competition === "league" ? "league fixtures" : "friendly matches"}. Delete those first.`,
      });
  }
  if (gone && req.params.table === "tournament_teams") {
    if (
      await used(
        "SELECT count(*) n FROM tournament_matches WHERE tournament_id=$1 AND (home_id=$2 OR away_id=$2)",
        [gone.tournament_id, gone.team_id],
      )
    )
      return res.status(400).json({
        error: "This team has matches in the tournament. Delete those first.",
      });
  }
  await db.query(`DELETE FROM ${req.params.table} WHERE id=$1`, [
    req.params.id,
  ]);
  res.json({ ok: true });
});
// Make sure the news table exists, so adding articles works without running `npm run db` first
db.query(`CREATE TABLE IF NOT EXISTS news(
  id SERIAL PRIMARY KEY, title TEXT NOT NULL, summary TEXT, body TEXT, image TEXT,
  published DATE NOT NULL DEFAULT CURRENT_DATE)`).catch((e) => console.error("Could not prepare the news table:", e.message));
// Any failure is returned as readable JSON instead of an HTML error page
app.use((err, req, res, next) => {
  console.error(err);
  const known = {
    23503: "This record is used elsewhere. Remove those entries first.",
    23505: "That entry already exists.",
  };
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Images must be under 2 MB." });
  if (known[err.code]) return res.status(400).json({ error: known[err.code] });
  res.status(err.status || 500).json({ error: err.code ? "Could not save. Check all fields." : "Server error: " + err.message });
});
// Start the server
if (require.main === module)
  app.listen(process.env.PORT || 3000, () => console.log("Running on port " + (process.env.PORT || 3000)));
// Vercel runs the exported app as a serverless function
module.exports = app;

// Send visitors to the public league homepage
app.get("/", (req, res) => {
    res.redirect("/index.html");
});
