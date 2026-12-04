/*
 * Vercel Serverless Function — POST /api/report
 *
 * The DeepSeek API key is read from the environment variable DEEPSEEK_API_KEY.
 * NEVER put the key in this file, in the frontend, or in git.
 *
 * Local dev: vercel dev   (reads .env.local, which must be gitignored)
 */
const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function json(res, status, body) {
  res.status(status);
  Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v));
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return json(res, 503, { error: 'DEEPSEEK_API_KEY is not configured' });

  let payload;
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (_) {
    return json(res, 400, { error: 'Invalid JSON body' });
  }

  const anomalies = Array.isArray(payload.anomalies) ? payload.anomalies.slice(0, 20) : [];
  const summary = anomalies.map((a) => [
    '- ' + (a.id || 'zone'),
    'type: ' + (a.type || 'unknown'),
    'temperature delta: ' + (a.delta || 'n/a'),
    'stability: ' + (a.stable || 'n/a'),
    'area: ' + (a.area || 'n/a'),
    'shape: ' + (a.shape || 'n/a')
  ].join(' | ')).join('\n');

  const system = [
    'You write concise dam-inspection notes for field engineers.',
    'You receive pre-computed, structured anomaly findings. You do NOT interpret raw pixels and you do NOT invent coordinates or numbers.',
    'Return ONLY JSON with this exact shape:',
    '{"summary": "one or two sentences", "findings": ["..."], "actions": ["..."], "caveat": "one sentence"}',
    'Write in plain, professional English. Keep each bullet under 25 words.',
    'Always state that findings are advisory and require engineer confirmation.'
  ].join(' ');

  const user = [
    'Site: ' + (payload.site || 'demo site'),
    'Survey flights: ' + (Array.isArray(payload.flights) ? payload.flights.join(', ') : 'n/a'),
    'Candidate zones:',
    summary || '(none provided)'
  ].join('\n');

  try {
    const upstream = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.3,
        max_tokens: 700,
        response_format: { type: 'json_object' }
      })
    });

    if (!upstream.ok) return json(res, 502, { error: 'Upstream API error: ' + upstream.status });
    const out = await upstream.json();
    const text = out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content;
    if (!text) return json(res, 502, { error: 'Empty model response' });

    const parsed = JSON.parse(text);
    return json(res, 200, {
      blocks: [
        { h: 'Summary', t: String(parsed.summary || '') },
        { h: 'Findings', ul: (parsed.findings || []).map((s) => escapeHtml(String(s))) },
        { h: 'Recommended actions', ol: (parsed.actions || []).map((s) => String(s)) },
        { p: String(parsed.caveat || 'Findings are advisory and require confirmation by a qualified engineer.') }
      ]
    });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Internal error' });
  }
};

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
