const express = require('express');
const path = require('path');
const db = require('./db');
const { fetchFixtures } = require('./fetch');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  const matches = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  const odds = db.prepare('SELECT COUNT(*) as c FROM odds').get().c;
  res.json({ status: 'ok', matches, odds, time: new Date().toISOString() });
});

app.get('/api/matches', (req, res) => {
  const sport = req.query.sport;
  let rows;
  if (sport) {
    rows = db.prepare('SELECT * FROM matches WHERE sport = ? ORDER BY kickoff ASC').all(sport);
  } else {
    rows = db.prepare('SELECT * FROM matches ORDER BY kickoff ASC').all();
  }
  const oddsRows = db.prepare('SELECT * FROM odds').all();
  const oddsMap = {};
  for (const o of oddsRows) {
    oddsMap[o.fixture_id] = o;
  }
  res.json(rows.map(r => ({
    ...r,
    raw: JSON.parse(r.raw_json),
    odds_row: oddsMap[r.id] || null
  })));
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
