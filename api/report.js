/*
 * Vercel Serverless Function — POST /api/report
 *
 * The DeepSeek API key is read from the environment variable DEEPSEEK_API_KEY.
 * NEVER put the key in this file, in the frontend, or in git.
 *
 * Local dev: vercel dev   (reads .env.local, which must be gitignored)
 */
const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';
const UPSTREAM_TIMEOUT_MS = 50000;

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
  console.log('[report] request received', {
    method: req.method,
    hasKey: Boolean(process.env.DEEPSEEK_API_KEY)
  });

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
  const prompt = typeof (payload.prompt || payload.userPrompt) === 'string'
    ? String(payload.prompt || payload.userPrompt).slice(0, 4000)
    : '';
  const summary = anomalies.map((a) => [
    '- ' + (a.id || 'zone'),
    'type: ' + (a.type || 'unknown'),
    'temperature delta: ' + (a.delta || 'n/a'),
    'stability: ' + (a.stable || 'n/a'),
    'area: ' + (a.area || 'n/a'),
    'shape: ' + (a.shape || 'n/a')
  ].join(' | ')).join('\n');

  const system = [
    'You are a dam-inspection assistant writing notes for field engineers.',
    'You receive structured anomaly findings from a thermal pipeline and optionally a free-text question or extra observations from the inspector.',
    'Answer ONLY from the provided data and the inspector text. Do NOT interpret raw pixels, do NOT invent coordinates or numbers, and do NOT claim certainty.',
    'If the inspector text asks a specific question, answer it directly in the Summary, then give relevant findings and actions.',
    'Return ONLY JSON with this exact shape:',
    '{"summary": "one or two sentences", "findings": ["..."], "actions": ["..."], "caveat": "one sentence"}',
    'Write in plain, professional English. Keep each bullet under 25 words.',
    'Always state in the caveat that findings are advisory and require engineer confirmation.'
  ].join(' ');

  const user = [
    'Site: ' + (payload.site || 'demo site'),
    'Survey flights: ' + (Array.isArray(payload.flights) ? payload.flights.join(', ') : 'n/a'),
    'Candidate zones:',
    summary || '(none provided)',
    prompt ? '\nINSPECTOR QUESTION / OBSERVATIONS:\n' + prompt : '\nTASK: Write the standard inspection note.'
  ].join('\n');

  const startedAt = Date.now();
  try {
    const upstream = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.3,
        max_tokens: 500,
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    });

    console.log('[report] upstream responded', {
      status: upstream.status,
      ms: Date.now() - startedAt
    });

    if (!upstream.ok) return json(res, 502, { error: 'Upstream API error: ' + upstream.status });
    const out = await upstream.json();
    const text = out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content;
    if (!text) return json(res, 502, { error: 'Empty model response' });

    const parsed = JSON.parse(text);
    console.log('[report] success', { ms: Date.now() - startedAt });
    return json(res, 200, {
      blocks: [
        { h: 'Summary', t: String(parsed.summary || '') },
        { h: 'Findings', ul: (parsed.findings || []).map((s) => escapeHtml(String(s))) },
        { h: 'Recommended actions', ol: (parsed.actions || []).map((s) => String(s)) },
        { p: String(parsed.caveat || 'Findings are advisory and require confirmation by a qualified engineer.') }
      ]
    });
  } catch (err) {
    const timedOut = Boolean(err && err.name === 'TimeoutError');
    console.error('[report] failed', {
      name: err && err.name,
      message: err && err.message,
      timedOut,
      ms: Date.now() - startedAt
    });
    if (timedOut) return json(res, 504, { error: 'DeepSeek took too long to respond' });
    return json(res, 500, { error: err.message || 'Internal error' });
  }
};

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
