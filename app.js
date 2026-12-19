// Public website pages
let leagueData;
// Where every page is drawn
const pageContainer = document.getElementById("app");
// Stops typed text being run as HTML
const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Look up one record by its id
const findById = (t, id) => leagueData[t].find((x) => x.id == id) || {};
// Teams entered in a competition ("league" or "friendlies"), taken from the master team directory
const teamsIn = (competition) =>
  (leagueData.team_entries || [])
    .filter((e) => e.competition === competition)
    .map((e) => e.team_id);
const leagueTeams = () => {
  const ids = new Set(teamsIn("league"));
  return leagueData.teams.filter((t) => ids.has(t.id));
};
const inLeague = (teamId) => teamsIn("league").includes(teamId);
// Team logo and name, linked to the team page
const team = (id) => {
  const t = findById("teams", id);
  return (
    (t.logo ? `<img src="${escapeHtml(t.logo)}" alt="">` : "") +
    (t.id ? `<a href="#team/${t.id}">${escapeHtml(t.name)}</a>` : "")
  );
};
const formatDateTime = (s) =>
  s
    ? new Date(s.replace(" ", "T")).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
// A match is played once both scores exist
const played = (m) => m.home_score != null && m.away_score != null;
// A titled panel
const box = (h, b) =>
  `<section><h2>${h}</h2>${b || "<p>Nothing to show yet.</p>"}</section>`;
// Builds a table from headings and rows
const table = (head, rows) =>
  rows.length
    ? `<table><tr>${head.map((h, i) => `<th class="${i == 1 ? "l" : ""}">${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i == 1 ? "l" : ""}">${c}</td>`).join("")}</tr>`).join("")}</table>`
    : "";
// League table: 3 points a win, 1 a draw; ties by goal difference, goals, name
function standings(ids, matches) {
  const S = {};
  ids.forEach(
    (id) =>
      (S[id] = { id, P: 0, W: 0, D: 0, L: 0, F: 0, A: 0, Pts: 0, form: [] }),
  );
  matches.filter(played).forEach((m) =>
    [
      [m.home_id, m.home_score, m.away_score],
      [m.away_id, m.away_score, m.home_score],
    ].forEach(([id, f, a]) => {
      const s = S[id];
      if (!s) return;
      const r = f > a ? "W" : f < a ? "L" : "D";
      s.P++;
      s[r]++;
      s.F += f;
      s.A += a;
      s.Pts += { W: 3, D: 1, L: 0 }[r];
      s.form.push(r);
    }),
  );
  return Object.values(S).sort(
    (a, b) =>
      b.Pts - a.Pts ||
      b.F - b.A - (a.F - a.A) ||
      b.F - a.F ||
      findById("teams", a.id).name.localeCompare(findById("teams", b.id).name),
  );
}
// League table markup; n limits the number of rows
const league = (n) =>
  '<div class="league">' +
  table(
    ["Pos", "Club", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "Form"],
    standings(
      leagueTeams().map((t) => t.id),
      [...leagueData.fixtures].sort((a, b) =>
        a.kickoff.localeCompare(b.kickoff),
      ),
    )
      .slice(0, n)
      .map((s, i) => [
        i + 1,
        team(s.id),
        s.P,
        s.W,
        s.D,
        s.L,
        s.F,
        s.A,
        s.F - s.A,
        `<b>${s.Pts}</b>`,
        s.form
          .slice(-5)
          .map((r) => `<span class="form ${r}">${r}</span>`)
          .join(""),
      ]),
  ) +
  "</div>";
// One match card
const match = (m, info) =>
  `<div class="match"><div>${team(m.home_id)}</div><div class="${played(m) ? "score" : ""}">${played(m) ? `${m.home_score} - ${m.away_score}` : "v"}</div><div>${team(m.away_id)}</div>${info ? `<small>${info}</small>` : ""}</div>`;
const games = (list) =>
  list.length
    ? `<div class="matches">${list.map((m) => match(m, `Gameweek ${m.gameweek}, ${formatDateTime(m.kickoff)}`)).join("")}</div>`
    : "";
