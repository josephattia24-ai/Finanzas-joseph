/* RTM importaciones: propuestas preparadas desde Excel, revisión y aplicación sin duplicar */
'use strict';
(() => {
const { S, esc, fmtM, fmtD, K, pill, table, kv, empty } = RTM;
const A = RTM.A, V = RTM.V, btn = RTM.btn;
const real = r => (r.space || 'real') === 'real';
/* formato compacto v2 → registros completos */
RTM.expandImport = raw => {
  if (!raw || raw.v !== 2) return raw;
  const code = raw.project.code.toLowerCase(), pid = raw.project.id, cl = raw.clients.map(([id, name]) => ({id, name}));
  const blk = n => 'b' + code + n, uidOf = num => 'u' + code + num, didOf = num => 'd' + code + num;
  const units = raw.units.map(([number, floor, orientation, m2Int, m2Terr, m2Total, listCents, negotiatedCents, b, own]) => ({id:uidOf(number), number, floor, orientation, m2Int, m2Terr, m2Total, listCents, negotiatedCents, blockId:blk(b), ownership: own ? 'inversion_joseph' : 'comercializa'}));
  const project = {...raw.project, blocks: raw.project.blocks.map((b, i) => ({...b, unitIds: units.filter(u => u.blockId === b.id).map(u => u.id)}))};
  const deals = raw.deals.map(([num, bi, priceCents, sc, etapa, contract, papers, note, vend, extra]) => { const u = units.find(x => x.number === num) || {};
    const pct = bi.length === 1 ? [10000] : RTM.splitEven(10000, bi.length);
    return {id:didOf(num), unitId:uidOf(num), etapa, buyers: bi.map((i, k) => ({clientId: cl[i].id, pct: pct[k]})), payMode: bi.length > 1 ? 'separado' : 'unico', priceCents, listCents: u.listCents ?? null, discountCents: u.listCents ? u.listCents - priceCents : null, scheme: sc === 'y' ? 'yosi' : 'std', salesperson: !vend || vend === 'Attia' ? 'Joseph Attia' : vend,
      ...(extra || {}), notes: `Importado de ${raw.source.split(' (')[0]}${etapa ? ` (Etapa ${etapa})` : ''}.` + (vend ? ` Vendedor según Excel: ${vend}.` : '') + (papers ? ` Papeles: ${papers}. Contrato: ${contract}.` : '') + (note ? ` Nota del Excel: ${note}` : '')}; });
  const payments = []; raw.pays.forEach(([num, cents, kind]) => { const d = deals.find(x => x.id === didOf(num)); const parts = RTM.splitEven(cents, d.buyers.length).reverse(), suf = kind === 'adicional' ? 'm' : '';
    d.buyers.forEach((b, k) => payments.push({id: 'y' + code + num + suf + (d.buyers.length > 1 ? 'abcdefgh'[k] : ''), dealId: d.id, clientId: b.clientId, cents: parts[k], kind: kind || ''})); });
  const commissions = raw.coms.map(([num, received, brokerName, brokerPct, bp, cpct, over]) => { const d = deals.find(x => x.id === didOf(num)); const base = d.priceCents, pc = cpct || 80000;
    return {id: 'm' + code + num, dealId: d.id, pct: pc, baseCents: base, cents: RTM.pctOf(base, pc), received, brokerName, brokerPct, brokerCents: brokerPct ? RTM.pctOf(base, brokerPct) : 0, brokerPaid: bp === 1 ? true : bp === 0 ? false : null,
      notes: `Comisión ${RTM.fmtPct(pc)} del precio. Cobrado según Excel: ${RTM.fmtM(received, raw.currency)}.` + (brokerName || brokerPct ? ` Vendedor ${brokerName || 'por confirmar'}: ${RTM.fmtPct(brokerPct)}.` : ''), ...(over || {})}; });
  const tasks = raw.tasks.map(([id, title, num, priority]) => num ? {id, title, dealId: didOf(num), priority} : {id, title, project: true, priority});
  return {...raw, project, clients: cl, units, deals, payments, commissions, tasks};
};

const cfgFor = (sc) => { if (sc && sc.cfg) return JSON.parse(JSON.stringify(sc.cfg)); const c = RTM.blankCfg(); c.apartado = {cents:null, date:'', mode:'enganche'};
  c.enganche = {type:'pct', pct:sc.enganchePct, cents:null, n:1, date:''};
  c.mensualidades = {type:'pct', pct:sc.mensPct, cents:null, n:sc.mensN||40, start:'', mode:'iguales', manual:[]};
  c.saldo = {source:'propios', date:'', label:'Saldo contra entrega'}; c.benef = 'desarrollador'; return c; };
RTM.importPlan = imp => {
  const nameIdx = new Map(RTM.all('clients').filter(real).map(c => [RTM.norm(c.name), c.id]));
  const codeIdx = new Set(RTM.all('units').filter(real).map(u => u.code));
  const p = imp.project, code = p.code;
  const cmap = {}; const cl = imp.clients.map(c => { const ex = RTM.get('clients', c.id) ? c.id : nameIdx.get(RTM.norm(c.name)); cmap[c.id] = ex || c.id; return {...c, existing: !!ex}; });
  const units = imp.units.map(u => ({...u, code: `${code}-${u.number}`, existing: !!RTM.get('units', u.id) || codeIdx.has(`${code}-${u.number}`)}));
  const deals = imp.deals.map(d => ({...d, existing: !!RTM.get('deals', d.id)}));
  return { cmap, cl, units, deals, projExists: !!RTM.get('projects', p.id),
    pays: imp.payments.map(x => ({...x, existing: !!RTM.get('payments', x.id)})), coms: imp.commissions.map(x => ({...x, existing: !!RTM.get('commissions', x.id)})), tasks: imp.tasks.map(x => ({...x, existing: !!RTM.get('tasks', x.id)})) };
};
V.importar = id => {
  if (S.role !== 'admin') return empty('Acceso restringido');
  const list = RTM.all('imports').sort((a,b) => (b.createdAt||'') < (a.createdAt||'') ? -1 : 1);
  if (!id) return `<div class="ph"><div><div class="mut sm"><a href="#ajustes">Ajustes</a></div><h1>Importaciones</h1><div class="sub">Propuestas preparadas a partir de tus archivos. Revisa y confirma antes de que entren a la operación real.</div></div></div>
    ${list.length ? `<div class="list card">${list.map(i => `<div><a style="flex:1" href="#importar-${esc(i.id)}">${esc(i.title)}</a>${i.status==='aplicada'?pill('Aplicada '+fmtD((i.appliedAt||'').slice(0,10)),'g'):i.status==='descartada'?pill('Descartada'):pill('Pendiente de revisión','a')}</div>`).join('')}</div>` : empty('Sin importaciones', 'Mándame tus Excel en el chat y los preparo aquí para que los revises.')}`;
  const imp = RTM.expandImport(RTM.get('imports', id)); if (!imp) return empty('Importación no encontrada');
  const P = RTM.importPlan(imp), cur = imp.currency || 'MXN';
  const n = (arr) => `${arr.filter(x=>!x.existing).length} nuevos · ${arr.filter(x=>x.existing).length} ya existen`;
  const tot = imp.deals.reduce((a,d)=>a+d.priceCents,0), paid = imp.payments.reduce((a,p)=>a+p.cents,0), gross = imp.commissions.reduce((a,c)=>a+c.cents,0), rec = imp.commissions.reduce((a,c)=>a+c.received,0), brk = imp.commissions.reduce((a,c)=>a+c.brokerCents,0);
  const sold = new Set(imp.deals.map(d=>d.unitId));
  const rows = P.units.map(u => { const d = imp.deals.find(x => x.unitId === u.id), c = d && imp.commissions.find(x => x.dealId === d.id), py = d ? imp.payments.filter(x => x.dealId === d.id).reduce((a,x)=>a+x.cents,0) : 0;
    return `<tr><td><b>${esc(u.code)}</b>${u.existing?' '+pill('Ya existe'):''}<div class="sm mut">${esc((imp.project.blocks.find(b=>b.id===u.blockId)||{}).name||'')}</div></td><td>${d ? d.buyers.map(b => esc((imp.clients.find(c=>c.id===b.clientId)||{}).name)+(d.buyers.length>1?` (${b.pct/100}%)`:'')).join('<br>') : pill('Disponible','g')}</td><td class="n num">${esc(fmtM(d?d.priceCents:u.negotiatedCents,cur))}</td><td class="sm">${d?esc(d.schemeLabel||(d.scheme==='yosi'?'10% + 5% en 40':'7% + 8% en 40')):''}</td><td class="n num">${d?esc(fmtM(py,cur)):''}</td><td class="sm">${c?`${esc(fmtM(c.cents,cur))}<div class="mut">cobrado ${esc(fmtM(c.received,cur))}${c.brokerName?` · ${esc(c.brokerName)} ${RTM.fmtPct(c.brokerPct)}`:''}</div>`:''}</td><td class="sm">${d?esc(d.excelNote!=null?d.excelNote:(d.notes.includes('Nota del Excel')?d.notes.split('Nota del Excel: ')[1]:'')):''}</td></tr>`; });
  return `<div class="ph"><div><div class="mut sm"><a href="#importar">Importaciones</a></div><h1>${esc(imp.title)}</h1><div class="sub">Origen: ${esc(imp.source)}</div></div><span class="sp"></span>${imp.status==='pendiente'?btn('Descartar','discardImport',{id},'dan')+' '+btn('Aplicar a la operación real','applyImport',{id},'pri'):pill(imp.status==='aplicada'?'Aplicada':'Descartada', imp.status==='aplicada'?'g':'')}</div>
  <div class="grid"><div class="card"><div class="mut sm">Unidades</div><div class="kpi"><div class="v">${P.units.length}</div></div><div class="sm mut">${sold.size} vendidas · ${P.units.length-sold.size} disponibles<br>${n(P.units)}</div></div>
  <div class="card"><div class="mut sm">Clientes</div><div class="kpi"><div class="v">${P.cl.length}</div></div><div class="sm mut">${n(P.cl)} (se detectan por nombre)</div></div>
  <div class="card"><div class="mut sm">Valor de lo vendido</div><div class="kpi"><div class="v sm">${esc(fmtM(tot,cur))}</div></div><div class="sm mut">${imp.deals.length} operaciones · no es ingreso de RTM</div></div>
  <div class="card"><div class="mut sm">Pagado por clientes (según Excel)</div><div class="kpi"><div class="v sm">${esc(fmtM(paid,cur))}</div></div><div class="sm mut">${imp.payments.length} pagos, fecha por confirmar</div></div>
  <div class="card"><div class="mut sm">Comisión RTM</div><div class="kpi"><div class="v sm">${esc(fmtM(gross,cur))}</div></div><div class="sm mut">Cobrado ${esc(fmtM(rec,cur))} · a vendedores ${esc(fmtM(brk,cur))}</div></div>
  <div class="card"><div class="mut sm">Pendientes que se crean</div><div class="kpi"><div class="v">${imp.tasks.length}</div></div><div class="sm mut">Notas del Excel y datos por completar</div></div></div>
  <div class="sec card"><h3>Cómo interpreté tu archivo</h3><ul style="margin:8px 0 0;padding-left:18px">${(imp.assumptions||[]).map(a=>`<li style="margin:4px 0">${esc(a)}</li>`).join('')}</ul></div>
  <div class="sec"><h2>Detalle por departamento</h2>${table([['Unidad'],['Comprador'],['Precio','n'],['Esquema'],['Pagado','n'],['Comisión RTM'],['Nota']], rows)}</div>
  ${imp.status==='aplicada'?`<div class="okb sec">Aplicada el ${RTM.fmtTS(imp.appliedAt)}: ${esc(imp.result||'')}</div>`:''}`;
};
A.goImports = () => RTM.go('importar');
A.discardImport = async ({id}) => { if (!await RTM.confirmBox('Descartar importación', 'No se aplicará nada. Puedes pedirme que la prepare otra vez.', 'Descartar', true)) return; await RTM.patch('imports', id, {status:'descartada'}, 'Importación descartada'); };
const put = async (path, data) => { for (let t = 0; t < 4; t++) { try { await S.db.doc(path).set(RTM.clean(data)); return; } catch (e) { if (!['resource_exhausted','unavailable'].includes(e && e.code) || t === 3) throw e; await new Promise(r => setTimeout(r, 1500 * (t+1))); } } };
A.applyImport = async ({id}, el) => { if (S.role !== 'admin') return; const imp = RTM.expandImport(RTM.get('imports', id)); if (imp.status !== 'pendiente') return;
  if (!(el && el.auto) && !await RTM.confirmBox('Aplicar importación', 'Se cargará en la <b>operación real</b>. Lo que ya exista no se duplica ni se sobrescribe. Puedes corregir cualquier dato después.', 'Aplicar')) return;
  el.disabled = true; const P = RTM.importPlan(imp), now = RTM.nowISO(), today = RTM.today(), base = {space:'real', createdAt:now, updatedAt:now, createdBy:S.me, updatedBy:S.me, importId:id};
  const ops = []; const cnt = {proyecto:0, unidades:0, clientes:0, operaciones:0, pagos:0, comisiones:0, tareas:0};
  const p = imp.project;
  if (!P.projExists) { ops.push(['projects/'+p.id, {...base, ...p, requiredDocs:RTM.defaultReq(), contacts:[], schemes:Object.entries(imp.schemes).map(([k,s]) => ({id:'s'+p.id+k, name: s.name ? s.name : k==='yosi' ? `${s.enganchePct/10000}% enganche + ${s.mensPct/10000}% en ${s.mensN} meses` : `${s.enganchePct/10000}% enganche + ${s.mensPct/10000}% en ${s.mensN} meses + saldo contra entrega`, cfg:cfgFor(s)}))}]); cnt.proyecto++; }
  P.units.filter(u => !u.existing).forEach(u => { const {existing, ...d} = u; ops.push(['units/'+u.id, {...base, ...d, projectId:p.id, tower:'', typology:'', features:u.features!=null?u.features:(u.orientation?`Orientación: ${u.orientation}`:''), currency:imp.currency||'MXN', status:'disponible', parking:null}]); cnt.unidades++; });
  P.cl.filter(c => !c.existing).forEach(c => { ops.push(['clients/'+c.id, {...base, name:c.name, kind:'fisica', phone:'', email:'', source:'Importado de Excel'}]); cnt.clientes++; });
  const later = [];
  P.deals.forEach(d => {
    const buyers = d.buyers.map(b => ({clientId:P.cmap[b.clientId], pct:b.pct}));
    const cfg = (c => { if (d.apartadoCents) c.apartado = {cents:d.apartadoCents, date:'', mode:'enganche'}; if (d.adicionales) c.adicionales = JSON.parse(JSON.stringify(d.adicionales)); return c; })(cfgFor(imp.schemes[d.scheme]));
    const deal = {...base, projectId:p.id, unitId:d.unitId, packageId:'', stage:d.stage||'vendido', date:'', soldDate:'', holdExpires:'', currency:imp.currency||'MXN', listCents:d.listCents, discountCents:d.discountCents, priceCents:d.priceCents, buyers, payMode: buyers.length>1 ? 'separado' : 'unico', repId:'', salesperson:d.salesperson, notes:d.notes, closing:{fund:'propios', creditStatus:'na', ...(d.closing||{})}, versions:[{v:1, at:now, by:S.me, effective:'', reason:'Importado de Excel', cfg, priceCents:d.priceCents}]};
    const exSc = RTM.get('schedules', d.id);
    if (!d.existing) { ops.push(['deals/'+d.id, deal]); cnt.operaciones++; }
    const g = exSc ? {items:exSc.items} : RTM.genItems(deal, cfg, d.priceCents, 1);
    if (!exSc && imp.payConcept) g.items.forEach(o => { if (o.kind === 'enganche') o.concept = imp.payConcept; });
    if (!exSc) ops.push(['schedules/'+d.id, {...base, items:g.items}]);
    P.pays.filter(x => x.dealId === d.id && !x.existing).forEach(x => { const client = P.cmap[x.clientId]; let left = x.cents; const apps = [];
      g.items.filter(o => o.clientId === client && (x.kind === 'adicional' ? o.kind === 'adicional' : o.inPrice !== false)).forEach(o => { if (left <= 0) return; const c = Math.min(o.cents, left); apps.push({obligationId:o.id, cents:c}); left -= c; });
      const pay = {clientId:client, dealId:d.id, date:today, dateTbc:true, cents:x.cents, currency:deal.currency, method:'otro', payerName:(imp.clients.find(c=>c.id===x.clientId)||{}).name||'', receiver:imp.payReceiver||'rtm', receiverName:imp.payReceiverName||'Joseph Attia', reference:imp.payRef||'Según Excel', notes: imp.payNote && x.kind !== 'adicional' ? imp.payNote : x.kind === 'adicional' ? 'Importado de Excel: apartado de muebles' : 'Importado de Excel: fecha, quién recibió y método por confirmar', apps};
      later.push(['payments/'+x.id, {...base, ...pay}], ['verifications/'+x.id, {...base, verdict:'verificado', cents:x.cents, currency:deal.currency, clientId:client, date:today, receiver:imp.payReceiver||'rtm', reference:imp.payRef||'Según Excel', apps, at:now, by:S.me, note:'Importado de Excel (pagado según tu archivo)', log:[{verdict:'verificado', at:now, by:S.me, note:'Importación'}]}]); cnt.pagos++; });
    P.coms.filter(c => c.dealId === d.id && !c.existing).forEach(c => { later.push(['commissions/'+c.id, {...base, dealId:d.id, projectId:p.id, model:c.model||'porcentaje', pct:c.pct, baseCents:c.baseCents, cents:c.cents, brokerNote:c.brokerNote||'', currency:deal.currency, payer:c.payer||p.developer||'Desarrollador', trigger:c.trigger||'Una parte al vender y el resto al terminar el desarrollo', tranches:c.tranches||[], due:'', accrued: c.accrued != null ? c.accrued : c.received>0, accruedAt:'', receipts: c.received>0 ? [{date:'', cents:c.received, ref:'Cobrado según Excel (fecha por confirmar)', by:S.me, at:now}] : [], brokerName:c.brokerName, brokerPct:c.brokerPct, brokerCents:c.brokerCents, brokerPaid:c.brokerPaid, notes:c.notes, cancelled:false}]); cnt.comisiones++; });
  });
  P.tasks.filter(t => !t.existing).forEach(t => { later.push(['tasks/'+t.id, {...base, title:t.title, due:'', priority:t.priority||'media', owner:'Joseph', links: t.dealId ? [{t:'deal', id:t.dealId}] : [{t:'project', id:p.id}], done:false}]); cnt.tareas++; });
  const all = ops.concat(later); let done = 0;
  try {
    for (let i = 0; i < all.length; i += 4) { await Promise.all(all.slice(i, i+4).map(([path, data]) => put(path, data))); done = Math.min(all.length, i+4); el.textContent = `Aplicando ${done}/${all.length}…`; }
    const result = Object.entries(cnt).filter(([,v])=>v).map(([k,v])=>`${v} ${k}`).join(', ') || 'nada nuevo (ya existía todo)';
    await RTM.patch('imports', id, {status:'aplicada', appliedAt:RTM.nowISO(), result}, 'Importación aplicada');
    await RTM.audit('imports', id, 'importar', `${imp.title}: ${result}`);
    S.space = 'real'; try { localStorage.setItem('rtm_space','real'); } catch {} RTM.toast('Importación aplicada'); RTM.render();
  } catch (e) { RTM.toast(`Se detuvo en ${done}/${all.length}: ${e.message||e.code}. Puedes volver a aplicarla; no duplica lo ya cargado.`, 8000); el.disabled = false; el.textContent = 'Reintentar'; }
};
/* Importaciones marcadas para aplicarse solas (preparadas desde el chat): se aplican al abrir la app como administrador */
RTM.autoImports = async () => { if (RTM._autoImp) return; RTM._autoImp = true;
  for (let t = 0; t < 100 && !S.loaded.imports; t++) await new Promise(r => setTimeout(r, 300));
  if (S.role !== 'admin') return;
  for (const i of RTM.all('imports').filter(i => i.autoApply && i.status === 'pendiente' && (i.space||'real') === 'real')) {
    try { await A.applyImport({id:i.id}, {auto:true, disabled:false, textContent:''}); } catch (e) { console.warn('autoImport', e); }
  } };
})();
