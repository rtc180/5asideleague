-- Master directory: every team known to the system.
-- Being in this table does NOT put a team in the league, a tournament or friendlies.
CREATE TABLE IF NOT EXISTS teams(
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  logo TEXT
);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS manager TEXT;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS notes TEXT;
-- Which directory teams are entered in the league or in pre-season/friendly games.
-- (Tournament entries live in tournament_teams, one list per tournament.)
CREATE TABLE IF NOT EXISTS team_entries(
  id SERIAL PRIMARY KEY,
  team_id INT NOT NULL REFERENCES teams ON DELETE CASCADE,
  competition TEXT NOT NULL CHECK(competition IN('league','friendlies')),
  UNIQUE(team_id,competition)
);
-- Squad members
CREATE TABLE IF NOT EXISTS players(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  team_id INT NOT NULL REFERENCES teams ON DELETE CASCADE,
  position TEXT DEFAULT 'Outfield'
);
-- League matches; scores stay empty until played
CREATE TABLE IF NOT EXISTS fixtures(
  id SERIAL PRIMARY KEY,
  gameweek INT NOT NULL,
  kickoff TIMESTAMP NOT NULL,
  
  home_id INT NOT NULL REFERENCES teams,
  away_id INT NOT NULL REFERENCES teams,
  home_score INT CHECK(home_score>=0),
  away_score INT CHECK(away_score>=0),
  
  CHECK(home_id<>away_id)
);
-- Goals and clean sheets per player per match (totals are added up on screen)
CREATE TABLE IF NOT EXISTS match_stats(
  id SERIAL PRIMARY KEY,
  fixture_id INT NOT NULL REFERENCES fixtures ON DELETE CASCADE,
  
  player_id INT NOT NULL REFERENCES players ON DELETE CASCADE,
  goals INT NOT NULL DEFAULT 0,
  clean_sheet INT NOT NULL DEFAULT 0 CHECK(clean_sheet IN(0,1)),
  UNIQUE(fixture_id,player_id)
);
-- Cup events
CREATE TABLE IF NOT EXISTS tournaments(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  event_date DATE NOT NULL,
  venue TEXT,
  team_count INT NOT NULL DEFAULT 8,
  details TEXT,
  poster TEXT
);
-- Which teams are in which group
CREATE TABLE IF NOT EXISTS tournament_teams(
  id SERIAL PRIMARY KEY,
  tournament_id INT NOT NULL REFERENCES tournaments ON DELETE CASCADE,
  
  team_id INT NOT NULL REFERENCES teams,
  group_name TEXT NOT NULL DEFAULT 'A',
  UNIQUE(tournament_id,team_id)
);
-- Group and knockout games
CREATE TABLE IF NOT EXISTS tournament_matches(
  id SERIAL PRIMARY KEY,
  tournament_id INT NOT NULL REFERENCES tournaments ON DELETE CASCADE,
  
  stage TEXT NOT NULL,
  home_id INT NOT NULL REFERENCES teams,
  away_id INT NOT NULL REFERENCES teams,
  home_score INT,
  away_score INT,
  home_pens INT,
  away_pens INT
);
-- Pre-season games and friendlies (never counted in the league table)
CREATE TABLE IF NOT EXISTS friendlies(
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'Friendly',
  kickoff TIMESTAMP NOT NULL,
  venue TEXT,
  home_id INT NOT NULL REFERENCES teams,
  away_id INT NOT NULL REFERENCES teams,
  home_score INT CHECK(home_score>=0),
  away_score INT CHECK(away_score>=0),
  notes TEXT,
  CHECK(home_id<>away_id)
);
-- Club registrations and finance records
CREATE TABLE IF NOT EXISTS finance(
  id SERIAL PRIMARY KEY,
  team_id INT NOT NULL REFERENCES teams ON DELETE CASCADE,
  registration_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'Pending',
  payment_date DATE,
  reference TEXT,
  notes TEXT
);
-- A fee can be for the league, a tournament or friendlies
ALTER TABLE finance ADD COLUMN IF NOT EXISTS entry_type TEXT NOT NULL DEFAULT 'League';
ALTER TABLE finance ADD COLUMN IF NOT EXISTS tournament_id INT REFERENCES tournaments ON DELETE SET NULL;
-- Dashboard users
CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Admin'
);
-- Sponsors and affiliates
CREATE TABLE IF NOT EXISTS sponsors(
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  role TEXT,
  logo TEXT
);
INSERT INTO sponsors(name,role,logo) VALUES('Kadoma Golf Club','Official Venue Sponsor','img/kadoma.png'),
 ('RTC','Official Developer','img/rtc.png') ON CONFLICT DO NOTHING;

-- One-time migration for databases created before league entries existed.
-- Until now every team was treated as a league team, so we keep that for teams that
-- play league fixtures, or that are not in any tournament. Tournament-only teams
-- (for example the sample cup teams) are NOT added to the league.
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM meta WHERE key='entries_migrated') THEN
    INSERT INTO team_entries(team_id,competition)
    SELECT t.id,'league' FROM teams t
    WHERE EXISTS (SELECT 1 FROM fixtures f WHERE f.home_id=t.id OR f.away_id=t.id)
       OR NOT EXISTS (SELECT 1 FROM tournament_teams tt WHERE tt.team_id=t.id)
    ON CONFLICT DO NOTHING;
    INSERT INTO meta(key,value) VALUES('entries_migrated','1');
  END IF;
END $$;

-- Website news articles, managed from the admin News screen
CREATE TABLE IF NOT EXISTS news(
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT,
  body TEXT,
  image TEXT,
  published DATE NOT NULL DEFAULT CURRENT_DATE
);
