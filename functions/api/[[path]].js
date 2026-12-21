// Cloudflare Pages Function：排球情蒐雲端 API（D1）。所有請求需帶 Authorization: Bearer <ACCESS_CODE>
const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const js = v => (v == null ? null : JSON.stringify(v));
const jp = v => { try { return v == null ? null : JSON.parse(v); } catch (e) { return v; } };
const n = v => (v == null || v === '' ? null : Number(v));
const ROLE_ZH = { MAIN: '主攻', OPP: '副攻', QUICK: '快攻', SET: '舉球', LIB: '自由' };
const POSITIONS = ['主攻', '副攻', '快攻', '舉球', '自由'];
const cleanPos = v => POSITIONS.includes(v) ? v : (ROLE_ZH[v] || null);
const cleanText = v => { const t = String(v ?? '').trim(); return t || null; };
async function syncRosterPlayers(db, teamId, body) {
  const starters = jp(body.starters) || [], bench = jp(body.bench) || [], liberos = jp(body.liberos) || [], roles = jp(body.roles) || {};
  const numbers = [...new Set([...starters, ...bench, ...liberos].map(x => String(x ?? '').trim()).filter(Boolean))];
  if (!numbers.length) return;
  const stmt = db.prepare(`INSERT INTO players(team_id,number,position) VALUES(?,?,?)
    ON CONFLICT(team_id,number) DO UPDATE SET position=COALESCE(players.position, excluded.position), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`);
  await db.batch(numbers.map(num => stmt.bind(teamId, num, cleanPos(roles[num]) || (liberos.map(String).includes(num) ? '自由' : null))));
}

