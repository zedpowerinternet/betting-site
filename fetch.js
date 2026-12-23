const axios = require('axios');
const cron = require('node-cron');
const db = require('./db');

const API_KEY = process.env.SPORTDB_API_KEY;

async function fetchFixtures() {
  if (!API_KEY) {
    console.error('SPORTDB_API_KEY not set');
    return;
  }
  try {
    const { data } = await axios.get('https://sportdb.io/v1/football/fixtures', {
      params: { league: 17, next: 10 },
      headers: { 'X-API-Key': API_KEY }
    });

    const rows = data.response || [];
    const upsert = db.prepare(`
      INSERT INTO matches (
        id, league_id, league_name, home_team, away_team,
        kickoff, status, goals_home, goals_away, raw_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        goals_home = excluded.goals_home,
        goals_away = excluded.goals_away,
        raw_json = excluded.raw_json,
        updated_at = excluded.updated_at
    `);

    let saved = 0;
    for (const item of rows) {
      const f = item.fixture || {};
      const l = item.league || {};
      const t = item.teams || {};
      const g = item.goals || {};

      const id = String(f.id || `${l.id}-${t.home?.id}-${t.away?.id}-${f.date}`);
      upsert.run(
        id,
        String(l.id ?? ''),
        l.name ?? '',
        t.home?.name ?? '',
        t.away?.name ?? '',
        f.date ?? '',
        f.status?.short ?? f.status?.long ?? '',
        g.home ?? null,
        g.away ?? null,
        JSON.stringify(item),
        new Date().toISOString()
      );
      saved++;
    }
    console.log(`[fetch] saved ${saved} matches at ${new Date().toISOString()}`);
  } catch (err) {
    console.error('[fetch] error:', err.response?.data || err.message);
  }
}

fetchFixtures();
cron.schedule('0 */2 * * *', fetchFixtures);

module.exports = { fetchFixtures };
