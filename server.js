const express = require('express');
const path = require('path');
const db = require('./db');
require('./fetch');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/matches', (req, res) => {
  const rows = db.prepare('SELECT * FROM matches ORDER BY kickoff ASC').all();
  res.json(rows.map(r => ({ ...r, raw: JSON.parse(r.raw_json) })));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