export async function onRequest({ request, env }) {
  if (!env.ACCESS_CODE) return J({ error: '伺服器尚未設定 ACCESS_CODE' }, 500);
  const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!same(tok, env.ACCESS_CODE)) return J({ error: '存取密碼錯誤' }, 401);
  const db = env.DB, M = request.method, url = new URL(request.url);
  const p = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const body = M === 'POST' || M === 'PUT' ? await request.json().catch(() => ({})) : {};
  try {
    if (p[0] === 'teams') {
      if (M === 'GET' && !p[1]) return J((await db.prepare('SELECT id,name FROM teams ORDER BY name').all()).results);
      if (M === 'POST') {
        const name = String(body.name || '').trim();
        if (!name) return J({ error: '缺少隊名' }, 400);
        return J({ id: (await db.prepare('INSERT INTO teams(name) VALUES(?)').bind(name).run()).meta.last_row_id });
      }
      if (M === 'PUT' && p[1]) {
        const r = await db.prepare('UPDATE teams SET starters=?,bench=?,liberos=?,roles=? WHERE id=?')
          .bind(body.starters ?? null, body.bench ?? null, body.liberos ?? null, body.roles ?? null, n(p[1])).run();
        if (!r.meta.changes) return J({ error: '找不到球隊' }, 404);
        await syncRosterPlayers(db, n(p[1]), body);
        return J({ ok: true });
      }
    }
    if (p[0] === 'players') {
      if (M === 'GET') {
        const team = n(url.searchParams.get('team'));
        const rows = team
          ? (await db.prepare('SELECT id,team_id,number,name,position,created_at,updated_at FROM players WHERE team_id=? ORDER BY CAST(number AS INTEGER),number').bind(team).all()).results
          : (await db.prepare('SELECT id,team_id,number,name,position,created_at,updated_at FROM players ORDER BY team_id,CAST(number AS INTEGER),number').all()).results;
        return J(rows);
      }
      if ((M === 'POST' || M === 'PUT') && !p[1]) {
        const teamId = n(body.team_id), number = cleanText(body.number);
        if (!teamId || !number) return J({ error: '缺少球隊或背號' }, 400);
        if (!(await db.prepare('SELECT 1 FROM teams WHERE id=?').bind(teamId).first())) return J({ error: '找不到球隊' }, 404);
        const name = cleanText(body.name), position = cleanPos(body.position);
        await db.prepare(`INSERT INTO players(team_id,number,name,position) VALUES(?,?,?,?)
          ON CONFLICT(team_id,number) DO UPDATE SET name=excluded.name, position=excluded.position, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
          .bind(teamId, number, name, position).run();
        return J(await db.prepare('SELECT id,team_id,number,name,position,created_at,updated_at FROM players WHERE team_id=? AND number=?').bind(teamId, number).first());
      }
    }
    if (p[0] === 'matches') {
      const cols = [body.team_a_id ?? null, body.team_b_id ?? null, body.best_of ?? null, body.finished ? 1 : 0,
                    body.winner ?? null, body.sets_won_a ?? 0, body.sets_won_b ?? 0, body.current_set ?? 1];
      if (M === 'POST' && !p[1]) {
        const r = await db.prepare('INSERT INTO matches(team_a_id,team_b_id,best_of,finished,winner,sets_won_a,sets_won_b,current_set) VALUES(?,?,?,?,?,?,?,?)').bind(...cols).run();
        return J({ id: r.meta.last_row_id });
      }
      if (M === 'PUT' && p[1] && !p[2]) {
        const r = await db.prepare('UPDATE matches SET team_a_id=?,team_b_id=?,best_of=?,finished=?,winner=?,sets_won_a=?,sets_won_b=?,current_set=? WHERE id=?').bind(...cols, n(p[1])).run();
        return r.meta.changes ? J({ ok: true }) : J({ error: '找不到比賽' }, 404);
      }
      if (M === 'PUT' && p[2] === 'rallies') {
        const id = n(p[1]), rs = Array.isArray(body.rallies) ? body.rallies : [];
        if (!(await db.prepare('SELECT 1 FROM matches WHERE id=?').bind(id).first())) return J({ error: '找不到比賽' }, 404);
        const ins = db.prepare('INSERT INTO rallies(match_id,set_no,rally_seq,winner,touches,fault,score_a,score_b,lineup_a,lineup_b) VALUES(?,?,?,?,?,?,?,?,?,?)');
        await db.batch([db.prepare('DELETE FROM rallies WHERE match_id=?').bind(id),
          ...rs.map(r => ins.bind(id, r.set_no ?? 1, r.rally_seq ?? null, r.winner ?? null, js(r.touches), js(r.fault), r.score_a ?? null, r.score_b ?? null, js(r.lineup_a ?? r.lineups?.A ?? null), js(r.lineup_b??r.lineups?.B??null)))]);
        return J({ ok: true, count: rs.length });
      }
      if (M === 'GET' && p[2] === 'rallies') {
        const rs = (await db.prepare('SELECT winner,touches,fault,set_no,lineup_a,lineup_b FROM rallies WHERE match_id=? ORDER BY rally_seq').bind(n(p[1])).all()).results;
        return J(rs.map(r => ({ ...r, touches: jp(r.touches), fault: jp(r.fault), lineup_a: jp(r.lineup_a), lineup_b: jp(r.lineup_b) })));
      }
      if (M === 'GET' && !p[1]) {
        const q = url.searchParams, team = n(q.get('team')), lim = Math.min(n(q.get('limit')) || 1000, 1000);
        const ord = q.get('order') === 'asc' ? 'ASC' : 'DESC';
        const sql = 'SELECT * FROM matches' + (team ? ' WHERE team_a_id=?1 OR team_b_id=?1' : '') + ` ORDER BY created_at ${ord}, id ${ord} LIMIT ${lim}`;
        const ms = (await (team ? db.prepare(sql).bind(team) : db.prepare(sql)).all()).results.map(m => ({ ...m, finished: !!m.finished }));
        if (team && q.get('rallies')) {
          const rs = (await db.prepare('SELECT r.match_id,r.set_no,r.winner,r.touches,r.fault,r.lineup_a,r.lineup_b FROM rallies r JOIN matches m ON m.id=r.match_id WHERE m.team_a_id=?1 OR m.team_b_id=?1 ORDER BY r.match_id,r.rally_seq').bind(team).all()).results;
          const by = {};
          rs.forEach(r => (by[r.match_id] ||= []).push({ winner: r.winner, set_no: r.set_no, touches: jp(r.touches), fault: jp(r.fault), lineup_a: jp(r.lineup_a), lineup_b: jp(r.lineup_b) }));
          ms.forEach(m => { m.rallies = by[m.id] || []; });
        }
        return J(ms);
      }
    }
    return J({ error: '找不到' }, 404);
  } catch (e) { return J({ error: String(e.message || e) }, 500); }
}
