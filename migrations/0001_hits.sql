-- Already applied to the live database (tanner-portfolio-stats).
CREATE TABLE IF NOT EXISTS hits (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, day TEXT NOT NULL, page TEXT NOT NULL, ref TEXT, country TEXT, device TEXT, visitor TEXT);
CREATE INDEX IF NOT EXISTS hits_day ON hits(day);
