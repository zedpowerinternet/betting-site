const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('odds.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    sport TEXT DEFAULT 'football',
    league_id TEXT,
    league_name TEXT,
    home_team TEXT,
    away_team TEXT,
    kickoff TEXT,
    status TEXT,
    goals_home INTEGER,
    goals_away INTEGER,
    raw_json TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS odds (
    fixture_id TEXT,
    market TEXT,
    home_odd REAL,
    draw_odd REAL,
    away_odd REAL,
    raw_json TEXT,
    updated_at TEXT,
    PRIMARY KEY (fixture_id, market)
  );
`);

module.exports = db;
