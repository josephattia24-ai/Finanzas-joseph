/* RTM backend propio: Supabase (login, base de datos en tiempo real, archivos privados).
   Expone la misma interfaz que usa la app (claude.use('db'|'user'|'assets'|'downloads')). */
'use strict';
(() => {
const CFG = window.RTM_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if (!CFG.url || !CFG.anonKey || !window.supabase) { document.getElementById('main').innerHTML = '<div class="empty card"><b>Falta configurar la conexión</b></div>'; return; }
const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rtm-auth' } });
window.RTM_SB = sb;
let session = null, profile = null;

/* ---------------- acceso ---------------- */
const loginScreen = (msg = '', mode = 'login') => new Promise(resolve => {
  document.body.classList.add('auth');
  $('#main').innerHTML = `<div class="authbox card">
    <div class="brand" style="padding:0 0 18px"><div class="logo">RTM</div><div><div class="bn">Road to Monopoly</div><div class="tag">OWN ASSETS. BUILD LEGACY.</div></div></div>
    <h2>${mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Recuperar contraseña' : 'Iniciar sesión'}</h2>
    ${msg ? `<div class="${/enviamos|revisa|creada/i.test(msg) ? 'okb' : 'err'}" style="margin-top:12px">${esc(msg)}</div>` : ''}
    <form id="authf" style="display:grid;gap:12px;margin-top:16px">
      ${mode === 'signup' ? '<label class="fl">Nombre<input name="name" autocomplete="name"></label>' : ''}
      <label class="fl">Correo<input name="email" type="email" autocomplete="username" required></label>
      ${mode !== 'reset' ? `<label class="fl">Contraseña<input name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="8" required></label>` : ''}
      <button class="btn pri" id="authgo">${mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Enviar liga' : 'Entrar'}</button>
    </form>
    <div class="row sm" style="margin-top:14px;justify-content:space-between">
      ${mode !== 'login' ? '<a href="#" data-m="login">Ya tengo cuenta</a>' : '<a href="#" data-m="signup">Crear cuenta</a><a href="#" data-m="reset">Olvidé mi contraseña</a>'}
    </div></div>`;
  $('.authbox').addEventListener('click', e => { const a = e.target.closest('[data-m]'); if (!a) return; e.preventDefault(); loginScreen('', a.dataset.m).then(resolve); });
  $('#authf').addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const b = $('#authgo'); b.disabled = true; b.textContent = 'Un momento…';
    try {
      if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { name: f.name || '' }, emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) { const r = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password }); if (r.data && r.data.session) { session = r.data.session; return resolve(session); } return loginScreen('Cuenta creada. Revisa tu correo para confirmarla y después entra.', 'login').then(resolve); }
        session = data.session; if (f.name) await sb.from('profiles').update({ name: f.name }).eq('user_id', session.user.id);
        return resolve(session);
      }
      if (mode === 'reset') { const { error } = await sb.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: location.origin + location.pathname }); if (error) throw error; return loginScreen('Te enviamos una liga a tu correo para cambiar la contraseña.', 'login').then(resolve); }
      const { data, error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (error) throw error; session = data.session; resolve(session);
    } catch (err) {
      const m = String(err.message || err);
      loginScreen(/Invalid login/i.test(m) ? 'Correo o contraseña incorrectos.' : /confirm/i.test(m) ? 'Confirma tu correo antes de entrar.' : m, mode).then(resolve);
    }
  });
});
const newPassword = () => new Promise(resolve => {
  $('#main').innerHTML = `<div class="authbox card"><h2>Nueva contraseña</h2><form id="pwf" style="display:grid;gap:12px;margin-top:16px"><label class="fl">Contraseña nueva<input name="p" type="password" minlength="8" autocomplete="new-password" required></label><button class="btn pri">Guardar</button></form></div>`;
  $('#pwf').addEventListener('submit', async e => { e.preventDefault(); const p = new FormData(e.target).get('p'); const { error } = await sb.auth.updateUser({ password: p }); if (error) alert(error.message); else resolve(); });
});
const ready = (async () => {
  let recovering = false;
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') recovering = true; if (ev === 'SIGNED_OUT') location.reload(); if (s) session = s; });
  const { data } = await sb.auth.getSession(); session = data.session;
  if (session && (recovering || /type=(recovery|invite)/.test(location.hash))) { await newPassword(); history.replaceState(null, '', location.pathname); }
  if (!session) session = await loginScreen();
  for (;;) {
    const { data: p } = await sb.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle();
    profile = p;
    if (p && p.role !== 'pendiente') break;
    $('#main').innerHTML = `<div class="authbox card"><h2>Acceso pendiente</h2><p class="mut">Tu cuenta (${esc(session.user.email)}) ya está creada. El administrador tiene que darte acceso desde Ajustes → Usuarios.</p><div class="row"><button class="btn" id="rechk">Ya me dieron acceso</button><button class="btn gh" id="lo">Salir</button></div></div>`;
    await new Promise(r => { $('#rechk').onclick = r; $('#lo').onclick = () => sb.auth.signOut(); });
  }
  document.body.classList.remove('auth');
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  return true;
})();

