/* RTM core: utilidades, dinero, fechas, datos y cálculos derivados */
'use strict';
const RTM = window.RTM = {};
const S = RTM.S = { data:{}, loaded:{}, ver:0, space:'real', role:'consulta', me:null, names:{}, db:null, user:null, assets:null, downloads:null, settings:{} };

/* ---------- utilidades ---------- */
const esc = RTM.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = RTM.uid = (p='') => p + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const clean = RTM.clean = o => JSON.parse(JSON.stringify(o));
const norm = RTM.norm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const phoneKey = RTM.phoneKey = s => { const d = String(s||'').replace(/\D/g,''); return d.length >= 10 ? d.slice(-10) : (d || null); };

/* ---------- dinero: siempre centavos enteros + moneda ---------- */
const CURS = RTM.CURS = ['MXN','USD'];
RTM.fmtM = (c, cur='MXN', opt={}) => {
  if (c === null || c === undefined || c === '' || Number.isNaN(c)) return '—';
  const neg = c < 0, a = Math.abs(Math.round(c));
  const ent = Math.floor(a/100).toLocaleString('es-MX'), dec = String(a%100).padStart(2,'0');
  return (neg?'−':'') + (cur==='USD'?'US$':'$') + ent + (opt.noDec ? '' : '.'+dec) + (opt.noCur ? '' : ' '+cur);
};
RTM.parseM = str => {
  if (str === null || str === undefined) return null;
  let s = String(str).trim().replace(/[\s$,]|MXN|USD|US/gi,'');
  if (!s) return null;
  const neg = s.startsWith('-') || s.startsWith('−'); s = s.replace(/^[-−]/,'');
  if (!/^\d*(\.\d*)?$/.test(s)) return NaN;
  const [i, d=''] = s.split('.');
  const v = parseInt(i||'0',10)*100 + parseInt((d+'00').slice(0,2),10) + (d.length>2 && +d[2]>=5 ? 1 : 0);
  return neg ? -v : v;
};
// porcentajes: 1% = 10,000 unidades (4 decimales de precisión)
RTM.parsePct = s => { if (s===null||s===undefined||String(s).trim()==='') return null; const t=String(s).replace('%','').trim(); if(!/^\d*(\.\d{0,4})?$/.test(t)) return NaN; const [i,d='']=t.split('.'); return parseInt(i||'0',10)*10000 + parseInt((d+'0000').slice(0,4),10); };
RTM.fmtPct = u => u===null||u===undefined ? '—' : (u/10000).toLocaleString('es-MX',{maximumFractionDigits:4})+'%';
RTM.pctOf = (cents, u) => { const n = BigInt(Math.round(cents))*BigInt(u); const q = n/1000000n, r = n%1000000n; return Number(q + (r*2n >= 1000000n ? 1n : 0n)); };
// reparte un importe en partes por pesos (centavos exactos, residuo al mayor resto)
RTM.splitBy = (total, weights) => {
  const W = weights.reduce((a,b)=>a+b,0); if (!W) return weights.map(()=>0);
  const raw = weights.map(w => total*w/W), base = raw.map(Math.floor);
  let rem = total - base.reduce((a,b)=>a+b,0);
  raw.map((v,i)=>[v-base[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{ if(rem>0){base[i]++;rem--;} });
  return base;
};
RTM.splitEven = (total, n) => { const b = Math.floor(total/n), r = total - b*n; return Array.from({length:n},(_,i)=> b + (i < r ? 1 : 0)); };
// totales por moneda: nunca se suman monedas distintas
RTM.tot = () => new Map();
RTM.add = (m, cur, c) => { m.set(cur, (m.get(cur)||0) + (c||0)); return m; };
RTM.fmtT = (m, empty='—') => { const e=[...m.entries()].filter(([,v])=>v); return e.length ? e.map(([k,v])=>RTM.fmtM(v,k)).join(' · ') : empty; };
RTM.fmtTL = (m, empty='—') => { const e=[...m.entries()].filter(([,v])=>v); return e.length ? e.map(([k,v])=>`<div class="num">${esc(RTM.fmtM(v,k))}</div>`).join('') : esc(empty); };

/* ---------- fechas: día civil en Ciudad de México ---------- */
const TZ = RTM.TZ = 'America/Mexico_City';
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
RTM.today = () => new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
RTM.isD = d => /^\d{4}-\d{2}-\d{2}$/.test(d||'');
RTM.fmtD = d => { if (!RTM.isD(d)) return d ? esc(d) : '—'; const [y,m,dd] = d.split('-'); return `${+dd} ${MES[+m-1]} ${y}`; };
RTM.fmtTS = iso => { if(!iso) return '—'; try { return new Intl.DateTimeFormat('es-MX',{timeZone:TZ,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso)); } catch { return iso; } };
const dU = d => { const [y,m,dd] = d.split('-').map(Number); return Date.UTC(y,m-1,dd); };
const uD = t => new Date(t).toISOString().slice(0,10);
RTM.addDays = (d,n) => uD(dU(d) + n*86400000);
RTM.addMonths = (d,n) => { const [y,m,dd]=d.split('-').map(Number); const t=new Date(Date.UTC(y,m-1+n,1)); const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate(); t.setUTCDate(Math.min(dd,last)); return uD(t.getTime()); };
RTM.diffDays = (a,b) => Math.round((dU(a)-dU(b))/86400000);
RTM.weekRange = () => { const t=RTM.today(); const wd=(new Date(dU(t)).getUTCDay()+6)%7; const s=RTM.addDays(t,-wd); return [s, RTM.addDays(s,6)]; };
RTM.monthRange = () => { const t=RTM.today(); const s=t.slice(0,8)+'01'; return [s, RTM.addDays(RTM.addMonths(s,1),-1)]; };
RTM.nowISO = () => new Date().toISOString();

/* ---------- catálogos ---------- */
RTM.K = {
  dealStage: {negociacion:'En negociación', apartado:'Apartado', vendido:'Vendido', cancelado:'Cancelado'},
  unitStatus: {disponible:'Disponible', bloqueada:'Bloqueada', no_disponible:'No disponible'},
  ownership: {comercializa:'Solo comercializa RTM', inversion_rtm:'Inversión propia RTM', inversion_joseph:'Inversión propia Joseph'},
  kind: {apartado:'Apartado', enganche:'Enganche', anticipo:'Anticipo', mensualidad:'Mensualidad', extraordinario:'Pago extraordinario', saldo:'Saldo', adicional:'Concepto adicional'},
  benef: {desarrollador:'Desarrollador', rtm:'RTM', notaria:'Notaría', otro:'Otro tercero'},
  method: {transferencia:'Transferencia', deposito:'Depósito', cheque:'Cheque', efectivo:'Efectivo', tarjeta:'Tarjeta', credito:'Disposición de crédito', otro:'Otro'},
  docCat: {identificacion:'Identificación', nacimiento:'Acta de nacimiento', matrimonio:'Acta de matrimonio', fiscal:'Constancia / datos fiscales', domicilio:'Comprobante de domicilio', apartado:'Recibo / contrato de apartado', contrato:'Contrato de compraventa', convenio:'Convenio / adenda', comprobante_pago:'Comprobante de pago', credito:'Documentos de crédito', escritura:'Escrituración', acta_entrega:'Acta de entrega', foto:'Fotografía', render:'Render', plano:'Plano', material:'Material comercial', lista_precios:'Lista de precios', contrato_dev:'Contrato con desarrollador', otro:'Otro'},
  docStatus: {borrador:'Borrador', revision:'Pendiente de revisión', aprobado:'Aprobado', firmado:'Firmado', vencido:'Vencido / reemplazar'},
  comModel: {fija:'Comisión fija', porcentaje:'Comisión porcentual', margen:'Margen comercial', otro:'Otro acuerdo documentado'},
  projStage: {preventa:'Preventa', construccion:'En construcción', terminado:'Terminado', entregado:'Entregado'},
  actType: {nota:'Nota', llamada:'Llamada', reunion:'Reunión', whatsapp:'WhatsApp', correo:'Correo', sistema:'Sistema'},
  credit: {na:'No aplica', por_solicitar:'Por solicitar', solicitado:'Solicitado', aprobado:'Aprobado', formalizado:'Formalizado', dispuesto:'Dispuesto', rechazado:'Rechazado'},
  prio: {alta:'Alta', media:'Media', baja:'Baja'},
};
RTM.commercialDocs = ['foto','render','plano','material','lista_precios'];
RTM.defaultReq = () => ([
  {key:'identificacion', label:'Identificación oficial', scope:'cliente'},
  {key:'domicilio', label:'Comprobante de domicilio', scope:'cliente'},
  {key:'fiscal', label:'Constancia de situación fiscal', scope:'cliente'},
  {key:'nacimiento', label:'Acta de nacimiento', scope:'cliente'},
  {key:'matrimonio', label:'Acta de matrimonio (si está casado)', scope:'cliente', optional:true},
  {key:'apartado', label:'Recibo / contrato de apartado', scope:'operacion'},
  {key:'contrato', label:'Contrato de compraventa firmado', scope:'operacion'},
]);

/* ---------- permisos (reflejan las reglas del servidor) ---------- */
RTM.can = what => {
  const r = S.role;
  if (r === 'admin') return true;
  if (r === 'secretaria') return ['client','payment','doc','task','activity','clientEdit'].includes(what);
  return false;
};

/* ---------- capa de datos ---------- */
RTM.COLS = ['aiconv','aimem','analisis','settings','projects','units','clients','clientSensitive','deals','schedules','payments','verifications','commissions','documents','tasks','activity','audit','imports'];
let renderHook = () => {};
RTM.onChange = f => { renderHook = f; };
RTM.bump = () => { S.ver++; renderHook(); };

RTM.subscribe = () => {
  const db = S.db;
  RTM.COLS.forEach(c => {
    let q = db.collection(c);
    if (c === 'audit') q = q.orderBy('at','desc').limit(400);
    q.onSnapshot(snap => {
      const m = new Map();
      snap.docs.forEach(d => m.set(d.id, Object.assign({id:d.id}, d.data())));
      S.data[c] = m;
      if (!snap.metadata.fromCache) S.loaded[c] = true;
      if (c === 'settings') S.settings = (m.get('app')) || {};
      RTM.bump();
    }, e => { S.loaded[c] = 'error'; S.dbError = e && e.code; RTM.bump(); });
  });
};
RTM.all = c => [...(S.data[c]||new Map()).values()];
RTM.get = (c,id) => (S.data[c]||new Map()).get(id);
RTM.inSpace = r => (r.space||'real') === S.space;
RTM.list = c => RTM.all(c).filter(RTM.inSpace);

const diff = (a={}, b={}) => { const ch=[]; new Set([...Object.keys(a),...Object.keys(b)]).forEach(k => { if(['updatedAt','updatedBy','_v'].includes(k)) return; if (JSON.stringify(a[k])!==JSON.stringify(b[k])) ch.push(k); }); return ch; };
async function audit(col, id, action, summary, fields) {
  try { await S.db.doc('audit/'+uid('a')).set(clean({at:RTM.nowISO(), by:S.me, col, docId:id, action, summary:summary||'', fields:fields||[], space:S.space})); } catch(e) { /* el historial no bloquea la operación */ }
  try { avisoCambio(col, action, summary); } catch(e) {}
}
/* Avisos al celular del dueño cuando otra persona hace cambios.
   Se juntan los cambios y se manda UN aviso cuando deja de mover cosas (~40 s) o al salir de la app.
   El canal de avisos vive en la configuración de la base de datos (no en el código). */
const AV = { lines:[], t:null };
const AV_COL = { clients:'cliente', documents:'documento', payments:'pago', deals:'operación', units:'unidad', projects:'proyecto', tasks:'tarea', clientSensitive:'datos fiscales', schedules:'calendario de pagos', commissions:'comisión', activity:'nota', verifications:'verificación de pago', settings:'ajustes' };
const AV_ACT = { crear:'Agregó', editar:'Editó', borrar:'Borró', eliminar:'Borró' };
function avisoCfg(){ const a = S.settings && S.settings.aviso; return a && a.topic && a.owner ? a : null; }
function avisoCambio(col, action, summary){
  const a = avisoCfg(); if (!a || !S.me || S.me === a.owner || S.space !== 'real') return;
  AV.lines.push('• ' + (AV_ACT[action] || (action ? action[0].toUpperCase()+action.slice(1) : 'Cambió')) + ' ' + (AV_COL[col] || col) + (summary ? ': ' + summary : ''));
  clearTimeout(AV.t); AV.t = setTimeout(avisoEnviar, 40000);
}
async function avisoEnviar(){
  const a = avisoCfg(); if (!a || !AV.lines.length) return; const L = AV.lines.splice(0); clearTimeout(AV.t);
  let nom = ''; try { const me = S.user && S.user.me ? await S.user.me() : null; nom = me && me.name ? String(me.name).split(/[\s@]/)[0] : ''; } catch(e) {}
  const n = L.length, msg = L.slice(0,10).join('\n') + (n > 10 ? `\n… y ${n-10} más` : '');
  const u = 'https://ntfy.sh/' + encodeURIComponent(a.topic) + '?title=' + encodeURIComponent(`${nom||'Tu secretaria'} hizo ${n} cambio${n===1?'':'s'} en Road to Monopoly`) + '&tags=memo&click=' + encodeURIComponent(location.origin+location.pathname);
  try { await fetch(u, { method:'POST', body:msg, keepalive:true }); } catch(e) { try { await fetch(u, { method:'POST', body:msg, mode:'no-cors', keepalive:true }); } catch(_) { AV.lines.unshift(...L); } }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && AV.lines.length) avisoEnviar(); });
