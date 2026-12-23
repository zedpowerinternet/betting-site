const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('odds.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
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
  )
`);

module.exports = db;
