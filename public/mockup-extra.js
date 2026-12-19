// Adds: public Results/Teams/News pages, hero photo, admin top bar, Reports and Settings.
(() => {
  const S = window.SAMPLE || { news: [], notifications: [], seasons: [], settings: {} }, E = escapeHtml,
    tag = (x) => (x.sample ? ' <span class="mk-tag">Sample</span>' : ""),
    day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    // Articles come from the database (admin News screen); the sample articles show only while it is empty
    NEWS = () => (leagueData.news?.length ? [...leagueData.news].map((n) => ({ ...n, date: n.published })) : S.news).sort((a, b) => String(b.date).localeCompare(String(a.date))),
    newsCard = (n) => `<a class="mk-article" href="#news/${n.id}">${n.image ? `<img src="${E(n.image)}" alt="">` : `<i class="fa-solid ${n.icon || "fa-newspaper"}"></i>`}<div><h4>${E(n.title)}${tag(n)}</h4><p>${E(n.summary || "")}</p><small>${day(String(n.date).slice(0, 10))}</small></div></a>`;
  // --- public pages ---
  const home = views.home;
  views.home = () => home()
    .replace(/<img src="img\/league\.png"[^>]*>/, '<div class="mk-art"><img class="mk-logo-hero" src="img/league.png" alt="5-A-Side League crown lion logo"></div>')
    .replace(/<section class="mk-card"><h3><i class="fa-regular fa-newspaper"><\/i> Latest Result[\s\S]*?<\/section>/,
      `<section class="mk-card"><h3><i class="fa-regular fa-newspaper"></i> Latest News</h3>${NEWS().slice(0, 1).map(newsCard).join("") || "<p>No news yet.</p>"}<a class="mk-more" href="#news">View All →</a></section>`);
  views.teams = () => box("Teams", leagueData.teams.length ? `<div class="mk-teams">${leagueData.teams.map((t) => `<a class="mk-team" href="#team/${t.id}">${shield(t.id)}<b>${E(t.name)}</b></a>`).join("")}</div>` : "");
  const shield = (id) => crest(id) || '<i class="fa-solid fa-shield-halved"></i>';
  views.news = (id) => {
    const n = NEWS().find((x) => x.id == id);
    return n ? `<section class="mk-card"><a class="mk-more" href="#news">← All news</a><h1>${E(n.title)}${tag(n)}</h1><small>${day(String(n.date).slice(0, 10))}</small>${n.image ? `<img class="mk-hero-img" src="${E(n.image)}" alt="">` : ""}<p>${E(n.body || n.summary || "").replace(/\n/g, "<br>")}</p></section>`
      : `<section class="mk-card"><h3>Latest News</h3>${NEWS().map(newsCard).join("") || "<p>No news yet.</p>"}</section>`;
  };
  // --- admin: extra menu entries ---
  MENU.push(["news", "fa-newspaper", "News"], ["reports", "fa-chart-line", "Reports"], ["settings", "fa-gear", "Settings"]);
  const csv = (name, rows) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
    a.download = name + ".csv"; a.click();
  };
  const REPORTS = {
    standings: ["Standings", "fa-ranking-star", () => [["Pos", "Team", "P", "W", "D", "L", "GF", "GA", "Pts"], ...standings(leagueTeams().map((t) => t.id), leagueData.fixtures).map((s, i) => [i + 1, nameOf(s.id), s.P, s.W, s.D, s.L, s.F, s.A, s.Pts])]],
    fixtures: ["Fixtures and results", "fa-calendar-days", () => [["Gameweek", "Kick-off", "Home", "Away", "Home goals", "Away goals"], ...leagueData.fixtures.map((f) => [f.gameweek, f.kickoff, nameOf(f.home_id), nameOf(f.away_id), f.home_score, f.away_score])]],
    scorers: ["Top scorers", "fa-bullseye", () => [["Player", "Team", "Goals"], ...leagueData.players.map((p) => [p.name, nameOf(p.team_id), leagueData.match_stats.filter((s) => s.player_id === p.id).reduce((a, s) => a + s.goals, 0)]).sort((a, b) => b[2] - a[2])]],
    finance: ["Finance summary", "fa-coins", () => [["Team", "Due", "Paid", "Status"], ...T("finance").map((r) => [nameOf(r.team_id), r.registration_amount, r.amount_paid, r.payment_status])]],
  };
  FORMS.news = {
    noun: "article", add: "Add article", edit: "Edit article", intro: "News articles appear on the home page and the News page of the website.",
    defaults: { published: new Date().toLocaleDateString("en-CA") },
    sections: [{ title: "Article", fields: [
      { k: "title", label: "Headline", req: true, span: 2, ph: "e.g. Kadoma United Crowned Champions!" },
      { k: "published", label: "Date", type: "date", req: true },
      { k: "summary", label: "Short summary", type: "textarea", span: 2, ph: "One or two sentences shown on the cards" },
      { k: "body", label: "Full article", type: "textarea", span: 2, ph: "The full story" },
      { k: "image", label: "Photo (optional)", type: "image", span: 2 } ] }],
  };
  VIEWS.news = () => {
    const list = [...T("news")].sort((a, b) => String(b.published).localeCompare(String(a.published)));
    return toolbar(`<p class="ad-welcome">Write the stories shown on the public News page.</p>`, addButton("Add article")) +
      (list.length ? `<div class="ad-grid">${list.map((n) => `<article class="ad-card"><div class="ad-card-top">${n.image ? `<img class="mk-thumb" src="${E(n.image)}" alt="">` : ""}<div><h3>${E(n.title)}</h3><p>${E(n.summary || "")}</p></div></div><div class="ad-card-foot"><span>${day(String(n.published).slice(0, 10))}</span>${actions(n.id)}</div></article>`).join("")}</div>`
        : `<div class="ad-note"><i class="fa-solid fa-circle-info"></i><div><b>No articles yet.</b> The website is showing sample articles. Add your first article and they will be replaced.</div></div>${empty("fa-newspaper", "No news yet", "", addButton("Add article"))}`);
  };
  VIEWS.reports = () => `<div class="mk-grid">${Object.entries(REPORTS).map(([k, [n, ic]]) => `<section class="mk-card"><h3><i class="fa-solid ${ic}"></i> ${n}</h3><p>Download the current ${n.toLowerCase()} as a spreadsheet (CSV).</p><button class="mk-btn sm" data-mk-csv="${k}"><i class="fa-solid fa-download"></i> Download</button></section>`).join("")}</div>`;
  const cfg = () => ({ ...S.settings, ...JSON.parse(localStorage.getItem("mk-settings") || "{}") });
  VIEWS.settings = () => {
    const c = cfg(), f = (k, l) => `<label>${l}<input name="${k}" value="${E(c[k] || "")}"></label>`;
    return `<section class="mk-card"><h3>League settings <span class="mk-tag">Sample values</span></h3><form class="mk-form" data-mk-settings>${f("name", "League name")}${f("email", "Contact email")}${f("phone", "Contact phone")}${f("venue", "Main venue")}${f("currency", "Currency")}<button class="mk-btn" type="submit">Save settings</button></form></section>`;
  };
  // --- admin top bar ---
  const bar = () => `<div class="mk-bar"><button class="mk-icon" data-mk="menu" aria-label="Toggle menu"><i class="fa-solid fa-bars"></i></button>
    <div class="mk-search"><i class="fa-solid fa-magnifying-glass"></i><input placeholder="Search teams, players…" aria-label="Search"><div class="mk-found"></div></div>
    <div class="mk-pop"><button class="mk-icon" data-mk="bell" aria-label="Notifications"><i class="fa-regular fa-bell"></i>${S.notifications.length ? `<em>${S.notifications.length}</em>` : ""}</button>
      <div class="mk-drop" data-drop="bell"><h4>Notifications <span class="mk-tag">Sample</span></h4>${S.notifications.map((n) => `<p><i class="fa-solid ${n.icon}"></i><span>${E(n.text)}<small>${E(n.time)}</small></span></p>`).join("") || "<p>Nothing new.</p>"}</div></div>
    <select class="mk-season" aria-label="Season">${S.seasons.map((s) => `<option>${E(s)}</option>`).join("")}</select>
    <div class="mk-pop"><button class="mk-user" data-mk="user"><b>A</b>Admin <i class="fa-solid fa-chevron-down"></i></button>
      <div class="mk-drop" data-drop="user"><a href="#home">View public website</a><button data-act="out">Log out</button></div></div></div>`;
  const orig = admin;
  admin = function () {
    const r = orig.apply(this, arguments), p = document.querySelector(".panel");
    if (p && !p.querySelector(".mk-bar")) p.insertAdjacentHTML("afterbegin", bar());
    return r;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mk]"), c = e.target.closest("[data-mk-csv]");
    document.querySelectorAll(".mk-drop.open").forEach((d) => d.dataset.drop !== b?.dataset.mk && d.classList.remove("open"));
    if (c) { const [, , rows] = REPORTS[c.dataset.mkCsv]; csv(c.dataset.mkCsv, rows()); }
    if (!b) return;
    if (b.dataset.mk === "menu") document.querySelector(".shell")?.classList.toggle("collapsed");
    else b.parentElement.querySelector(".mk-drop")?.classList.toggle("open");
  });
  document.addEventListener("input", (e) => {
    if (!e.target.closest(".mk-search")) return;
    const q = e.target.value.trim().toLowerCase(), box = e.target.parentElement.querySelector(".mk-found");
    const hits = q ? [...T("teams").map((t) => ["teams", "fa-shield-halved", t.name]), ...T("players").map((p) => ["players", "fa-user", p.name])].filter((h) => h[2].toLowerCase().includes(q)).slice(0, 6) : [];
    box.innerHTML = hits.map((h) => `<button data-act="go" data-to="${h[0]}"><i class="fa-solid ${h[1]}"></i>${E(h[2])}</button>`).join("") || (q ? "<p>No matches</p>" : "");
  });
  document.addEventListener("submit", (e) => {
    if (!e.target.matches("[data-mk-settings]")) return;
    e.preventDefault();
    localStorage.setItem("mk-settings", JSON.stringify(Object.fromEntries(new FormData(e.target))));
    toast("Settings saved");
  });
  const sponsors = () => {
    const box = document.getElementById("mk-sponsors"), list = leagueData?.sponsors?.length ? leagueData.sponsors : S.sponsors || [];
    if (!box) return;
    box.hidden = location.hash === "#login" || !list.length;
    box.innerHTML = box.hidden ? "" : `<h3>Our Sponsors</h3><div class="mk-spons">${list.map((s) => `<figure>${s.logo ? `<img src="${E(s.logo)}" alt="${E(s.name)}">` : `<b>${E(s.name)}</b>`}<figcaption>${E(s.role || "")}${tag(s)}</figcaption></figure>`).join("")}</div>`;
  };
  // Smooth page changes: fade the old page out, swap, fade the new page in
  const baseRender = render, still = matchMedia("(prefers-reduced-motion: reduce)");
  let last = null, timer;
  render = function () {
    const h = location.hash, app = document.getElementById("app"), jump = (fn) => { const r = document.documentElement; r.style.scrollBehavior = "auto"; fn(); r.style.scrollBehavior = ""; };
    clearTimeout(timer);
    if (last === null || h === last || h === "#login" || still.matches) { last = h; return jump(() => { baseRender(); sponsors(); }); }
    last = h; app.classList.add("mk-out");
    timer = setTimeout(() => { jump(() => { baseRender(); sponsors(); }); app.classList.remove("mk-out"); app.classList.remove("mk-in"); void app.offsetWidth; app.classList.add("mk-in"); }, 160);
  };
  if (leagueData) render();
  else document.addEventListener("DOMContentLoaded", () => setTimeout(sponsors, 0));
})();