// Friendly and pre-season matches (they never count towards the league table)
const friendlyGames = (list) =>
  list.length
    ? `<div class="matches">${list
        .map((m) =>
          match(
            m,
            `${escapeHtml(m.kind)} &middot; ${formatDateTime(m.kickoff)}${m.venue ? " &middot; " + escapeHtml(m.venue) : ""}`,
          ),
        )
        .join("")}</div>`
    : "";
// Played matches, newest first
const results = () =>
  leagueData.fixtures
    .filter(played)
    .sort((a, b) => b.kickoff.localeCompare(a.kickoff));
// Unplayed matches in the next gameweek
function upcoming() {
  const u = leagueData.fixtures.filter((m) => !played(m));
  const gw = Math.min(...u.map((m) => m.gameweek));
  return u
    .filter((m) => m.gameweek === gw)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}
// Goal or clean sheet totals per player
function stats(key, n, gk) {
  const rows = leagueData.players
    .filter((p) => inLeague(p.team_id))
    .filter((p) => !gk || p.position === "Goalkeeper")
    .map((p) => ({
      p,
      v: leagueData.match_stats
        .filter((s) => s.player_id === p.id)
        .reduce((a, s) => a + s[key], 0),
    }))
    .sort((a, b) => b.v - a.v || a.p.name.localeCompare(b.p.name))
    .slice(0, n);
  return table(
    ["#", "Player", "Team", key === "goals" ? "Goals" : "Clean sheets"],
    rows.map((r, i) => [i + 1, escapeHtml(r.p.name), team(r.p.team_id), r.v]),
  );
}
const today = () => new Date().toLocaleDateString("en-CA");
// Determine whether a tournament is completed from its date and recorded matches.
function tournamentStatus(t) {
  const M = leagueData.tournament_matches.filter(
    (m) => m.tournament_id == t.id,
  );
  const final = M.filter((m) => m.stage === "Final");
  if (
    t.event_date < today() ||
    (final.length && final.every(played)) ||
    (M.length && M.every(played))
  )
    return "Completed";
  return "Scheduled";
}
function tournamentCard(t) {
  const status = tournamentStatus(t);
  return `<article class="tournament-card">
    <div class="tournament-card-head">
      <span class="tournament-trophy"><i class="fa-solid fa-trophy"></i></span>
      <span class="status ${status.toLowerCase()}">
        <i class="fa-solid ${status === "Completed" ? "fa-circle-check" : "fa-calendar-days"}"></i>
        ${status}
      </span>
    </div>
    <h3><a class="tournament-name" href="#tournament/${t.id}">${escapeHtml(t.name)}</a></h3>
    <p><i class="fa-regular fa-calendar"></i> ${escapeHtml(new Date(t.event_date + "T12:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }))}</p>
    <p><i class="fa-solid fa-location-dot"></i> ${escapeHtml(t.venue || "Venue to be announced")}</p>
    <a class="tournament-details" href="#tournament/${t.id}">View Details <i class="fa-solid fa-chevron-right"></i></a>
  </article>`;
}
// Build one tournament page from database groups and stage matches.
function tourney(t) {
  const M = leagueData.tournament_matches.filter(
      (m) => m.tournament_id == t.id,
    ),
    E = leagueData.tournament_teams.filter((e) => e.tournament_id == t.id);
  const groups = [...new Set(E.map((e) => e.group_name))]
    .sort()
    .map((g) => {
      const ids = E.filter((e) => e.group_name === g).map((e) => e.team_id);
      const gm = M.filter(
        (m) =>
          m.stage === "Group" &&
          ids.includes(m.home_id) &&
          ids.includes(m.away_id),
      );
      return (
        `<article class="group-panel">
          <h3><span>Group</span> ${escapeHtml(g)}</h3>` +
        table(
          ["Pos", "Team", "P", "W", "D", "L", "GD", "Pts"],
          standings(ids, gm).map((s, i) => [
            i + 1,
            team(s.id),
            s.P,
            s.W,
            s.D,
            s.L,
            s.F - s.A,
            s.Pts,
          ]),
        ) +
        `<div class="group-matches">${gm.length ? gm.map((m) => match(m)).join("") : '<p class="no-group-matches">No group matches recorded.</p>'}</div>
        </article>`
      );
    })
    .join("");
  const side = (m, s) =>
    `<div>${team(m[s + "_id"])} <b>${m[s + "_score"] ?? ""}</b> ${m[s + "_pens"] != null ? `(${m[s + "_pens"]} pens)` : ""}</div>`;
  const stages = [
    "Round of 16",
    "Quarter-final",
    "Semi-final",
    "Third place",
    "Final",
  ];
  const stageMatches = stages
    .map((stage) => ({ stage, matches: M.filter((m) => m.stage === stage) }))
    .filter((round) => round.matches.length);
  const ko = stageMatches
    .map(({ stage, matches }) => {
      const label = stage === "Third place" ? "3RD & 4TH" : stage.toUpperCase();
      return `<div class="bracket-round bracket-${stage.toLowerCase().replace(/[^a-z]+/g, "-")}">
        <h3>${escapeHtml(label)}</h3>
        ${matches
          .map((m) => {
            const penaltiesDecided = m.home_pens != null && m.away_pens != null;
            const homeWon =
              played(m) &&
              (m.home_score > m.away_score ||
                (m.home_score === m.away_score &&
                  penaltiesDecided &&
                  m.home_pens > m.away_pens));
            const awayWon =
              played(m) &&
              (m.away_score > m.home_score ||
                (m.home_score === m.away_score &&
                  penaltiesDecided &&
                  m.away_pens > m.home_pens));
            return `<div class="tie">
            <div class="${homeWon ? "winner" : ""}">${side(m, "home")}</div>
            <div class="${awayWon ? "winner" : ""}">${side(m, "away")}</div>
          </div>`;
          })
          .join("")}
      </div>`;
    })
    .join("");
  const status = tournamentStatus(t);
  return `<section class="tournament-detail">
    <header class="tournament-detail-head">
      <div>
        <i class="fa-solid fa-trophy"></i>
        <h1>${escapeHtml(t.name)}</h1>
        <p><i class="fa-regular fa-calendar"></i> ${escapeHtml(t.event_date)} &nbsp;
        <i class="fa-solid fa-location-dot"></i> ${escapeHtml(t.venue || "Venue to be announced")}</p>
      </div>
      <a class="tournament-close" href="#tournaments" aria-label="Back to tournaments"><i class="fa-solid fa-xmark"></i></a>
    </header>
    ${status === "Completed" ? '<h2><i class="fa-solid fa-list"></i> OFFICIAL RESULTS</h2>' : '<h2><i class="fa-solid fa-calendar-days"></i> TOURNAMENT DETAILS</h2>'}
    ${t.poster ? `<img class="poster" src="${escapeHtml(t.poster)}" alt="Tournament poster">` : ""}
    ${t.details ? `<p class="tournament-details-copy">${escapeHtml(t.details)}</p>` : ""}
    ${groups ? `<h3 class="section-heading"><i class="fa-solid fa-table-columns"></i> GROUP STAGE</h3><div class="tournament-groups">${groups}</div>` : ""}
    ${ko ? `<h3 class="section-heading"><i class="fa-solid fa-diagram-project"></i> KNOCKOUTS</h3><div class="bracket tournament-bracket">${ko}</div>` : "<p>No match results have been added yet.</p>"}
  </section>`;
}
// Home page panels
const crest = (id) => {
  const t = findById("teams", id);
  return t.logo ? `<img src="${escapeHtml(t.logo)}" alt="">` : "";
};
const teamLink = (id) => {
  const t = findById("teams", id);
  return t.id ? `<a href="#team/${t.id}">${escapeHtml(t.name)}</a>` : "";
};
const panel = (title, body, page, link) =>
  `<section class="panel-box"><h2>${title}</h2>${body}<a class="more" href="#${page}">${link} &#9656;</a></section>`;

