// Login page and admin dashboard
// Login token is kept until the browser tab closes
let token = sessionStorage.getItem("t") || "",
  tab = "overview", // the screen being shown (a table name, or league_teams / friendly_teams)
  form = null, // the form that is open: { tab, id, ctx }
  tournamentFilter = null, // tournament chosen on the Teams and Matches screens
  teamFilter = "all",
  financeFilter = "All";
const E = escapeHtml;
const T = (t) => leagueData[t] || [];
const CURRENCY = "$"; // change this if the league records payments in another currency
const money = (n) =>
  CURRENCY +
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const nameOf = (id) => findById("teams", id).name || "Unknown team";
const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const STAGES = [
  "Group",
  "Round of 16",
  "Quarter-final",
  "Semi-final",
  "Third place",
  "Final",
];
const fixtureLabel = (f) =>
  `GW${f.gameweek}: ${nameOf(f.home_id)} v ${nameOf(f.away_id)}`;
const dateText = (s) =>
  s
    ? new Date(String(s).slice(0, 10) + "T12:00:00").toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
// Round logo, or the team's initials when it has no logo yet
const avatar = (t, size = "") =>
  t?.logo
    ? `<img class="ad-av ${size}" src="${E(t.logo)}" alt="">`
    : `<span class="ad-av ad-av-i ${size}">${E(String(t?.name || "?").trim().slice(0, 2).toUpperCase())}</span>`;
const teamTag = (id) => `${avatar(findById("teams", id))}<span>${E(nameOf(id))}</span>`;
// Where a screen saves its records
const tableOf = (t) =>
  t === "league_teams" || t === "friendly_teams" ? "team_entries" : t;
