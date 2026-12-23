const axios = require('axios');
const cron = require('node-cron');
const db = require('./db');

const API_KEY = process.env.SPORTDB_API_KEY;
const SPORTS = ['football', 'basketball', 'tennis', 'hockey'];
const BASE = 'https://sportdb.io/v1';

async function fetchFixtures() {
  if (!API_KEY) { console.error('SPORTDB_API_KEY not set'); return; }

  const upsertMatch = db.prepare(`
    INSERT INTO matches (
      id, sport, league_id, league_name, home_team, away_team,
      kickoff, status, goals_home, goals_away, raw_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sport = excluded.sport,
      league_id = excluded.league_id,
      league_name = excluded.league_name,
      home_team = excluded.home_team,
      away_team = excluded.away_team,
      kickoff = excluded.kickoff,
      status = excluded.status,
      goals_home = excluded.goals_home,
      goals_away = excluded.goals_away,
      raw_json = excluded.raw_json,
      updated_at = excluded.updated_at
  `);

  let totalSaved = 0;

  for (const sport of SPORTS) {
    try {
      const { data } = await axios.get(`${BASE}/${sport}/fixtures`, {
        params: { hours: 48, per_page: 100 },
        headers: { 'X-API-Key': API_KEY }
      });
      const rows = data.response || [];
      let saved = 0;
      for (const item of rows) {
        const f = item.fixture || {};
        const l = item.league || {};
        const t = item.teams || {};
        const g = item.goals || {};

        const id = String(f.id || item.id || `${sport}-${l.id}-${t.home?.id}-${t.away?.id}-${f.date}`);
        upsertMatch.run(
          id,
          sport,
          String(l.id ?? ''),
          l.name ?? '',
          t.home?.name ?? '',
          t.away?.name ?? '',
          f.date ?? item.kickoff ?? '',
          f.status?.short ?? f.status?.long ?? '',
          g.home ?? null,
          g.away ?? null,
          JSON.stringify(item),
          new Date().toISOString()
        );
        saved++;
      }
      console.log(`[fetch] ${sport}: saved ${saved}`);
      totalSaved += saved;
    } catch (err) {
      console.error(`[fetch] ${sport} error:`, err.response?.data || err.message);
    }
  }

  // Pull odds sample per sport
  const upsertOdds = db.prepare(`
    INSERT INTO odds (fixture_id, market, home_odd, draw_odd, away_odd, raw_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(fixture_id, market) DO UPDATE SET
      home_odd = excluded.home_odd,
      draw_odd = excluded.draw_odd,
      away_odd = excluded.away_odd,
      raw_json = excluded.raw_json,
      updated_at = excluded.updated_at
  `);

  for (const sport of SPORTS) {
    try {
      const { data } = await axios.get(`${BASE}/${sport}/odds`, {
        params: { hours: 48, per_page: 100 },
        headers: { 'X-API-Key': API_KEY }
      });
      const rows = data.response || [];
      let oddsSaved = 0;
      for (const o of rows) {
        const fid = String(o.fixture_id || o.id || '');
        if (!fid) continue;
        const market = o.market || '1x2';
        const best = o.best || {};
        const homeOdd = best.home?.odd ?? best.home ?? null;
        const drawOdd = best.draw?.odd ?? best.draw ?? null;
        const awayOdd = best.away?.odd ?? best.away ?? null;
        if (homeOdd === null && drawOdd === null && awayOdd === null) continue;
        upsertOdds.run(fid, market, homeOdd, drawOdd, awayOdd, JSON.stringify(o), new Date().toISOString());
        oddsSaved++;
      }
      console.log(`[odds] ${sport}: saved ${oddsSaved}`);
    } catch (err) {
      console.error(`[odds] ${sport} error:`, err.response?.data || err.message);
    }
  }

  console.log(`[fetch] cycle complete: ${totalSaved} fixtures at ${new Date().toISOString()}`);
}

// Run once at startup, then every 4 hours (48 requests/day max)
fetchFixtures();
cron.schedule('0 */4 * * *', fetchFixtures);

module.exports = { fetchFixtures };