addEventListener('pagehide', () => { if (AV.lines.length) avisoEnviar(); });
RTM.avisoEnviar = avisoEnviar;
RTM.audit = audit;
// crea o reemplaza un documento completo
RTM.save = async (col, id, data, summary) => {
  const prev = RTM.get(col, id);
  const doc = clean(Object.assign({}, prev||{}, data, { space: (prev && prev.space) || data.space || S.space, updatedAt: RTM.nowISO(), updatedBy: S.me }));
  delete doc.id;
  if (!prev) { doc.createdAt = doc.updatedAt; doc.createdBy = S.me; }
  await S.db.doc(col+'/'+id).set(doc);
  if (col !== 'audit') await audit(col, id, prev ? 'editar' : 'crear', summary, prev ? diff(prev, doc) : []);
  return id;
};
RTM.patch = async (col, id, patch, summary) => {
  const prev = RTM.get(col, id) || {};
  const p = clean(Object.assign({}, patch, { updatedAt: RTM.nowISO(), updatedBy: S.me }));
  await S.db.doc(col+'/'+id).update(p);
  await audit(col, id, 'editar', summary, diff(prev, Object.assign({}, prev, p)));
};
RTM.logAct = async (type, text, links) => {
  const id = uid('ev');
  await S.db.doc('activity/'+id).set(clean({type, text, links, at:RTM.nowISO(), by:S.me, space:S.space}));
};

