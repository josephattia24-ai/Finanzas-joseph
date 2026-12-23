/* RTM arranque, render y eventos */
'use strict';
(() => {
const { S, esc } = RTM;
const $ = s => document.querySelector(s);
let pending = false, ready = false, loadTimer = null;

RTM.render = () => {
  if (!ready) return;
  const main = $('#main');
  const ae = document.activeElement;
  if (ae && main.contains(ae) && ['INPUT','TEXTAREA'].includes(ae.tagName)) { pending = true; return; }
  pending = false;
  { const tm = $('#topmic'); if (tm) { tm.hidden = S.role !== 'admin'; } }
  const r = RTM.route(), V = RTM.V;
  RTM.renderNav();
  const key = r.base === 'mas' ? 'mas' : r.base;
  const fn = V[key];
  const sy = window.scrollY, same = RTM._lastRoute === location.hash;
  try { main.innerHTML = fn ? fn(r.id) : V.inicio(); }
  catch (e) { console.error(e); main.innerHTML = `<div class="err">No se pudo mostrar esta vista: ${esc(e.message)}</div>`; }
  if (same) window.scrollTo(0, sy); else window.scrollTo(0, 0);
  main.querySelectorAll('.tabs2 button.on').forEach(b => { const bar = b.parentElement, r = b.getBoundingClientRect(), br = bar.getBoundingClientRect(); if (r.left < br.left || r.right > br.right) bar.scrollLeft += r.left - br.left - 16; });
  RTM._lastRoute = location.hash;
};
let raf = 0;
RTM.onChange(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; RTM.render(); }); });
document.addEventListener('focusout', () => setTimeout(() => { if (pending) RTM.render(); }, 0));
window.addEventListener('hashchange', () => { $('#qres').hidden = true; RTM.navAuto(); RTM.render(); });
RTM.navAuto = () => { const b = RTM.route().base; document.body.classList.toggle('navmin', b !== 'inicio'); };
RTM.navAuto();

/* acciones delegadas */
const run = (el, ev) => {
  const act = el.dataset.act, A = RTM.A;
  if (act === 'close') { ev && ev.preventDefault(); RTM.closeModal(); return; }
  if (act === 'tab') { RTM.tabState[el.dataset.key] = el.dataset.v; RTM.render(); return; }
  if (act === 'chip') { RTM.tabState[el.dataset.key] = el.dataset.v; if (RTM.route().id && RTM.route().base==='cobranza') { location.hash = 'cobranza'; } RTM.render(); return; }
  if (act === 'colPick') { const k = 'cp_'+el.dataset.key; RTM.tabState[k] = !RTM.tabState[k]; RTM.render(); return; }
  if (act === 'colToggle') { const k = el.dataset.key, v = el.dataset.v; const h = RTM.hiddenCols(k); const n = h.includes(v) ? h.filter(x=>x!==v) : h.concat([v]); try { localStorage.setItem('rtm_hide_'+k, JSON.stringify(n)); } catch {} RTM.render(); return; }
  if (act === 'colReset') { try { localStorage.removeItem('rtm_order_'+el.dataset.key); localStorage.removeItem('rtm_hide_'+el.dataset.key); } catch {} RTM.render(); return; }
  if (act === 'navToggle') { document.body.classList.toggle('navmin'); RTM._navOpen = !document.body.classList.contains('navmin'); return; }
  if (act === 'setf') { RTM.tabState[el.dataset.key] = el.value; RTM.render(); return; }
  if (act === 'kpi') { RTM.kpiDetail(el.dataset.k); return; }
  if (A[act]) { try { const r = A[act](Object.assign({}, el.dataset), el); if (r && r.catch) r.catch(e => RTM.toast('Error: ' + (e.message || e.code))); } catch (e) { console.error(e); RTM.toast('Error: ' + e.message); } }
};
document.addEventListener('click', e => {
  const m = $('#modal'); if (e.target === m) { RTM.closeModal(); return; }
  const go = e.target.closest('[data-go]'); const act = e.target.closest('[data-act]');
  if (act) {
    if (act.tagName === 'SELECT') return;
    if (act.tagName === 'INPUT') { if (act.type === 'checkbox') run(act, e); return; }
    if (act.tagName === 'A' && act.dataset.act === 'close') { RTM.closeModal(); return; }
    e.preventDefault(); run(act, e); return;
  }
  if (go && !e.target.closest('a,button,input,select')) { if (go.dataset.tab) { const m = go.dataset.go.match(/^(operacion|cliente)-(.+)$/); if (m) RTM.tabState[(m[1]==='operacion'?'d':'c')+m[2]] = go.dataset.tab; } RTM.go(go.dataset.go); }
});
document.addEventListener('change', e => { const el = e.target; if (el.matches('select[data-act]')) run(el, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden && !document.getElementById('cbox')) RTM.closeModal();
  if (e.key === 'Enter' && e.target.matches('.kpi,[data-go]') && !e.target.matches('a')) e.target.click();
  if (e.key === '/' && !e.target.matches('input,textarea,select')) { e.preventDefault(); $('#q').focus(); }
});