// Short standings: position, club, points, games played
function miniStandings() {
  const rows = standings(
    leagueTeams().map((t) => t.id),
    leagueData.fixtures,
  ).slice(0, 10);
  return rows.length
    ? `<table class="mini"><tr><th>P.</th><th></th><th class="l">Club</th><th>Pts</th><th>Pld</th></tr>${rows.map((s, i) => `<tr><td>${i + 1}</td><td>${crest(s.id)}</td><td class="l">${teamLink(s.id)}</td><td class="pts">${s.Pts}</td><td>${s.P}</td></tr>`).join("")}</table>`
    : "<p>No teams have been entered in the league yet.</p>";
}

// Top scorer shown large, followed by the top five
function leaders() {
  const top = leagueData.players
    .filter((p) => inLeague(p.team_id))
    .map((p) => ({
      p,
      goals: leagueData.match_stats
        .filter((s) => s.player_id === p.id)
        .reduce((total, s) => total + s.goals, 0),
    }))
    .sort((a, b) => b.goals - a.goals || a.p.name.localeCompare(b.p.name))
    .slice(0, 5);
  if (!top.length) return "<p>No players yet.</p>";
  const [first] = top;
  return `<div class="leader">
      <div><b class="total">${first.goals}</b><span>Goals</span>
        <em>1&ordm;</em><strong>${escapeHtml(first.p.name)}</strong>
        <small>${crest(first.p.team_id)}${teamLink(first.p.team_id)}</small></div>
      <div class="art">${crest(first.p.team_id)}</div>
    </div>
    <ol class="ranks">${top.map((r, i) => `<li><i>${String(i + 1).padStart(2, "0")}</i>${crest(r.p.team_id)}<span>${escapeHtml(r.p.name)}</span><b>${r.goals}</b></li>`).join("")}</ol>`;
}

