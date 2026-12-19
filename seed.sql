-- Sample tournament with full results, so you can see how it looks on the site.
-- Run:  psql "$DATABASE_URL" -f seed.sql      (run schema.sql first)
-- Safe to run again: it replaces the sample tournament each time.
-- To remove it later:  DELETE FROM tournaments WHERE name = 'Kadoma Golf Club Cup 2026';

INSERT INTO teams(name) VALUES
  ('Kadoma Lions'),('Eagles FC'),('Rovers United'),('Sable Stars'),
  ('Golden Boots'),('Thunder FC'),('Blue Wolves'),('Vikings FC')
ON CONFLICT (name) DO NOTHING;

DO $$
DECLARE
  tid INT;
  t   RECORD;
  tm  INT[];
BEGIN
  DELETE FROM tournaments WHERE name = 'Kadoma Golf Club Cup 2026';

  INSERT INTO tournaments(name, event_date, venue, team_count, details)
  VALUES ('Kadoma Golf Club Cup 2026', '2026-11-28', 'Kadoma Golf Club', 8,
          'Eight teams, two groups of four. Top two in each group go through to the semi-finals.')
  RETURNING id INTO tid;

  -- Groups
  INSERT INTO tournament_teams(tournament_id, team_id, group_name)
  SELECT tid, id, CASE WHEN name IN ('Kadoma Lions','Eagles FC','Rovers United','Sable Stars') THEN 'A' ELSE 'B' END
  FROM teams
  WHERE name IN ('Kadoma Lions','Eagles FC','Rovers United','Sable Stars',
                 'Golden Boots','Thunder FC','Blue Wolves','Vikings FC');

  -- Matches: stage, home, away, home score, away score, home pens, away pens
  FOR t IN
    SELECT * FROM (VALUES
      ('Group','Kadoma Lions','Eagles FC',3,1,NULL::INT,NULL::INT),
      ('Group','Rovers United','Sable Stars',2,2,NULL,NULL),
      ('Group','Kadoma Lions','Rovers United',1,0,NULL,NULL),
      ('Group','Eagles FC','Sable Stars',2,0,NULL,NULL),
      ('Group','Kadoma Lions','Sable Stars',2,2,NULL,NULL),
      ('Group','Eagles FC','Rovers United',1,1,NULL,NULL),
      ('Group','Golden Boots','Thunder FC',2,0,NULL,NULL),
      ('Group','Blue Wolves','Vikings FC',1,3,NULL,NULL),
      ('Group','Golden Boots','Blue Wolves',1,1,NULL,NULL),
      ('Group','Thunder FC','Vikings FC',3,2,NULL,NULL),
      ('Group','Golden Boots','Vikings FC',0,2,NULL,NULL),
      ('Group','Thunder FC','Blue Wolves',2,2,NULL,NULL),
      ('Semi-final','Kadoma Lions','Golden Boots',2,1,NULL,NULL),
      ('Semi-final','Vikings FC','Eagles FC',1,1,4,3),
      ('Third place','Golden Boots','Eagles FC',3,2,NULL,NULL),
      ('Final','Kadoma Lions','Vikings FC',2,2,3,4)
    ) AS v(stage, home, away, hs, a_s, hp, ap)
  LOOP
    INSERT INTO tournament_matches(tournament_id, stage, home_id, away_id, home_score, away_score, home_pens, away_pens)
    VALUES (tid, t.stage,
            (SELECT id FROM teams WHERE name = t.home),
            (SELECT id FROM teams WHERE name = t.away),
            t.hs, t.a_s, t.hp, t.ap);
  END LOOP;
END $$;
