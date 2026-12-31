/* RTM vistas */
'use strict';
(() => {
const { S, esc, fmtM, fmtD, fmtT, fmtTL, K, pill, stPill, table, kv, empty, demoTag } = RTM;
const V = RTM.V = {};
const tabState = RTM.tabState = {};
/* Etapas: cada paquete del proyecto (p. ej. "Etapa 1 · primera compra") funciona como etapa */
RTM.blockOf = unitId => { const u = RTM.get('units', unitId); if (!u) return null; const p = RTM.get('projects', u.projectId); return p && (p.blocks||[]).find(b => (b.unitIds||[]).includes(unitId)) || null; };
RTM.blockShort = b => b ? String(b.name||'').split(' · ')[0].trim() : '';
RTM.etapaOf = unitId => RTM.blockShort(RTM.blockOf(unitId));
RTM.etapaPill = unitId => { const u = RTM.get('units', unitId); if (!u || RTM.projEtapas(u.projectId).length < 2) return ''; const e = RTM.etapaOf(unitId); return e ? ' '+pill(e,'b') : ''; };
RTM.projEtapas = pid => { const p = RTM.get('projects', pid); return p ? (p.blocks||[]).filter(b => (b.unitIds||[]).length) : []; };
RTM.etapaChips = (key, pid) => { const bl = RTM.projEtapas(pid); if (bl.length < 2) return ''; const f = tabState[key] || '';
  return `<div class="chips">${[['','Todas las etapas']].concat(bl.map(b=>[b.id, RTM.blockShort(b)])).map(([k,l])=>`<button type="button" data-act="chip" data-key="${esc(key)}" data-v="${esc(k)}" class="${f===k?'on':''}">${esc(l)}</button>`).join('')}</div>`; };
RTM.inEtapa = (key, unitId) => { const f = tabState[key] || ''; if (!f) return true; const b = RTM.blockOf(unitId); return !!b && b.id === f; };
RTM.etapaSummary = pid => { const D = RTM.D(), bl = RTM.projEtapas(pid); if (!bl.length) return '';
  const adm = S.role === 'admin';
  const rows = bl.map(b => { const ids = new Set(b.unitIds||[]); const ds = D.deals.filter(x => x.projectId === pid && ids.has(x.unitId) && ['apartado','vendido'].includes(x.stage)); const dset = new Set(ds.map(x=>x.id));
    const cs = D.coms.filter(c => !c.cancelled && dset.has(c.dealId)); const cur = (ds[0]||{}).currency || 'MXN';
    const sum = f => cs.reduce((a,c)=>a+f(c, D.comInfo.get(c.id)),0);
    const sold = ds.reduce((a,x)=>a+(x.priceCents||0),0);
    return `<tr><td><b>${esc(RTM.blockShort(b))}</b><div class="sm mut">${esc(String(b.name||'').split(' · ').slice(1).join(' · '))}</div></td><td class="n num">${ids.size}</td><td class="n num">${ds.length}</td><td class="n num">${esc(fmtM(sold,cur))}</td>${adm?`<td class="n num">${esc(fmtM(sum(c=>c.cents||0),cur))}</td><td class="n num">${esc(fmtM(sum((c,i)=>i.rec),cur))}</td><td class="n num">${esc(fmtM(sum((c,i)=>i.pend),cur))}</td><td class="n num">${esc(fmtM(sum((c,i)=>i.broker),cur))}</td><td class="n num">${esc(fmtM(sum((c,i)=>i.brokerPend),cur))}</td><td class="n num"><b>${esc(fmtM(sum((c,i)=>i.net),cur))}</b></td>`:''}</tr>`; });
  const head = [['Etapa'],['Unidades','n'],['Vendidas','n'],['Total vendido','n']].concat(adm?[['Comisión RTM','n'],['Cobrado','n'],['Por cobrar','n'],['A vendedores','n'],['Vendedores por pagar','n'],['Neto RTM','n']]:[]);
  return `<div class="sec"><h2>Resumen por etapa</h2>${table(head, rows)}</div>`; };
const tabs = (key, list, def) => { const cur = tabState[key] || def || list[0][0]; return { cur, html: `<div class="tabs2">${list.map(([k,l]) => `<button type="button" data-act="tab" data-key="${esc(key)}" data-v="${esc(k)}" class="${cur===k?'on':''}">${esc(l)}</button>`).join('')}</div>` }; };
const ro = () => S.role === 'consulta';
const btn = (label, act, data={}, cls='') => `<button type="button" class="btn ${cls}" data-act="${act}" ${Object.entries(data).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;
RTM.btn = btn;
const sumCur = m => [...m.values()].reduce((a,b)=>a+b,0);
/* ---------- Expediente del cliente (documentos requeridos) ---------- */
RTM.expPill = cid => { const D = RTM.D(); if (!(D.dealsByClient.get(cid)||[]).some(x => x.stage !== 'cancelado')) return '<span class="mut">—</span>'; const r = D.clientReq(cid); return r.complete ? pill('✓ Completo','g') : pill(`Faltan ${r.total - r.done}`,'r'); };
RTM.reqCard = (cid, named) => { const r = RTM.D().clientReq(cid);
  return `<div class="card" style="margin-bottom:14px"><div class="row"><h3 style="flex:1">${named?`<a href="#cliente-${esc(cid)}">${esc(RTM.clientName(cid))}</a> · `:''}Expediente</h3>${r.complete?pill('✓ Completo','g'):pill(`${r.done} de ${r.total}`,'a')}</div>
    ${r.complete?'<div class="okb" style="margin-top:10px">✓ Ya entregó todos los documentos. Sirven para todos sus departamentos.</div>':''}
    <div class="list" style="margin-top:8px">${r.items.map(i => `<div><span style="flex:1">${i.st==='ok'?'<b style="color:var(--g)">✓</b>':i.req.optional?'<span class="mut">○</span>':'<span class="r">✗</span>'} ${esc(i.req.label)}${i.docs[0]?` <span class="sm mut">· <a href="${esc(i.docs[0].url)}" target="_blank" rel="noopener">${esc(i.docs[0].name||'ver')}</a></span>`:''}</span>${i.st==='ok'?pill('Entregado','g')+(RTM.can('doc')?' '+btn('Editar','docManage',{id:i.docs[0].id},'sm'):''):(i.req.optional?pill('Opcional'):pill('Falta','r'))+(RTM.can('doc')?' '+btn('Subir','upload',{t:'client',id:cid,cat:i.req.key},'sm'):'')}</div>`).join('')}</div></div>`; };
/* ---------- Muebles (servicio de amueblado con diseñadoras) ---------- */
RTM.furn = x => { const f = (x && x.furniture) || {}; const pays = (f.payments||[]).slice().sort((a,b)=>(a.date||'')<(b.date||'')?-1:1);
  const total = f.want === 'si' ? (f.totalCents||0) : 0, paid = f.want === 'si' ? pays.reduce((a,p)=>a+(p.cents||0),0) : 0;
  return { want: f.want || '', total, paid, bal: Math.max(total - paid, 0), over: Math.max(paid - total, 0), pays, designer: f.designer || '', notes: f.notes || '', cur: (x && x.currency) || 'MXN' }; };
RTM.furnPill = x => { const m = RTM.furn(x); if (m.want === 'no') return pill('No'); if (m.want !== 'si') return pill('Por definir','a');
  if (!m.total) return pill('Sí','a')+'<div class="sm" style="color:var(--amb)">Falta monto</div>'; return m.bal ? pill('Sí','a')+`<div class="sm mut num">Falta ${esc(fmtM(m.bal,m.cur))}</div>` : pill('Sí · liquidado','g'); };
RTM.furnTable = (deals, pid) => { const D = RTM.D(); const act = deals.filter(x => x.stage !== 'cancelado').slice().sort((a,b)=>RTM.unitLabel(a.unitId).localeCompare(RTM.unitLabel(b.unitId),'es',{numeric:true}));
  const si = act.filter(x => RTM.furn(x).want === 'si'), sinDef = act.filter(x => !RTM.furn(x).want);
  const cur = (act[0]||{}).currency || 'MXN', tot = si.reduce((a,x)=>a+RTM.furn(x).total,0), pag = si.reduce((a,x)=>a+RTM.furn(x).paid,0);
  const head = `<div class="hero" style="margin-bottom:14px"><div class="big3"><div><div class="l">Deptos con muebles</div><div class="v">${si.length} de ${act.length}</div>${sinDef.length?`<div class="sm" style="color:var(--amb)">${sinDef.length} por definir</div>`:''}</div><div data-act="furnDetail" data-pid="${esc(pid)}" data-f="todos" role="button" tabindex="0" style="cursor:pointer"><div class="l">Total muebles ›</div><div class="v">${esc(fmtM(tot,cur))}</div></div><div data-act="furnDetail" data-pid="${esc(pid)}" data-f="cobrado" role="button" tabindex="0" style="cursor:pointer"><div class="l">Cobrado ›</div><div class="v gr">${esc(fmtM(pag,cur))}</div><div class="sm mut">Toca para ver quién pagó</div></div></div>
    <div data-act="furnDetail" data-pid="${esc(pid)}" data-f="falta" role="button" tabindex="0" style="cursor:pointer"><div class="l sm mut">Falta por cobrar ›</div><div class="v" style="font:500 26px/1.2 Fraunces,serif">${esc(fmtM(Math.max(tot-pag,0),cur))}</div><div class="sm mut" style="margin-top:8px">Servicio de amueblado con las diseñadoras. Toca un depto para ver sus pagos de muebles.</div></div></div>`;
  const rows = act.map(x => { const m = RTM.furn(x);
    return `<tr class="lk" data-go="operacion-${esc(x.id)}" data-tab="mue"><td><b>${esc(RTM.unitLabel(x.unitId))}</b>${RTM.etapaPill(x.unitId)}</td><td>${esc((x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', '))}</td><td>${m.want==='si'?pill('Sí','g'):m.want==='no'?pill('No'):pill('Por definir','a')}</td><td class="n num">${m.want==='si'?esc(fmtM(m.total,m.cur)):'—'}</td><td class="n num">${m.want==='si'?esc(fmtM(m.paid,m.cur)):'—'}</td><td class="n num">${m.want==='si'?`<b>${esc(fmtM(m.bal,m.cur))}</b>`:'—'}</td><td class="sm">${esc(m.designer)||'<span class="mut">—</span>'}</td><td>${RTM.can('all')?btn('Editar','editFurn',{id:x.id},'sm'):''}</td></tr>`; });
  return head + table([['Unidad'],['Cliente'],['¿Muebles?'],['Total','n'],['Pagado','n'],['Falta','n'],['Diseñadoras'],['']], rows, {empty:empty('Sin operaciones', 'Cuando haya operaciones en este proyecto aparecen aquí para marcar si llevan muebles.')}); };

/* ======================= INICIO ======================= */
const impBox = () => { if (S.role !== 'admin') return ''; const p = RTM.all('imports').filter(i => i.status === 'pendiente');
  return p.length ? `<div class="okb" style="margin-bottom:18px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1"><b>Importación lista para revisar:</b> ${p.map(i=>esc(i.title)).join(', ')}</span><a class="btn sm pri" href="#importar-${esc(p[0].id)}">Revisar</a></div>` : ''; };
V.inicio = () => {
  const D = RTM.D(), t = D.today, [w0,w1] = RTM.weekRange(), [m0,m1] = RTM.monthRange();
  const inv = {disponible:0, apartada:0, vendida:0, otro:0};
  D.units.forEach(u => { const s = D.unitInfo.get(u.id).com; inv[s in inv ? s : 'otro']++; });
  const totU = D.units.length || 1;
  const k = RTM.kpis();
  const card = (key, label, val, note, cls='') => `<div class="card kpi ${cls}" data-act="kpi" data-k="${key}" role="button" tabindex="0"><div class="l">${esc(label)}</div><div class="v ${val.length>22?'sm':''}">${val}</div><div class="n">${note}</div></div>`;
  const hour = +new Intl.DateTimeFormat('en-US',{timeZone:RTM.TZ,hour:'numeric',hour12:false}).format(new Date());
  const hi = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const prio = D.tasks.filter(x => !x.done).sort((a,b) => (a.due||'9')<(b.due||'9')?-1:1).slice(0,6);
  const holds = D.deals.filter(x => x.stage==='apartado' && x.holdExpires && x.holdExpires <= RTM.addDays(t,7)).sort((a,b)=>a.holdExpires<b.holdExpires?-1:1);
  const nextAct = D.clients.filter(c => c.nextAction && c.nextAction.text && c.nextAction.due && c.nextAction.due <= RTM.addDays(t,3)).sort((a,b)=>a.nextAction.due<b.nextAction.due?-1:1).slice(0,6);
  if (!D.projects.length && !D.clients.length) return `${impBox()}<div class="ph"><div><h1>${hi}, Joseph</h1><div class="sub">${fmtD(t)} · Ciudad de México</div></div></div>
    ${empty('Tu plataforma está lista', S.space==='real' ? 'Empieza registrando tu primer proyecto o cliente. Puedes ver un ejemplo completo con datos ficticios en Ajustes → Datos demo.' : 'Aún no hay datos demo.', RTM.can('all') ? btn('Nuevo proyecto','newProject',{},'pri')+' '+btn('Nuevo cliente','newClient') : '')}`;
  const first = (S.myName || 'Joseph').split(' ')[0], ini = (S.myName || 'Joseph').split(/\s+/).map(w => w[0]).slice(0,2).join('').toUpperCase();
  const ICO = { cash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.7 5 3.2 5 1.3 5 3.3-2.2 3.2-5 3.2-5-1.2-5-3.1"/></svg>', check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>', pct:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>', sofa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h4v4h10v-4h4v6H3zM6 17v2M18 17v2"/></svg>', doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M14 3H6v18h12V7zM14 3v4h4"/></svg>', key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/></svg>', bld:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2"/></svg>' };
  const wm = (m, z='$0') => { const e = m ? [...m.entries()].filter(([,v])=>v) : []; if (!e.length) return z; return e.map(([cur,v]) => { const p = v/100, a = Math.abs(p); const n = a >= 1e6 ? (p/1e6).toLocaleString('es-MX',{maximumFractionDigits: a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2}) + ' M' : Math.round(p).toLocaleString('es-MX'); return '$' + n + (cur && cur!=='MXN' ? ' '+cur : ''); }).join(' + '); };
  const wd = (key, cls, icon, label, val, note, extra='') => `<button type="button" class="wd ${cls}" data-act="kpi" data-k="${key}"><span class="wl"><i>${ICO[icon]}</i>${esc(label)}</span><span class="wv num">${val}</span><span class="wn">${note}</span>${extra}</button>`;
  const fu = D.deals.filter(x => x.stage !== 'cancelado' && RTM.furn).map(x => RTM.furn(x)).filter(f => f.want === 'si'); const fuT = fu.reduce((a,f)=>a+f.total,0), fuP = fu.reduce((a,f)=>a+f.paid,0);
  const late = sumCur(k.vencido.tot) > 0;
  return `${impBox()}<div class="io-head"><div style="flex:1"><div class="io-date">${esc(new Intl.DateTimeFormat('es-MX',{timeZone:RTM.TZ,weekday:'long',day:'numeric',month:'long'}).format(new Date()))}</div><h1>${hi}, ${esc(first)}</h1></div><a class="io-ava" href="#ajustes" aria-label="Ajustes">${esc(ini)}</a></div>
  <div class="io-w">
    <div class="wd big ${late?'al':''}" data-act="kpi" data-k="vencido" role="button" tabindex="0"><span class="wl"><i>${ICO.cash}</i>Cobranza</span><span class="wv num">${late ? wm(k.vencido.tot) : 'Todo al corriente'}</span><span class="wn">${late ? `vencido de ${new Set(k.vencido.items.map(o=>o.clientId)).size} cliente(s) · atraso máximo ${k.vencido.maxLate} días` : 'Ningún cliente tiene pagos vencidos'}</span>
      <span class="wbtns">${btn(late?'Ver vencidos':'Ver cobranza','go',{to:'cobranza'},'sm')}${RTM.can('payment')?btn('Registrar pago','newPayment',{},'sm pri'):''}</span></div>
    ${wd('semana','blue','cal','Esta semana', wm(k.semana.tot), `${k.semana.items.length} pago(s) por cobrar`)}
    ${wd('verificar', k.verificar.items.length?'amb':'gray','check','Por verificar', String(k.verificar.items.length), k.verificar.items.length ? wm(k.verificar.tot) : 'Nada pendiente')}
    ${S.role==='admin' ? wd('comisiones','','pct','Comisiones', wm(k.comisiones.tot), `por cobrar · cobrado ${wm(k.comisiones.cob)}`) : ''}
    ${fuT ? `<button type="button" class="wd gold" data-act="go" data-to="proyectos"><span class="wl"><i>${ICO.sofa}</i>Muebles</span><span class="wv num">${esc('$'+Math.round((fuT-fuP)/100).toLocaleString('es-MX'))}</span><span class="wn">por cobrar de ${esc('$'+Math.round(fuT/100).toLocaleString('es-MX'))}</span><span class="wb"><b style="width:${Math.round(fuP/fuT*100)}%;background:var(--gold)"></b></span></button>` : ''}
    ${wd('docs', k.docs.items.length?'amb':'gray','doc','Documentos', String(k.docs.items.length), k.docs.items.length ? 'clientes con expediente incompleto' : 'Todos completos')}
    ${wd('escrituras','gray','key','Entregas', String(k.escrituras.items.length), 'firmas y entregas en 60 días')}
    ${wd('inv','gray','bld','Inventario', `${inv.disponible} <span class="wn">disponibles</span>`, `${inv.apartada} apartadas · ${inv.vendida} vendidas`, `<span class="wb" style="display:flex"><b style="width:${inv.disponible/totU*100}%;background:var(--g);border-radius:0"></b><b style="width:${inv.apartada/totU*100}%;background:var(--amb);border-radius:0"></b><b style="width:${inv.vendida/totU*100}%;background:var(--blue);border-radius:0"></b></span>`)}
  </div>
  <div class="io-cols">
    <div><div class="io-sec"><h2>Para hoy</h2>${RTM.can('task')?`<button type="button" class="btn gh sm" data-act="newTask">＋ Tarea</button>`:''}</div>
      <div class="io-list list">${prio.length ? prio.map(RTM.taskRow).join('') : '<div class="mut">Sin pendientes abiertos.</div>'}</div></div>
    <div><div class="io-sec"><h2>Clientes por atender</h2><a href="#clientes">Ver todos</a></div>
      <div class="io-list">${nextAct.length ? nextAct.map(c => `<a href="#cliente-${esc(c.id)}"><span style="flex:1">${esc(c.name)}<span class="sm mut" style="display:block">${esc(c.nextAction.text)}</span></span><span class="pill ${c.nextAction.due<t?'r':c.nextAction.due===t?'a':''}">${fmtD(c.nextAction.due)}</span><span class="chev">›</span></a>`).join('') : '<div class="mut">Nadie con siguiente acción para estos días.</div>'}
      ${holds.map(x => `<a href="#operacion-${esc(x.id)}"><span style="flex:1">${esc(RTM.dealLabel(x))}<span class="sm mut" style="display:block">Apartado</span></span><span class="pill ${x.holdExpires<t?'r':'a'}">${x.holdExpires<t?'Venció':'Vence'} ${fmtD(x.holdExpires)}</span><span class="chev">›</span></a>`).join('')}</div></div>
  </div>`;
};

/* indicadores con su detalle de cálculo */
RTM.kpis = () => {
  const D = RTM.D(), t = D.today, [w0,w1] = RTM.weekRange(), [m0,m1] = RTM.monthRange();
  const open = D.obls.filter(o => !o.cancelled && D.oInfo.get(o.id).bal > 0 && D.dealInfo.get(o.dealId) && RTM.get('deals',o.dealId).stage !== 'cancelado');
  const T = (items, f) => items.reduce((m,x) => RTM.add(m, x.currency||'MXN', f(x)), new Map());
  const k = {};
  const vend = D.deals.filter(x => ['apartado','vendido'].includes(x.stage) && (x.soldDate||x.date) >= m0 && (x.soldDate||x.date) <= m1);
  k.ventas = { items:vend, tot:T(vend, x => x.priceCents) };
  k.pendiente = { items:open, tot:T(open, o => D.oInfo.get(o.id).bal) };
  const sem = open.filter(o => o.due >= w0 && o.due <= w1), mes = open.filter(o => o.due >= m0 && o.due <= m1);
  k.semana = { items:sem, tot:T(sem, o => D.oInfo.get(o.id).bal) };
  k.mes = { items:mes, tot:T(mes, o => D.oInfo.get(o.id).bal) };
  const ven = open.filter(o => D.oInfo.get(o.id).st === 'vencida');
  k.vencido = { items:ven, tot:T(ven, o => D.oInfo.get(o.id).bal), maxLate: ven.reduce((a,o)=>Math.max(a,D.oInfo.get(o.id).late),0) };
  const ver = D.pays.filter(p => D.payInfo.get(p.id).st === 'reportado');
  k.verificar = { items:ver, tot:T(ver, p => p.cents) };
  const coms = D.coms.filter(c => !c.cancelled);
  k.comisiones = { items:coms.filter(c=>D.comInfo.get(c.id).pend>0), tot:T(coms, c => D.comInfo.get(c.id).pend), cob:T(coms, c => D.comInfo.get(c.id).rec) };
  const inc = [], seenC = new Set();
  D.deals.filter(x => ['apartado','vendido'].includes(x.stage)).forEach(x => (x.buyers||[]).forEach(b => { if (seenC.has(b.clientId)) return; seenC.add(b.clientId); const r = D.clientReq(b.clientId); if (!r.complete) inc.push({client:b.clientId, miss:r.items.filter(s => s.st !== 'ok' && !s.req.optional)}); }));
  k.docs = { items:inc };
  const h = RTM.addDays(t, 60), esc2 = [];
  D.deals.filter(x => x.stage!=='cancelado').forEach(x => { const c = x.closing||{}; [['Firma de escritura', c.deed], ['Entrega física', c.delivery]].forEach(([l,e]) => { if (e && e.planned && !e.actual && e.planned <= h) esc2.push({deal:x, label:l, date:e.planned}); }); });
  k.escrituras = { items:esc2.sort((a,b)=>a.date<b.date?-1:1) };
  return k;
};
RTM.oblRow = (o, opt={}) => {
  const D = RTM.D(), i = D.oInfo.get(o.id), x = RTM.get('deals', o.dealId);
  return `<tr class="lk" data-go="operacion-${esc(o.dealId)}">${opt.client!==false?`<td>${esc(RTM.clientName(o.clientId))}</td>`:''}<td>${esc(RTM.unitLabel(o.unitId))}</td><td>${esc(o.concept)}${o.inPrice===false?' <span class="pill">fuera de precio</span>':''}</td><td class="num">${fmtD(o.due)}</td><td class="n num">${esc(fmtM(o.cents,o.currency))}</td><td class="n num">${esc(fmtM(i.paid,o.currency))}</td><td class="n num"><b>${esc(fmtM(i.bal,o.currency))}</b>${i.rep?`<div class="sm" style="color:var(--amb)">${esc(fmtM(i.rep,o.currency))} por verificar</div>`:''}</td><td>${esc(K.benef[o.benef]||o.benef||'')}</td><td>${stPill.obl(i.st,i.late)}</td></tr>`;
};
RTM.oblHeads = (client=true) => [...(client?[['Cliente']]:[]),['Unidad'],['Concepto'],['Vence'],['Importe','n'],['Pagado verificado','n'],['Saldo','n'],['Recibe'],['Estado']];
RTM.kpiDetail = key => {
  const k = RTM.kpis()[key] || {}, D = RTM.D();
  const sortDue = a => a.slice().sort((x,y)=>(x.due||'9')<(y.due||'9')?-1:1);
  const oT = items => table(RTM.oblHeads(), sortDue(items).map(o=>RTM.oblRow(o)), {empty:empty('Sin obligaciones')});
  const map = {
    inv: ['Inventario', 'Estado comercial de cada unidad. Una unidad con operación activa en etapa “Apartado” cuenta como apartada; en “Vendido”, como vendida. Las demás usan el estado capturado en la unidad.', () => RTM.unitTable(D.units)],
    ventas: ['Ventas del mes', 'Suma del precio final de las operaciones apartadas o vendidas con fecha de venta en el mes, agrupada por moneda. Es el valor de los departamentos vendidos: <b>no es ingreso de RTM</b>; los ingresos propios están en Comisiones.', () => table([['Fecha'],['Operación'],['Etapa'],['Precio final','n']], k.items.map(x => `<tr class="lk" data-go="operacion-${esc(x.id)}"><td>${fmtD(x.soldDate||x.date)}</td><td>${esc(RTM.dealLabel(x))}</td><td>${stPill.deal(x.stage)}</td><td class="n num">${esc(fmtM(x.priceCents,x.currency))}</td></tr>`))],
    pendiente: ['Pendiente de pago de clientes', 'Suma del saldo de todas las obligaciones activas (importe menos pagos <b>verificados</b> aplicados). Los pagos reportados sin verificar no reducen este saldo. Incluye pagos que se hacen al desarrollador y a terceros.', () => oT(k.items)],
    semana: ['Cobros programados esta semana', 'Saldo de obligaciones que vencen de lunes a domingo de la semana actual (hora de Ciudad de México).', () => oT(k.items)],
    mes: ['Cobros programados este mes', 'Saldo de obligaciones que vencen dentro del mes calendario actual.', () => oT(k.items)],
    vencido: ['Importe vencido', 'Obligaciones con fecha de vencimiento anterior a hoy y saldo verificado pendiente. Días de atraso = hoy − fecha de vencimiento.', () => oT(k.items)],
    verificar: ['Pagos por verificar', 'Pagos registrados (con o sin comprobante) que aún no se verifican. No liquidan ninguna obligación hasta que un administrador los verifique.', () => RTM.payTable(k.items)],
    comisiones: ['Comisiones RTM por cobrar', 'Ingresos propios de RTM: importe de cada comisión menos lo cobrado. Estimada = aún no se genera el derecho; devengada = ya se generó y se puede cobrar. Independiente de los pagos del cliente.', () => RTM.comTable(k.items)],
    docs: ['Documentación incompleta', 'Los documentos se piden por cliente: lo que ya entregó sirve para todos sus departamentos. Cuando sube todos, su expediente queda con ✓.', () => table([['Cliente'],['Departamentos'],['Le falta']], k.items.map(r => `<tr class="lk" data-go="cliente-${esc(r.client)}" data-tab="doc"><td><b>${esc(RTM.clientName(r.client))}</b></td><td class="sm">${(D.dealsByClient.get(r.client)||[]).filter(x=>x.stage!=='cancelado').map(x=>esc(RTM.unitLabel(x.unitId))).join(', ')}</td><td>${r.miss.map(m => `${pill('Falta','r')} ${esc(m.req.label)}`).join('<br>')}</td></tr>`))],
    escrituras: ['Próximas escrituraciones y entregas', 'Eventos con fecha prevista en los próximos 60 días (o ya pasada) que todavía no tienen fecha real.', () => table([['Fecha prevista'],['Evento'],['Operación']], k.items.map(r => `<tr class="lk" data-go="operacion-${esc(r.deal.id)}"><td class="${r.date<D.today?'r':''}">${fmtD(r.date)}</td><td>${esc(r.label)}</td><td>${esc(RTM.dealLabel(r.deal))}</td></tr>`))],
  };
  const m = map[key]; if (!m) return;
  RTM.modal(RTM.mhead(m[0]) + `<div class="mb"><div class="okb" style="background:var(--paper2);color:var(--ink)"><b>Cómo se calcula:</b> ${m[1]}</div><div style="margin-top:14px">${m[2]()}</div></div>`, {wide:true});
};

/* ======================= PROYECTOS ======================= */
V.proyectos = () => {
  const D = RTM.D();
  const cards = D.projects.sort((a,b)=>a.name.localeCompare(b.name)).map(p => {
    const us = D.units.filter(u => u.projectId === p.id), c = {disponible:0, apartada:0, vendida:0};
    us.forEach(u => { const s = D.unitInfo.get(u.id).com; if (s in c) c[s]++; });
    const n = us.length || 1;
    return `<a class="card kpi" style="text-decoration:none;color:inherit" href="#proyecto-${esc(p.id)}">${p.imageUrl&&p.imageUrl.startsWith('/_blob/')?`<img alt="" src="${esc(p.imageUrl)}" style="width:calc(100% + 36px);margin:-18px -18px 14px;height:150px;object-fit:cover;border-radius:14px 14px 0 0;display:block">`:''}<div class="row"><h2 style="flex:1">${esc(p.name)}${demoTag(p)}</h2>${pill(K.projStage[p.stage]||'Sin etapa')}</div>
      <div class="mut sm" style="margin-top:6px">${esc(p.developer||'Desarrollador por definir')} · ${esc(p.code)}</div>
      <div class="inv"><i style="width:${c.disponible/n*100}%;background:var(--g)"></i><i style="width:${c.apartada/n*100}%;background:var(--amb)"></i><i style="width:${c.vendida/n*100}%;background:var(--blue)"></i></div>
      <div class="leg"><span><b>${us.length}</b> unidades</span><span>Disp. <b>${c.disponible}</b></span><span>Apart. <b>${c.apartada}</b></span><span>Vend. <b>${c.vendida}</b></span></div>
      <div class="sm mut" style="margin-top:8px">Entrega estimada: ${fmtD(p.deliveryPlanned)}${p.deliveryActual?' · real '+fmtD(p.deliveryActual):''}</div></a>`;
  });
  return `${impBox()}<div class="ph"><div><h1>Proyectos</h1><div class="sub">${D.projects.length} proyecto(s)</div></div><span class="sp"></span>${RTM.can('all')?btn('＋ Nuevo proyecto','newProject',{},'pri'):''}</div>
  ${cards.length ? `<div class="grid">${cards.join('')}</div>` : empty('Sin proyectos', 'Registra WISH, Château Reforma, University Towers Reforma o cualquier otro desarrollo. Solo se necesita el nombre; lo demás se completa después.')}`;
};

V.proyecto = id => {
  const p = RTM.get('projects', id); if (!p || !RTM.inSpace(p)) return empty('Proyecto no encontrado');
  const D = RTM.D(), us = D.units.filter(u => u.projectId === id), deals = D.deals.filter(x => x.projectId === id);
  const T = tabs('p'+id, [['res','Ficha'],['uni',`Unidades (${us.length})`],['ops',`Operaciones (${deals.length})`],['mue','Muebles']].concat(S.role==='admin'?[['com','Comisiones']]:[]).concat([['esq','Esquemas de pago'],['paq','Paquetes'],['doc','Documentos y materiales'],['seg','Notas y tareas']]));
  let body = '';
  if (T.cur === 'res') body = `<div class="g2"><div class="card">${kv([['Nombre', esc(p.name)],['Clave', esc(p.code)],['Desarrollador', esc(p.developer)],['Dirección', esc(p.address)],['Ubicación', p.mapsUrl && /^https:\/\//.test(p.mapsUrl) ? `<a href="${esc(p.mapsUrl)}" target="_blank" rel="noopener">Abrir mapa</a>` : '—'],['Etapa', esc(K.projStage[p.stage]||'—')],['Entrega estimada', fmtD(p.deliveryPlanned)],['Entrega real', fmtD(p.deliveryActual)],['Descripción', esc(p.description)]])}</div>
    <div class="card"><h3>Contactos responsables</h3>${(p.contacts||[]).length ? `<div class="list">${p.contacts.map(c => `<div><div style="flex:1"><b>${esc(c.name)}</b><div class="sm mut">${esc(c.role||'')} ${c.phone?'· '+esc(c.phone):''} ${c.email?'· '+esc(c.email):''}</div></div>${c.phone && RTM.waLink(c.phone,'')?`<a class="btn sm wa" target="_blank" rel="noopener" href="${esc(RTM.waLink(c.phone,''))}">WhatsApp</a>`:''}</div>`).join('')}</div>` : '<div class="mut">Sin contactos.</div>'}
      <h3 style="margin-top:16px">Condiciones comerciales</h3><div style="white-space:pre-wrap">${esc(p.conditions)||'<span class="mut">Por capturar.</span>'}</div>
      <h3 style="margin-top:16px">Comisión acordada con el desarrollador</h3><div style="white-space:pre-wrap">${esc(p.commissionTerms)||'<span class="mut">Por capturar.</span>'}</div></div></div>${RTM.etapaSummary(id)}`;
  if (T.cur === 'uni') body = `<div class="row" style="margin-bottom:12px"><span class="sp"></span>${RTM.can('all')?btn('＋ Unidad','newUnit',{project:id})+' '+btn('Alta masiva','bulkUnits',{project:id}):''}</div>${RTM.etapaChips('pe'+id, id)}${RTM.unitTable(us.filter(u=>RTM.inEtapa('pe'+id, u.id)), {project:true})}`;
  if (T.cur === 'ops') body = RTM.etapaChips('pe'+id, id) + RTM.dealTable(deals.filter(x=>RTM.inEtapa('pe'+id, x.unitId)));
  if (T.cur === 'mue') body = RTM.etapaChips('pe'+id, id) + RTM.furnTable(deals.filter(x=>RTM.inEtapa('pe'+id, x.unitId)), id);
  if (T.cur === 'com' && S.role === 'admin') { const cs = RTM.D().coms.filter(c => c.projectId === id || deals.some(x => x.id === c.dealId)).filter(c => { const x = RTM.get('deals', c.dealId); return !x || RTM.inEtapa('pe'+id, x.unitId); }); body = RTM.etapaSummary(id) + RTM.etapaChips('pe'+id, id) + RTM.comTable(cs); }
  if (T.cur === 'esq') body = `<div class="mut" style="margin-bottom:12px">Plantillas de financiamiento del proyecto. Al crear una operación se copia la plantilla y se puede ajustar sin afectar al proyecto.</div>${RTM.can('all')?btn('＋ Esquema','editScheme',{project:id},'pri'):''}<div class="grid" style="margin-top:12px">${(p.schemes||[]).map(s => `<div class="card"><div class="row"><h3 style="flex:1">${esc(s.name)}</h3>${RTM.can('all')?btn('Editar','editScheme',{project:id,scheme:s.id},'sm'):''}</div><div class="sm mut" style="margin-top:6px">${esc(RTM.schemeSummary(s.cfg))}</div></div>`).join('') || '<div class="mut">Sin esquemas.</div>'}</div>`;
  if (T.cur === 'paq') body = `<div class="mut" style="margin-bottom:12px">Bloques de unidades negociadas con condiciones especiales con el desarrollador.</div>${RTM.can('all')?btn('＋ Paquete','editBlock',{project:id},'pri'):''}<div class="grid" style="margin-top:12px">${(p.blocks||[]).map(b => `<div class="card"><div class="row"><h3 style="flex:1">${esc(b.name)}</h3>${RTM.can('all')?btn('Editar','editBlock',{project:id,block:b.id},'sm'):''}</div>${kv([['Unidades', String((b.unitIds||[]).length)],['Descuento', esc(b.discount)],['Precio preferencial', b.prefCents?esc(fmtM(b.prefCents,b.currency)):'—'],['Fecha límite', fmtD(b.deadline)],['Condiciones', esc(b.conditions)]])}<div class="sm mut" style="margin-top:8px">${(b.unitIds||[]).map(u=>esc(RTM.unitLabel(u))).join(', ')}</div></div>`).join('') || '<div class="mut">Sin paquetes.</div>'}</div>`;
  if (T.cur === 'doc') body = `<div class="card" style="margin-bottom:14px"><div class="row"><h3 style="flex:1">Documentos que se piden a cada cliente</h3>${RTM.can('all')?btn('Configurar','editReq',{project:id},'sm'):''}</div><div class="sm" style="margin-top:8px">${((p.requiredDocs)||RTM.defaultReq()).map(r => `• ${esc(r.label)}`).join('<br>')}<div class="mut" style="margin-top:6px">Se piden una sola vez por cliente y sirven para todos sus departamentos.</div></div></div>${RTM.docsBlock('project', id)}`;
  if (T.cur === 'seg') body = RTM.followBlock('project', id);
  return `${p.imageUrl&&p.imageUrl.startsWith('/_blob/')?`<img alt="${esc(p.name)}" src="${esc(p.imageUrl)}" style="width:100%;max-height:260px;object-fit:cover;border-radius:18px;margin-bottom:18px;display:block">`:''}<div class="ph"><div><div class="mut sm"><a href="#proyectos">Proyectos</a></div><h1>${esc(p.name)}${demoTag(p)}</h1><div class="sub">${esc(p.developer||'')} ${p.address?'· '+esc(p.address):''}</div></div><span class="sp"></span>${RTM.can('all')?btn(p.imageUrl?'Cambiar imagen':'Subir imagen / logo','projectImage',{id})+' '+btn('Editar ficha','editProject',{id})+' '+btn('Nueva operación','newDeal',{project:id},'pri'):''}</div>${T.html}${body}`;
};
RTM.schemeSummary = c => { if (!c) return ''; const a = [];
  if (c.apartado && c.apartado.cents) a.push(`Apartado ${fmtM(c.apartado.cents)} (${{enganche:'parte del enganche', adicional:'adicional al enganche', fuera:'fuera del precio'}[c.apartado.mode]})`);
  if (c.enganche && (c.enganche.pct || c.enganche.cents)) a.push(`Enganche ${c.enganche.type==='pct'?RTM.fmtPct(c.enganche.pct):fmtM(c.enganche.cents)}${c.enganche.n>1?` en ${c.enganche.n} pagos`:''}`);
  if (c.mensualidades && c.mensualidades.n) a.push(`${c.mensualidades.type==='pct'?RTM.fmtPct(c.mensualidades.pct):fmtM(c.mensualidades.cents)} repartido en ${c.mensualidades.n} mensualidades`);
  (c.anticipos||[]).forEach(x => a.push(`${x.label||'Anticipo'} ${x.type==='pct'?RTM.fmtPct(x.pct):fmtM(x.cents)}`));
  a.push(`saldo ${c.saldo && c.saldo.source==='credito' ? 'con crédito hipotecario' : 'con recursos propios'}`);
  return a.join(' · '); };

/* ======================= UNIDADES ======================= */
/* Columnas que se pueden ocultar (ojito), recordadas en este dispositivo */
RTM.hiddenCols = key => { try { return JSON.parse(localStorage.getItem('rtm_hide_'+key) || '[]'); } catch { return []; } };
RTM.colOrder = (key, all) => { let o = []; try { o = JSON.parse(localStorage.getItem('rtm_order_'+key) || '[]'); } catch {} const ix = k => { const i = o.indexOf(k); return i < 0 ? 1000 + all.findIndex(c=>c[0]===k) : i; }; return all.slice().sort((a,b) => ix(a[0]) - ix(b[0])); };
RTM.colPicker = (key, cols) => { const h = RTM.hiddenCols(key);
  return `<div class="colpick"><button type="button" class="btn sm gh" data-act="colPick" data-key="${esc(key)}" aria-expanded="${tabState['cp_'+key]?'true':'false'}">👁 Columnas${h.length?` · ${h.length} oculta${h.length>1?'s':''}`:''}</button>${tabState['cp_'+key]?`<div class="chips" style="margin-top:8px">${cols.map(([k,l]) => `<button type="button" data-act="colToggle" data-key="${esc(key)}" data-v="${esc(k)}" class="${h.includes(k)?'':'on'}">${h.includes(k)?'◌':'●'} ${esc(l)}</button>`).join('')}<button type="button" data-act="colReset" data-key="${esc(key)}">↺ Orden original</button></div><div class="sm mut" style="margin-top:6px">Para cambiar el orden, mantén el dedo sobre el título de una columna y arrástralo a donde la quieras.</div>`:''}</div>`; };
RTM.colTable = (key, all, items, cells, opt={}) => {
  const hid = RTM.hiddenCols(key), first = all[0][0], cols = RTM.colOrder(key, all).filter(c => c[0]===first || !hid.includes(c[0]));
  const rows = items.map(it => { const c = cells(it); return `<tr${opt.rowAttr?opt.rowAttr(it):''}>${cols.map(k => c[k[0]] ?? '<td></td>').join('')}</tr>`; });
  return (items.length ? RTM.colPicker(key, all.filter(c=>c[0]!==first)) : '') + table(cols.map(c => [c[1], c[2]||'', c[0]]), rows, {colkey:key, empty:opt.empty}); };
RTM.unitTable = (us, opt={}) => {
  const D = RTM.D(), key = opt.project ? 'uniP' : 'uni';
  const all = [['unidad','Unidad'],['proyecto','Proyecto'],['cliente','Cliente'],['m2','m² total','n'],['precio','Precio','n'],['comercial','Comercial'],['cobranza','Cobranza'],['entrega','Entrega'],['vendedor','Vendedor'],['muebles','Muebles']].filter(c => !(opt.project && c[0]==='proyecto'));
  const hid = RTM.hiddenCols(key), cols = RTM.colOrder(key, all).filter(c => c[0]==='unidad' || !hid.includes(c[0]));
  const rows = us.slice().sort((a,b)=>a.code.localeCompare(b.code,'es',{numeric:true})).map(u => { const i = D.unitInfo.get(u.id), x = i.deal;
    const cell = {
      unidad: `<td><b>${esc(u.code)}</b>${RTM.etapaPill(u.id)}${demoTag(u)}${u.ownership && u.ownership!=='comercializa'?' '+pill('Inversión propia','b'):''}${i.conflict?' '+pill('¡2 operaciones activas!','r'):''}</td>`,
      proyecto: `<td>${esc(RTM.projName(u.projectId))}</td>`,
      cliente: `<td>${x ? esc((x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', ')) : '—'}</td>`,
      m2: `<td class="n num">${u.m2Total??'—'}</td>`,
      precio: `<td class="n num">${esc(fmtM(x ? x.priceCents : (u.negotiatedCents ?? u.listCents), x ? x.currency : u.currency))}</td>`,
      comercial: `<td>${stPill.com(i.com)}${i.holdExpired?' '+pill('Apartado vencido','r'):''}</td>`,
      cobranza: `<td>${stPill.cob(i.cob)}</td>`,
      entrega: `<td>${stPill.ent(i.ent)}</td>`,
      vendedor: `<td>${x ? esc(x.salesperson || '—') : '—'}</td>`,
      muebles: `<td>${x ? RTM.furnPill(x) : '—'}</td>` };
    return `<tr class="lk" data-go="unidad-${esc(u.id)}">${cols.map(c => cell[c[0]]).join('')}</tr>`; });
  return (us.length ? RTM.colPicker(key, all.filter(c=>c[0]!=='unidad')) : '') + table(cols.map(c => [c[1], c[2]||'', c[0]]), rows, {colkey:key, empty:empty('Sin unidades', 'Agrega unidades una por una o con alta masiva.')});
};
V.unidades = () => {
  const D = RTM.D(), f = tabState.uf || 'todas', pf = tabState.upf || '';
  let us = D.units.filter(u => !pf || u.projectId === pf);
  if (f !== 'todas') us = us.filter(u => f === 'propias' ? (u.ownership && u.ownership !== 'comercializa') : D.unitInfo.get(u.id).com === f);
  const ch = [['todas','Todas'],['disponible','Disponibles'],['apartada','Apartadas'],['vendida','Vendidas'],['propias','Inversión propia']];
  return `<div class="ph"><div><h1>Unidades</h1><div class="sub">${us.length} de ${D.units.length}</div></div><span class="sp"></span><select class="inp" style="width:auto" data-act="setf" data-key="upf"><option value="">Todos los proyectos</option>${D.projects.map(p=>`<option value="${esc(p.id)}" ${pf===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>${RTM.can('all')?btn('＋ Unidad','newUnit',{},'pri'):''}</div>
  <div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="uf" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>${RTM.unitTable(us)}
  <div class="row" style="margin-top:10px"><span class="sp"></span>${btn('Exportar CSV','exportUnits',{},'sm')}</div>`;
};
V.unidad = id => {
  const u = RTM.get('units', id); if (!u || !RTM.inSpace(u)) return empty('Unidad no encontrada');
  const D = RTM.D(), i = D.unitInfo.get(id), all = D.dealsByUnit.get(id) || [];
  const photos = D.docsFor('unit', id).filter(x => ['foto','render','plano'].includes(x.category) && /^image\//.test(x.type||''));
  return `<div class="ph"><div><div class="mut sm"><a href="#proyecto-${esc(u.projectId)}">${esc(RTM.projName(u.projectId))}</a></div><h1>${esc(u.code)}${demoTag(u)}</h1><div class="sub">${[u.tower&&'Torre '+u.tower, u.floor&&'Piso '+u.floor, u.number&&'Depto '+u.number, u.typology].filter(Boolean).map(esc).join(' · ')}</div></div><span class="sp"></span>${RTM.can('all')?btn('Editar','editUnit',{id})+' '+btn('Eliminar','deleteUnit',{id},'dan')+(i.com==='disponible'?' '+btn('Nueva operación','newDeal',{project:u.projectId, unit:id},'pri'):''):''}</div>
  ${i.conflict ? '<div class="err" style="margin-bottom:14px">Esta unidad tiene más de una operación activa. Cancela la que no corresponda.</div>' : ''}
  <div class="row" style="margin-bottom:16px">${stPill.com(i.com)} ${stPill.cob(i.cob)} ${stPill.ent(i.ent)} ${pill(K.ownership[u.ownership||'comercializa'], u.ownership&&u.ownership!=='comercializa'?'b':'')}</div>
  <div class="g2"><div class="card"><h3>Ficha</h3>${kv([['Metros interiores', u.m2Int!=null?esc(u.m2Int)+' m²':'—'],['Terraza', u.m2Terr!=null?esc(u.m2Terr)+' m²':'—'],['Superficie total', u.m2Total!=null?esc(u.m2Total)+' m²':'—'],['Estacionamientos', esc(u.parking??'—')],['Características', esc(u.features)],['Precio de lista', esc(fmtM(u.listCents,u.currency))],['Precio negociado (RTM)', esc(fmtM(u.negotiatedCents,u.currency))],['Precio final de venta', i.deal?esc(fmtM(i.deal.priceCents,i.deal.currency)):'—'],['Notas', esc(u.notes)]])}</div>
  <div class="card"><h3>Operaciones</h3>${all.length ? `<div class="list">${all.map(x => `<div><a style="flex:1" href="#operacion-${esc(x.id)}">${esc((x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', '))}</a>${stPill.deal(x.stage)}</div>`).join('')}</div>` : '<div class="mut">Sin operaciones.</div>'}
  ${photos.length?`<h3 style="margin-top:16px">Imágenes</h3><div class="thumbs">${photos.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener"><img alt="${esc(x.name)}" src="${esc(x.url)}"></a>`).join('')}</div>`:''}</div></div>
  <div class="sec"><h2>Archivos de la unidad</h2>${RTM.docsBlock('unit', id)}</div>`;
};

/* ======================= CLIENTES ======================= */
V.clientes = () => {
  const D = RTM.D(), f = tabState.cf || 'todos';
  let cs = D.clients.slice().sort((a,b)=>a.name.localeCompare(b.name));
  if (f === 'adeudo') cs = cs.filter(c => sumCur(D.clientInfo.get(c.id).late) > 0);
  if (f === 'docs') { const inc = new Set(RTM.kpis().docs.items.map(r => r.client)); cs = cs.filter(c => inc.has(c.id)); }
  if (f === 'sinop') cs = cs.filter(c => !(D.dealsByClient.get(c.id)||[]).length);
  const ch = [['todos','Todos'],['adeudo','Con vencido'],['docs','Documentación incompleta'],['sinop','Sin operaciones']];
  return `<div class="ph"><div><h1>Clientes</h1><div class="sub">${cs.length} expediente(s)</div></div><span class="sp"></span>${RTM.can('client')?btn('＋ Nuevo cliente','newClient',{},'pri'):''}</div>
  <div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="cf" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>
  ${table([['Cliente'],['Contacto'],['Departamentos'],['Documentos'],['Falta por pagar','n'],['Vencido','n'],['Siguiente acción']], cs.map(c => { const i = D.clientInfo.get(c.id), ds = (D.dealsByClient.get(c.id)||[]).filter(x=>x.stage!=='cancelado');
    return `<tr class="lk" data-go="cliente-${esc(c.id)}"><td><b>${esc(c.name)}</b>${demoTag(c)}${c.kind==='moral'?' '+pill('Moral'):''}</td><td class="sm">${esc(c.phone||c.email||'—')}</td><td class="sm">${ds.map(x=>esc(RTM.unitLabel(x.unitId))).join(', ')||'—'}</td><td>${RTM.expPill(c.id)}</td><td class="n">${fmtTL(i.bal)}</td><td class="n r">${fmtTL(i.late)}</td><td class="sm">${c.nextAction&&c.nextAction.text?esc(c.nextAction.text)+'<br><span class="mut">'+fmtD(c.nextAction.due)+'</span>':'<span class="mut">—</span>'}</td></tr>`; }), {empty:empty('Sin clientes', 'Registra un cliente solo con su nombre y teléfono; el expediente se completa después.')})}
  <div class="row" style="margin-top:10px"><span class="sp"></span>${btn('Exportar CSV','exportClients',{},'sm')}</div>`;
};
V.cliente = id => {
  const c = RTM.get('clients', id); if (!c || !RTM.inSpace(c)) return empty('Cliente no encontrado');
  const D = RTM.D(), i = D.clientInfo.get(id), ds = (D.dealsByClient.get(id)||[]), cr = D.credit.get(id);
  const wa = RTM.waLink(c.whatsapp || c.phone, `Hola ${c.name.split(' ')[0]}, `);
  const dups = RTM.findDups(c).filter(x => x.id !== id);
  const T = tabs('c'+id, [['res','Resumen'],['cal','Calendario de pagos'],['pag','Pagos'],['doc','Documentos'],['seg','Seguimiento'],['dat','Datos del expediente']]);
  let body = '';
  const obls = (D.oByClient.get(id)||[]).filter(o=>!o.cancelled).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  if (T.cur === 'res') {
    const up = obls.filter(o => D.oInfo.get(o.id).bal > 0).slice(0,5);
    const miss = D.clientReq(id).items.filter(s => s.st !== 'ok' && !s.req.optional);
    body = `<h2 style="margin-bottom:12px">Qué compró</h2>${ds.length ? `<div class="grid">${ds.map(x => { const di = D.dealInfo.get(x.id), sh = (x.buyers||[]).find(b=>b.clientId===id);
      return `<a class="card kpi" style="text-decoration:none;color:inherit" href="#operacion-${esc(x.id)}"><div class="row"><b style="flex:1">${esc(RTM.unitLabel(x.unitId))}</b>${stPill.deal(x.stage)}</div><div class="sm mut">${esc(RTM.projName(x.projectId))}${(x.buyers||[]).length>1?` · participación ${RTM.fmtPct(sh&&sh.pct*100)}`:''}</div>
        <div class="kv" style="margin-top:10px;font-size:13px"><dt>Precio</dt><dd class="num">${esc(fmtM(x.priceCents,x.currency))}</dd><dt>Pagado verificado</dt><dd>${fmtTL(di.paid,'$0.00')}</dd><dt>Falta</dt><dd><b>${fmtTL(di.bal,'$0.00')}</b></dd>${sumCur(di.late)?`<dt>Vencido</dt><dd class="r">${fmtTL(di.late)}</dd>`:''}</div></a>`; }).join('')}</div>` : `<div class="mut">Aún no tiene operaciones. ${RTM.can('all')?btn('Nueva operación','newDeal',{client:id},'sm'):''}</div>`}
      <div class="g2 sec"><div class="card"><h3>Próximos pagos</h3>${up.length?`<div class="list">${up.map(o => { const oi = D.oInfo.get(o.id); return `<div><div style="flex:1">${esc(o.concept)} · ${esc(RTM.unitLabel(o.unitId))}<div class="sm mut">${fmtD(o.due)} · recibe ${esc(K.benef[o.benef]||'')}</div></div><div style="text-align:right"><div class="num"><b>${esc(fmtM(oi.bal,o.currency))}</b></div>${stPill.obl(oi.st,oi.late)}</div></div>`; }).join('')}</div>`:'<div class="mut">Sin pagos pendientes.</div>'}</div>
      <div class="card"><h3>Documentos faltantes</h3>${miss.length?`<div class="list">${miss.map(m => `<div><span style="flex:1">${esc(m.req.label)}</span>${pill('Falta','r')}</div>`).join('')}</div>`:'<div class="okb">✓ Expediente completo</div>'}</div></div>`;
  }
  if (T.cur === 'cal') body = table(RTM.oblHeads(false), obls.map(o=>RTM.oblRow(o,{client:false})), {empty:empty('Sin calendario')});
  if (T.cur === 'pag') body = RTM.payTable(D.pays.filter(p => p.clientId === id));
  if (T.cur === 'doc') body = RTM.reqCard(id) + RTM.docsBlock('client', id);
  if (T.cur === 'seg') body = RTM.followBlock('client', id);
  if (T.cur === 'dat') { const sx = RTM.get('clientSensitive', id);
    body = `<div class="g2"><div class="card"><div class="row"><h3 style="flex:1">Contacto y perfil</h3>${RTM.can('clientEdit')?btn('Editar','editClient',{id},'sm'):''}</div>${kv([['Tipo', c.kind==='moral'?'Persona moral':'Persona física'],['Nombre / razón social', esc(c.name)],['Representante legal', esc(c.legalRep)],['Teléfono', esc(c.phone)],['WhatsApp', esc(c.whatsapp)],['Correo', esc(c.email)],['Domicilio', esc(c.address)],['Fuente', esc(c.source)],['Referido por', esc(c.referredBy)],['Notas', esc(c.notes)]])}</div>
    <div class="card"><div class="row"><h3 style="flex:1">Datos fiscales e identificación</h3>${S.role==='admin'?btn('Editar','editSensitive',{id},'sm'):''}</div>${S.role==='admin' ? kv([['RFC', esc(sx&&sx.rfc)],['CURP', esc(sx&&sx.curp)],['Régimen fiscal', esc(sx&&sx.regime)],['Domicilio fiscal', esc(sx&&sx.fiscalAddress)],['Identificación', esc([sx&&sx.idType, sx&&sx.idNumber].filter(Boolean).join(' '))],['Fecha de nacimiento / constitución', fmtD(sx&&sx.birth)]]) + '<div class="sm mut" style="margin-top:10px">Acceso restringido: solo administradores (regla del servidor).</div>' : '<div class="mut">Acceso restringido a administradores.</div>'}</div></div>`; }
  const act = ds.filter(x=>x.stage!=='cancelado'), tel = String(c.phone||c.whatsapp||'').replace(/[^\d+]/g,'');
  const IC = { wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>', tel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>', pay:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/></svg>', doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M12 11v6M9 14h6"/></svg>' };
  const head = `<a class="ct-top" href="#clientes">‹ Clientes</a>
  <div class="ct-head"><div class="ct-ava" style="background:${RTM.avaColor(c.name)}" aria-hidden="true">${esc(RTM.initials(c.name))}</div><div><h1>${esc(c.name)}${demoTag(c)}</h1><div class="sub">${act.length} departamento${act.length===1?'':'s'}${c.phone?' · '+esc(c.phone):''}${c.email?' · '+esc(c.email):''}</div></div></div>
  <div class="ct-acts">${wa?`<button type="button" data-act="waClient" data-id="${esc(id)}">${IC.wa}WhatsApp</button>`:`<span style="opacity:.4">${IC.wa}WhatsApp</span>`}${tel?`<a href="tel:${esc(tel)}">${IC.tel}Llamar</a>`:`<span style="opacity:.4">${IC.tel}Llamar</span>`}${RTM.can('payment')?`<button type="button" data-act="newPayment" data-client="${esc(id)}">${IC.pay}Pago</button>`:`<span style="opacity:.4">${IC.pay}Pago</span>`}${RTM.can('doc')?`<button type="button" data-act="upload" data-t="client" data-id="${esc(id)}">${IC.doc}Documento</button>`:`<span style="opacity:.4">${IC.doc}Documento</span>`}</div>`;
  const others = D.clients.filter(x => RTM.inSpace(x) && (D.dealsByClient.get(x.id)||[]).some(y=>y.stage!=='cancelado')).sort((a,b)=>a.name.localeCompare(b.name,'es'));
  const side = `<div class="mdl"><div class="io-list">${others.map(x => `<a href="#cliente-${esc(x.id)}" class="${x.id===id?'on':''}"><span class="mini-ava" style="background:${x.id===id?'rgb(255 255 255 / .25)':RTM.avaColor(x.name)}">${esc(RTM.initials(x.name))}</span><span style="flex:1;min-width:0"><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</span><span class="sm mut" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${(D.dealsByClient.get(x.id)||[]).filter(y=>y.stage!=='cancelado').map(y=>esc(RTM.unitLabel(y.unitId))).join(', ')}</span></span></a>`).join('')}</div></div>`;
  return `<div class="md2">${side}<div>${head}
  ${dups.length?`<div class="warn" style="margin-bottom:14px">Posible duplicado: ${dups.map(x=>`<a href="#cliente-${esc(x.id)}">${esc(x.name)}</a> (${esc(x.why)})`).join(', ')}. ${S.role==='admin'?btn('Revisar y fusionar','mergeClient',{id},'sm'):''}</div>`:''}
  <div class="hero" style="margin-bottom:18px"><div class="big3"><div><div class="l">Debía pagar (total programado)</div><div class="v">${fmtTL(i.due,'$0.00')}</div></div><div><div class="l">Pagó (verificado)</div><div class="v gr">${fmtTL(i.paid,'$0.00')}</div></div><div><div class="l">Falta</div><div class="v">${fmtTL(i.bal,'$0.00')}</div></div></div>
    <div>${sumCur(i.late)?`<div class="err">Vencido: <b>${fmtT(i.late)}</b> · ${i.maxLate} días de atraso máximo</div>`:'<div class="okb">Sin pagos vencidos</div>'}
    ${sumCur(i.rep)?`<div class="warn" style="margin-top:8px">${fmtT(i.rep)} reportado, pendiente de verificar</div>`:''}
    ${cr&&sumCur(cr)?`<div class="okb" style="margin-top:8px;background:var(--blue2);color:var(--blue)">Saldo a favor pendiente de aplicar: <b>${fmtT(cr)}</b></div>`:''}
    <div style="margin-top:10px" class="sm"><b>Siguiente acción:</b> ${c.nextAction&&c.nextAction.text?`${esc(c.nextAction.text)} · ${fmtD(c.nextAction.due)}${c.nextAction.owner?' · '+esc(c.nextAction.owner):''}`:'<span class="mut">sin definir</span>'} ${RTM.can('clientEdit')?btn('Definir','nextAction',{id},'sm gh'):''}</div></div></div>
  ${T.html}${body}</div></div>`;
};
RTM.initials = n => String(n||'?').replace(/\(.*?\)/g,'').trim().split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase() || '?';
RTM.avaColor = n => { const P = ['#5F7560','#9A7B45','#5C7A93','#7B6A93','#4F6E6A','#8A6E5A','#6A7F45','#93605C']; let h = 0; for (const ch of String(n||'')) h = (h*31 + ch.charCodeAt(0)) >>> 0; return P[h % P.length]; };
RTM.findDups = c => {
  const D = RTM.D(), out = [], pk = RTM.phoneKey(c.phone), wk = RTM.phoneKey(c.whatsapp), em = (c.email||'').trim().toLowerCase(), nm = RTM.norm(c.name);
  const rfc = (c.rfc||'').trim().toUpperCase();
  D.clients.forEach(x => { const why = [];
    const xp = [RTM.phoneKey(x.phone), RTM.phoneKey(x.whatsapp)].filter(Boolean);
    if ((pk && xp.includes(pk)) || (wk && xp.includes(wk))) why.push('mismo teléfono');
    if (em && (x.email||'').trim().toLowerCase() === em) why.push('mismo correo');
    if (nm && RTM.norm(x.name) === nm) why.push('mismo nombre');
    const sx = RTM.get('clientSensitive', x.id); if (rfc && sx && (sx.rfc||'').toUpperCase() === rfc) why.push('mismo RFC');
    if (why.length) out.push({id:x.id, name:x.name, why:why.join(', ')}); });
  return out;
};

/* ======================= OPERACIONES ======================= */
RTM.dealTable = ds => { const D = RTM.D();
  const all = [['unidad','Unidad'],['comp','Compradores'],['vend','Vendedor'],['etapa','Etapa'],['fecha','Fecha'],['precio','Precio final','n'],['falta','Falta','n'],['vencido','Vencido','n']];
  return RTM.colTable('ops', all, ds.slice().sort((a,b)=>(b.date||'')<(a.date||'')?-1:1), x => { const i = D.dealInfo.get(x.id);
    return { unidad:`<td><b>${esc(RTM.unitLabel(x.unitId))}</b>${RTM.etapaPill(x.unitId)}${demoTag(x)}${x.packageId?' '+pill('Paquete'):''}<div class="sm mut">${esc(RTM.projName(x.projectId))}</div></td>`,
      comp:`<td>${esc((x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', '))}</td>`, vend:`<td>${esc(x.salesperson||'—')}</td>`, etapa:`<td>${stPill.deal(x.stage)}</td>`,
      fecha:`<td class="num">${fmtD(x.soldDate||x.date)}</td>`, precio:`<td class="n num">${esc(fmtM(x.priceCents,x.currency))}</td>`, falta:`<td class="n">${fmtTL(i.bal)}</td>`, vencido:`<td class="n r">${fmtTL(i.late)}</td>` }; },
    {rowAttr: x => ` class="lk" data-go="operacion-${esc(x.id)}"`, empty:empty('Sin operaciones')}); };
V.operaciones = () => {
  const D = RTM.D(), f = tabState.of || 'activas';
  let ds = D.deals; if (f === 'activas') ds = ds.filter(x => ['apartado','vendido'].includes(x.stage)); else if (f !== 'todas') ds = ds.filter(x => x.stage === f);
  const ch = [['activas','Activas'],['negociacion','En negociación'],['apartado','Apartadas'],['vendido','Vendidas'],['cancelado','Canceladas'],['todas','Todas']];
  return `<div class="ph"><div><h1>Operaciones</h1><div class="sub">${ds.length} operación(es)</div></div><span class="sp"></span>${RTM.can('all')?btn('＋ Nueva operación','newDeal',{},'pri'):''}</div><div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="of" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>${RTM.dealTable(ds)}`;
};
V.operacion = id => {
  const x = RTM.get('deals', id); if (!x || !RTM.inSpace(x)) return empty('Operación no encontrada');
  const D = RTM.D(), i = D.dealInfo.get(id), cur = (x.versions||[]).slice(-1)[0];
  const obls = (D.oByDeal.get(id)||[]).slice().sort((a,b)=> (a.cancelled?1:0)-(b.cancelled?1:0) || ((a.due||'9')<(b.due||'9')?-1:1) || (a.seq||0)-(b.seq||0));
  const T = tabs('d'+id, [['cal','Calendario'],['pag','Pagos'],['mue','Muebles'],['doc','Documentos'],['esc','Escrituración y entrega'],...(S.role==='admin'?[['com','Comisión RTM']]:[]),['his','Condiciones e historial'],['seg','Seguimiento']]);
  let body = '';
  const showCancelled = tabState['dx'+id];
  if (T.cur === 'cal') { const act = obls.filter(o=>!o.cancelled), can = obls.filter(o=>o.cancelled);
    body = `${(x.buyers||[]).length>1?`<div class="mut sm" style="margin-bottom:10px">Pago ${x.payMode==='separado'?'por separado: cada comprador tiene sus propias obligaciones según su porcentaje':'mediante representante: '+esc(RTM.clientName(x.repId))}.</div>`:''}
    ${table([...((x.buyers||[]).length>1&&x.payMode==='separado'?[['Comprador']]:[]),['Concepto'],['Vence'],['Importe','n'],['Pagado verificado','n'],['Saldo','n'],['Recibe'],['Estado']], (showCancelled?obls:act).map(o => { const oi = D.oInfo.get(o.id);
      return `<tr style="${o.cancelled?'opacity:.55':''}">${(x.buyers||[]).length>1&&x.payMode==='separado'?`<td>${esc(RTM.clientName(o.clientId))}</td>`:''}<td>${esc(o.concept)}${o.inPrice===false?' '+pill('fuera de precio'):''}${o.source==='credito'?' '+pill('crédito','b'):''}${o.cancelled?`<div class="sm mut">Sustituida en versión ${esc(o.cancelledByV||'')}: ${esc(o.cancelReason||'')}</div>`:''}</td><td class="num">${fmtD(o.due)||'Por definir'}</td><td class="n num">${esc(fmtM(o.cents,o.currency))}</td><td class="n num">${esc(fmtM(oi.paid,o.currency))}</td><td class="n num"><b>${esc(fmtM(oi.bal,o.currency))}</b>${oi.rep?`<div class="sm" style="color:var(--amb)">${esc(fmtM(oi.rep,o.currency))} por verificar</div>`:''}</td><td>${esc(K.benef[o.benef]||'')}</td><td>${stPill.obl(oi.st,oi.late)}</td></tr>`; }))}
    ${can.length?`<div style="margin-top:10px">${btn(showCancelled?'Ocultar obligaciones sustituidas':`Ver ${can.length} obligación(es) sustituida(s)`,'toggleCancelled',{id},'sm')}</div>`:''}`; }
  if (T.cur === 'pag') body = RTM.payTable(D.pays.filter(p => p.dealId === id || (D.payInfo.get(p.id).apps||[]).some(a => (RTM.D().oById.get(a.obligationId)||{}).dealId === id)));
  if (T.cur === 'doc') body = (x.buyers||[]).map(b => RTM.reqCard(b.clientId, true)).join('') + RTM.docsBlock('deal', id);
  if (T.cur === 'esc') { const c = x.closing || {}; const ev = (l, e) => `<tr><td>${esc(l)}</td><td>${fmtD(e&&e.planned)}</td><td>${e&&e.actual?pill(fmtD(e.actual),'g'):'<span class="mut">—</span>'}</td></tr>`;
    body = `<div class="g2"><div class="card"><div class="row"><h3 style="flex:1">Escrituración</h3>${RTM.can('all')?btn('Actualizar','editClosing',{id},'sm'):''}</div>${kv([['Notaría', esc(c.notary)],['Contacto notaría', esc(c.notaryContact)],['Fuente del saldo', esc(c.fund==='credito'?'Crédito hipotecario':c.fund==='propios'?'Recursos propios':'—')],['Banco / crédito', esc(c.creditBank)],['Estado del crédito', esc(K.credit[c.creditStatus]||'—')],['Saldo pendiente', fmtTL(i.bal,'$0.00')]])}<div class="sm mut" style="margin-top:8px">Un crédito solicitado o aprobado no se considera pagado: solo cuenta cuando se registra y verifica la disposición.</div></div>
      <div class="card"><h3>Fechas previstas y reales</h3>${table([['Evento'],['Prevista'],['Real']], [ev('Firma de escritura', c.deed), ev('Entrega física', c.delivery)], {stack:false})}
      <h3 style="margin-top:14px">Incidencias y pendientes posteriores</h3>${(c.issues||[]).length?`<div class="list">${c.issues.map((s,n)=>`<div><span style="flex:1;${s.done?'text-decoration:line-through;opacity:.6':''}">${esc(s.text)}</span>${RTM.can('all')?btn(s.done?'Reabrir':'Resuelta','toggleIssue',{id,n},'sm'):''}</div>`).join('')}</div>`:'<div class="mut">Sin incidencias.</div>'}</div></div>`; }
  if (T.cur === 'com') { const cs = D.coms.filter(c => c.dealId === id); body = `<div class="mut" style="margin-bottom:10px">Ingresos propios de RTM por esta operación. No dependen de los pagos del cliente al desarrollador.</div>${btn('＋ Comisión / ingreso','editCom',{deal:id},'pri')}<div style="margin-top:12px">${RTM.comTable(cs)}</div>`; }
  if (T.cur === 'his') body = `<div class="card" style="margin-bottom:14px">${kv([['Precio de lista', esc(fmtM(x.listCents,x.currency))],['Descuento', esc(fmtM(x.discountCents,x.currency))],['Precio final', `<b>${esc(fmtM(x.priceCents,x.currency))}</b>`],['Responsable comercial', esc(x.salesperson)],['Fecha de apartado', fmtD(x.date)],['Vence apartado', fmtD(x.holdExpires)],['Fecha de venta', fmtD(x.soldDate)],['Compradores', (x.buyers||[]).map(b=>`${esc(RTM.clientName(b.clientId))} · ${RTM.fmtPct(b.pct*100)}`).join('<br>')],['Notas', esc(x.notes)]])}</div>
    <h2 style="margin-bottom:10px">Versiones del calendario</h2><ul class="tl">${(x.versions||[]).slice().reverse().map(v => `<li><div class="t">${RTM.fmtTS(v.at)} · ${esc(RTM.userName(v.by))} · aplica desde ${fmtD(v.effective)}</div><b>Versión ${v.v}</b> — ${esc(v.reason||'')}<div class="sm mut">${esc(RTM.schemeSummary(v.cfg))}</div></li>`).join('')}</ul>
    <h2 style="margin:18px 0 10px">Historial de cambios</h2>${RTM.auditList(id)}`;
  if (T.cur === 'mue') { const m = RTM.furn(x), ed = RTM.can('all');
    body = m.want !== 'si' ? `<div class="card"><h3>Muebles</h3><p class="mut" style="margin:6px 0 12px">${m.want==='no'?'Este cliente no contrató muebles.':'Falta definir si este cliente quiere amueblar su depto con las diseñadoras.'}</p>${ed?btn(m.want==='no'?'Cambiar a sí':'Definir muebles','editFurn',{id},'pri'):''}</div>`
    : `<div class="hero" style="margin-bottom:14px"><div class="big3"><div><div class="l">Total muebles</div><div class="v">${m.total?esc(fmtM(m.total,m.cur)):'<span style="color:var(--amb)">Falta monto</span>'}</div></div><div><div class="l">Pagado</div><div class="v gr">${esc(fmtM(m.paid,m.cur))}</div></div><div><div class="l">Falta</div><div class="v">${esc(fmtM(m.bal,m.cur))}</div></div></div>
      <div>${m.over?`<div class="warn">Pagó ${esc(fmtM(m.over,m.cur))} de más</div>`:m.total&&!m.bal?'<div class="okb">Muebles liquidados</div>':''}<div class="sm" style="margin-top:8px">${kv([['Diseñadoras', esc(m.designer)],['Notas', esc(m.notes)]])}</div><div class="row" style="margin-top:10px">${ed?btn('Registrar pago de muebles','furnPay',{id},'pri')+' '+btn('Editar','editFurn',{id},'sm'):''}</div></div></div>
      ${table([['Fecha'],['Importe','n'],['Método'],['Referencia / nota'],['']], m.pays.map(p => `<tr><td class="num">${fmtD(p.date)}</td><td class="n num"><b>${esc(fmtM(p.cents,m.cur))}</b></td><td>${esc(K.method[p.method]||'')}</td><td class="sm">${esc([p.reference,p.notes].filter(Boolean).join(' · '))}</td><td>${ed?btn('Quitar','delFurnPay',{id,pid:p.id},'sm dan'):''}</td></tr>`), {empty:'<div class="mut">Sin pagos de muebles todavía.</div>'})}`; }
  if (T.cur === 'seg') body = RTM.followBlock('deal', id);
  const buyers = (x.buyers||[]).map(b => `<a href="#cliente-${esc(b.clientId)}">${esc(RTM.clientName(b.clientId))}</a>${(x.buyers||[]).length>1?` <span class="mut">${RTM.fmtPct(b.pct*100)}</span>`:''}`).join(' · ');
  return `<div class="ph"><div><div class="mut sm"><a href="#operaciones">Operaciones</a> · <a href="#proyecto-${esc(x.projectId)}">${esc(RTM.projName(x.projectId))}</a></div><h1><a href="#unidad-${esc(x.unitId)}" style="color:inherit;text-decoration:none">${esc(RTM.unitLabel(x.unitId))}</a>${demoTag(x)}</h1><div class="sub">${buyers}</div></div><span class="sp"></span>${stPill.deal(x.stage)}</div>
  <div class="row" style="margin-bottom:16px">${RTM.can('payment')&&x.stage!=='cancelado'?btn('Registrar pago','newPayment',{deal:id},'pri'):''}${btn('Estado de cuenta','statement',{deal:id})}${btn('WhatsApp','waDeal',{id},'wa')}${RTM.can('all')&&x.stage!=='cancelado'?btn('Renegociar calendario','renegotiate',{id})+btn('Cambiar etapa','dealStage',{id})+btn('Editar','editDeal',{id}):''}</div>
  <div class="hero" style="margin-bottom:18px"><div class="big3"><div><div class="l">Precio final</div><div class="v">${esc(fmtM(x.priceCents,x.currency))}</div>${sumCur(i.extra)?`<div class="sm mut">+ ${fmtT(i.extra)} adicionales</div>`:''}</div><div><div class="l">Pagado verificado</div><div class="v gr">${fmtTL(i.paid,'$0.00')}</div></div><div><div class="l">Falta</div><div class="v">${fmtTL(i.bal,'$0.00')}</div></div></div>
    <div>${sumCur(i.late)?`<div class="err">Vencido: <b>${fmtT(i.late)}</b> · ${i.maxLate} días</div>`:'<div class="okb">Al corriente</div>'}${sumCur(i.rep)?`<div class="warn" style="margin-top:8px">${fmtT(i.rep)} reportado por verificar</div>`:''}
    <div class="sm" style="margin-top:10px">${i.next?`<b>Próximo pago:</b> ${esc(i.next.concept)} · ${fmtD(i.next.due)} · ${esc(fmtM(D.oInfo.get(i.next.id).bal,i.next.currency))}`:'Sin pagos pendientes programados'}</div>
    ${x.stage==='apartado'&&x.holdExpires?`<div class="sm" style="margin-top:6px">Apartado vence: <b class="${x.holdExpires<D.today?'r':''}">${fmtD(x.holdExpires)}</b></div>`:''}</div></div>
  ${RTM.pendingBox(x)}${T.html}${body}`;
};
RTM.pendingBox = x => { const D = RTM.D(), L = [];
  const nod = (D.oByDeal.get(x.id)||[]).filter(o => !o.cancelled && !o.due && o.kind !== 'saldo' && D.oInfo.get(o.id).bal > 0).length;
  if (nod) L.push(`${nod} pago(s) del calendario sin fecha ${RTM.can('all')?btn('Capturar fechas','editDates',{id:x.id},'sm'):''}`);
  const pc = D.pays.filter(p => (p.dealId === x.id) && p.dateTbc).length; if (pc) L.push(`${pc} pago(s) con fecha / receptor por confirmar (edítalos en la pestaña Pagos)`);
  const rs = D.reqStatus(x).filter(s => s.st === 'falta' && !s.req.optional).length; if (rs) L.push(`${rs} documento(s) requerido(s) sin subir`);
  if (!x.date) L.push('Fecha de la operación por capturar');
  if (S.role==='admin') { const cm = D.coms.filter(c => c.dealId === x.id); if (!cm.length) L.push('Comisión RTM sin registrar'); if (cm.some(c => c.brokerCents && c.brokerPaid == null)) L.push('Confirmar si ya se pagó la comisión al vendedor'); }
  return L.length ? `<div class="warn" style="margin-bottom:16px"><b>Por completar:</b><ul style="margin:6px 0 0;padding-left:18px">${L.map(l=>`<li style="margin:3px 0">${l}</li>`).join('')}</ul></div>` : ''; };
RTM.auditList = id => { const a = RTM.all('audit').filter(x => x.docId === id || (x.summary||'').includes(id)).slice(0,40);
  return a.length ? `<div class="list">${a.map(x => `<div><div style="flex:1"><b>${esc(x.action)}</b> ${esc(x.summary||'')}${(x.fields||[]).length?`<div class="sm mut">Campos: ${esc(x.fields.join(', '))}</div>`:''}</div><div class="sm mut" style="text-align:right">${RTM.fmtTS(x.at)}<br>${esc(RTM.userName(x.by))}</div></div>`).join('')}</div>` : '<div class="mut">Sin cambios registrados.</div>'; };

/* ======================= COBRANZA ======================= */
RTM.payTable = ps => { const D = RTM.D();
  return table([['Fecha'],['Cliente'],['Importe','n'],['Método'],['Recibió'],['Referencia'],['Aplicado a'],['Estado'],['']], ps.slice().sort((a,b)=>(b.date||'')<(a.date||'')?-1:1).map(p => { const i = D.payInfo.get(p.id);
    const apps = i.apps.map(a => { const o = D.oById.get(a.obligationId); return o ? `${esc(o.concept)} · ${esc(RTM.unitLabel(o.unitId))}: ${esc(fmtM(a.cents,p.currency))}` : ''; }).join('<br>');
    const proof = p.proofDocId && RTM.get('documents', p.proofDocId);
    return `<tr><td class="num">${fmtD(p.date)}${p.dateTbc?' '+pill('por confirmar','a'):''}${demoTag(p)}</td><td><a href="#cliente-${esc(p.clientId)}">${esc(RTM.clientName(p.clientId))}</a>${p.payerName?`<div class="sm mut">Pagó: ${esc(p.payerName)}</div>`:''}</td><td class="n num"><b>${esc(fmtM(i.cents,p.currency))}</b>${i.credit>0?`<div class="sm" style="color:var(--blue)">${esc(fmtM(i.credit,p.currency))} a favor</div>`:''}</td><td>${esc(K.method[p.method]||p.method||'')}</td><td>${esc(K.benef[p.receiver]||p.receiver||'')}${p.receiverName?`<div class="sm mut">${esc(p.receiverName)}</div>`:''}</td><td class="sm">${esc(p.reference||'')}${proof?`<div><a href="${esc(proof.url)}" target="_blank" rel="noopener">Comprobante</a></div>`:''}</td><td class="sm">${apps||'<span class="mut">Sin aplicar</span>'}</td><td>${stPill.pay(i.st)}${i.v&&i.v.note?`<div class="sm mut">${esc(i.v.note)}</div>`:''}</td>
      <td>${S.role==='admin' && i.st==='reportado' ? btn('Verificar','verify',{id:p.id},'sm pri') : ''}${S.role==='admin' && i.st==='verificado' && !p.orphan ? btn('Editar datos','editPayMeta',{id:p.id},'sm') + ' ' + btn('Revertir','reverse',{id:p.id},'sm dan') + (i.credit>0?' '+btn('Aplicar saldo','applyCredit',{id:p.id},'sm'):'') : ''}${RTM.can('payment') && i.st==='reportado' ? ' '+btn('Editar','editPayment',{id:p.id},'sm') : ''}</td></tr>`; }), {empty:empty('Sin pagos')}); };
V.cobranza = id => {
  const D = RTM.D(), f = id || tabState.cobf || 'semana', t = D.today, [w0,w1] = RTM.weekRange();
  const open = D.obls.filter(o => !o.cancelled && D.oInfo.get(o.id).bal > 0 && (RTM.get('deals',o.dealId)||{}).stage !== 'cancelado');
  const ch = [['semana','Vence esta semana'],['vencido','Vencido'],['enganches','Enganches pendientes'],['mensualidades','Mensualidades pendientes'],['saldos','Saldos para escriturar'],['verificar','Pagos por verificar'],['pagos','Todos los pagos'],['todo','Todo lo pendiente']];
  let body = '';
  const sortD = l => l.sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  const oT = l => table(RTM.oblHeads(), sortD(l).map(o=>RTM.oblRow(o)), {empty:empty('Nada pendiente aquí')});
  const T = l => { const m = new Map(); l.forEach(o => RTM.add(m, o.currency, D.oInfo.get(o.id).bal)); return `<div class="row" style="margin-bottom:10px"><span class="mut">Total:</span> <b>${fmtT(m,'$0.00')}</b><span class="sp"></span>${btn('Exportar CSV','exportObls',{f},'sm')}</div>`; };
  let list = [];
  if (f === 'semana') list = open.filter(o => o.due >= w0 && o.due <= w1);
  if (f === 'enganches') list = open.filter(o => ['apartado','enganche','anticipo'].includes(o.kind));
  if (f === 'mensualidades') list = open.filter(o => o.kind === 'mensualidad');
  if (f === 'saldos') list = open.filter(o => o.kind === 'saldo');
  if (f === 'todo') list = open;
  if (f === 'vencido') { list = open.filter(o => D.oInfo.get(o.id).st === 'vencida');
    const byC = new Map(); list.forEach(o => { const k = o.clientId; const r = byC.get(k) || {cl:k, m:new Map(), n:0, late:0, projs:new Set()}; RTM.add(r.m, o.currency, D.oInfo.get(o.id).bal); r.n++; r.late = Math.max(r.late, D.oInfo.get(o.id).late); r.projs.add(o.projectId); byC.set(k, r); });
    const byP = new Map(); list.forEach(o => { const r = byP.get(o.projectId) || {m:new Map(), n:0}; RTM.add(r.m, o.currency, D.oInfo.get(o.id).bal); r.n++; byP.set(o.projectId, r); });
    body = T(list) + `<div class="g2" style="margin-bottom:16px"><div><h3 style="margin-bottom:8px">Por cliente</h3>${table([['Cliente'],['Obligaciones','n'],['Atraso máx.','n'],['Vencido','n']], [...byC.values()].sort((a,b)=>b.late-a.late).map(r => `<tr class="lk" data-go="cliente-${esc(r.cl)}"><td>${esc(RTM.clientName(r.cl))}</td><td class="n">${r.n}</td><td class="n r">${r.late} d</td><td class="n">${fmtTL(r.m)}</td></tr>`), {empty:'<div class="okb">Sin vencidos.</div>'})}</div>
      <div><h3 style="margin-bottom:8px">Por proyecto</h3>${table([['Proyecto'],['Obligaciones','n'],['Vencido','n']], [...byP.entries()].map(([p,r]) => `<tr class="lk" data-go="proyecto-${esc(p)}"><td>${esc(RTM.projName(p))}</td><td class="n">${r.n}</td><td class="n">${fmtTL(r.m)}</td></tr>`), {empty:''})}</div></div>` + oT(list);
  } else if (f === 'verificar') body = `<div class="mut" style="margin-bottom:10px">Un comprobante adjunto no liquida la obligación: solo los pagos verificados reducen la deuda.</div>` + RTM.payTable(D.pays.filter(p => D.payInfo.get(p.id).st === 'reportado'));
  else if (f === 'pagos') body = `<div class="row" style="margin-bottom:10px"><span class="sp"></span>${btn('Exportar CSV','exportPays',{},'sm')}</div>` + RTM.payTable(D.pays);
  else body = T(list) + oT(list);
  return `<div class="ph"><div><h1>Cobranza</h1><div class="sub">Obligaciones de pago de los clientes, incluidas las que se pagan directo al desarrollador</div></div><span class="sp"></span>${RTM.can('payment')?btn('Registrar pago','newPayment',{},'pri'):''}</div>
  <div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="cobf" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>${body}`;
};

/* ======================= COMISIONES ======================= */
RTM.comTable = cs => { const D = RTM.D();
  const all = [['op','Operación'],['ing','Ingreso RTM'],['quien','Quién paga · evento'],['vence','Vence'],['bruto','Bruto','n'],['cob','Cobrado','n'],['pend','Por cobrar','n'],['vend','Comisión a vendedor'],['neto','Neto RTM','n'],['estado','Estado'],['acc','']];
  return RTM.colTable('com', all, cs, c => { const i = D.comInfo.get(c.id), x = RTM.get('deals', c.dealId);
    const br = c.brokerName || c.brokerCents ? `${esc(c.brokerName||'Vendedor')} · ${RTM.fmtPct(c.brokerPct)}<div class="num">${esc(fmtM(c.brokerCents,c.currency))}</div>${c.brokerPaid===true?pill('Pagada','g'):c.brokerPaid===false?pill('Por pagar','a'):pill('Por confirmar')}` : '<span class="mut">—</span>';
    const tr = (c.tranches||[]).length ? `<div class="sm mut">${c.tranches.map(t=>`${esc(t.label)} ${t.pct?RTM.fmtPct(t.pct):''} ${t.due?fmtD(t.due):''}`).join(' · ')}</div>` : '';
    return { op:`<td>${x?`<a href="#operacion-${esc(x.id)}">${esc(RTM.dealLabel(x))}</a>${RTM.etapaPill(x.unitId)}`:esc(RTM.projName(c.projectId))}${demoTag(c)}</td>`,
      ing:`<td>${esc(K.comModel[c.model]||'')}${c.model==='porcentaje'?`<div class="sm mut">${RTM.fmtPct(c.pct)} de ${esc(fmtM(c.baseCents,c.currency))}</div>`:''}</td>`,
      quien:`<td class="sm">${esc(c.payer||'')}${c.trigger?`<div class="mut">${esc(c.trigger)}</div>`:''}${tr}</td>`, vence:`<td class="num">${fmtD(c.due)}</td>`,
      bruto:`<td class="n num">${esc(fmtM(c.cents,c.currency))}</td>`, cob:`<td class="n num">${esc(fmtM(i.rec,c.currency))}</td>`, pend:`<td class="n num"><b>${esc(fmtM(i.pend,c.currency))}</b></td>`,
      vend:`<td class="sm">${br}</td>`, neto:`<td class="n num">${esc(fmtM(i.net,c.currency))}</td>`, estado:`<td>${stPill.com2(i.st)}</td>`,
      acc:`<td>${btn('Editar','editCom',{id:c.id},'sm')} ${i.pend>0&&!c.cancelled?btn('Registrar cobro','comReceipt',{id:c.id},'sm pri'):''}</td>` }; },
    {empty:empty('Sin comisiones registradas')}); };

V.comisiones = () => {
  if (S.role !== 'admin') return empty('Acceso restringido', 'Solo administradores pueden ver los ingresos de RTM.');
  const D = RTM.D(), est = new Map(), dev = new Map(), cob = new Map(), pend = new Map();
  const brk = new Map(), brkP = new Map(), net = new Map();
  D.coms.filter(c=>!c.cancelled).forEach(c => { const i = D.comInfo.get(c.id); RTM.add(est, c.currency, c.cents); if (c.accrued || i.rec>0) RTM.add(dev, c.currency, c.cents); RTM.add(cob, c.currency, i.rec); RTM.add(pend, c.currency, i.pend); RTM.add(brk, c.currency, i.broker); RTM.add(brkP, c.currency, i.brokerPend); RTM.add(net, c.currency, i.net); });
  return `<div class="ph"><div><h1>Comisiones e ingresos RTM</h1><div class="sub">Ingresos propios del negocio, separados de la cobranza de departamentos</div></div><span class="sp"></span>${btn('＋ Ingreso','editCom',{},'pri')}</div>
  <div class="grid" style="margin-bottom:18px"><div class="card"><div class="mut sm">Estimado total</div><div class="v" style="font:500 22px Fraunces,serif">${fmtT(est,'$0.00')}</div></div><div class="card"><div class="mut sm">Devengado</div><div style="font:500 22px Fraunces,serif">${fmtT(dev,'$0.00')}</div></div><div class="card"><div class="mut sm">Cobrado</div><div style="font:500 22px Fraunces,serif;color:var(--g)">${fmtT(cob,'$0.00')}</div></div><div class="card"><div class="mut sm">Por cobrar</div><div style="font:500 22px Fraunces,serif">${fmtT(pend,'$0.00')}</div></div><div class="card"><div class="mut sm">Comisiones a vendedores</div><div style="font:500 22px Fraunces,serif">${fmtT(brk,'$0.00')}</div><div class="sm mut">Sin pago confirmado: ${fmtT(brkP,'$0.00')}</div></div><div class="card"><div class="mut sm">Neto para RTM</div><div style="font:500 22px Fraunces,serif;color:var(--g)">${fmtT(net,'$0.00')}</div></div></div>
  <div class="row" style="margin-bottom:10px"><select class="inp" style="width:auto" data-act="setf" data-key="cpf"><option value="">Todos los proyectos</option>${D.projects.map(p=>`<option value="${esc(p.id)}" ${(tabState.cpf||'')===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
  ${tabState.cpf ? RTM.etapaSummary(tabState.cpf) + RTM.etapaChips('pe'+tabState.cpf, tabState.cpf) : ''}
  ${RTM.comTable(D.coms.filter(c => { if (!tabState.cpf) return true; const x = RTM.get('deals', c.dealId); if ((x ? x.projectId : c.projectId) !== tabState.cpf) return false; return !x || RTM.inEtapa('pe'+tabState.cpf, x.unitId); }))}`;
};

/* ======================= DOCUMENTOS ======================= */
RTM.docsBlock = (t, id) => { const D = RTM.D(), ds = D.docsFor(t, id);
  return `<div class="row" style="margin-bottom:10px"><span class="sp"></span>${RTM.can('doc')?btn('＋ Subir archivo','upload',{t,id},'pri'):''}</div>${RTM.docTable(ds)}`; };
RTM.docTable = ds => table([['Archivo'],['Categoría'],['Versión'],['Estado'],['Vinculado a'],['Fecha'],['']], ds.slice().sort((a,b)=>(b.date||'')<(a.date||'')?-1:1).map(x => `<tr><td><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>${demoTag(x)}${x.shareable?' '+pill('Compartible','g'):''}</td><td>${esc(K.docCat[x.category]||x.category)}</td><td>v${esc(x.version||1)}</td><td>${stPill.doc(x.status)}</td><td class="sm">${(x.links||[]).map(l => esc({client:RTM.clientName, deal:i=>RTM.dealLabel(RTM.get('deals',i)), unit:RTM.unitLabel, project:RTM.projName}[l.t](l.id))).join('<br>')}</td><td class="num">${fmtD(x.date)}</td><td>${RTM.can('doc')?btn('Editar','docManage',{id:x.id},'sm'):''}</td></tr>`), {empty:empty('Sin archivos')});
V.documentos = () => { const D = RTM.D(), f = tabState.df || 'todos';
  let ds = D.docs.filter(x => !x.superseded);
  if (f === 'revision') ds = ds.filter(x => x.status === 'revision'); if (f === 'comercial') ds = ds.filter(x => RTM.commercialDocs.includes(x.category)); if (f === 'pagos') ds = ds.filter(x => x.category === 'comprobante_pago');
  const ch = [['todos','Todos'],['revision','Pendientes de revisión'],['comercial','Materiales comerciales'],['pagos','Comprobantes de pago']];
  return `<div class="ph"><div><h1>Documentos</h1><div class="sub">Archivos privados; solo usuarios con acceso a la plataforma pueden abrirlos</div></div></div><div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="df" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>${RTM.docTable(ds)}`; };

/* ======================= SEGUIMIENTO ======================= */
RTM.taskRow = x => { const t = RTM.today(); const l = (x.links||[])[0]; const go = l ? ({client:'cliente-',deal:'operacion-',project:'proyecto-',unit:'unidad-'}[l.t]+l.id) : '';
  return `<div>${RTM.can('task')?`<input type="checkbox" aria-label="Completar" data-act="taskDone" data-id="${esc(x.id)}" ${x.done?'checked':''} style="width:20px;height:20px">`:''}<div style="flex:1;${x.done?'text-decoration:line-through;opacity:.6':''}">${esc(x.title)}<div class="sm mut">${l?`<a href="#${esc(go)}">${esc({client:RTM.clientName,deal:i=>RTM.dealLabel(RTM.get('deals',i)),project:RTM.projName,unit:RTM.unitLabel}[l.t](l.id))}</a> · `:''}${esc(x.owner||'')}</div></div>${pill(K.prio[x.priority]||'Media', x.priority==='alta'?'r':'')} ${x.due?`<span class="pill ${!x.done&&x.due<t?'r':!x.done&&x.due===t?'a':''}">${fmtD(x.due)}</span>`:''}</div>`; };
RTM.followBlock = (t, id) => { const D = RTM.D();
  const ids = new Set([id]); if (t === 'client') (D.dealsByClient.get(id)||[]).forEach(x => ids.add(x.id));
  const acts = D.acts.filter(a => (a.links||[]).some(l => ids.has(l.id)));
  const pays = t === 'client' ? D.pays.filter(p => p.clientId === id) : t === 'deal' ? D.pays.filter(p => p.dealId === id) : [];
  const docs = D.docs.filter(x => (x.links||[]).some(l => ids.has(l.id)));
  const ev = [...acts.map(a => ({at:a.at, h:`<b>${esc(K.actType[a.type]||a.type)}</b> · ${esc(a.text)}`, by:a.by})), ...pays.map(p => ({at:p.createdAt||p.date, h:`<b>Pago ${esc(fmtM(p.cents,p.currency))}</b> · ${esc(K.benef[p.receiver]||'')} · ${D.payInfo.get(p.id).st}`, by:p.createdBy})), ...docs.map(x => ({at:x.createdAt||x.date, h:`<b>Documento</b> · ${esc(x.name)} (${esc(K.docCat[x.category]||'')})`, by:x.createdBy}))].sort((a,b)=>(b.at||'')<(a.at||'')?-1:1);
  const tasks = D.tasks.filter(x => (x.links||[]).some(l => ids.has(l.id))).sort((a,b)=>(a.done?1:0)-(b.done?1:0)||((a.due||'9')<(b.due||'9')?-1:1));
  return `<div class="g2"><div class="card"><div class="row"><h3 style="flex:1">Línea de tiempo</h3>${RTM.can('activity')?btn('＋ Nota / llamada','newAct',{t,id},'sm'):''}</div>${ev.length?`<ul class="tl" style="margin-top:10px">${ev.slice(0,60).map(e => `<li><div class="t">${RTM.fmtTS(e.at)} · ${esc(RTM.userName(e.by))}</div>${e.h}</li>`).join('')}</ul>`:'<div class="mut" style="margin-top:8px">Sin movimientos.</div>'}</div>
  <div class="card"><div class="row"><h3 style="flex:1">Tareas</h3>${RTM.can('task')?btn('＋ Tarea','newTask',{t,id},'sm'):''}</div><div class="list" style="margin-top:8px">${tasks.length?tasks.map(RTM.taskRow).join(''):'<div class="mut">Sin tareas.</div>'}</div></div></div>`; };
V.pendientes = () => { const D = RTM.D(), f = tabState.tf || 'abiertas', t = D.today;
  let ts = D.tasks; if (f === 'abiertas') ts = ts.filter(x => !x.done); if (f === 'hoy') ts = ts.filter(x => !x.done && x.due && x.due <= t); if (f === 'hechas') ts = ts.filter(x => x.done);
  ts = ts.slice().sort((a,b)=>({alta:0,media:1,baja:2}[a.priority]??1)-({alta:0,media:1,baja:2}[b.priority]??1) || ((a.due||'9')<(b.due||'9')?-1:1));
  const ch = [['abiertas','Abiertas'],['hoy','Para hoy o atrasadas'],['hechas','Completadas']];
  return `<div class="ph"><div><h1>Pendientes</h1></div><span class="sp"></span>${RTM.can('task')?btn('＋ Tarea','newTask',{},'pri'):''}</div><div class="chips">${ch.map(([k,l])=>`<button type="button" data-act="chip" data-key="tf" data-v="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div><div class="card list">${ts.length?ts.map(RTM.taskRow).join(''):'<div class="mut">Nada por aquí.</div>'}</div>`; };

/* ======================= AJUSTES ======================= */
V.ajustes = () => {
  const roleL = {admin:'Administrador (acceso total)', secretaria:'Secretaria / colaborador', consulta:'Consulta (solo lectura)'}[S.role];
  return `<div class="ph"><div><h1>Ajustes</h1></div></div>
  <div class="g2"><div class="card"><h3>Espacio de datos</h3><p class="mut sm">Los datos demo son ficticios y viven separados de la operación real; nunca se mezclan en totales ni reportes.</p><div class="chips"><button type="button" data-act="space" data-v="real" class="${S.space==='real'?'on':''}">Operación real</button><button type="button" data-act="space" data-v="demo" class="${S.space==='demo'?'on':''}">Datos demo</button></div>${S.role==='admin'?`<div class="row">${btn('Cargar ejemplo demo','loadDemo',{},'sm')}${btn('Borrar datos demo','clearDemo',{},'sm dan')}</div>`:''}</div>
  <div class="card"><h3>Logo</h3><p class="mut sm">Mientras no subas tu logo se usa la marca tipográfica RTM.</p>${S.role==='admin'?btn('Subir logo','uploadLogo')+(S.settings.logoUrl?' '+btn('Quitar','removeLogo',{},'dan'):''):''}</div>
  <div class="card"><h3>Tu acceso</h3><p>${esc(roleL)}${window.RTM_STANDALONE?` · ${esc(RTM_STANDALONE.session.user.email)}`:''}</p><div class="sm mut">${window.RTM_STANDALONE?'<b>Administrador</b>: todo · <b>Secretaria</b>: registra clientes, pagos, documentos y tareas; no verifica pagos, no ve comisiones ni datos fiscales; no modifica proyectos, unidades ni condiciones · <b>Consulta</b>: solo lectura. Estas reglas las aplica el servidor de datos.':'Los roles se asignan al compartir la app desde claude.ai: <b>Editor</b> = Administrador · <b>Colaborador</b> = Secretaria · <b>Lector</b> = Consulta.'}</div>${window.RTM_STANDALONE?`<div style="margin-top:12px">${btn('Cerrar sesión','signOut',{},'sm')}</div>`:''}</div>
  ${window.RTM_STANDALONE && S.role==='admin' ? '<div class="card" id="userscard"><h3>Usuarios</h3><div class="mut sm">Cargando…</div></div>' : ''}
  ${S.role==='admin'?`<div class="card"><h3>Asistente IA</h3><p class="mut sm">Para preguntarle a la IA sobre tus proyectos, ventas y comisiones. La clave se guarda solo en este dispositivo.</p>${RTM.aiKey&&RTM.aiKey()?`<div class="row">${pill('Clave guardada ✓','g')} ${btn('Abrir asistente','aiOpen',{},'sm pri')} ${btn('Borrar clave','aiKeyDel',{},'sm dan')}</div>`:`<div class="row"><input class="inp" id="aikin" type="password" autocomplete="off" placeholder="sk-ant-…" style="flex:1"> ${btn('Guardar','aiKeySave',{},'pri')}</div>`}</div>`:''}
  <div class="card"><h3>Respaldo y recuperación</h3><p class="mut sm">Descarga un respaldo completo (JSON) de todos los registros. La recuperación restaura registros faltantes o modificados sin borrar nada.</p>${S.role==='admin'?btn('Descargar respaldo','backup')+' '+btn('Restaurar respaldo','restore'):''}</div>
  ${S.role==='admin'?`<div class="card"><h3>Importaciones</h3><p class="mut sm">Información de tus Excel preparada para revisión. Nada se aplica hasta que lo confirmes.</p>${btn('Ver importaciones','goImports',{},'sm')}</div>`:''}
  <div class="card"><h3>Historial reciente</h3>${RTM.auditListAll()}</div></div>`;
};
RTM.auditListAll = () => { const a = RTM.all('audit').filter(RTM.inSpace).slice(0,15); return a.length ? `<div class="list">${a.map(x=>`<div><div style="flex:1" class="sm"><b>${esc(x.action)}</b> ${esc(x.col)} ${esc(x.summary||'')}</div><div class="sm mut">${RTM.fmtTS(x.at)}</div></div>`).join('')}</div>` : '<div class="mut">Sin registros.</div>'; };
V.mas = () => `<div class="ph"><h1>Más</h1></div><div class="card list">${[['unidades','Unidades'],['operaciones','Operaciones'],...(S.role==='admin'?[['comisiones','Comisiones RTM']]:[]),['documentos','Documentos'],['pendientes','Pendientes'],['analizar','Analizador de deals'],...(S.role==='admin'?[['ia','Asistente IA']]:[]),['ajustes','Ajustes']].map(([k,l])=>`<div><a href="#${k}" style="flex:1;display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit">${RTM.icon(k)} ${l}</a><span class="mut">›</span></div>`).join('')}</div>`;
V.calculadora = () => `<iframe src="calculadora.html" title="Calculadora de deals" class="calcfr" scrolling="no" onload="RTM.fitFrame(this)"></iframe>`;
RTM.fitFrame = fr => { try { const d = fr.contentDocument, fit = () => { fr.style.height = d.documentElement.scrollHeight + 'px'; }; fit(); new ResizeObserver(fit).observe(d.body); } catch (e) {} };
})();