/* búsqueda global */
const q = $('#q'), qr = $('#qres');
let qi = -1;
q.addEventListener('input', () => { const res = RTM.search(q.value); qi = -1;
  qr.innerHTML = res.length ? res.map(r => `<a href="#${esc(r.h)}"><b>${esc(r.l)}</b> <span class="pill">${esc(r.t)}</span><small>${esc(r.s)}</small></a>`).join('') : (q.value.trim().length>1 ? '<div class="mut" style="padding:10px">Sin resultados</div>' : '');
  qr.hidden = !qr.innerHTML; });
q.addEventListener('keydown', e => { const items = [...qr.querySelectorAll('a')]; if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); qi = (qi + (e.key==='ArrowDown'?1:-1) + items.length) % items.length; items.forEach((a,i)=>a.classList.toggle('f', i===qi)); }
  if (e.key === 'Enter') { e.preventDefault(); (items[qi] || items[0]).click(); } });
qr.addEventListener('click', e => { if (e.target.closest('a')) { qr.hidden = true; q.value = ''; q.blur(); } });
document.addEventListener('click', e => { if (!e.target.closest('.search')) qr.hidden = true; });

/* acción rápida */
$('#quick').addEventListener('click', () => {
  const items = [['newPayment','Registrar pago','payment'],['newClient','Nuevo cliente','client'],['newDeal','Nueva operación','all'],['upload','Agregar documento','doc'],['newTask','Nueva tarea','task'],['newProject','Nuevo proyecto','all'],['newUnit','Nueva unidad','all']].filter(i => RTM.can(i[2]));
  if (!items.length) return RTM.toast('Tu acceso es de solo lectura');
  RTM.modal(RTM.mhead('Registrar') + `<div class="mb"><div class="list">${items.map(([a,l]) => `<div><button type="button" class="btn" style="width:100%;justify-content:flex-start" data-act="${a}" ${a==='upload'?'data-pick="1"':''}>${esc(l)}</button></div>`).join('')}</div></div>`);
});
// subir documento desde acción rápida: elegir expediente
document.addEventListener('click', e => { const b = e.target.closest('[data-act=upload][data-pick]'); if (!b) return; e.stopImmediatePropagation(); e.preventDefault();
  const D = RTM.D(); RTM.modal(`<form id="pk">${RTM.mhead('¿A qué expediente?')}<div class="mb"><div class="f">${RTM.F.Sel('Tipo','t',{client:'Cliente',deal:'Operación',project:'Proyecto',unit:'Unidad'},'client')}<label class="fl">Expediente<select name="id">${D.clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label></div></div><div class="mf"><button class="btn pri">Continuar</button></div></form>`);
  const f = $('#pk'), ts = {client:D.clients.map(c=>[c.id,c.name]), deal:D.deals.map(x=>[x.id,RTM.dealLabel(x)]), project:D.projects.map(p=>[p.id,p.name]), unit:D.units.map(u=>[u.id,u.code])};
  f.t.addEventListener('change', () => { f.id.innerHTML = ts[f.t.value].map(([i,l])=>`<option value="${esc(i)}">${esc(l)}</option>`).join(''); });
  f.addEventListener('submit', ev => { ev.preventDefault(); if (!f.id.value) return RTM.toast('No hay expedientes de ese tipo'); RTM.A.upload({t:f.t.value, id:f.id.value}); });
}, true);

