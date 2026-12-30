/* ==== Hoop Dreams scores: a tiny Cloudflare Worker that keeps the shared boards
   One KV namespace (bound as SCORES) holds, per board, the top 50 scores as JSON. A board is a round in a place:
   "play:soccer:mall", "run:ship", "warm:tennis:park" and so on. The game posts a score when a round ends and reads
   the top 20 for the scoreboard. Names are cut to 24 characters, scores must be whole numbers in range, and each
   address may post once a minute (KV's shortest expiry). There is no proof a score was really played: it is a board for friends.

   Set up (once, in the Cloudflare dashboard):
     1. Workers & Pages → Create → Worker, name it hoopdreams-scores, paste this file, Deploy.
     2. Storage → KV → Create namespace "hoopdreams-scores".
     3. The worker → Settings → Bindings → Add → KV namespace: variable name SCORES, the namespace above. Deploy.
   Then put the worker's address in the game (BOARD_URL in src/game.js). */

const ORIGINS = ['https://ianingram.github.io', 'http://localhost:8767'];
const MODES = ['play', 'run', 'warm', 'call', 'back', 'clock', 'hot'];
const CAGES = ['basketball', 'soccer', 'football', 'tennis', 'baseball'];
const VENUES = ['park', 'mall', 'ship', 'city'];

function cors(req) {
  const o = req.headers.get('Origin') || '';
  return { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
}
const json = (req, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });
function validBoard(b) {
  const p = String(b || '').split(':'); if (!MODES.includes(p[0])) return false;
  if (p[0] === 'run') return p.length === 2 && VENUES.includes(p[1]);
  return p.length === 3 && CAGES.includes(p[1]) && VENUES.includes(p[2]);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const url = new URL(req.url);
    if (url.pathname === '/top' && req.method === 'GET') {
      const b = url.searchParams.get('board'); if (!validBoard(b)) return json(req, { error: 'board' }, 400);
      const list = JSON.parse((await env.SCORES.get('b:' + b)) || '[]'); return json(req, { board: b, top: list.slice(0, 20) });
    }
    if (url.pathname === '/score' && req.method === 'POST') {
      let o; try { o = await req.json(); } catch (e) { return json(req, { error: 'json' }, 400); }
      const b = o.board, s = o.score, n = String(o.name || 'Player').replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 24) || 'Player';
      if (!validBoard(b) || !Number.isInteger(s) || s < 0 || s > 400) return json(req, { error: 'score' }, 400);
      const ip = req.headers.get('CF-Connecting-IP') || 'x', gate = 'r:' + ip;
      if (await env.SCORES.get(gate)) return json(req, { error: 'slow down' }, 429);
      await env.SCORES.put(gate, '1', { expirationTtl: 60 });
      const key = 'b:' + b, list = JSON.parse((await env.SCORES.get(key)) || '[]');
      list.push({ n, s, at: Date.now() }); list.sort((a, c) => c.s - a.s || a.at - c.at);
      const top = list.slice(0, 50); await env.SCORES.put(key, JSON.stringify(top));
      const rank = top.findIndex(r => r.n === n && r.s === s) + 1;
      return json(req, { ok: true, rank: rank || null });
    }
    return json(req, { error: 'not found' }, 404);
  },
};
