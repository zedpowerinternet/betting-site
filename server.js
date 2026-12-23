const express = require('express');
const path = require('path');
const axios = require('axios');
const db = require('./db');
const { fetchFixtures } = require('./fetch');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTDB_API_KEY;
const BASE = 'https://sportdb.io/v1';

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  const matches = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  const odds = db.prepare('SELECT COUNT(*) as c FROM odds').get().c;
  res.json({ status: 'ok', matches, odds, time: new Date().toISOString() });
});

app.get('/api/matches', (req, res) => {
  const sport = req.query.sport;
  const rows = sport
    ? db.prepare('SELECT * FROM matches WHERE sport = ? ORDER BY kickoff ASC').all(sport)
    : db.prepare('SELECT * FROM matches ORDER BY kickoff ASC').all();

  const oddsRows = db.prepare('SELECT * FROM odds').all();
  const oddsMap = {};
  for (const o of oddsRows) oddsMap[o.fixture_id] = o;

  res.json(rows.map(r => ({
    ...r,
    raw: JSON.parse(r.raw_json),
    odds_row: oddsMap[r.id] || null
  })));
});

app.get('/api/match/:id', async (req, res) => {
  const id = req.params.id;
  const row = db.prepare('SELECT * FROM matches WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Match not found' });

  let oddsRow = db.prepare('SELECT * FROM odds WHERE fixture_id = ? AND market = ?').get(id, '1x2');

  if (!oddsRow && API_KEY) {
    try {
      const { data } = await axios.get(`${BASE}/${row.sport}/odds/${id}`, {
        headers: { 'X-API-Key': API_KEY }
      });
      const arr = Array.isArray(data.response) ? data.response : (data.response ? [data.response] : []);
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
      for (const o of arr) {
        const market = o.market || '1x2';
        if (market !== '1x2') continue;
        const best = o.best || {};
        const homeOdd = best.home?.odd ?? best.home ?? null;
        const drawOdd = best.draw?.odd ?? best.draw ?? null;
        const awayOdd = best.away?.odd ?? best.away ?? null;
        if (homeOdd !== null || drawOdd !== null || awayOdd !== null) {
          upsertOdds.run(id, market, homeOdd, drawOdd, awayOdd, JSON.stringify(o), new Date().toISOString());
          oddsRow = { fixture_id: id, market, home_odd: homeOdd, draw_odd: drawOdd, away_odd: awayOdd };
        }
      }
    } catch (err) {
      console.error('[odds on-demand] error:', err.response?.data || err.message);
    }
  }

  res.json({
    ...row,
    raw: JSON.parse(row.raw_json),
    odds_row: oddsRow || null
  });
});

app.get('/api/refresh', async (req, res) => {
  const now = Date.now();
  if (app.locals.lastRefresh && now - app.locals.lastRefresh < 10 * 60 * 1000) {
    return res.status(429).json({ error: 'Refresh limited to once per 10 minutes' });
  }
  app.locals.lastRefresh = now;
  await fetchFixtures();
  const matches = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  const odds = db.prepare('SELECT COUNT(*) as c FROM odds').get().c;
  res.json({ refreshed: true, matches, odds });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