/* ---------------- base de datos (colecciones de documentos) ---------------- */
const cache = new Map(), subs = new Map();   // col -> Map(id -> data), col -> [listeners]
const deepMerge = (a, b) => { const o = Array.isArray(a) ? a.slice() : { ...(a || {}) }; Object.entries(b || {}).forEach(([k, v]) => { if (v && typeof v === 'object' && !Array.isArray(v) && v.__delete__) delete o[k]; else if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) o[k] = deepMerge(o[k], v); else o[k] = v; }); return o; };
const snapOf = (id, data) => ({ id, exists: data !== undefined, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });
const err = (e) => ({ code: /JWT|auth/i.test(e && e.message) ? 'revoked' : /permission|policy|row-level/i.test(e && e.message) ? 'invalid_argument' : 'unavailable', message: (e && e.message) || String(e) });
const fetchAll = async (col, q = {}) => {
  const out = []; let from = 0;
  for (;;) {
    let r = sb.from('docs').select('id,data').eq('col', col);
    (q.where || []).forEach(([f, op, v]) => { if (op === '==') r = r.eq('data->>' + f, String(v)); else if (op === 'in') r = r.in('data->>' + f, v.map(String)); });
    if (q.order) r = r.order('data->>' + q.order[0], { ascending: q.order[1] !== 'desc' });
    const lim = q.limit ? Math.min(q.limit - out.length, 1000) : 1000;
    const { data, error } = await r.range(from, from + lim - 1);
    if (error) throw err(error);
    out.push(...data); if (data.length < lim || (q.limit && out.length >= q.limit)) break; from += lim;
  }
  return out;
};
const notify = col => { const m = cache.get(col); if (!m) return; (subs.get(col) || []).forEach(fn => fn()); };
const ensureSub = col => {
  if (subs.has(col)) return;
  subs.set(col, []);
};
let channel = null;
const startRealtime = () => {
  if (channel) return;
  channel = sb.channel('rtm-docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
    const row = p.new && p.new.col ? p.new : p.old; if (!row || !cache.has(row.col)) return;
    const m = cache.get(row.col);
    if (p.eventType === 'DELETE') m.delete(p.old.id); else m.set(p.new.id, p.new.data);
    notify(row.col);
  }).subscribe();
  // si el teléfono estuvo dormido, se vuelve a sincronizar al regresar
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') [...cache.keys()].forEach(refresh); });
};
const refresh = async col => { try { const rows = await fetchAll(col, queries.get(col) || {}); const m = new Map(rows.map(r => [r.id, r.data])); cache.set(col, m); notify(col); } catch (e) { console.warn('refresh', col, e); } };
const queries = new Map();
const makeQuery = (col, q = {}) => ({
  where: (f, op, v) => makeQuery(col, { ...q, where: [...(q.where || []), [f, op, v]] }),
  orderBy: (f, dir) => makeQuery(col, { ...q, order: [f, dir] }),
  limit: n => makeQuery(col, { ...q, limit: n }),
  doc: id => docRef(col, id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()))),
  get: async () => { const rows = await fetchAll(col, q); const docs = rows.map(r => snapOf(r.id, r.data)); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; },
  onSnapshot: (next, onErr) => {
    ensureSub(col); queries.set(col, q); startRealtime();
    const emit = () => { let arr = [...(cache.get(col) || new Map()).entries()];
      if (q.order) { const [f, d] = q.order; arr.sort((a, b) => ((a[1][f] ?? '') < (b[1][f] ?? '') ? -1 : 1) * (d === 'desc' ? -1 : 1)); }
      if (q.limit) arr = arr.slice(0, q.limit);
      const docs = arr.map(([id, d]) => snapOf(id, d)); next({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] }); };
    subs.get(col).push(emit);
    fetchAll(col, q).then(rows => { cache.set(col, new Map(rows.map(r => [r.id, r.data]))); emit(); }).catch(e => onErr && onErr(e));
    return () => { const l = subs.get(col) || []; const i = l.indexOf(emit); if (i >= 0) l.splice(i, 1); };
  },
  add: async data => { const r = docRef(col, crypto.randomUUID()); await r.set(data); return r; },
});
const local = (col, id, data) => { if (!cache.has(col)) return; const m = cache.get(col); if (data === undefined) m.delete(id); else m.set(id, data); notify(col); };
const docRef = (col, id) => ({
  id, path: col + '/' + id,
  get: async () => { const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw err(error); return snapOf(id, data ? data.data : undefined); },
  set: async data => { const { error } = await sb.from('docs').upsert({ col, id, data }); if (error) throw err(error); local(col, id, data); },
  update: async patch => { const { data: cur, error: e1 } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (e1) throw err(e1); if (!cur) throw { code: 'invalid_argument', message: 'No existe el registro' };
    const merged = deepMerge(cur.data, patch); const { error } = await sb.from('docs').update({ data: merged }).eq('col', col).eq('id', id); if (error) throw err(error); local(col, id, merged); },
  delete: async () => { const { error } = await sb.from('docs').delete().eq('col', col).eq('id', id); if (error) throw err(error); local(col, id, undefined); },
  onSnapshot: (next) => { const t = setInterval(async () => {}, 1e9); docRef(col, id).get().then(next); return () => clearInterval(t); },
  acquire: async () => ({ acquired: true }),
});
const db = { collection: c => makeQuery(c), doc: path => { const i = path.indexOf('/'); return docRef(path.slice(0, i), path.slice(i + 1)); } };