// Send a request to the server
async function api(method, url, body) {
  const r = await fetch("/api/" + url, {
    method,
    headers: { "Content-Type": "application/json", "x-token": token },
    body: body && JSON.stringify(body),
  });
  const j = await r
    .json()
    .catch(() => ({
      error:
        r.status === 404
          ? "The server does not know this feature yet. Stop it and start it again with npm start."
          : r.status === 413
            ? "Images must be under 2 MB."
            : `Request failed (error ${r.status}). Check the server window for details.`,
    }));
  if (!r.ok) {
    if (url !== "login") {
      if (r.status === 401) signOut();
      toast(j.error, "err");
    }
    throw new Error(j.error);
  }
  return j;
}
// Small message in the corner instead of a browser pop-up
function toast(msg, kind = "ok") {
  const el = document.createElement("div");
  el.className = "ad-toast " + kind;
  el.setAttribute("role", "status");
  el.innerHTML = `<i class="fa-solid ${kind === "err" ? "fa-circle-exclamation" : "fa-circle-check"}"></i><span>${E(msg)}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("out"), 3200);
  setTimeout(() => el.remove(), 3700);
}
// Nice confirmation box instead of confirm()
const ask = (title, text, okLabel = "Delete") =>
  new Promise((done) => {
    const el = document.createElement("div");
    el.className = "ad-modal";
    el.innerHTML = `<div class="ad-confirm" role="alertdialog" aria-modal="true"><i class="fa-solid fa-triangle-exclamation"></i><h3>${E(title)}</h3><p>${E(text)}</p><div><button class="ad-btn ghost" data-v="0">Cancel</button><button class="ad-btn danger" data-v="1">${E(okLabel)}</button></div></div>`;
    el.onclick = (e) => {
      const v = e.target.dataset.v;
      if (v === undefined && e.target !== el) return;
      el.remove();
      done(v === "1");
    };
    document.body.appendChild(el);
    el.querySelector("[data-v='0']").focus();
  });
// Forget the login
function signOut() {
  token = "";
  sessionStorage.removeItem("t");
  tab = "overview";
  form = null;
  render();
}
// ---------- Menu ----------
const MENU = [
  ["overview", "fa-chart-pie", "Dashboard"],
  ["teams", "fa-shield-halved", "Team directory"],
  ["players", "fa-user", "Players"],
  ["league", "fa-ranking-star", "League"],
  ["tournaments", "fa-trophy", "Tournaments"],
  ["friendlies", "fa-futbol", "Pre-season and friendlies"],
  ["finance", "fa-coins", "Finance"],
  ["users", "fa-users", "Users"],
  ["sponsors", "fa-handshake", "Sponsors"],
];
// Screens inside a module
const SUBS = {
  league: [
    ["league_teams", "Teams in the league"],
    ["fixtures", "Fixtures and results"],
    ["match_stats", "Goals and clean sheets"],
  ],
  tournaments: [
    ["tournaments", "Events"],
    ["tournament_teams", "Teams and groups"],
    ["tournament_matches", "Matches and knockout"],
  ],
  friendlies: [
    ["friendly_teams", "Teams"],
    ["friendlies", "Matches"],
  ],
};
const moduleOf = (t) =>
  Object.keys(SUBS).find((m) => SUBS[m].some((s) => s[0] === t)) || t;
// ---------- Option lists for drop-downs ----------
const L = (...a) => a.map((x) => [x, x]);
// Teams from a competition first, everyone else underneath
const teamChoices = (ids, first, rest) => {
  const all = [...T("teams")].sort(byName);
  return [
    ...all.filter((t) => ids.includes(t.id)).map((t) => [t.id, t.name, first]),
    ...all.filter((t) => !ids.includes(t.id)).map((t) => [t.id, t.name, rest]),
  ];
};
// Only the teams entered in a competition (plus teams already on the record being edited)
const poolChoices = (ids, keep = []) =>
  [...T("teams")]
    .sort(byName)
    .filter((t) => ids.includes(t.id) || keep.some((k) => k == t.id))
    .map((t) => [t.id, t.name]);
const tournamentIds = (tid) =>
  T("tournament_teams").filter((e) => e.tournament_id == tid).map((e) => e.team_id);
const tournamentChoices = () =>
  [...T("tournaments")]
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .map((t) => [t.id, `${t.name} (${dateText(t.event_date)})`]);
// ---------- Forms ----------
// A form is split into sections; each field says how it looks and how it is checked.
const FORMS = {
  teams: {
    noun: "team",
    add: "Register team",
    edit: "Edit team",
    intro:
      "Add a team to the system directory. It will not appear in any competition until you enter it into the league, a tournament or friendlies.",
    sections: [
      {
        title: "Team details",
        fields: [
          { k: "name", label: "Team name", req: true, ph: "e.g. Kadoma Lions", span: 2 },
          { k: "manager", label: "Manager or contact person", ph: "Full name" },
          { k: "phone", label: "Phone number", type: "tel", ph: "+263 77 000 0000" },
        ],
      },
      {
        title: "Team logo",
        fields: [
          {
            k: "logo",
            label: "Upload logo",
            type: "image",
            span: 2,
            hint: "PNG, JPG or WebP. A plain white background is removed for you.",
          },
        ],
      },
      {
        title: "Notes",
        fields: [{ k: "notes", label: "Notes", type: "textarea", span: 2, ph: "Anything worth remembering about this team" }],
      },
      { enter: true },
    ],
  },
  players: {
    noun: "player",
    add: "Add player",
    edit: "Edit player",
    intro: "Players belong to a team in the directory.",
    defaults: { position: "Outfield" },
    sections: [
      {
        title: "Player",
        fields: [
          { k: "name", label: "Player name", req: true, span: 2 },
          {
            k: "team_id",
            label: "Team",
            type: "select",
            req: true,
            opts: () => teamChoices(teamsIn("league"), "League teams", "Other teams"),
          },
          { k: "position", label: "Position", type: "select", req: true, opts: () => L("Outfield", "Goalkeeper"), noblank: true },
        ],
      },
    ],
  },
  fixtures: {
    noun: "fixture",
    add: "Add fixture",
    edit: "Edit fixture",
    intro: "League matches only. Both teams must be entered in the league.",
    sections: [
      {
        title: "Match",
        fields: [
          { k: "gameweek", label: "Gameweek", type: "number", req: true, min: 1 },
          { k: "kickoff", label: "Kick-off", type: "datetime-local", req: true },
          { k: "home_id", label: "Home team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(teamsIn("league"), [v.home_id]) },
          { k: "away_id", label: "Away team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(teamsIn("league"), [v.away_id]) },
        ],
      },
      {
        title: "Result",
        note: "Leave both scores empty until the match has been played.",
        fields: [
          { k: "home_score", label: "Home score", type: "number", min: 0 },
          { k: "away_score", label: "Away score", type: "number", min: 0 },
        ],
      },
    ],
    check: (v) =>
      v.home_id && v.home_id === v.away_id
        ? "A team cannot play itself."
        : (v.home_score === "") !== (v.away_score === "")
          ? "Enter both scores, or leave both empty."
          : "",
  },
  match_stats: {
    noun: "match record",
    add: "Add goals or clean sheet",
    edit: "Edit match record",
    intro: "Goals and clean sheets add up automatically in the player tables.",
    defaults: { goals: 0, clean_sheet: 0 },
    sections: [
      {
        title: "Who and where",
        fields: [
          { k: "fixture_id", label: "Fixture", type: "select", req: true, span: 2, opts: () => [...T("fixtures")].sort((a, b) => b.kickoff.localeCompare(a.kickoff)).map((f) => [f.id, fixtureLabel(f)]) },
          {
            k: "player_id",
            label: "Player",
            type: "select",
            req: true,
            span: 2,
            dynamic: true,
            opts: (v) => {
              const f = findById("fixtures", v.fixture_id);
              return T("players")
                .filter((p) => (f?.id ? p.team_id == f.home_id || p.team_id == f.away_id : inLeague(p.team_id)))
                .map((p) => [p.id, `${p.name} (${nameOf(p.team_id)})`]);
            },
          },
        ],
      },
      {
        title: "Performance",
        fields: [
          { k: "goals", label: "Goals scored", type: "number", min: 0, req: true },
          { k: "clean_sheet", label: "Clean sheet", type: "select", noblank: true, opts: () => [[0, "No"], [1, "Yes"]] },
        ],
      },
    ],
  },
  tournaments: {
    noun: "tournament",
    add: "Register tournament",
    edit: "Edit tournament",
    intro: "Create the event first, then pick its teams from the team directory.",
    defaults: { team_count: 8 },
    sections: [
      {
        title: "Event details",
        fields: [
          { k: "name", label: "Tournament name", req: true, span: 2, ph: "e.g. Kadoma Golf Club Cup 2026" },
          { k: "event_date", label: "Date", type: "date", req: true },
          { k: "venue", label: "Venue", ph: "e.g. Kadoma Golf Club" },
        ],
      },
      {
        title: "Format",
        fields: [
          { k: "team_count", label: "Number of teams", type: "select", req: true, noblank: true, opts: () => L(4, 6, 8, 10, 12, 16, 20, 24, 32), hint: "The tournament will not accept more teams than this." },
          { k: "details", label: "Details and rules", type: "textarea", span: 2, ph: "Groups, how teams qualify, prizes..." },
        ],
      },
      { title: "Poster", fields: [{ k: "poster", label: "Upload poster", type: "image", span: 2, hint: "Shown on the public tournament page." }] },
    ],
  },
  tournament_matches: {
    noun: "match",
    add: "Add match",
    edit: "Edit match",
    intro: "Only teams entered in this tournament can be picked.",
    defaults: { stage: "Group" },
    sections: [
      {
        title: "Match",
        fields: [
          { k: "tournament_id", type: "hidden" },
          { k: "stage", label: "Stage", type: "select", req: true, noblank: true, span: 2, opts: () => L(...STAGES) },
          { k: "home_id", label: "Home team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(tournamentIds(v.tournament_id), [v.home_id]) },
          { k: "away_id", label: "Away team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(tournamentIds(v.tournament_id), [v.away_id]) },
        ],
      },
      {
        title: "Result",
        note: "Leave empty until played. Penalties are only for knockout games that finish level.",
        fields: [
          { k: "home_score", label: "Home score", type: "number", min: 0 },
          { k: "away_score", label: "Away score", type: "number", min: 0 },
          { k: "home_pens", label: "Home penalties", type: "number", min: 0 },
          { k: "away_pens", label: "Away penalties", type: "number", min: 0 },
        ],
      },
    ],
    check: (v) =>
      v.home_id && v.home_id === v.away_id
        ? "A team cannot play itself."
        : (v.home_score === "") !== (v.away_score === "")
          ? "Enter both scores, or leave both empty."
          : (v.home_pens === "") !== (v.away_pens === "")
            ? "Enter both penalty scores, or leave both empty."
            : "",
  },
  friendlies: {
    noun: "friendly",
    add: "Add match",
    edit: "Edit match",
    intro: "Pre-season games and friendlies never count towards the league table.",
    defaults: { kind: "Friendly" },
    sections: [
      {
        title: "Match",
        fields: [
          { k: "kind", label: "Type", type: "select", req: true, noblank: true, opts: () => L("Pre-season", "Friendly") },
          { k: "kickoff", label: "Kick-off", type: "datetime-local", req: true },
          { k: "home_id", label: "Home team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(teamsIn("friendlies"), [v.home_id]) },
          { k: "away_id", label: "Away team", type: "select", req: true, dynamic: true, opts: (v) => poolChoices(teamsIn("friendlies"), [v.away_id]) },
          { k: "venue", label: "Venue", span: 2, ph: "Where is it being played?" },
        ],
      },
      {
        title: "Result",
        note: "Leave both scores empty until the match has been played.",
        fields: [
          { k: "home_score", label: "Home score", type: "number", min: 0 },
          { k: "away_score", label: "Away score", type: "number", min: 0 },
          { k: "notes", label: "Notes", type: "textarea", span: 2 },
        ],
      },
    ],
    check: (v) =>
      v.home_id && v.home_id === v.away_id
        ? "A team cannot play itself."
        : (v.home_score === "") !== (v.away_score === "")
          ? "Enter both scores, or leave both empty."
          : "",
  },
  finance: {
    noun: "payment record",
    add: "Record payment",
    edit: "Edit payment record",
    intro: "Record what a team owes for a competition and what it has paid so far.",
    defaults: { entry_type: "League", payment_status: "Pending", registration_amount: "", amount_paid: 0 },
    sections: [
      {
        title: "What is this payment for?",
        fields: [
          { k: "entry_type", label: "Payment for", type: "select", req: true, noblank: true, opts: () => [["League", "League registration"], ["Tournament", "Tournament entry"], ["Friendlies", "Pre-season / friendlies"]] },
          { k: "tournament_id", label: "Tournament", type: "select", dynamic: true, showIf: (v) => v.entry_type === "Tournament", opts: () => tournamentChoices() },
          {
            k: "team_id",
            label: "Team",
            type: "select",
            req: true,
            span: 2,
            dynamic: true,
            hint: "Teams entered in the chosen competition are listed first.",
            opts: (v) =>
              v.entry_type === "Tournament"
                ? teamChoices(tournamentIds(v.tournament_id), "In this tournament", "Other teams")
                : v.entry_type === "Friendlies"
                  ? teamChoices(teamsIn("friendlies"), "In friendlies", "Other teams")
                  : teamChoices(teamsIn("league"), "In the league", "Other teams"),
          },
        ],
      },
      {
        title: "Amounts",
        calc: true,
        fields: [
          { k: "registration_amount", label: "Amount due", type: "money", req: true },
          { k: "amount_paid", label: "Amount paid so far", type: "money", req: true },
        ],
      },
      {
        title: "Payment details",
        fields: [
          { k: "payment_status", label: "Status", type: "select", noblank: true, opts: () => L("Pending", "Partial", "Paid", "Overdue"), hint: "Follows the amounts automatically. Choose Overdue to flag a late balance." },
          { k: "payment_date", label: "Date paid", type: "date" },
          { k: "reference", label: "Receipt or reference number", span: 2, ph: "e.g. RCT-00123 or EcoCash reference" },
          { k: "notes", label: "Notes", type: "textarea", span: 2 },
        ],
      },
    ],
    onChange(v, f) {
      const due = +v.registration_amount || 0,
        paid = +v.amount_paid || 0,
        s = f.elements.payment_status;
      if (s.value !== "Overdue")
        s.value = due > 0 && paid >= due ? "Paid" : paid > 0 ? "Partial" : "Pending";
    },
    calcHtml(v) {
      const due = +v.registration_amount || 0,
        paid = +v.amount_paid || 0;
      return `<div><span>Balance remaining</span><b>${money(Math.max(due - paid, 0))}</b></div>${paid > due && due > 0 ? `<em>Paid is ${money(paid - due)} more than the amount due.</em>` : ""}`;
    },
    check: (v) =>
      v.entry_type === "Tournament" && !v.tournament_id
        ? "Choose which tournament this payment is for."
        : "",
  },
  users: {
    noun: "user",
    add: "Add user",
    edit: "Edit user",
    intro: "People who can log in to this dashboard.",
    defaults: { role: "Admin" },
    sections: [
      {
        title: "Login",
        fields: [
          { k: "username", label: "Username", req: true },
          { k: "password", label: "Password", type: "password", hint: "When editing, leave empty to keep the current password." },
          { k: "role", label: "Role", type: "select", noblank: true, opts: () => L("Admin", "Editor", "Viewer") },
        ],
      },
    ],
  },
  sponsors: {
    noun: "sponsor",
    add: "Add sponsor",
    edit: "Edit sponsor",
    intro: "Sponsors are shown at the bottom of the home page.",
    sections: [
      {
        title: "Sponsor",
        fields: [
          { k: "name", label: "Sponsor name", req: true },
          { k: "role", label: "Role", ph: "e.g. Official Venue Sponsor" },
          { k: "logo", label: "Logo", type: "image", span: 2 },
        ],
      },
    ],
  },
};
const allFields = (cfg) => cfg.sections.flatMap((s) => s.fields || []);

// shrink logos and clear the white background around them
// Shrink uploads and clear white backgrounds from logos
const readImage = (file, logo) =>
  new Promise((ok, no) => {
    const img = new Image();
    img.onerror = () => {
      alert("That file is not a readable image.");
      no();
    };
    img.onload = () => {
      const k = Math.min(
          1,
          (logo ? 400 : 1000) / Math.max(img.width, img.height),
        ),
        c = document.createElement("canvas"),
        w = (c.width = Math.round(img.width * k)),
        h = (c.height = Math.round(img.height * k)),
        x = c.getContext("2d");
      x.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(img.src);
      if (!logo) return ok(c.toDataURL("image/jpeg", 0.85));
      const d = x.getImageData(0, 0, w, h),
        p = d.data,
        q = [];
      for (let i = 0; i < w; i++) q.push(i, (h - 1) * w + i);
      for (let i = 0; i < h; i++) q.push(i * w, i * w + w - 1);
      const corner = [p[0], p[1], p[2]];
      while (q.length) {
        const n = q.pop(),
          o = n * 4;
        // the top-left pixel tells us the background colour (white, cream and so on)
        const isBackground =
          p[o + 3] &&
          corner.every((value) => value > 190) &&
          corner.every(
            (value, channel) => Math.abs(p[o + channel] - value) < 28,
          );
        if (!isBackground) continue;
        p[o + 3] = 0;
        if (n % w) q.push(n - 1);
        if (n % w < w - 1) q.push(n + 1);
        if (n >= w) q.push(n - w);
        if (n < w * (h - 1)) q.push(n + w);
      }
      x.putImageData(d, 0, 0);
      ok(c.toDataURL("image/png"));
    };
    img.src = URL.createObjectURL(file);
  });
// Login page
function login() {
  document.body.className = "auth";
  pageContainer.innerHTML = `<div class="login"><div class="pitch"><img src="img/league.png" alt=""><h1>5-A-Side <em>League</em></h1><p>Manage teams, fixtures, results and tournaments in one place.</p></div>
 <div><form id="f" class="card"><h2>Log in</h2><input name="username" placeholder="Username" aria-label="Username" autocomplete="username" required>
 <input name="password" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required>
 <label class="show"><input type="checkbox" id="peek"> Show password</label><p id="err" role="alert"></p><button>Log in</button><hr><a href="#home">Back to website</a></form></div></div>`;
  pageContainer.onclick = pageContainer.onchange = pageContainer.oninput = pageContainer.onsubmit = null;
  peek.onchange = () => (f.elements.password.type = peek.checked ? "text" : "password");
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      token = (
        await api("POST", "login", {
          username: f.elements.username.value,
          password: f.elements.password.value,
        })
      ).token;
      sessionStorage.setItem("t", token);
      await load(); // reload so admin-only data (finance, users) is included
    } catch (x) {
      err.textContent = x.message;
    }
  };
}
// ---------- Small building blocks for the screens ----------
const actions = (id, extra = "") =>
  `<div class="ad-actions">${extra}<button class="ad-ic" data-act="edit" data-id="${id}" aria-label="Edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="ad-ic danger" data-act="del" data-id="${id}" aria-label="Delete" title="Delete"><i class="fa-solid fa-trash"></i></button></div>`;
const empty = (icon, title, text, button = "") =>
  `<div class="ad-empty"><i class="fa-solid ${icon}"></i><h3>${E(title)}</h3><p>${text}</p>${button}</div>`;
const addButton = (label, attrs = "") =>
  `<button class="ad-btn primary" data-act="new" ${attrs}><i class="fa-solid fa-plus"></i> ${E(label)}</button>`;
const toolbar = (left, right = "") =>
  `<div class="ad-toolbar"><div>${left}</div><div>${right}</div></div>`;
const search = (ph) =>
  `<label class="ad-search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-act="search" placeholder="${E(ph)}" aria-label="${E(ph)}"></label>`;
const chip = (on, act, attrs, text) =>
  `<button class="ad-chip ${on ? "on" : ""}" data-act="${act}" ${attrs}>${text}</button>`;
const score = (m) =>
  m.home_score != null && m.away_score != null
    ? `<b>${m.home_score} - ${m.away_score}</b>${m.home_pens != null ? `<small>${m.home_pens}-${m.away_pens} pens</small>` : ""}`
    : "<b class='v'>v</b>";
const matchRow = (m, meta) =>
  `<div class="ad-match"><div class="ad-side h"><span>${E(nameOf(m.home_id))}</span>${avatar(findById("teams", m.home_id))}</div><div class="ad-score">${score(m)}</div><div class="ad-side a">${avatar(findById("teams", m.away_id))}<span>${E(nameOf(m.away_id))}</span></div><small class="ad-meta">${meta}</small>${actions(m.id)}</div>`;
const statusChip = (s) => `<span class="ad-status ${String(s).toLowerCase()}">${E(s)}</span>`;
const pickTournament = () => {
  const list = tournamentChoices();
  if (!list.some(([id]) => id == tournamentFilter)) tournamentFilter = list[0]?.[0] ?? null;
  return findById("tournaments", tournamentFilter);
};
const tournamentPicker = (t) =>
  `<label class="ad-pick"><span>Tournament</span><select id="t-select" aria-label="Tournament">${tournamentChoices().map(([id, n]) => `<option value="${id}" ${id == t.id ? "selected" : ""}>${E(n)}</option>`).join("")}</select></label>`;
const noTournament = () =>
  empty("fa-trophy", "No tournaments yet", "Register a tournament first.", `<button class="ad-btn primary" data-act="go" data-to="tournaments">Go to Events</button>`);
// Team picker used for the league and for friendlies
function entryView(comp) {
  const name = comp === "league" ? "the league" : "friendlies",
    ids = teamsIn(comp),
    entered = T("team_entries").filter((e) => e.competition === comp),
    out = T("teams").filter((t) => !ids.includes(t.id)).sort(byName);
  return (
    `<p class="ad-lead">Only teams listed on the left appear in ${name}. Pick teams from the directory, or register a new one.</p>` +
    `<div class="ad-split"><div class="ad-pane"><h2>In ${name} <span class="ad-count">${entered.length}</span></h2>${
      entered.length
        ? `<div class="ad-list">${entered
            .map((e) => ({ e, t: findById("teams", e.team_id) }))
            .sort((a, b) => byName(a.t, b.t))
            .map(({ e, t }) => `<div class="ad-row">${avatar(t)}<b>${E(t.name)}</b><button class="ad-btn ghost sm" data-act="unenter" data-id="${e.id}"><i class="fa-solid fa-xmark"></i> Remove</button></div>`)
            .join("")}</div>`
        : empty("fa-people-group", "No teams yet", `Add teams from the directory to start ${name}.`)
    }</div><div class="ad-pane"><h2>Team directory <span class="ad-count">${out.length}</span></h2>${toolbar(search("Search teams"), `<button class="ad-btn ghost sm" data-act="newteam" data-comp="${comp}"><i class="fa-solid fa-plus"></i> Register new team</button>`)}${
      out.length
        ? `<div class="ad-list">${out.map((t) => `<div class="ad-row" data-q="${E(t.name.toLowerCase())}">${avatar(t)}<b>${E(t.name)}</b><button class="ad-btn primary sm" data-act="enter" data-team="${t.id}" data-comp="${comp}"><i class="fa-solid fa-plus"></i> Add</button></div>`).join("")}</div>`
        : "<p class='ad-muted'>Every team in the directory is already entered.</p>"
    }</div></div>`
  );
}
// ---------- Screens ----------
const VIEWS = {
  overview() {
    const fin = T("finance"),
      due = fin.reduce((a, r) => a + +r.registration_amount, 0),
      paid = fin.reduce((a, r) => a + +r.amount_paid, 0),
      loose = T("teams").filter(
        (t) =>
          !teamsIn("league").includes(t.id) &&
          !teamsIn("friendlies").includes(t.id) &&
          !T("tournament_teams").some((e) => e.team_id == t.id),
      ),
      tile = (to, icon, n, text) =>
        `<button class="ad-tile" data-act="go" data-to="${to}"><i class="fa-solid ${icon}"></i><b>${n}</b><span>${text}</span></button>`;
    return (
      `<div class="ad-tiles">${tile("teams", "fa-shield-halved", T("teams").length, "Teams in directory")}${tile("league_teams", "fa-ranking-star", teamsIn("league").length, "Teams in league")}${tile("tournaments", "fa-trophy", T("tournaments").length, "Tournaments")}${tile("friendly_teams", "fa-futbol", teamsIn("friendlies").length, "Teams in friendlies")}${tile("players", "fa-user", T("players").length, "Players")}${tile("finance", "fa-coins", money(paid), `Collected of ${money(due)}`)}</div>` +
      (loose.length
        ? `<div class="ad-note"><i class="fa-solid fa-circle-info"></i><div><b>${loose.length} team${loose.length > 1 ? "s are" : " is"} not entered anywhere yet:</b> ${loose.map((t) => E(t.name)).join(", ")}.</div></div>`
        : "") +
      box("Next gameweek", games(upcoming()))
    );
  },
  teams() {
    const inT = (t) => T("tournament_teams").some((e) => e.team_id == t.id),
      tests = {
        all: () => true,
        league: (t) => teamsIn("league").includes(t.id),
        friendlies: (t) => teamsIn("friendlies").includes(t.id),
        tournament: inT,
        none: (t) => !teamsIn("league").includes(t.id) && !teamsIn("friendlies").includes(t.id) && !inT(t),
      },
      list = [...T("teams")].filter(tests[teamFilter]).sort(byName),
      f = (k, n) => chip(teamFilter === k, "tfilter", `data-v="${k}"`, n);
    return (
      toolbar(search("Search teams"), addButton("Register team")) +
      `<div class="ad-chips filters">${f("all", `All (${T("teams").length})`)}${f("league", "In league")}${f("tournament", "In a tournament")}${f("friendlies", "Friendlies")}${f("none", "Not entered")}</div>` +
      (list.length
        ? `<div class="ad-grid">${list
            .map((t) => {
              const inL = teamsIn("league").includes(t.id),
                inF = teamsIn("friendlies").includes(t.id),
                nT = T("tournament_teams").filter((e) => e.team_id == t.id).length,
                nP = T("players").filter((p) => p.team_id == t.id).length;
              return `<article class="ad-card" data-q="${E(t.name.toLowerCase())}"><div class="ad-card-top">${avatar(t, "lg")}<div><h3>${E(t.name)}</h3><p>${t.manager ? `<i class="fa-solid fa-user-tie"></i> ${E(t.manager)}` : "No manager added"}${t.phone ? `<br><i class="fa-solid fa-phone"></i> ${E(t.phone)}` : ""}</p></div></div><div class="ad-chips"><button class="ad-chip ${inL ? "on" : ""}" data-act="toggle" data-team="${t.id}" data-comp="league" title="${inL ? "Remove from" : "Add to"} the league">${inL ? "✓" : "+"} League</button><button class="ad-chip ${inF ? "on" : ""}" data-act="toggle" data-team="${t.id}" data-comp="friendlies" title="${inF ? "Remove from" : "Add to"} friendlies">${inF ? "✓" : "+"} Friendlies</button><span class="ad-chip static ${nT ? "on" : ""}"><i class="fa-solid fa-trophy"></i> ${nT} tournament${nT === 1 ? "" : "s"}</span></div>${t.notes ? `<p class="ad-notes">${E(t.notes)}</p>` : ""}<div class="ad-card-foot"><span><i class="fa-solid fa-users"></i> ${nP} player${nP === 1 ? "" : "s"}</span>${actions(t.id)}</div></article>`;
            })
            .join("")}</div>`
        : empty("fa-shield-halved", T("teams").length ? "No teams match this filter" : "No teams yet", T("teams").length ? "Try another filter." : "Register your first team to get started.", T("teams").length ? "" : addButton("Register team")))
    );
  },
  players() {
    return (
      toolbar(search("Search players"), addButton("Add player")) +
      (T("teams").length
        ? [...T("teams")].sort(byName).map((club) => {
            const squad = T("players").filter((p) => p.team_id == club.id);
            return `<article class="ad-squad"><h3>${avatar(club)}${E(club.name)} <small>${squad.length} players</small><button class="ad-btn ghost sm" data-act="new" data-team="${club.id}"><i class="fa-solid fa-plus"></i> Add</button></h3>${
              squad.length
                ? `<div class="ad-list">${squad.map((p) => `<div class="ad-row" data-q="${E(p.name.toLowerCase())}"><b>${E(p.name)}</b><span class="ad-chip static ${p.position === "Goalkeeper" ? "on" : ""}">${E(p.position || "Outfield")}</span>${actions(p.id)}</div>`).join("")}</div>`
                : "<p class='ad-muted'>No players in this squad yet.</p>"
            }</article>`;
          }).join("")
        : empty("fa-user", "Register a team first", "Players belong to a team.", `<button class="ad-btn primary" data-act="go" data-to="teams">Go to Team directory</button>`))
    );
  },
  league_teams: () => entryView("league"),
  friendly_teams: () => entryView("friendlies"),
  fixtures() {
    if (teamsIn("league").length < 2)
      return empty("fa-ranking-star", "Enter teams in the league first", "A fixture needs two teams that are entered in the league.", `<button class="ad-btn primary" data-act="go" data-to="league_teams">Choose league teams</button>`);
    const gws = [...new Set(T("fixtures").map((f) => f.gameweek))].sort((a, b) => a - b);
    return (
      toolbar("", addButton("Add fixture")) +
      (gws.length
        ? gws.map((g) => `<article class="ad-block"><h3>Gameweek ${g}</h3>${T("fixtures").filter((f) => f.gameweek === g).sort((a, b) => a.kickoff.localeCompare(b.kickoff)).map((f) => matchRow(f, E(formatDateTime(f.kickoff)))).join("")}</article>`).join("")
        : empty("fa-calendar", "No fixtures yet", "Add the first league match.", addButton("Add fixture")))
    );
  },
  match_stats() {
    const list = [...T("match_stats")].sort((a, b) => b.fixture_id - a.fixture_id);
    return (
      toolbar("", addButton("Add goals or clean sheet")) +
      (list.length
        ? `<div class="ad-grid">${list.map((s) => {
            const p = findById("players", s.player_id), f = findById("fixtures", s.fixture_id);
            return `<article class="ad-card"><div class="ad-card-top">${avatar(findById("teams", p.team_id), "lg")}<div><h3>${E(p.name)}</h3><p>${f.id ? E(fixtureLabel(f)) : ""}</p></div></div><div class="ad-chips"><span class="ad-chip static on"><i class="fa-solid fa-futbol"></i> ${s.goals} goal${s.goals === 1 ? "" : "s"}</span>${s.clean_sheet ? '<span class="ad-chip static on"><i class="fa-solid fa-shield"></i> Clean sheet</span>' : ""}</div><div class="ad-card-foot"><span></span>${actions(s.id)}</div></article>`;
          }).join("")}</div>`
        : empty("fa-futbol", "No match records yet", "Add goals and clean sheets after fixtures are played.", addButton("Add goals or clean sheet")))
    );
  },
  tournaments() {
    const list = [...T("tournaments")].sort((a, b) => b.event_date.localeCompare(a.event_date));
    return (
      toolbar("", addButton("Register tournament")) +
      (list.length
        ? `<div class="ad-grid wide">${list.map((t) => {
            const n = T("tournament_teams").filter((e) => e.tournament_id == t.id).length,
              m = T("tournament_matches").filter((x) => x.tournament_id == t.id).length,
              done = tournamentStatus(t) === "Completed";
            return `<article class="ad-card ad-event"><div class="ad-poster">${t.poster ? `<img src="${E(t.poster)}" alt="">` : '<i class="fa-solid fa-trophy"></i>'}</div><div class="ad-event-body"><div class="ad-event-head"><h3>${E(t.name)}</h3>${statusChip(done ? "Completed" : "Upcoming")}</div><p><i class="fa-regular fa-calendar"></i> ${dateText(t.event_date)}</p><p><i class="fa-solid fa-location-dot"></i> ${E(t.venue || "Venue to be announced")}</p><div class="ad-meter"><div style="width:${Math.min(100, (n / t.team_count) * 100)}%"></div></div><small>${n} of ${t.team_count} teams &middot; ${m} match${m === 1 ? "" : "es"}</small>${t.details ? `<p class="ad-notes">${E(t.details)}</p>` : ""}<div class="ad-card-foot"><div class="ad-actions"><button class="ad-btn ghost sm" data-act="manage" data-id="${t.id}" data-to="tournament_teams"><i class="fa-solid fa-people-group"></i> Teams</button><button class="ad-btn ghost sm" data-act="manage" data-id="${t.id}" data-to="tournament_matches"><i class="fa-solid fa-diagram-project"></i> Matches</button></div>${actions(t.id)}</div></div></article>`;
          }).join("")}</div>`
        : empty("fa-trophy", "No tournaments yet", "Register your first tournament.", addButton("Register tournament")))
    );
  },
  tournament_teams() {
    const t = pickTournament();
    if (!t) return noTournament();
    const entries = T("tournament_teams").filter((e) => e.tournament_id == t.id),
      full = entries.length >= t.team_count,
      inIds = entries.map((e) => e.team_id),
      out = T("teams").filter((x) => !inIds.includes(x.id)).sort(byName),
      groups = [...new Set(entries.map((e) => e.group_name))].sort(),
      count = (g) => entries.filter((e) => e.group_name === g).length,
      next = GROUPS.filter((g) => groups.includes(g)).sort((a, b) => count(a) - count(b))[0] || "A",
      gsel = (v, attrs) => `<select ${attrs} aria-label="Group">${GROUPS.map((g) => `<option ${g === v ? "selected" : ""} value="${g}">Group ${g}</option>`).join("")}</select>`;
    return (
      toolbar(tournamentPicker(t), `<span class="ad-count big ${full ? "full" : ""}">${entries.length} / ${t.team_count} teams</span>`) +
      `<div class="ad-split"><div class="ad-pane"><h2>Entered teams</h2>${
        entries.length
          ? groups.map((g) => `<div class="ad-group"><h4>Group ${g} <small>${count(g)}</small></h4>${entries.filter((e) => e.group_name === g).map((e) => `<div class="ad-row">${teamTag(e.team_id)}${gsel(e.group_name, `data-act="tgroup" data-id="${e.id}"`)}<button class="ad-ic danger" data-act="tremove" data-id="${e.id}" aria-label="Remove team" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`).join("")}</div>`).join("")
          : empty("fa-people-group", "No teams entered", "Add teams from the directory.")
      }</div><div class="ad-pane"><h2>Team directory <span class="ad-count">${out.length}</span></h2>${toolbar(search("Search teams"), `<button class="ad-btn ghost sm" data-act="newteam" data-tournament="${t.id}"><i class="fa-solid fa-plus"></i> Register new team</button>`)}${full ? "<p class='ad-note'>This tournament is full. Raise the number of teams in Events to add more.</p>" : ""}${
        out.length
          ? `<div class="ad-list">${out.map((x) => `<div class="ad-row" data-q="${E(x.name.toLowerCase())}">${avatar(x)}<b>${E(x.name)}</b>${gsel(next, `id="grp-${x.id}"`)}<button class="ad-btn primary sm" data-act="tadd" data-team="${x.id}" ${full ? "disabled" : ""}><i class="fa-solid fa-plus"></i> Add</button></div>`).join("")}</div>`
          : "<p class='ad-muted'>Every team in the directory is already in this tournament.</p>"
      }</div></div>`
    );
  },
  tournament_matches() {
    const t = pickTournament();
    if (!t) return noTournament();
    const ms = T("tournament_matches").filter((m) => m.tournament_id == t.id);
    if (tournamentIds(t.id).length < 2)
      return toolbar(tournamentPicker(t)) + empty("fa-people-group", "Enter teams first", "A match needs two teams entered in this tournament.", `<button class="ad-btn primary" data-act="manage" data-id="${t.id}" data-to="tournament_teams">Choose teams</button>`);
    return (
      toolbar(tournamentPicker(t), addButton("Add match", `data-tournament="${t.id}"`)) +
      (ms.length
        ? STAGES.filter((s) => ms.some((m) => m.stage === s)).map((s) => `<article class="ad-block"><h3>${s}</h3>${ms.filter((m) => m.stage === s).map((m) => matchRow(m, E(s))).join("")}</article>`).join("")
        : empty("fa-diagram-project", "No matches yet", "Add group and knockout matches.", addButton("Add match", `data-tournament="${t.id}"`)))
    );
  },
  friendlies() {
    if (teamsIn("friendlies").length < 2)
      return empty("fa-futbol", "Enter teams in friendlies first", "A friendly needs two teams entered for pre-season and friendlies.", `<button class="ad-btn primary" data-act="go" data-to="friendly_teams">Choose teams</button>`);
    const list = [...T("friendlies")].sort((a, b) => b.kickoff.localeCompare(a.kickoff));
    return (
      toolbar("", addButton("Add match")) +
      (list.length
        ? `<article class="ad-block">${list.map((m) => matchRow(m, `${E(m.kind)} &middot; ${E(formatDateTime(m.kickoff))}${m.venue ? " &middot; " + E(m.venue) : ""}`)).join("")}</article>`
        : empty("fa-futbol", "No friendlies yet", "Schedule the first pre-season game.", addButton("Add match")))
    );
  },
  finance() {
    const all = T("finance"),
      due = all.reduce((a, r) => a + +r.registration_amount, 0),
      paid = all.reduce((a, r) => a + +r.amount_paid, 0),
      owing = all.reduce((a, r) => a + Math.max(+r.registration_amount - +r.amount_paid, 0), 0),
      list = all.filter((r) => financeFilter === "All" || r.payment_status === financeFilter).sort((a, b) => b.id - a.id);
    return (
      `<div class="ad-tiles fin"><div class="ad-tile static"><span>Total due</span><b>${money(due)}</b></div><div class="ad-tile static ok"><span>Collected</span><b>${money(paid)}</b></div><div class="ad-tile static warn"><span>Outstanding</span><b>${money(owing)}</b></div><div class="ad-tile static"><span>Fully paid</span><b>${all.filter((r) => r.payment_status === "Paid").length} of ${all.length}</b></div></div>` +
      toolbar(`<div class="ad-chips filters">${["All", "Paid", "Partial", "Pending", "Overdue"].map((s) => chip(financeFilter === s, "ffilter", `data-v="${s}"`, s)).join("")}</div>`, addButton("Record payment")) +
      (list.length
        ? `<div class="ad-grid">${list.map((r) => {
            const d = +r.registration_amount, p = +r.amount_paid, tt = findById("tournaments", r.tournament_id),
              pct = d ? Math.min(100, Math.round((p / d) * 100)) : p ? 100 : 0;
            return `<article class="ad-card ad-fin"><div class="ad-card-top">${avatar(findById("teams", r.team_id), "lg")}<div><h3>${E(nameOf(r.team_id))}</h3><p>${r.entry_type === "Tournament" ? `<i class="fa-solid fa-trophy"></i> ${E(tt.name || "Tournament")}` : r.entry_type === "Friendlies" ? '<i class="fa-solid fa-futbol"></i> Pre-season / friendlies' : '<i class="fa-solid fa-ranking-star"></i> League registration'}</p></div>${statusChip(r.payment_status)}</div><div class="ad-money-row"><div><span>Due</span><b>${money(d)}</b></div><div><span>Paid</span><b class="ok">${money(p)}</b></div><div><span>Balance</span><b class="${d > p ? "warn" : ""}">${money(Math.max(d - p, 0))}</b></div></div><div class="ad-meter"><div style="width:${pct}%"></div></div><small>${pct}% paid${r.payment_date ? " &middot; " + dateText(r.payment_date) : ""}${r.reference ? " &middot; Ref " + E(r.reference) : ""}</small>${r.notes ? `<p class="ad-notes">${E(r.notes)}</p>` : ""}<div class="ad-card-foot"><span></span>${actions(r.id)}</div></article>`;
          }).join("")}</div>`
        : empty("fa-coins", all.length ? "No records with this status" : "No payments recorded", all.length ? "Try another filter." : "Record the first registration payment.", all.length ? "" : addButton("Record payment")))
    );
  },
  users() {
    return (
      toolbar("", addButton("Add user")) +
      `<div class="ad-grid">${T("users").map((u) => `<article class="ad-card"><div class="ad-card-top"><span class="ad-av ad-av-i lg">${E(u.username.slice(0, 2).toUpperCase())}</span><div><h3>${E(u.username)}</h3><p>${statusChip(u.role)}</p></div></div><div class="ad-card-foot"><span></span>${actions(u.id)}</div></article>`).join("")}</div>` +
      (T("users").length ? "" : empty("fa-users", "No extra users", "The account in your .env file always works."))
    );
  },
  sponsors() {
    return (
      toolbar("", addButton("Add sponsor")) +
      (T("sponsors").length
        ? `<div class="ad-grid">${T("sponsors").map((s) => `<article class="ad-card"><div class="ad-card-top">${avatar(s, "lg")}<div><h3>${E(s.name)}</h3><p>${E(s.role || "")}</p></div></div><div class="ad-card-foot"><span></span>${actions(s.id)}</div></article>`).join("")}</div>`
        : empty("fa-handshake", "No sponsors yet", "", addButton("Add sponsor")))
    );
  },
};
// ---------- Form engine ----------
const selectHtml = (list, val, blank = true) => {
  let h = blank ? '<option value="">Select...</option>' : "",
    g;
  for (const [v, l, grp] of list) {
    if (grp !== g) {
      if (g) h += "</optgroup>";
      if (grp) h += `<optgroup label="${E(grp)}">`;
      g = grp;
    }
    h += `<option value="${E(v)}" ${String(v) === String(val ?? "") ? "selected" : ""}>${E(l)}</option>`;
  }
  return h + (g ? "</optgroup>" : "");
};
function fieldHtml(f, v, editing) {
  const val = v[f.k] ?? "",
    req = f.req || (f.k === "password" && !editing) ? "required" : "",
    type = f.type || "text";
  if (type === "hidden") return `<input type="hidden" name="${f.k}" value="${E(val)}">`;
  let ctl;
  if (type === "select")
    ctl = `<select name="${f.k}" ${req}>${selectHtml(f.opts(v), val, !f.noblank)}</select>`;
  else if (type === "textarea")
    ctl = `<textarea name="${f.k}" rows="3" placeholder="${E(f.ph || "")}">${E(val)}</textarea>`;
  else if (type === "image")
    ctl = `<div class="ad-upload"><div class="ad-preview">${val ? `<img src="${E(val)}" alt="">` : '<i class="fa-regular fa-image"></i>'}</div><input type="file" name="${f.k}" accept="image/png,image/jpeg,image/webp"></div>`;
  else if (type === "money")
    ctl = `<div class="ad-money"><span>${CURRENCY}</span><input type="number" name="${f.k}" step="0.01" min="0" inputmode="decimal" value="${E(val)}" ${req}></div>`;
  else
    ctl = `<input name="${f.k}" type="${type}" value="${E(val)}" ${req} ${f.min != null ? `min="${f.min}"` : ""} ${f.ph ? `placeholder="${E(f.ph)}"` : ""} ${type === "password" ? 'autocomplete="new-password"' : ""}>`;
  return `<label class="ad-field ${f.span === 2 ? "span2" : ""}" data-f="${f.k}">${f.label}${req ? "<i>*</i>" : ""}${ctl}${f.k === "password" && editing ? "<small>Leave empty to keep the current password.</small>" : f.hint ? `<small>${f.hint}</small>` : ""}</label>`;
}
function enterSection(ctx) {
  const box = (n, label, on) => `<label class="ad-check"><input type="checkbox" name="${n}" ${on ? "checked" : ""}> ${label}</label>`,
    t = ctx.tournament && findById("tournaments", ctx.tournament);
  return `<fieldset class="ad-sec"><legend>Enter this team into (optional)</legend><p class="ad-note-s">You can also do this later from the team directory.</p><div class="ad-checks">${box("enter_league", "The league", ctx.comp === "league")}${box("enter_friendlies", "Pre-season and friendlies", ctx.comp === "friendlies")}${t?.id ? box("enter_tournament", E(t.name), true) : ""}</div></fieldset>`;
}
function formValues() {
  const cfg = FORMS[form.tab],
    row = form.id ? { ...findById(tableOf(form.tab), form.id) } : {},
    v = { ...(cfg.defaults || {}), ...row };
  if (!form.id) {
    if (form.tab === "fixtures") {
      const u = upcoming()[0];
      v.gameweek = u ? u.gameweek : Math.max(0, ...T("fixtures").map((f) => f.gameweek)) + 1;
    }
    if (form.ctx.team) v.team_id = form.ctx.team;
    if (form.ctx.tournament) v.tournament_id = form.ctx.tournament;
  }
  for (const k of ["kickoff"]) if (v[k]) v[k] = String(v[k]).replace(" ", "T").slice(0, 16);
  if (form.tab === "tournament_matches" && !v.tournament_id) v.tournament_id = tournamentFilter;
  delete v.password;
  return v;
}
function mountForm() {
  const cfg = FORMS[form.tab],
    v = formValues(),
    editing = !!form.id;
  document.getElementById("ad-modal-root").innerHTML = `<div class="ad-modal" data-act="close-bg"><form id="adf" class="ad-form" role="dialog" aria-modal="true" aria-label="${E(editing ? cfg.edit : cfg.add)}" novalidate><header><div><small>${editing ? "Editing" : "New"} ${E(cfg.noun)}</small><h2>${E(editing ? cfg.edit : cfg.add)}</h2><p>${E(cfg.intro)}</p></div><button type="button" class="ad-ic" data-act="close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></header><div class="ad-form-body">${cfg.sections
    .map((s) =>
      s.enter
        ? editing
          ? ""
          : enterSection(form.ctx)
        : `<fieldset class="ad-sec"><legend>${E(s.title)}</legend>${s.note ? `<p class="ad-note-s">${E(s.note)}</p>` : ""}<div class="ad-fields">${s.fields.map((f) => fieldHtml(f, v, editing)).join("")}</div>${s.calc ? '<div class="ad-calc"></div>' : ""}</fieldset>`,
    )
    .join("")}</div><footer><button type="button" class="ad-btn ghost" data-act="close">Cancel</button><button class="ad-btn primary" type="submit"><i class="fa-solid fa-check"></i> ${editing ? "Save changes" : "Save " + E(cfg.noun)}</button></footer></form></div>`;
  const f = document.getElementById("adf");
  refreshForm(f);
  f.querySelector("input:not([type=hidden]):not([type=file]),select,textarea")?.focus();
}
// Keeps dependent fields in step with what has been chosen so far
function refreshForm(f) {
  const cfg = FORMS[form.tab],
    v = readForm(f);
  for (const fld of allFields(cfg)) {
    const el = f.elements[fld.k],
      lab = f.querySelector(`[data-f="${fld.k}"]`);
    if (!el || !lab) continue;
    if (fld.showIf) {
      const on = fld.showIf(v);
      lab.hidden = !on;
      el.disabled = !on;
      el.required = on;
    }
    if (fld.dynamic) {
      const html = selectHtml(fld.opts(v), el.value, !fld.noblank);
      if (el.dataset.sig !== html) {
        el.dataset.sig = html;
        el.innerHTML = html;
      }
    }
  }
  cfg.onChange?.(readForm(f), f);
  const calc = f.querySelector(".ad-calc");
  if (calc && cfg.calcHtml) calc.innerHTML = cfg.calcHtml(readForm(f));
}
function readForm(f) {
  const v = {};
  for (const fld of allFields(FORMS[form.tab])) {
    const el = f.elements[fld.k];
    if (el && fld.type !== "image") v[fld.k] = el.disabled ? "" : el.value;
  }
  return v;
}
async function submitForm(f) {
  const cfg = FORMS[form.tab],
    editing = form.id,
    row = editing ? findById(tableOf(form.tab), form.id) : {};
  if (!f.checkValidity()) return f.reportValidity();
  const problem = cfg.check?.(readForm(f));
  if (problem) return toast(problem, "err");
  const btn = f.querySelector("[type=submit]");
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
  try {
    const body = readForm(f);
    for (const fld of allFields(cfg))
      if (fld.type === "image") {
        const file = f.elements[fld.k].files[0];
        body[fld.k] = file ? await readImage(file, fld.k === "logo") : row[fld.k] || "";
      }
    const res = await api(editing ? "PUT" : "POST", editing ? `${tableOf(form.tab)}/${editing}` : tableOf(form.tab), body);
    if (form.tab === "teams" && !editing) {
      const el = (n) => f.elements[n]?.checked;
      if (el("enter_league")) await api("POST", "team_entries", { team_id: res.id, competition: "league" });
      if (el("enter_friendlies")) await api("POST", "team_entries", { team_id: res.id, competition: "friendlies" });
      if (el("enter_tournament"))
        await api("POST", "tournament_teams", { tournament_id: form.ctx.tournament, team_id: res.id, group_name: "A" });
    }
    toast(`${cfg.noun[0].toUpperCase() + cfg.noun.slice(1)} saved`);
    form = null;
    await load();
  } catch {
    btn.disabled = false;
    btn.innerHTML = `<i class="fa-solid fa-check"></i> ${editing ? "Save changes" : "Save " + E(cfg.noun)}`;
  }
}
function openForm(t, id, ctx = {}) {
  form = { tab: t, id: id || null, ctx };
  mountForm();
}
function closeForm() {
  form = null;
  const r = document.getElementById("ad-modal-root");
  if (r) r.innerHTML = "";
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && form && location.hash === "#login") closeForm();
});
// ---------- Module guidance and at-a-glance summaries ----------
// Each workspace gets a short explanation so administrators know what to do next.
const MODULE_INFO = {
  teams: {
    eyebrow: "CLUB MANAGEMENT",
    description: "Keep your club directory organised, update contacts and manage competition entries.",
  },
  players: {
    eyebrow: "SQUAD MANAGEMENT",
    description: "Maintain each club's squad and keep player positions up to date.",
  },
  league: {
    eyebrow: "LEAGUE OPERATIONS",
    description: "Manage league entries, schedule matchweeks and record player performances.",
  },
  tournaments: {
    eyebrow: "CUP COMPETITIONS",
    description: "Create tournaments, organise groups and manage every stage of the competition.",
  },
  friendlies: {
    eyebrow: "PRE-SEASON CENTRE",
    description: "Arrange friendly matches separately from official league fixtures and standings.",
  },
  finance: {
    eyebrow: "REGISTRATION & PAYMENTS",
    description: "Track registration fees, payments received and outstanding balances.",
  },
  users: {
    eyebrow: "ACCESS CONTROL",
    description: "Manage the people who can sign in to the administration workspace.",
  },
  sponsors: {
    eyebrow: "PARTNERS & SUPPORTERS",
    description: "Maintain sponsor details and the organisations supporting the league.",
  },
};

