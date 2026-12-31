/* RTM ui: shell, navegación, modales, componentes */
'use strict';
(() => {
const { S, esc } = RTM;
const $ = s => document.querySelector(s);
RTM.$ = $;

const IC = {
  inicio:'<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>',
  proyectos:'<path d="M4 21V6l8-3 8 3v15M9 21v-4h6v4M8 9h2M14 9h2M8 13h2M14 13h2"/>',
  unidades:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h3M13 7h3M8 11h3M13 11h3M8 15h3M13 15h3"/>',
  clientes:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.6 3.1 2.4 3.5 5.5"/>',
  operaciones:'<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
  cobranza:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
  comisiones:'<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2s1 1.7 2.7 2.1 2.8 1 2.8 2.3-1.2 2.1-2.8 2.1c-1.2 0-2.2-.5-2.8-1.4M12 6.5V8M12 16.6v1"/>',
  documentos:'<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>',
  pendientes:'<path d="M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11"/>',
  ia:'<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18.5 15l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>',
  ajustes:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  analizar:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h4"/>',
  mas:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]||''}</svg>`;
RTM.icon = icon;

const NAV = [['inicio','Inicio'],['proyectos','Proyectos'],['unidades','Unidades'],['clientes','Clientes'],['operaciones','Operaciones'],['cobranza','Cobranza'],['comisiones','Comisiones RTM','admin'],['documentos','Documentos'],['pendientes','Pendientes'],['analizar','Analizador de deals'],['ia','Asistente IA','admin'],['ajustes','Ajustes']];
RTM.renderNav = () => {
  const r = RTM.route().base, D = RTM.D();
  const verif = D.pays.filter(p => D.payInfo.get(p.id).st === 'reportado').length;
  const late = D.obls.filter(o => D.oInfo.get(o.id).st === 'vencida').length;
  const tasks = D.tasks.filter(x => !x.done && x.due && x.due <= D.today).length;
  const ct = { cobranza: verif + late, pendientes: tasks };
  $('#nav').innerHTML = NAV.filter(n => !n[2] || S.role === 'admin').map(([k,l]) => `<a href="#${k}" class="${r===k?'on':''}">${icon(k)}${esc(l)}${ct[k]?`<span class="ct">${ct[k]}</span>`:''}</a>`).join('');
  const tabs = [['inicio','Inicio'],['proyectos','Proyectos'],['clientes','Clientes'],['cobranza','Cobranza'],['mas','Más']];
  const inMore = !['inicio','proyectos','clientes','cobranza','proyecto','cliente'].includes(r);
  $('#tabs').innerHTML = tabs.map(([k,l]) => `<a href="#${k}" class="${(r===k||(k==='mas'&&inMore)||(k==='proyectos'&&r==='proyecto')||(k==='clientes'&&r==='cliente'))?'on':''}">${icon(k)}<span>${l}${ct[k]?` · ${ct[k]}`:''}</span></a>`).join('');
  const roleL = {admin:'Administrador', secretaria:'Secretaria / colaborador', consulta:'Consulta (solo lectura)'}[S.role];
  $('#sideFoot').innerHTML = `<div>${esc(roleL)}</div><div style="margin-top:6px">${S.space==='demo'?'<span class="pill b">Viendo datos DEMO</span>':'<span class="pill g">Operación real</span>'}</div>`;
  const logo = S.settings.logoUrl;
  ['#logoSlot','#logoSlotM'].forEach(s => { const el=$(s); if(!el) return; el.innerHTML = logo && logo.startsWith('/_blob/') ? `<img alt="RTM" src="${esc(logo)}">` : 'RTM'; });
  $('#banner').className = S.space==='demo' ? 'demo' : '';
  $('#banner').textContent = S.space==='demo' ? 'Estás viendo datos DEMO ficticios, separados de la operación real. Cámbialo en Ajustes.' : (S.bannerMsg || '');
};

/* rutas: #base o #base-id */
RTM.route = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'inicio'; const i = h.indexOf('-'); return i>0 ? {base:h.slice(0,i), id:h.slice(i+1)} : {base:h, id:null}; };
RTM.go = h => { if (location.hash.slice(1) === h) RTM.render(); else location.hash = h; };

/* modal */
let onClose = null;
RTM.modal = (html, opt={}) => {
  $('#mbody').innerHTML = html; $('.sheet').className = 'sheet' + (opt.wide ? ' wide' : '');
  $('#modal').hidden = false; onClose = opt.onClose || null; document.body.style.overflow = 'hidden';
  const f = $('#mbody').querySelector('[autofocus]'); if (f && matchMedia('(min-width:900px)').matches) f.focus();
  $('#mbody').scrollTop = 0; $('.sheet').scrollTop = 0;
};
RTM.closeModal = () => { $('#modal').hidden = true; $('#mbody').innerHTML = ''; document.body.style.overflow = ''; const f = onClose; onClose = null; if (f) f(); RTM.render(); };
RTM.mhead = (title, sub='') => `<div class="mh"><div style="flex:1"><h2>${esc(title)}</h2>${sub?`<div class="mut sm" style="margin-top:4px">${sub}</div>`:''}</div><button class="btn gh" type="button" data-act="close" aria-label="Cerrar">✕</button></div>`;
RTM.toast = (msg, ms=2600) => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(()=>t.hidden=true, ms); };
RTM.confirmBox = (title, text, okLabel='Confirmar', danger=false) => new Promise(res => {
  const prev = $('#mbody').innerHTML, wasOpen = !$('#modal').hidden, prevWide = $('.sheet').className;
  const box = document.createElement('div'); box.id='cbox';
  box.style.cssText='position:fixed;inset:0;z-index:70;background:rgb(30 25 15/.5);display:grid;place-items:center;padding:20px';
  box.innerHTML = `<div class="card" style="max-width:440px;width:100%"><h2>${esc(title)}</h2><p class="mut">${text}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-c="0">Cancelar</button><button class="btn ${danger?'dan':'pri'}" data-c="1">${esc(okLabel)}</button></div></div>`;
  document.body.appendChild(box);
  box.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; box.remove(); res(b.dataset.c === '1'); });
});
RTM.ask = (title, label, def='') => new Promise(res => {
  const box = document.createElement('div');
  box.style.cssText='position:fixed;inset:0;z-index:70;background:rgb(30 25 15/.5);display:grid;place-items:center;padding:20px';
  box.innerHTML = `<form class="card" style="max-width:440px;width:100%"><h2>${esc(title)}</h2><label class="fl" style="margin:14px 0">${esc(label)}<textarea name="v" required>${esc(def)}</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-c="0">Cancelar</button><button class="btn pri">Aceptar</button></div></form>`;
  document.body.appendChild(box);
  box.querySelector('[data-c]').onclick = () => { box.remove(); res(null); };
  box.querySelector('form').onsubmit = e => { e.preventDefault(); const v = new FormData(e.target).get('v'); box.remove(); res(String(v).trim() || null); };
});

/* componentes */
const P = RTM.pill = (txt, cls='') => `<span class="pill ${cls}">${esc(txt)}</span>`;
RTM.stPill = {
  com: s => P({disponible:'Disponible', apartada:'Apartada', vendida:'Vendida', bloqueada:'Bloqueada', no_disponible:'No disponible'}[s]||s, {disponible:'g', apartada:'a', vendida:'b'}[s]||''),
  cob: s => s==='—' ? '<span class="mut">—</span>' : P({al_corriente:'Al corriente', con_atraso:'Con atraso', liquidada:'Liquidada'}[s]||s, {al_corriente:'g', con_atraso:'r', liquidada:'b'}[s]),
  ent: s => s==='—' ? '<span class="mut">—</span>' : P({pendiente:'Entrega pendiente', escriturada:'Escriturada', entregada:'Entregada'}[s]||s, {entregada:'g', escriturada:'b'}[s]||''),
  obl: (s, late) => P({pendiente:'Pendiente', parcial:'Parcial', vencida: late ? `Vencida · ${late} d` : 'Vencida', pagada:'Pagada', cancelada:'Cancelada'}[s]||s, {parcial:'a', vencida:'r', pagada:'g'}[s]||''),
  pay: s => P({reportado:'Por verificar', verificado:'Verificado', rechazado:'Rechazado', revertido:'Revertido', cancelado:'Cancelado'}[s]||s, {reportado:'a', verificado:'g', rechazado:'r', revertido:'r'}[s]||''),
  deal: s => P(RTM.K.dealStage[s]||s, {apartado:'a', vendido:'b', cancelado:'r', negociacion:''}[s]),
  com2: s => P({estimada:'Estimada', devengada:'Devengada', parcial:'Cobro parcial', cobrada:'Cobrada', cancelada:'Cancelada'}[s]||s, {devengada:'a', parcial:'a', cobrada:'g', cancelada:'r'}[s]||''),
  doc: s => P(RTM.K.docStatus[s]||s, {aprobado:'g', firmado:'g', revision:'a', vencido:'r'}[s]||''),
};
RTM.demoTag = r => r && r.space === 'demo' ? '<span class="demo-badge">DEMO</span>' : '';
RTM.empty = (title, text='', btn='') => `<div class="empty card"><b>${esc(title)}</b>${text?`<div>${text}</div>`:''}${btn?`<div style="margin-top:14px">${btn}</div>`:''}</div>`;
RTM.table = (heads, rows, opt={}) => rows.length ? `<div class="tbl"><div class="scroll"><table class="${opt.stack===false?'':'stack'}"${opt.colkey?` data-colkey="${esc(opt.colkey)}"`:''}><thead><tr>${heads.map(h => `<th class="${h[1]||''}"${h[2]?` data-col="${esc(h[2])}"`:''}>${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div></div>` : (opt.empty || RTM.empty('Sin registros'));
RTM.kv = pairs => `<dl class="kv">${pairs.filter(p => p).map(([k,v]) => `<dt>${esc(k)}</dt><dd>${v ?? '—'}</dd>`).join('')}</dl>`;

/* WhatsApp: mensaje preparado, el usuario lo revisa y envía */
RTM.waLink = (phone, text) => { let d = String(phone||'').replace(/\D/g,''); if (d.length === 10) d = '52' + d; return d ? `https://wa.me/${d}?text=${encodeURIComponent(text||'')}` : null; };

/* búsqueda global */
RTM.search = q => {
  q = RTM.norm(q); if (q.length < 2) return [];
  const D = RTM.D(), out = [], qd = q.replace(/\D/g,'');
  D.clients.forEach(c => { const hay = RTM.norm([c.name, c.email, c.legalRep].join(' ')); const ph = String(c.phone||'').replace(/\D/g,'') + ' ' + String(c.whatsapp||'').replace(/\D/g,'');
    if (hay.includes(q) || (qd.length>=4 && ph.includes(qd))) out.push({t:'Cliente', l:c.name, s:[c.phone, c.email].filter(Boolean).join(' · '), h:'cliente-'+c.id}); });
  D.projects.forEach(p => { if (RTM.norm([p.name, p.code, p.developer, p.address].join(' ')).includes(q)) out.push({t:'Proyecto', l:p.name, s:p.developer||'', h:'proyecto-'+p.id}); });
  D.units.forEach(u => { const p = RTM.get('projects', u.projectId); if (RTM.norm([u.code, u.number, u.tower, p && p.name].join(' ')).includes(q)) out.push({t:'Unidad', l:u.code, s:(p?p.name:'')+' · '+({disponible:'Disponible',apartada:'Apartada',vendida:'Vendida'}[D.unitInfo.get(u.id).com]||''), h:'unidad-'+u.id}); });
  D.deals.forEach(x => { if (RTM.norm(RTM.dealLabel(x)).includes(q) && !out.some(o=>o.h==='operacion-'+x.id)) out.push({t:'Operación', l:RTM.dealLabel(x), s:RTM.K.dealStage[x.stage]||'', h:'operacion-'+x.id}); });
  return out.slice(0, 30);
};
})();

/* Que ningún número grande se salga de su recuadro: si no cabe, se hace más chico hasta que quepa */
(() => {
  const SEL = '.wd .wv, .dl-kp b, .big.num';
  const fit = el => { el.style.fontSize = ''; if (el.scrollWidth <= el.clientWidth + 1) return;
    let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (el.scrollWidth > el.clientWidth + 1 && fs > 13 && n++ < 30) { fs -= 1; el.style.fontSize = fs + 'px'; } };
  const all = () => document.querySelectorAll(SEL).forEach(fit);
  let t; const later = () => { clearTimeout(t); t = setTimeout(() => requestAnimationFrame(all), 40); };
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', later); addEventListener('orientationchange', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  RTM.fitNums = all;
})();