/* ---------------- usuario y roles ---------------- */
const names = {};
const user = {
  id: async () => session.user.id,
  me: async () => ({ id: session.user.id, name: (profile && profile.name) || session.user.email }),
  isOwner: async () => profile.role === 'admin',
  canEdit: async () => profile.role === 'admin',
  can: async what => what === 'data.write' ? ['admin', 'secretaria'].includes(profile.role) : null,
  profiles: async ids => { const need = ids.filter(i => !names[i]); if (need.length) { const { data } = await sb.from('profiles').select('user_id,name,email').in('user_id', need); (data || []).forEach(p => { names[p.user_id] = { name: p.name || p.email }; }); } return Object.fromEntries(ids.map(i => [i, names[i] || { name: '' }])); },
};

/* ---------------- archivos privados ---------------- */
const assets = {
  upload: async blob => { const ext = ((blob.name || '').split('.').pop() || (blob.type.split('/')[1] || 'bin')).replace(/[^a-z0-9]/gi, '').slice(0, 8);
    const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from('rtm').upload(path, blob, { contentType: blob.type || 'application/octet-stream', upsert: false });
    if (error) throw { code: 'unavailable', message: error.message };
    return { id: path, url: '/_blob/' + path, sizeBytes: blob.size, contentType: blob.type }; },
  list: async () => ({ assets: [], usage: {} }),
  delete: async id => { await sb.storage.from('rtm').remove([id]); },
};
// Las ligas a archivos se firman al momento (válidas 1 hora); nada queda público.
const signed = new Map();
const signUrl = async path => { const c = signed.get(path); if (c && c.exp > Date.now()) return c.url;
  const { data, error } = await sb.storage.from('rtm').createSignedUrl(path, 3600); if (error) throw error; signed.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60000 }); return data.signedUrl; };
window.RTM_signUrl = signUrl;
document.addEventListener('click', async e => { const a = e.target.closest('a[href^="/_blob/"]'); if (!a) return; e.preventDefault(); e.stopPropagation();
  const w = window.open('', '_blank'); try { const u = await signUrl(a.getAttribute('href').slice(7)); if (w) w.location = u; else location.href = u; } catch (x) { if (w) w.close(); alert('No se pudo abrir el archivo: ' + (x.message || x)); } }, true);
const fixImgs = root => root.querySelectorAll('img[src^="/_blob/"]').forEach(async img => { const p = img.getAttribute('src').slice(7); img.removeAttribute('src'); img.dataset.blob = p; try { img.src = await signUrl(p); } catch {} });
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('img[src^="/_blob/"]')) fixImgs(n.parentNode || document); else fixImgs(n); } }))).observe(document.documentElement, { childList: true, subtree: true });

/* ---------------- descargas ---------------- */
const downloads = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data]); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); return { status: 'saved' }; } };

/* ---------------- interfaz compatible ---------------- */
window.claude = { use: async name => { await ready; return { db, user, downloads, assets: profile && ['admin', 'secretaria'].includes(profile.role) ? assets : null }[name] || null; } };
window.RTM_STANDALONE = { sb, get profile() { return profile; }, get session() { return session; }, signOut: () => sb.auth.signOut() };
})();