function moduleStats(screen) {
  const teams = T("teams");
  const players = T("players");
  const fixtures = T("fixtures");
  const tournaments = T("tournaments");
  const finance = T("finance");
  const played = fixtures.filter(
    (match) => match.home_score != null && match.away_score != null,
  ).length;
  const goals = T("match_stats").reduce(
    (total, record) => total + Number(record.goals || 0),
    0,
  );
  const due = finance.reduce(
    (total, record) => total + Number(record.registration_amount || 0),
    0,
  );
  const paid = finance.reduce(
    (total, record) => total + Number(record.amount_paid || 0),
    0,
  );

  const summaries = {
    teams: [
      ["fa-shield-halved", teams.length, "Clubs in directory"],
      ["fa-ranking-star", teamsIn("league").length, "League entries"],
      ["fa-users", players.length, "Registered players"],
    ],
    players: [
      ["fa-users", players.length, "Registered players"],
      ["fa-shield-halved", teams.length, "Clubs represented"],
      [
        "fa-hand-paper",
        players.filter((player) => player.position === "Goalkeeper").length,
        "Goalkeepers",
      ],
    ],
    league_teams: [
      ["fa-ranking-star", teamsIn("league").length, "League teams"],
      ["fa-calendar-check", fixtures.length, "League fixtures"],
      ["fa-circle-check", played, "Matches completed"],
    ],
    fixtures: [
      ["fa-calendar-days", fixtures.length, "Scheduled fixtures"],
      ["fa-circle-check", played, "Results recorded"],
      ["fa-clock", fixtures.length - played, "Awaiting results"],
    ],
    match_stats: [
      ["fa-futbol", goals, "Goals recorded"],
      ["fa-clipboard-list", T("match_stats").length, "Player match records"],
      [
        "fa-shield",
        T("match_stats").filter((record) => Number(record.clean_sheet) === 1)
          .length,
        "Clean sheets",
      ],
    ],
    tournaments: [
      ["fa-trophy", tournaments.length, "Registered events"],
      ["fa-people-group", T("tournament_teams").length, "Tournament entries"],
      ["fa-diagram-project", T("tournament_matches").length, "Cup matches"],
    ],
    tournament_teams: [
      ["fa-trophy", tournaments.length, "Available tournaments"],
      ["fa-people-group", T("tournament_teams").length, "Team entries"],
      ["fa-shield-halved", teams.length, "Clubs in directory"],
    ],
    tournament_matches: [
      ["fa-trophy", tournaments.length, "Active events"],
      ["fa-diagram-project", T("tournament_matches").length, "Cup matches"],
      [
        "fa-circle-check",
        T("tournament_matches").filter(
          (match) => match.home_score != null && match.away_score != null,
        ).length,
        "Results recorded",
      ],
    ],
    friendly_teams: [
      ["fa-futbol", teamsIn("friendlies").length, "Friendly teams"],
      ["fa-shield-halved", teams.length, "Clubs in directory"],
      ["fa-calendar-days", T("friendlies").length, "Friendly matches"],
    ],
    friendlies: [
      ["fa-calendar-days", T("friendlies").length, "Friendly matches"],
      [
        "fa-circle-check",
        T("friendlies").filter(
          (match) => match.home_score != null && match.away_score != null,
        ).length,
        "Results recorded",
      ],
      ["fa-people-group", teamsIn("friendlies").length, "Teams entered"],
    ],
    finance: [
      ["fa-wallet", money(due), "Total registration due"],
      ["fa-circle-check", money(paid), "Payments collected"],
      ["fa-hourglass-half", money(Math.max(due - paid, 0)), "Outstanding"],
    ],
    users: [
      ["fa-user-shield", T("users").length, "Admin accounts"],
      [
        "fa-user-check",
        T("users").filter((user) => user.role === "Admin").length,
        "Administrators",
      ],
      [
        "fa-user",
        T("users").filter((user) => user.role !== "Admin").length,
        "Other roles",
      ],
    ],
    sponsors: [
      ["fa-handshake", T("sponsors").length, "League partners"],
      ["fa-shield-halved", teams.length, "Clubs in directory"],
      ["fa-trophy", tournaments.length, "Registered events"],
    ],
  };

  return summaries[screen] || summaries[moduleOf(screen)] || [];
}

