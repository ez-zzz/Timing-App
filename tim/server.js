// Simple AI helper server
// - /api/math?expr=...  -> evaluates a math expression (safe-ish, using mathjs)
// - /api/weather?q=city,country -> returns current weather from OpenWeatherMap (requires API key in OPENWEATHER_API_KEY)

const express = require('express');
const cors = require('cors');
const { evaluate } = require('mathjs');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;
const OPENWEATHER_KEY = process.env.OPENWEATHER_API_KEY || '';

function sanitizeMath(expr){
  // Basic sanity: allow digits, operators, parentheses, decimal point, spaces, and common math letters
  // Reject if suspicious characters present
  if(!expr || typeof expr !== 'string') return null;
  const ok = /^[0-9+\-*/()\.\s%^,]+$/i.test(expr);
  return ok ? expr : null;
}

app.get('/api/math', (req, res) => {
  const expr = req.query.expr || '';
  const cleaned = sanitizeMath(expr);
  if(!cleaned){
    return res.status(400).json({ error: 'Invalid or unsupported expression. Allowed: digits and + - * / ^ % ( ) . , ' });
  }
  try{
    const result = evaluate(cleaned);
    return res.json({ expression: expr, result });
  }catch(err){
    return res.status(400).json({ error: 'Failed to evaluate expression', detail: String(err) });
  }
});

app.get('/api/weather', async (req, res) => {
  const q = req.query.q || req.query.city || '';
  if(!q) return res.status(400).json({ error: 'Please provide q parameter (city[,country])' });
  if(!OPENWEATHER_KEY) return res.status(400).json({ error: 'OpenWeather API key not configured. Set OPENWEATHER_API_KEY in environment.' });
  try{
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(q)}&units=metric&appid=${OPENWEATHER_KEY}`;
    const r = await fetch(url);
    if(!r.ok){
      const text = await r.text();
      return res.status(502).json({ error: 'Upstream API error', status: r.status, detail: text });
    }
    const json = await r.json();
    // Select relevant fields
    const out = {
      location: `${json.name || ''}${json.sys && json.sys.country ? ','+json.sys.country : ''}`,
      temp_c: json.main && json.main.temp,
      feels_like_c: json.main && json.main.feels_like,
      humidity: json.main && json.main.humidity,
      weather: json.weather && json.weather[0] && json.weather[0].description,
      raw: json
    };
    return res.json(out);
  }catch(err){
    return res.status(500).json({ error: 'Fetch failed', detail: String(err) });
  }
});

app.listen(PORT, ()=>{
  console.log(`AI helper server listening on http://localhost:${PORT}`);
});