/* ---------- motor de esquemas de pago ---------- */
/* cfg: {apartado:{cents,date,mode:'enganche'|'adicional'|'fuera'}, enganche:{type:'pct'|'monto',pct,cents,n,date},
   anticipos:[{label,type,pct,cents,date}], mensualidades:{type,pct,cents,n,start,mode:'iguales'|'manual',manual:[{date,cents}]},
   extras:[{label,cents,date}], saldo:{source:'propios'|'credito',date,label}, adicionales:[{label,cents,date,benef}], benef } */
RTM.blankCfg = () => ({ apartado:{cents:null,date:'',mode:'enganche'}, enganche:{type:'pct',pct:100000,cents:null,n:1,date:''}, anticipos:[], mensualidades:{type:'pct',pct:null,cents:null,n:0,start:'',mode:'iguales',manual:[]}, extras:[], saldo:{source:'propios',date:'',label:'Saldo contra escrituración'}, adicionales:[], benef:'desarrollador' });
RTM.buildSchedule = (cfg, price, retained=0) => {
  const L = [], W = [], b = cfg.benef || 'desarrollador';
  const amt = (o) => o.type === 'pct' ? (o.pct ? RTM.pctOf(price, o.pct) : 0) : (o.cents || 0);
  const ap = cfg.apartado || {}, apC = ap.cents || 0;
  if (apC > 0) {
    L.push({kind:'apartado', concept:'Apartado', cents:apC, due:ap.date||'', benef:b, inPrice: ap.mode !== 'fuera'});
    if (!ap.date) W.push('El apartado no tiene fecha.');
  }
  const en = cfg.enganche || {}; let enTot = amt(en);
  if (enTot > 0) {
    let net = enTot;
    if (apC > 0 && ap.mode === 'enganche') { net = enTot - apC; if (net < 0) { W.push('El apartado es mayor que el enganche.'); net = 0; } }
    const n = Math.max(1, en.n || 1);
    RTM.splitEven(net, n).forEach((c,i) => { if (c > 0) L.push({kind:'enganche', concept: n>1 ? `Enganche ${i+1}/${n}` : (apC>0 && ap.mode==='enganche' ? 'Enganche (neto de apartado)' : 'Enganche'), cents:c, due: en.date ? RTM.addMonths(en.date, i) : '', benef:b, inPrice:true}); });
    if (!en.date) W.push('El enganche no tiene fecha.');
  }
  (cfg.anticipos||[]).forEach((a,i) => { const c = amt(a); if (c>0) L.push({kind:'anticipo', concept:a.label||`Anticipo ${i+1}`, cents:c, due:a.date||'', benef:b, inPrice:true}); });
  const me = cfg.mensualidades || {};
  if (me.mode === 'manual' && (me.manual||[]).length) {
    me.manual.forEach((r,i) => { if (r.cents>0) L.push({kind:'mensualidad', concept:`Mensualidad ${i+1}/${me.manual.length}`, cents:r.cents, due:r.date||'', benef:b, inPrice:true}); });
  } else if ((me.n||0) > 0) {
    const tot = amt(me);
    if (tot > 0) { RTM.splitEven(tot, me.n).forEach((c,i) => L.push({kind:'mensualidad', concept:`Mensualidad ${i+1}/${me.n}`, cents:c, due: me.start ? RTM.addMonths(me.start, i) : '', benef:b, inPrice:true})); if (!me.start) W.push('Las mensualidades no tienen fecha de inicio.'); }
  }
  (cfg.extras||[]).forEach((x,i) => { if (x.cents>0) L.push({kind:'extraordinario', concept:x.label||`Pago extraordinario ${i+1}`, cents:x.cents, due:x.date||'', benef:b, inPrice:true}); });
  const sched = L.filter(l=>l.inPrice).reduce((a,l)=>a+l.cents,0);
  const saldo = price - retained - sched;
  const sd = cfg.saldo || {};
  if (saldo > 0) L.push({kind:'saldo', concept: sd.label || 'Saldo contra escrituración', cents:saldo, due:sd.date||'', benef:b, inPrice:true, source: sd.source||'propios'});
  if (saldo < 0) W.push('Lo programado excede el precio por ' + RTM.fmtM(-saldo, 'MXN',{noCur:true}) + '.');
  (cfg.adicionales||[]).forEach(a => { if (a.cents>0) L.push({kind:'adicional', concept:a.label||'Concepto adicional', cents:a.cents, due:a.date||'', benef:a.benef||b, inPrice:false}); });
  const inPrice = L.filter(l=>l.inPrice).reduce((a,l)=>a+l.cents,0);
  const outside = L.filter(l=>!l.inPrice).reduce((a,l)=>a+l.cents,0);
  const noDate = L.filter(l=>!l.due && l.kind!=='saldo').length;
  if (noDate) W.push(`${noDate} concepto(s) sin fecha de vencimiento.`);
  return { lines:L, price, retained, inPrice, outside, saldo: Math.max(saldo,0), diff: price - retained - inPrice, warnings:W, ok: price - retained - inPrice === 0 };
};