/* arranque */
(async () => {
  try { S.space = localStorage.getItem('rtm_space') || 'real'; } catch {}
  if (!window.claude || !window.claude.use) { $('#main').innerHTML = RTM.empty('Abre esta app desde Claude', 'La base de datos y los archivos se habilitan al abrirla desde su enlace en claude.ai.'); return; }
  const [db, user, assets, downloads] = await Promise.all(['db','user','assets','downloads'].map(n => window.claude.use(n).catch(() => null)));
  $('#main').innerHTML = '<div class="loading">Cargando Road to Monopoly…</div>';
  loadTimer = setTimeout(() => { if (!ready) $('#main').innerHTML = RTM.empty('Conectando con la base de datos…', 'Está tardando más de lo normal. Revisa tu conexión; los datos aparecerán en cuanto respondan.'); }, 10000);
  S.db = db; S.user = user; S.assets = assets; S.downloads = downloads;
  if (!db) { clearTimeout(loadTimer); $('#main').innerHTML = RTM.empty('Inicia sesión para usar Road to Monopoly', 'La información es privada y solo se muestra a usuarios autorizados.'); return; }
  try {
    S.me = user ? await user.id() : null;
    try { const me = user && user.me ? await user.me() : null; S.myName = me && me.name && !/@/.test(me.name) ? me.name : (me && me.name ? String(me.name).split('@')[0] : ''); } catch {}
    const owner = user ? await user.isOwner() : false, edit = user ? await user.canEdit() : false, w = user ? await user.can('data.write') : null;
    S.role = (owner || edit) ? 'admin' : (w === false ? 'consulta' : 'secretaria');
  } catch { S.role = 'consulta'; }
  RTM.subscribe();
  const wait = () => { const need = ['projects','units','clients','deals','schedules','payments','verifications'];
    if (need.every(c => S.loaded[c]) || Object.values(S.loaded).includes('error')) { ready = true; clearTimeout(loadTimer); RTM.render(); loadNames(); if (RTM.autoImports) RTM.autoImports(); }
    else setTimeout(wait, 120); };
  wait();
  setTimeout(() => { if (!ready) { ready = true; S.bannerMsg = 'Mostrando la última información disponible; puede no estar actualizada.'; RTM.render(); } }, 15000);
})();
async function loadNames() { if (!S.user || !S.user.profiles) return; try { const ids = [...new Set(RTM.all('audit').map(a=>a.by).concat(RTM.all('activity').map(a=>a.by)).filter(Boolean))].slice(0,100); if (!ids.length) return; const ps = await S.user.profiles(ids); Object.entries(ps||{}).forEach(([k,v]) => { if (v && v.name) S.names[k] = v.name; }); RTM.render(); } catch {} }
// cambia de día a medianoche CDMX sin recargar
setInterval(() => { if (ready && RTM._day !== RTM.today()) { RTM._day = RTM.today(); RTM.bump(); } }, 60000);
})();

/* Arrastrar títulos de columna para cambiar el orden (dedo o mouse) */
(() => { let d = null;
  const clear = () => { document.querySelectorAll('th.droptarget').forEach(t => t.classList.remove('droptarget')); };
  document.addEventListener('pointerdown', e => { const th = e.target.closest('th[data-col]'); if (!th || e.button > 0) return; const t = th.closest('table[data-colkey]'); if (!t) return;
    d = { th, t, x:e.clientX, y:e.clientY, on:false, timer:null, ghost:null };
    if (e.pointerType !== 'mouse') d.timer = setTimeout(() => { if (d) start(e.clientX, e.clientY); }, 250); });
  const start = (x, y) => { d.on = true; d.th.classList.add('dragging'); const g = document.createElement('div'); g.className = 'colghost'; g.textContent = d.th.textContent; document.body.appendChild(g); d.ghost = g; move(x, y); if (navigator.vibrate) try { navigator.vibrate(10); } catch {} };
  const move = (x, y) => { d.ghost.style.left = x + 'px'; d.ghost.style.top = y + 'px'; clear(); const el = document.elementFromPoint(x, y); const tg = el && el.closest && el.closest('th[data-col]'); if (tg && tg !== d.th && tg.closest('table') === d.t) tg.classList.add('droptarget'); };
  document.addEventListener('pointermove', e => { if (!d) return; const dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y);
    if (!d.on) { if (e.pointerType === 'mouse' && dx + dy > 6) start(e.clientX, e.clientY); else if (e.pointerType !== 'mouse' && dx + dy > 10) { clearTimeout(d.timer); d = null; } return; }
    e.preventDefault(); move(e.clientX, e.clientY); }, {passive:false});
  const end = e => { if (!d) return; clearTimeout(d.timer); const was = d; d = null; if (!was.on) return; was.th.classList.remove('dragging'); was.ghost && was.ghost.remove();
    const tg = document.querySelector('th.droptarget'); clear(); if (!tg) return;
    const key = was.t.dataset.colkey, ths = [...was.t.querySelectorAll('thead th[data-col]')].map(t => t.dataset.col);
    const src = was.th.dataset.col, dst = tg.dataset.col, si = ths.indexOf(src), di = ths.indexOf(dst);
    ths.splice(si, 1); ths.splice(di, 0, src);
    let prev = []; try { prev = JSON.parse(localStorage.getItem('rtm_order_'+key) || '[]'); } catch {}
    const order = ths.concat(prev.filter(k => !ths.includes(k)));
    try { localStorage.setItem('rtm_order_'+key, JSON.stringify(order)); } catch {}
    RTM.render(); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', e => { if (d && !d.on) { clearTimeout(d.timer); d = null; } else end(e); });
  document.addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, {passive:false});
  document.addEventListener('contextmenu', e => { if (e.target.closest('th[data-col]')) e.preventDefault(); });
})();
/* Barra inferior: se esconde al bajar, regresa al subir o al llegar arriba */
(() => { let last = window.scrollY, ticking = false;
  const upd = () => { const y = Math.max(0, window.scrollY), d = y - last;
    if (y < 60) document.body.classList.remove('tabsHide');
    else if (d > 6) document.body.classList.add('tabsHide');
    else if (d < -6) document.body.classList.remove('tabsHide');
    if (Math.abs(d) > 6 || y < 60) last = y; ticking = false; };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  window.addEventListener('hashchange', () => { document.body.classList.remove('tabsHide'); last = window.scrollY; });
})();