// Four match cards: the current gameweek, topped up with recent results
function nextMatches() {
  const next = upcoming();
  const week = (next.length ? next : results())[0]?.gameweek;
  const current = leagueData.fixtures
    .filter((m) => m.gameweek === week)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const list = [...new Set([...current, ...results()])].slice(0, 4);
  const name = (id) => findById("teams", id).name || "";
  const short = (id) => escapeHtml(name(id).slice(0, 3).toUpperCase());
  const tag = (id) => escapeHtml(name(id).replace(/\s+/g, ""));
  return list.length
    ? `<div class="fixture-grid">${list
        .map((m) => {
          const d = new Date(m.kickoff.replace(" ", "T"));
          return `<div class="fixture">
            <div class="when"><span>${d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}</span><span>${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></div>
            <div class="body">
              <div class="result">
                <div class="sides"><span>${short(m.home_id)}</span>${crest(m.home_id)}
                  <b>${played(m) ? `${m.home_score} - ${m.away_score}` : "v"}</b>
                  ${crest(m.away_id)}<span>${short(m.away_id)}</span></div>
                <div class="tag">#${tag(m.home_id)}${tag(m.away_id)}</div>
              </div>
              <div class="actions">
                <a href="#team/${m.home_id}">${icon("players")}${short(m.home_id)} squad</a>
                <a href="#team/${m.away_id}">${icon("players")}${short(m.away_id)} squad</a>
                <a href="#standings">${icon("standings")}Table</a>
              </div>
            </div>
            <a class="cta" href="#fixtures">Gameweek ${m.gameweek} fixtures</a>
          </div>`;
        })
        .join("")}</div>`
    : "<p>No matches scheduled yet.</p>";
}
// Reuse the menu icons
const icon = (v) => document.querySelector(`nav a[href="#${v}"] svg`).outerHTML;
// One function per page
const views = {
  team(id) {
    const t = findById("teams", id);
    if (!t.id)
      return box(
        "Team not found",
        '<a href="#standings">Back to standings</a>',
      );
    const m = leagueData.fixtures
      .filter((f) => f.home_id == id || f.away_id == id)
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
    const fr = leagueData.friendlies
      .filter((f) => f.home_id == id || f.away_id == id)
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
    const cupIds = leagueData.tournament_teams
      .filter((e) => e.team_id == id)
      .map((e) => e.tournament_id);
    const cups = leagueData.tournaments.filter((c) => cupIds.includes(c.id));
    return (
      `<h1>${team(t.id)}</h1>` +
      box(
        "Squad",
        table(
          ["#", "Player", "Position", "Goals"],
          leagueData.players
            .filter((p) => p.team_id == id)
            .map((p, i) => [
              i + 1,
              escapeHtml(p.name),
              escapeHtml(p.position),
              leagueData.match_stats
                .filter((s) => s.player_id === p.id)
                .reduce((a, s) => a + s.goals, 0),
            ]),
        ),
      ) +
      (inLeague(t.id) ? box("League matches", games(m)) : "") +
      (fr.length ? box("Friendlies", friendlyGames(fr)) : "") +
      (cups.length
        ? box(
            "Tournaments",
            `<ul class="team-cups">${cups.map((c) => `<li><a href="#tournament/${c.id}">${escapeHtml(c.name)}</a> <small>${escapeHtml(c.event_date)}</small></li>`).join("")}</ul>`,
          )
        : "")
    );
  },
  home() {
    // Build the club strip from the teams that are actually registered in the league.
    // The same list is used in the homepage totals, so the numbers stay in sync.
    // Repeat the clubs until there are enough logos to fill a wide screen
    const clubs = leagueTeams();
    const copies = Math.ceil(12 / (clubs.length || 1));
    const stripTeams = Array(copies).fill(clubs).flat();

    const teamLogos = stripTeams
      .map(
        (club) => `
      <figure>
        <a href="#team/${club.id}">
          ${club.logo ? `<img src="${escapeHtml(club.logo)}" alt="">` : ""}
          <figcaption>${escapeHtml(club.name)}</figcaption>
        </a>
      </figure>`,
      )
      .join("");

    // Two identical halves make the loop seamless; more logos means a longer loop,
    // so the speed stays the same however many teams there are
    const ticker = clubs.length
      ? `<div class="ticker">
           <div class="track" style="animation-duration: ${stripTeams.length * 3}s">
             <div>${teamLogos}</div>
             <div aria-hidden="true">${teamLogos}</div>
           </div>
         </div>`
      : "";

    const sponsorCards = leagueData.sponsors.map(
      (sponsor) => `<figure>
        ${sponsor.logo ? `<img src="${escapeHtml(sponsor.logo)}" alt="${escapeHtml(sponsor.name)}">` : `<b>${escapeHtml(sponsor.name)}</b>`}
        <figcaption>${escapeHtml(sponsor.role || sponsor.name)}</figcaption>
      </figure>`,
    );
    let sponsors = "";
    for (let i = 0; i < sponsorCards.length; i += 8)
      sponsors += `<div>${sponsorCards.slice(i, i + 8).join("")}</div>`;

    const totalGoals = results().reduce(
      (total, game) => total + game.home_score + game.away_score,
      0,
    );

    // The homepage is split into a branded hero, quick league figures and live data panels.
    // All figures and lists below come from the API response; none are hard-coded.
    return `
      <section class="hero" aria-labelledby="home-title">
        <div class="hero-copy">
          <p class="hero-eyebrow">Play <span>•</span> Compete <span>•</span> Win</p>
          <h1 id="home-title">Five-a-side football.<br><em>One league. One passion.</em></h1>
          <p class="hero-description">
            Follow the teams, track every result and stay close to the action.
            This is where our five-a-side community comes together.
          </p>

          <div class="hero-actions">
            <a class="btn" href="#fixtures">${icon("fixtures")} Explore fixtures</a>
            <a class="btn ghost" href="#standings">${icon("standings")} View standings</a>
          </div>
        </div>

        <div class="hero-art" aria-label="Five-A-Side League crowned lion emblem">
          <div class="hero-orbit hero-orbit-one"></div>
          <div class="hero-orbit hero-orbit-two"></div>
          <img
            class="league-logo"
            src="img/league.png"
            alt="5-A-Side League crowned lion logo"
          >
          <span class="hero-art-caption">Small pitch. Big passion.</span>
        </div>

        <div class="hero-stats" aria-label="League statistics">
          <div class="hero-stat">
            <span class="hero-stat-icon">${icon("players")}</span>
            <span><b>${clubs.length}</b><small>Teams</small></span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-icon">${icon("fixtures")}</span>
            <span><b>${results().length}</b><small>Matches played</small></span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-icon">${icon("standings")}</span>
            <span><b>${totalGoals}</b><small>Goals scored</small></span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-icon">${icon("players")}</span>
            <span><b>${leagueData.players.length}</b><small>Registered players</small></span>
          </div>
        </div>

        ${ticker ? `<div class="hero-team-strip">${ticker}</div>` : ""}
      </section>

      <div class="home">
        ${panel("League standings", miniStandings(), "standings", "See full table")}
        ${panel("Top goal scorers", leaders(), "players", "View all players")}
        ${panel("Upcoming matches", nextMatches(), "fixtures", "All fixtures and results")}
      </div>

      ${sponsors ? `<div class="partners">${sponsors}</div>` : ""}`;
  },
  standings: () => box("Standings", league()),
  fixtures: () => {
    const f = [...leagueData.friendlies];
    const next = f.filter((m) => !played(m)).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
    const done = f.filter(played).sort((a, b) => b.kickoff.localeCompare(a.kickoff));
    return (
      box("Next gameweek", games(upcoming())) +
      box("Previous results", games(results())) +
      (f.length
        ? box("Pre-season and friendlies", friendlyGames([...next, ...done]))
        : "")
    );
  },
  players: () =>
    box("Goals", stats("goals")) +
    box("Goalkeeper clean sheets", stats("clean_sheet", undefined, true)),
  tournaments(id) {
    if (id) {
      const t = findById("tournaments", id);
      return t.id
        ? tourney(t)
        : box(
            "Tournament not found",
            '<a href="#tournaments">Back to tournaments</a>',
          );
    }
    const all = [...leagueData.tournaments].sort((a, b) =>
      b.event_date.localeCompare(a.event_date),
    );
    const scheduled = all.filter((t) => tournamentStatus(t) === "Scheduled");
    const completed = all.filter((t) => tournamentStatus(t) === "Completed");
    return `<div class="tournament-page">
      <h1>Tournament Results</h1>
      ${all.length ? `<div class="tournament-grid">${all.map(tournamentCard).join("")}</div>` : "<p>No tournaments have been added yet.</p>"}
    </div>`;
  },
  tournament(id) {
    const t = findById("tournaments", id);
    return t.id
      ? tourney(t)
      : box(
          "Tournament not found",
          '<a href="#tournaments">Back to tournaments</a>',
        );
  },
};
// Footer lists that come from the database
function fillFooter() {
  const next = leagueData.fixtures
    .filter((m) => !played(m))
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const name = (id) => escapeHtml(findById("teams", id).name);
  document.getElementById("footer-matches").innerHTML = (
    next.length ? next : results()
  )
    .slice(0, 6)
    .map(
      (m) => `<a href="#fixtures">${name(m.home_id)} vs ${name(m.away_id)}</a>`,
    )
    .join("");
  document.getElementById("footer-cups").innerHTML = [...leagueData.tournaments]
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .slice(0, 5)
    .map((t) => `<a href="#tournaments">${escapeHtml(t.name)}</a>`)
    .join("");
}
// Show the page named after # in the address
function render() {
  const [v, id] = (location.hash.slice(1) || "home").split("/");
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("on", a.hash === "#" + v));
  document.body.className =
    v === "tournaments" || v === "tournament" ? "tournaments" : "";
  fillFooter();
  if (v === "login") return admin();
  pageContainer.innerHTML = (views[v] || views.home)(id);

  scrollTo(0, 0);
}
// Fetch the data, then draw the page
async function load() {
  try {
    // use the request started in index.html; fall back to a fresh one if it failed
    const early = window.__dataP && (await window.__dataP);
    leagueData = await (
      early && early.ok
        ? early
        : await fetch(sessionStorage.getItem("t") ? "/api/data?a=1" : "/api/data", {
            headers: sessionStorage.getItem("t")
              ? { "x-token": sessionStorage.getItem("t") }
              : {},
          })
    ).json();
    render();
    // content is ready: remove the splash after a short beat instead of a fixed 2.5 seconds
    setTimeout(() => document.getElementById("league-loader")?.classList.add("done"), 250);
  } catch {
    pageContainer.textContent =
      "Could not load data. Check that the server and database are running.";
  }
}
addEventListener("hashchange", () => leagueData && render());
addEventListener("DOMContentLoaded", () => {
  load();
  // Safety net: never leave the splash up for more than 4 seconds, even if the data is slow.
  window.setTimeout(
    () => document.getElementById("league-loader")?.classList.add("done"),
    4000,
  );
});