/* ---------- cálculos derivados (memorizados por versión de datos) ---------- */
let DC = { v:-1, space:null, d:null };
RTM.D = () => {
  if (DC.v === S.ver && DC.space === S.space && DC.today === RTM.today()) return DC.d;
  const t = RTM.today(), L = RTM.list;
  const d = { today:t };
  d.projects = L('projects'); d.units = L('units'); d.clients = L('clients'); d.deals = L('deals');
  d.obls = []; L('schedules').forEach(sc => { const dl = RTM.get('deals', sc.id) || {}; (sc.items||[]).forEach((o,n) => d.obls.push(Object.assign({}, o, {dealId:sc.id, projectId:dl.projectId, unitId:o.unitId||dl.unitId, currency:dl.currency||'MXN', seq:n}))); });
  d.oById = new Map(d.obls.map(o => [o.id, o])); d.pays = L('payments'); d.coms = L('commissions'); d.docs = L('documents');
  d.tasks = L('tasks'); d.acts = L('activity');
  const ver = S.data.verifications || new Map();
  // pagos
  d.payInfo = new Map(); const ap = new Map();
  d.pays.forEach(p => {
    const v = ver.get(p.id);
    const st = p.cancelled ? 'cancelado' : v ? v.verdict : 'reportado';
    const apps = (st === 'verificado' ? (v.apps||[]) : (p.apps||[]));
    const cents = st === 'verificado' ? (v.cents ?? p.cents) : p.cents;
    const applied = apps.reduce((a,x)=>a+(x.cents||0),0);
    d.payInfo.set(p.id, { st, v, apps, cents, applied, credit: st==='verificado' ? cents - applied : 0 });
    apps.forEach(x => { const o = ap.get(x.obligationId) || {ver:0, rep:0}; if (st==='verificado') o.ver += x.cents; else if (st==='reportado') o.rep += x.cents; ap.set(x.obligationId, o); });
  });
  // pagos verificados cuyo registro original ya no existe: la verificación (solo admin) manda
  ver.forEach((v, id) => { if (d.payInfo.has(id) || (v.space||'real') !== S.space || v.verdict !== 'verificado') return;
    const p = {id, clientId:v.clientId, date:v.date, cents:v.cents, currency:v.currency, receiver:v.receiver, reference:v.reference, orphan:true}; d.pays.push(p);
    const applied = (v.apps||[]).reduce((a,x)=>a+(x.cents||0),0);
    d.payInfo.set(id, {st:'verificado', v, apps:v.apps||[], cents:v.cents, applied, credit:v.cents-applied});
    (v.apps||[]).forEach(x => { const o = ap.get(x.obligationId) || {ver:0, rep:0}; o.ver += x.cents; ap.set(x.obligationId, o); }); });
  // obligaciones
  d.oInfo = new Map();
  d.obls.forEach(o => {
    const a = ap.get(o.id) || {ver:0, rep:0};
    const bal = Math.max(0, o.cents - a.ver);
    let st;
    if (o.cancelled) st = 'cancelada'; else if (bal <= 0) st = 'pagada'; else if (o.due && o.due < t) st = 'vencida'; else if (a.ver > 0) st = 'parcial'; else st = 'pendiente';
    d.oInfo.set(o.id, { paid:a.ver, rep:a.rep, bal: o.cancelled ? 0 : bal, st, late: st==='vencida' ? RTM.diffDays(t, o.due) : 0, over: Math.max(0, a.ver - o.cents) });
  });
  const oByDeal = new Map(), oByClient = new Map();
  d.obls.forEach(o => { (oByDeal.get(o.dealId) || oByDeal.set(o.dealId, []).get(o.dealId)).push(o); (oByClient.get(o.clientId) || oByClient.set(o.clientId, []).get(o.clientId)).push(o); });
  d.oByDeal = oByDeal; d.oByClient = oByClient;
  const sumO = (list) => { const r = {due:new Map(), paid:new Map(), rep:new Map(), bal:new Map(), late:new Map(), maxLate:0, next:null, extra:new Map()};
    (list||[]).filter(o=>!o.cancelled).forEach(o => { const i = d.oInfo.get(o.id), c = o.currency||'MXN';
      if (o.inPrice === false) { RTM.add(r.extra, c, o.cents); }
      RTM.add(r.due, c, o.cents); RTM.add(r.paid, c, Math.min(i.paid, o.cents)); RTM.add(r.rep, c, Math.min(i.rep, i.bal)); RTM.add(r.bal, c, i.bal);
      if (i.st === 'vencida') { RTM.add(r.late, c, i.bal); r.maxLate = Math.max(r.maxLate, i.late); }
      if (i.bal > 0 && o.due && (!r.next || o.due < r.next.due)) r.next = o; });
    return r; };
  d.sumO = sumO;
  // operaciones
  d.dealInfo = new Map();
  d.deals.forEach(x => d.dealInfo.set(x.id, Object.assign(sumO(oByDeal.get(x.id)), { active: ['apartado','vendido'].includes(x.stage) })));
  // unidades
  d.unitInfo = new Map();
  const dealsByUnit = new Map(); d.deals.forEach(x => (dealsByUnit.get(x.unitId) || dealsByUnit.set(x.unitId, []).get(x.unitId)).push(x));
  d.dealsByUnit = dealsByUnit;
  d.units.forEach(u => {
    const ds = dealsByUnit.get(u.id) || [], act = ds.filter(x => ['apartado','vendido'].includes(x.stage));
    const deal = act[0] || null, di = deal && d.dealInfo.get(deal.id);
    const com = deal ? (deal.stage === 'apartado' ? 'apartada' : 'vendida') : (u.status || 'disponible');
    let cob = '—'; if (di) { const bal = [...di.bal.values()].reduce((a,b)=>a+b,0), late=[...di.late.values()].reduce((a,b)=>a+b,0); cob = late>0 ? 'con_atraso' : bal>0 ? 'al_corriente' : 'liquidada'; }
    const cl = deal && deal.closing || {};
    const ent = !deal ? '—' : cl.delivery && cl.delivery.actual ? 'entregada' : cl.deed && cl.deed.actual ? 'escriturada' : 'pendiente';
    d.unitInfo.set(u.id, { com, cob, ent, deal, conflict: act.length > 1, holdExpired: deal && deal.stage==='apartado' && deal.holdExpires && deal.holdExpires < t });
  });
  // clientes
  d.dealsByClient = new Map();
  d.deals.forEach(x => (x.buyers||[]).forEach(b => (d.dealsByClient.get(b.clientId) || d.dealsByClient.set(b.clientId, []).get(b.clientId)).push(x)));
  d.clientInfo = new Map();
  d.clients.forEach(c => d.clientInfo.set(c.id, sumO(oByClient.get(c.id))));
  // crédito a favor por cliente (pagos verificados no aplicados)
  d.credit = new Map();
  d.pays.forEach(p => { const i = d.payInfo.get(p.id); if (i.credit > 0) { const m = d.credit.get(p.clientId) || new Map(); RTM.add(m, p.currency||'MXN', i.credit); d.credit.set(p.clientId, m); } });
  // documentos requeridos por operación
  d.docsFor = (t2, id) => d.docs.filter(x => (x.links||[]).some(l => l.t===t2 && l.id===id) && !x.superseded);
  // Los documentos se piden por CLIENTE: lo que ya subió sirve para todos sus departamentos.
  const crCache = new Map();
  d.clientReq = cid => { if (crCache.has(cid)) return crCache.get(cid);
    const ds = (d.dealsByClient.get(cid)||[]).filter(x => x.stage !== 'cancelado'), seen = new Set(), req = [];
    (ds.length ? ds : [{}]).forEach(x => { const p = x.projectId && RTM.get('projects', x.projectId); ((p && p.requiredDocs) || RTM.defaultReq()).forEach(r => { if (!seen.has(r.key)) { seen.add(r.key); req.push(r); } }); });
    RTM.defaultReq().forEach(r => { if (!seen.has(r.key)) { seen.add(r.key); req.push(r); } });
    const mine = d.docsFor('client', cid).concat(...ds.map(x => d.docsFor('deal', x.id)));
    const items = req.map(r => { const found = mine.filter(x => x.category === r.key && x.status !== 'vencido'); return { req:r, target:'client', targetId:cid, st: found.length ? 'ok' : 'falta', docs:found }; });
    const reqd = items.filter(i => !i.req.optional);
    const out = { items, done: reqd.filter(i => i.st === 'ok').length, total: reqd.length, complete: reqd.every(i => i.st === 'ok') };
    crCache.set(cid, out); return out; };
  d.reqStatus = deal => (deal.buyers||[]).flatMap(b => d.clientReq(b.clientId).items);
  // comisiones
  d.comInfo = new Map();
  d.coms.forEach(c => { const rec = (c.receipts||[]).reduce((a,r)=>a+(r.cents||0),0); const st = c.cancelled ? 'cancelada' : rec >= c.cents && c.cents>0 ? 'cobrada' : rec>0 ? 'parcial' : c.accrued ? 'devengada' : 'estimada'; const bc = c.brokerCents || 0; d.comInfo.set(c.id, { rec, pend: c.cancelled ? 0 : Math.max(0, c.cents - rec), st, broker: bc, net: (c.cents||0) - bc, brokerPend: c.brokerPaid === true ? 0 : bc }); });
  DC = { v:S.ver, space:S.space, today:t, d };
  return d;
};

