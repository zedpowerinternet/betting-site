const axios = require('axios');
(async () => {
  const { data } = await axios.get('https://sportdb.io/v1/football/fixtures', {
    params: { league: 17, next: 3 },
    headers: { 'X-API-Key': process.env.SPORTDB_API_KEY }
  });
  console.log('TOP-LEVEL KEYS:', Object.keys(data));
  const arr = data.data || data.response || data.fixtures || data.results;
  if (!arr) {
    console.log('NO ARRAY FOUND, FULL:', JSON.stringify(data, null, 2).slice(0, 1500));
  } else {
    console.log('FIRST ITEM:', JSON.stringify(arr[0], null, 2));
  }
})();
