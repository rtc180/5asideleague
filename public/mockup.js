// Mockup layer: redraws the public home page and the admin dashboard in the new design.
(() => {
  const E = escapeHtml, tn = (id) => E(findById("teams", id).name || ""),
    shield = (id) => crest(id) || '<i class="fa-solid fa-shield-halved"></i>',
    when = (s) => new Date(s.replace(" ", "T")).toLocaleString("en-GB", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    table5 = () => standings(leagueTeams().map((t) => t.id), leagueData.fixtures).slice(0, 5),
    scorers = () => leagueData.players.filter((p) => inLeague(p.team_id))
      .map((p) => ({ p, g: leagueData.match_stats.filter((s) => s.player_id === p.id).reduce((a, s) => a + s.goals, 0) }))
      .sort((a, b) => b.g - a.g || a.p.name.localeCompare(b.p.name)).slice(0, 5);
  views.home = () => {
    const up = upcoming().slice(0, 3), last = results()[0], rows = table5();
    return `<section class="mk-hero"><div><h1>5-A-SIDE<br>FOOTBALL LEAGUE</h1><h2>Play. Compete. Win.</h2>
      <p>The ultimate 5-a-side league for football lovers.</p><a class="mk-btn" href="#fixtures">Explore League <i class="fa-solid fa-arrow-right"></i></a></div>
      <img src="img/league.png" alt="5-A-Side League crown lion logo"></section>
    <section class="mk-card"><h3><i class="fa-solid fa-trophy"></i> Upcoming Matches</h3><div class="mk-matches">${
      up.length ? up.map((m) => `<div class="mk-match"><span class="mk-pill">${when(m.kickoff)}</span>
        <div class="mk-vs"><div>${shield(m.home_id)}<b>${tn(m.home_id)}</b></div><em>VS</em><div>${shield(m.away_id)}<b>${tn(m.away_id)}</b></div></div>
        <a class="mk-btn sm" href="#fixtures">Preview</a></div>`).join("") : "<p>No upcoming matches scheduled.</p>"}</div></section>
    <div class="mk-two"><section class="mk-card"><h3><i class="fa-solid fa-chart-simple"></i> League Table</h3>${
      rows.length ? `<table class="mk-table"><tr><th>#</th><th class="l">Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>${rows.map((s, i) =>
        `<tr><td>${i + 1}</td><td class="l">${shield(s.id)} ${teamLink(s.id)}</td><td>${s.P}</td><td>${s.W}</td><td>${s.D}</td><td>${s.L}</td><td>${s.F - s.A > 0 ? "+" : ""}${s.F - s.A}</td><td><b>${s.Pts}</b></td></tr>`).join("")}</table>` : "<p>No teams yet.</p>"}
      <a class="mk-more" href="#standings">View Full Table →</a></section>
    <section class="mk-card"><h3><i class="fa-regular fa-newspaper"></i> Latest Result</h3>${
      last ? `<div class="mk-news"><i class="fa-solid fa-trophy"></i><div><h4>${tn(last.home_id)} ${last.home_score} - ${last.away_score} ${tn(last.away_id)}</h4><small>Gameweek ${last.gameweek} · ${when(last.kickoff)}</small></div></div>` : "<p>No results yet.</p>"}
      <a class="mk-more" href="#fixtures">View All →</a></section></div>
    <section class="mk-cta"><div><b>Be Part of the 5-A-Side Revolution</b><span>Join the league today and showcase your skills.</span></div><a class="mk-btn" href="#login">Register Now <i class="fa-solid fa-arrow-right"></i></a></section>`;
  };
  VIEWS.overview = () => {
    const F = leagueData.fixtures, R = results(), P = R.length, gws = [...new Set(F.map((f) => f.gameweek))].sort((a, b) => a - b).slice(-5),
      goals = gws.map((g) => R.filter((m) => m.gameweek == g).reduce((a, m) => a + m.home_score + m.away_score, 0)),
      games = gws.map((g) => F.filter((m) => m.gameweek == g).length), max = Math.max(1, ...goals, ...games),
      line = (a) => a.map((v, i) => `${30 + i * (260 / Math.max(1, a.length - 1))},${100 - (v / max) * 85}`).join(" "),
      pct = F.length ? Math.round((P / F.length) * 100) : 0,
      k = (to, ic, n, t, on) => `<button class="mk-kpi ${on ? "on" : ""}" data-act="go" data-to="${to}"><i class="fa-solid ${ic}"></i><b>${n}</b><span>${t}</span></button>`,
      qa = (to, ic, t) => `<button data-act="go" data-to="${to}"><i class="fa-solid ${ic}"></i>${t}</button>`;
    return `<div class="mk-kpis">${k("teams", "fa-trophy", T("teams").length, "Teams", 1)}${k("players", "fa-users", T("players").length, "Players")}${k("fixtures", "fa-calendar-days", F.length, "Fixtures", 1)}${k("tournaments", "fa-futbol", T("tournaments").length, "Tournaments")}</div>
    <div class="mk-grid"><section class="mk-card"><h3>League Performance</h3><svg viewBox="0 0 300 120" class="mk-chart"><polyline points="${line(games)}" /><polyline class="b" points="${line(goals)}" />${gws.map((g, i) => `<text x="${30 + i * (260 / Math.max(1, gws.length - 1))}" y="117">GW${g}</text>`).join("")}</svg><small class="mk-legend"><i></i>Matches <i class="b"></i>Goals</small></section>
    <section class="mk-card"><h3>Top Scorers</h3><ol class="mk-list">${scorers().map((s, i) => `<li><i>${i + 1}</i><span>${E(s.p.name)}</span><b>${s.g}</b></li>`).join("") || "<li>No goals yet</li>"}</ol></section>
    <section class="mk-card"><h3>Recent Fixtures</h3><ul class="mk-list">${R.slice(0, 3).map((m) => `<li><span>${tn(m.home_id)}</span><b>${m.home_score} - ${m.away_score}</b><span>${tn(m.away_id)}</span></li>`).join("") || "<li>No results yet</li>"}</ul></section>
    <section class="mk-card"><h3>League Status</h3><div class="mk-status"><div class="mk-donut" style="--p:${pct}"><b>${pct}%</b></div><ul><li>Played <b>${P}</b></li><li>Pending <b>${F.length - P}</b></li></ul></div></section></div>
    <section class="mk-card"><h3>Quick Actions</h3><div class="mk-qa">${qa("teams", "fa-people-group", "Add Team")}${qa("players", "fa-user-plus", "Add Player")}${qa("fixtures", "fa-calendar-plus", "Create Fixture")}${qa("match_stats", "fa-trophy", "Record Result")}${qa("users", "fa-user-gear", "Manage Users")}</div></section>`;
  };
  const d = document.querySelector(".mk-date");
  if (d) d.textContent = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  if (leagueData) render();
})();
