const express = require('express');
const path = require('path');
const db = require('./db');
const { fetchFixtures } = require('./fetch');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  res.json({ status: 'ok', matches: count, time: new Date().toISOString() });
});

app.get('/api/matches', (req, res) => {
  const rows = db.prepare('SELECT * FROM matches ORDER BY kickoff ASC').all();
  res.json(rows.map(r => ({ ...r, raw: JSON.parse(r.raw_json) })));
});

app.get('/api/refresh', async (req, res) => {
  const now = Date.now();
  if (app.locals.lastRefresh && now - app.locals.lastRefresh < 10 * 60 * 1000) {
    return res.status(429).json({ error: 'Refresh limited to once per 10 minutes' });
  }
  app.locals.lastRefresh = now;
  await fetchFixtures();
  const count = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  res.json({ refreshed: true, matches: count });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
