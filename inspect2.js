const axios = require('axios');
(async () => {
  const { data } = await axios.get('https://sportdb.io/v1/football/fixtures', {
    params: { league: 17, next: 3 },
    headers: { 'X-API-Key': process.env.SPORTDB_API_KEY }
  });
  console.log('TOP KEYS:', Object.keys(data));
  const arr = data.data || data.response || data.fixtures || data.results || Object.values(data).find(v => Array.isArray(v));
  const f = arr[0];
  console.log('FIXTURE TOP KEYS:', Object.keys(f));
  console.log(JSON.stringify({
    id: f.id,
    date: f.date,
    fixture_id: f.fixture_id,
    kickoff: f.kickoff,
    league: f.league,
    league_id: f.league_id,
    status: f.status,
    venue: f.venue
  }, null, 2));
})();