/* ---------- nombres ---------- */
RTM.clientName = id => { const c = RTM.get('clients', id); return c ? c.name : '(cliente)'; };
RTM.unitLabel = id => { const u = RTM.get('units', id); return u ? u.code : '(unidad)'; };
RTM.projName = id => { const p = RTM.get('projects', id); return p ? p.name : '(proyecto)'; };
RTM.userName = id => !id ? '—' : id === 'seed' ? 'Datos demo' : (S.names[id] || (id === S.me ? 'Tú' : 'Usuario'));
RTM.dealLabel = x => x ? `${RTM.unitLabel(x.unitId)} · ${(x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', ')}` : '(operación)';

/* ---------- CSV ---------- */
RTM.csv = rows => rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s; }).join(',')).join('\r\n');
RTM.parseCSV = text => { const rows=[]; let row=[], f='', q=false; for (let i=0;i<text.length;i++){ const ch=text[i]; if(q){ if(ch==='"'){ if(text[i+1]==='"'){f+='"';i++;} else q=false; } else f+=ch; } else if(ch==='"') q=true; else if(ch===','){row.push(f);f='';} else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(f); rows.push(row); row=[]; f=''; } else f+=ch; } if(f!==''||row.length){row.push(f);rows.push(row);} return rows.filter(r=>r.some(c=>c.trim()!=='')); };
RTM.sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b=>b.toString(16).padStart(2,'0')).join('');