// A compact introduction makes each admin section feel like its own workspace.
function moduleBanner(screen, heading) {
  const module = moduleOf(screen);
  const info = MODULE_INFO[module];

  if (!info) return "";

  const stats = moduleStats(screen);

  return `
    <section class="ad-module-banner" aria-label="${E(heading)} overview">
      <div class="ad-module-copy">
        <span class="ad-module-eyebrow">${E(info.eyebrow)}</span>
        <h2>${E(heading)}</h2>
        <p>${E(info.description)}</p>
      </div>

      <div class="ad-module-stats">
        ${stats
          .map(
            ([icon, value, label]) => `
              <div class="ad-module-stat">
                <span class="ad-module-stat-icon">
                  <i class="fa-solid ${icon}" aria-hidden="true"></i>
                </span>
                <span class="ad-module-stat-copy">
                  <b>${E(value)}</b>
                  <small>${E(label)}</small>
                </span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

// ---------- Dashboard shell ----------
// Draw the administrator workspace around the screen selected in the sidebar.
// The forms and data tables are still rendered by the existing screen functions.
function admin() {
  if (!token) return login();
  document.body.className = "dash";
  const y = scrollY,
    main = moduleOf(tab),
    title = MENU.find((m) => m[0] === main)[2],
    subs = SUBS[main];
  let body;
  try {
    body = (VIEWS[tab] || VIEWS.overview)();
  } catch (err) {
    console.error(err);
    body = empty("fa-bug", "This screen could not be drawn", "Reload the page and try again.");
  }
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  pageContainer.innerHTML = `
    <div class="shell">
      <aside class="side" aria-label="Administrator navigation">
        <a class="admin-brand" href="#home" aria-label="Five-A-Side League website">
          <img src="img/league.png" alt="5-A-Side League logo">
          <span>
            <b>5-A-SIDE</b>
            <small>LEAGUE MANAGEMENT</small>
          </span>
        </a>

        <p class="side-label">WORKSPACE</p>
        ${MENU.map(
          ([t, i, n]) => `
            <button
              data-act="module"
              data-m="${t}"
              class="${t === main ? "on" : ""}"
              ${t === main ? 'aria-current="page"' : ""}
            >
              <i class="fa-solid ${i}" aria-hidden="true"></i>
              <span>${n}</span>
            </button>
          `,
        ).join("")}

        <div class="side-bottom">
          <a href="#home">
            <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
            <span>View public website</span>
          </a>
          <button data-act="out">
            <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div class="panel">
        <div class="ad-head">
          <div>
            <p class="ad-kicker">FIVE-A-SIDE LEAGUE / CONTROL CENTRE</p>
            <h1>${title}</h1>
            <p class="ad-welcome">Welcome back. Here's what's happening in your league.</p>
          </div>
          <div class="ad-date">
            <i class="fa-regular fa-calendar" aria-hidden="true"></i>
            <span>${today}</span>
          </div>
        </div>

        ${
          subs
            ? `<div class="ad-tabs">${subs
                .map(
                  ([t, n]) => `
                    <button data-act="go" data-to="${t}" class="${t === tab ? "on" : ""}">
                      ${n}
                    </button>
                  `,
                )
                .join("")}</div>`
            : ""
        }

        ${moduleBanner(tab, title)}
        ${body}
      </div>
    </div>
    <div id="ad-modal-root"></div>
  `;
  scrollTo(0, y);
  pageContainer.onclick = onClick;
  pageContainer.onchange = onChange;
  pageContainer.oninput = onInput;
  pageContainer.onsubmit = onSubmit;
  if (form) mountForm();
}
const live = () => location.hash === "#login";
// Runs an action, then redraws with fresh data
async function run(fn, msg) {
  try {
    await fn();
    if (msg) toast(msg);
    await load();
  } catch {}
}
async function onClick(e) {
  if (!live()) return;
  if (e.target.classList?.contains("ad-modal")) return closeForm();
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const d = el.dataset,
    go = (t) => {
      tab = t;
      form = null;
      admin();
    };
  switch (d.act) {
    case "module":
      return go(SUBS[d.m]?.[0][0] || d.m);
    case "go":
      return go(d.to);
    case "new":
      return openForm(tab, null, { team: d.team, tournament: d.tournament });
    case "newteam":
      return openForm("teams", null, { comp: d.comp, tournament: d.tournament });
    case "edit":
      return openForm(tab, +d.id);
    case "close":
      return closeForm();
    case "out":
      await api("POST", "logout").catch(() => {});
      return signOut();
    case "tfilter":
      teamFilter = d.v;
      return admin();
    case "ffilter":
      financeFilter = d.v;
      return admin();
    case "manage":
      tournamentFilter = +d.id;
      return go(d.to);
    case "del": {
      const cfg = FORMS[tab];
      if (await ask(`Delete this ${cfg?.noun || "entry"}?`, "This cannot be undone.")) run(() => api("DELETE", `${tableOf(tab)}/${d.id}`), "Deleted");
      return;
    }
    case "toggle": {
      const has = T("team_entries").find((x) => x.team_id == d.team && x.competition === d.comp);
      return run(() => (has ? api("DELETE", `team_entries/${has.id}`) : api("POST", "team_entries", { team_id: +d.team, competition: d.comp })), has ? "Team removed" : "Team added");
    }
    case "enter":
      return run(() => api("POST", "team_entries", { team_id: +d.team, competition: d.comp }), "Team added");
    case "unenter":
      return run(() => api("DELETE", `team_entries/${d.id}`), "Team removed");
    case "tadd":
      return run(() => api("POST", "tournament_teams", { tournament_id: tournamentFilter, team_id: +d.team, group_name: document.getElementById("grp-" + d.team).value }), "Team added to tournament");
    case "tremove":
      return run(() => api("DELETE", `tournament_teams/${d.id}`), "Team removed");
  }
}
function onChange(e) {
  if (!live()) return;
  if (e.target.id === "t-select") {
    tournamentFilter = +e.target.value;
    return admin();
  }
  if (e.target.dataset.act === "tgroup") {
    const r = findById("tournament_teams", e.target.dataset.id);
    return run(() => api("PUT", `tournament_teams/${r.id}`, { ...r, group_name: e.target.value }), "Group changed");
  }
  if (e.target.type === "file" && e.target.files[0]) {
    const p = e.target.closest(".ad-upload")?.querySelector(".ad-preview");
    if (p) p.innerHTML = `<img src="${URL.createObjectURL(e.target.files[0])}" alt="">`;
  }
  const f = e.target.closest("#adf");
  if (f) refreshForm(f);
}
function onInput(e) {
  if (!live()) return;
  if (e.target.dataset.act === "search") {
    const q = e.target.value.trim().toLowerCase();
    (e.target.closest(".ad-pane") || pageContainer)
      .querySelectorAll("[data-q]")
      .forEach((x) => (x.hidden = !x.dataset.q.includes(q)));
    return;
  }
  const f = e.target.closest("#adf");
  if (f) refreshForm(f);
}
function onSubmit(e) {
  if (!live() || e.target.id !== "adf") return;
  e.preventDefault();
  submitForm(e.target);
}
