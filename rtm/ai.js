/* RTM · Asistente IA: responde preguntas sobre la operación real con los datos de la app */
(() => {
const S = RTM.S, V = RTM.V, A = RTM.A, esc = RTM.esc, $ = s => document.querySelector(s);
const AI_MODEL = 'claude-opus-5-5';
const lsGet = k => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch { return null; } };
RTM.aiKey = () => lsGet('aikey');
const M = c => c == null ? null : Math.round(c) / 100;
const mx = m => m ? [...m.values()].reduce((a, b) => a + b, 0) : 0;

/* Foto de los datos reales, con totales ya calculados para que la IA no tenga que sumar de cabeza */
RTM.aiContext = () => {
  const D = RTM.D(), real = x => (x.space || 'real') === 'real';
  const projects = D.projects.filter(real), out = { hoy: D.today, moneda: 'MXN (pesos)', proyectos: [], porVendedor: {}, totales: {} };
  const tot = { vendido: 0, comisionRTM: 0, cobradoRTM: 0, porCobrarRTM: 0, aVendedores: 0, vendedoresPagado: 0, vendedoresPorPagar: 0, netoRTM: 0, clientesPagado: 0, clientesSaldo: 0, clientesVencido: 0 };
  for (const p of projects) {
    const deals = D.deals.filter(x => real(x) && x.projectId === p.id && x.stage !== 'cancelado');
    const pr = { proyecto: p.name, desarrollador: p.developer || '', etapaObra: p.stage || '', entregaReal: p.deliveryActual || '', condiciones: p.conditions || '', comisionAcordada: p.commissionTerms || '', unidades: D.units.filter(u => real(u) && u.projectId === p.id).length, totales: {}, operaciones: [] };
    const t = { vendido: 0, comisionRTM: 0, cobradoRTM: 0, porCobrarRTM: 0, aVendedores: 0, vendedoresPagado: 0, vendedoresPorPagar: 0, netoRTM: 0, clientesPagado: 0, clientesSaldo: 0, clientesVencido: 0 };
    for (const x of deals) {
      const u = RTM.get('units', x.unitId) || {}, di = D.dealInfo.get(x.id) || {}, ui = D.unitInfo.get(x.unitId) || {};
      const cs = D.coms.filter(c => c.dealId === x.id && !c.cancelled);
      const ops = { depto: u.code || RTM.unitLabel(x.unitId), paquete: RTM.etapaOf ? RTM.etapaOf(x.unitId) : '', m2: u.m2Total ?? null, clientes: (x.buyers || []).map(b => RTM.clientName(b.clientId)).join(', '), vendedor: x.salesperson || '', estatus: x.stage, fecha: x.soldDate || x.date || '', precio: M(x.priceCents), inversionPropiaJoseph: !!(u.ownership && u.ownership !== 'comercializa'),
        clientePagado: M(mx(di.paid)), clienteSaldo: M(mx(di.bal)), clienteVencido: M(mx(di.late)), entrega: ui.ent || '', notas: (x.notes || '').slice(0, 200), comisiones: [] };
      for (const c of cs) { const i = D.comInfo.get(c.id);
        ops.comisiones.push({ comisionRTM: M(c.cents), cobrada: M(i.rec), porCobrar: M(i.pend), estado: i.st, quienPaga: c.payer || '', vendedorExterno: c.brokerName || '', pctVendedor: c.brokerPct != null ? c.brokerPct / 10000 : null, comisionVendedor: M(i.broker), vendedorPagado: c.brokerPaid === true ? 'sí' : c.brokerPaid === false ? 'no' : 'por confirmar', vendedorPorPagar: M(i.brokerPend), netoRTM: M(i.net), notas: (c.notes || '').slice(0, 200) });
        t.comisionRTM += c.cents || 0; t.cobradoRTM += i.rec; t.porCobrarRTM += i.pend; t.aVendedores += i.broker; t.vendedoresPorPagar += i.brokerPend; t.vendedoresPagado += i.broker - i.brokerPend; t.netoRTM += i.net;
        const vn = c.brokerName || (i.broker ? (x.salesperson || 'Sin nombre') : ''); if (vn) { const v = out.porVendedor[vn] = out.porVendedor[vn] || { deptos: [], comisionTotal: 0, pagado: 0, porPagar: 0 }; v.deptos.push(`${p.name} ${ops.depto}`); v.comisionTotal += i.broker; v.pagado += i.broker - i.brokerPend; v.porPagar += i.brokerPend; } }
      if (x.stage === 'apartado' || x.stage === 'vendido') { t.vendido += x.priceCents || 0; t.clientesPagado += mx(di.paid); t.clientesSaldo += mx(di.bal); t.clientesVencido += mx(di.late); }
      pr.operaciones.push(ops);
    }
    for (const k in t) { tot[k] += t[k]; pr.totales[k] = M(t[k]); }
    pr.totales.operaciones = deals.length; out.proyectos.push(pr);
  }
  for (const k in tot) out.totales[k] = M(tot[k]);
  for (const v of Object.values(out.porVendedor)) { v.comisionTotal = M(v.comisionTotal); v.pagado = M(v.pagado); v.porPagar = M(v.porPagar); }
  out.pendientes = D.tasks.filter(x => real(x) && !x.done).slice(0, 80).map(x => ({ tarea: x.title, prioridad: x.priority || '', vence: x.due || '' }));
  return out;
};

const SYSTEM = ctx => `Eres el asistente financiero y operativo de Road to Monopoly (RTM), la empresa inmobiliaria de Joseph Attia en la Ciudad de México. RTM compra y comercializa departamentos en preventa, cobra comisiones a los desarrolladores y paga comisiones a vendedores externos.

Cómo respondes:
- En español de México, directo y profesional. Primero la respuesta (la cifra), luego el detalle breve.
- Usa SOLO los datos de abajo. Nunca inventes cifras, nombres ni fechas. Si un dato no está, dilo y explica qué falta capturar en la app.
- Para sumas usa primero los "totales" ya calculados (por proyecto, generales y "porVendedor"). Si tienes que sumar filas, hazlo con cuidado y enlista los deptos que sumaste.
- Montos con formato $1,234,567.89. Si hay varias filas, usa una tabla corta en Markdown.
- Vocabulario: "comisionRTM" es lo que le pagan a RTM/Joseph; "cobrada" lo que ya recibió; "porCobrar" lo que le deben. "comisionVendedor" es lo que RTM le paga al vendedor externo; "vendedorPagado"/"vendedorPorPagar" su estado. "clientePagado"/"clienteSaldo" son los pagos de los compradores del depto.
- Château Reforma está dividido en dos proyectos: "Château Reforma · Etapa 1" y "Château Reforma · Etapa 2". Si preguntan por "Château" sin etapa, da el total y el desglose por etapa.
- Si te preguntan "cuánto he pagado de comisión", se refiere a lo pagado a vendedores externos, salvo que el contexto diga otra cosa; si es ambiguo, da ambas cifras.
- Ten en cuenta que en algunas operaciones el pago al vendedor se registra como pagado/no pagado completo; si sabes por las notas que se pagó solo una parte, acláralo.

DATOS DE LA APP (operación real, al ${ctx.hoy}):
${JSON.stringify(ctx)}`;

async function ask(messages, onText) {
  const key = RTM.aiKey(); if (!key) throw new Error('Falta la clave de IA. Pégala en Ajustes → Asistente IA.');
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: AI_MODEL, max_tokens: 3000, stream: true, system: [{ type: 'text', text: SYSTEM(RTM.aiContext()), cache_control: { type: 'ephemeral' } }], messages }) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('IA: ' + ((j.error && j.error.message) || r.status)); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', out = '';
  for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
    let k; while ((k = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, k).trim(); buf = buf.slice(k + 1);
      if (!line.startsWith('data:')) continue; let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
      if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta') { out += ev.delta.text; onText(out); }
      if (ev.type === 'error') throw new Error('IA: ' + (ev.error && ev.error.message || 'error')); } }
  return out;
}

/* Markdown sencillo → HTML seguro */
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
RTM.md = src => { const L = String(src || '').split('\n'), o = []; let i = 0;
  while (i < L.length) { const l = L[i];
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < L.length && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1])) { const row = x => x.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const h = row(l); i += 2; const rs = []; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) rs.push(row(L[i++]));
      o.push(`<div class="tbl"><div class="scroll"><table><thead><tr>${h.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rs.map(r => `<tr>${r.map(c => `<td${/^[-$\d.,%\s]+$/.test(c) ? ' class="n num"' : ''}>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`); continue; }
    if (/^\s*[-*] /.test(l)) { const it = []; while (i < L.length && /^\s*[-*] /.test(L[i])) it.push(L[i++].replace(/^\s*[-*] /, '')); o.push(`<ul>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); continue; }
    if (/^\s*\d+[.)] /.test(l)) { const it = []; while (i < L.length && /^\s*\d+[.)] /.test(L[i])) it.push(L[i++].replace(/^\s*\d+[.)] /, '')); o.push(`<ol>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`); continue; }
    if (/^#{1,4} /.test(l)) { o.push(`<h3>${inline(l.replace(/^#+ /, ''))}</h3>`); i++; continue; }
    if (l.trim()) o.push(`<p>${inline(l)}</p>`); i++; }
  return o.join(''); };

const msgs = RTM.aiMsgs = [];
let busy = false;
const SUG = ['¿Cuánto he pagado de comisión a vendedores en Château Reforma?', '¿Cuánto me deben de comisiones en total y de qué proyectos?', '¿Qué le falta pagar a cada vendedor?', '¿Qué clientes de Wish deben enganche?', '¿Cuánto vendí en Château Etapa 1 y en Etapa 2?'];
const bubble = m => `<div class="aimsg ${m.role}">${m.role === 'user' ? esc(m.content) : (m.content ? RTM.md(m.content) : '<span class="mut">Pensando…</span>')}</div>`;
V.ia = () => {
  if (S.role !== 'admin') return '<div class="card">Solo el administrador puede usar el asistente.</div>';
  const key = RTM.aiKey();
  return `<div class="ph"><div><h1>Asistente IA</h1><div class="sub">Pregúntale lo que quieras de tus proyectos, ventas, cobranza y comisiones.</div></div><span class="sp"></span>${msgs.length ? RTM.btn('Nueva conversación', 'aiClear', {}, 'sm gh') : ''}</div>
  ${key ? '' : `<div class="card" style="margin-bottom:12px"><b>Falta tu clave de IA.</b><div class="sm mut" style="margin:4px 0 8px">Es la misma que usas en tu app de finanzas (empieza con sk-ant-). Se guarda solo en este dispositivo.</div><div class="row"><input class="inp" id="aikin" type="password" autocomplete="off" placeholder="sk-ant-…" style="flex:1"> ${RTM.btn('Guardar', 'aiKeySave', {}, 'pri')}</div></div>`}
  <div id="aichat" class="aichat">${msgs.length ? msgs.map(bubble).join('') : `<div class="mut sm" style="margin-bottom:8px">Ejemplos:</div><div class="chips aisug">${SUG.map(s => `<button type="button" data-act="aiAsk" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}</div>
  <div class="aimicbar">${VOZ.ok ? `<span class="sm mut" id="aimicst">${VOZ.on ? 'Escuchando… habla y al terminar se envía solo' : 'Toca el micrófono y pregunta en voz alta'}</span>` : '<span class="sm mut">Para dictar, toca el micrófono del teclado de tu iPhone.</span>'}<span class="sp"></span><label class="sm aispk"><input type="checkbox" id="aispk" ${VOZ.speak ? 'checked' : ''}> Leer respuestas en voz alta</label></div>
  <form id="aiform" class="aiform" autocomplete="off">${VOZ.ok ? `<button class="btn aimic${VOZ.on ? ' on' : ''}" type="button" data-act="aiMic" aria-label="${VOZ.on ? 'Detener y enviar' : 'Hablar'}" ${key ? '' : 'disabled'}>${VOZ.on ? '■' : MIC}</button>` : ''}<textarea id="aiq" class="inp" rows="2" placeholder="${VOZ.on ? 'Te escucho…' : 'Escribe o dicta tu pregunta…'}" ${key ? '' : 'disabled'}>${esc(VOZ.draft)}</textarea><button class="btn pri" type="submit" ${key && !busy ? '' : 'disabled'}>Preguntar</button></form>`;
};
const paint = () => { const c = $('#aichat'); if (!c) return; c.innerHTML = msgs.map(bubble).join(''); c.lastElementChild && c.lastElementChild.scrollIntoView({ block: 'end' }); };
/* ---------- Voz: dictado (es-MX) y lectura de respuestas ---------- */
const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOZ = RTM.voz = { ok: !!SR, on: false, draft: '', speak: lsGet('aispeak') !== false, byVoice: false, rec: null, silence: null };
const setDraft = t => { VOZ.draft = t; const ta = $('#aiq'); if (ta) { ta.value = t; ta.scrollTop = ta.scrollHeight; } };
const micStop = (sendIt) => { const r = VOZ.rec; VOZ.rec = null; clearTimeout(VOZ.silence); if (r) { r.onend = null; try { r.stop(); } catch {} }
  VOZ.on = false; const q = VOZ.draft.trim(); if (sendIt && q) { VOZ.draft = ''; VOZ.byVoice = true; send(q); } else RTM.render(); };
const micStart = () => { if (!SR || VOZ.on) return; if (window.speechSynthesis) speechSynthesis.cancel();
  const r = new SR(); r.lang = 'es-MX'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
  let fin = '';
  r.onresult = e => { let tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else tmp += t; }
    setDraft((fin + tmp).replace(/\s+/g, ' ').trimStart());
    clearTimeout(VOZ.silence); VOZ.silence = setTimeout(() => micStop(true), 2200); };
  r.onerror = e => { const m = { 'not-allowed': 'Activa el permiso de micrófono para esta app en Ajustes del iPhone.', 'service-not-allowed': 'Activa el permiso de micrófono y el dictado en Ajustes del iPhone.', 'no-speech': 'No escuché nada. Vuelve a intentar.', 'audio-capture': 'No encontré micrófono.' }[e.error];
    if (m) RTM.toast(m); micStop(false); };
  r.onend = () => { if (VOZ.rec === r) micStop(true); };
  VOZ.rec = r; VOZ.on = true; VOZ.draft = '';
  try { r.start(); } catch (e) { VOZ.on = false; VOZ.rec = null; RTM.toast('No se pudo abrir el micrófono'); return; }
  if (RTM.route().base !== 'ia') location.hash = 'ia'; else RTM.render(); };
A.aiMic = () => { if (!RTM.aiKey()) { location.hash = 'ia'; return RTM.toast('Primero guarda tu clave de IA'); } VOZ.on ? micStop(true) : micStart(); };
const plain = t => String(t || '').replace(/\|[\s:|-]+\|/g, ' ').replace(/\|/g, ', ').replace(/[*#`_>]/g, '').replace(/\$([\d,]+)\.00\b/g, '$$$1').replace(/\n+/g, '. ').replace(/\s+/g, ' ').trim();
const speak = t => { if (!window.speechSynthesis || !VOZ.speak) return; speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain(t).slice(0, 1500)); u.lang = 'es-MX'; u.rate = 1.05;
  const v = speechSynthesis.getVoices().find(v => /^es[-_]MX/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^es/i.test(v.lang)); if (v) u.voice = v;
  try { speechSynthesis.speak(u); } catch {} };
document.addEventListener('change', e => { if (e.target.id === 'aispk') { VOZ.speak = e.target.checked; try { localStorage.setItem('aispeak', JSON.stringify(VOZ.speak)); } catch {} if (!VOZ.speak && window.speechSynthesis) speechSynthesis.cancel(); } });
document.addEventListener('input', e => { if (e.target.id === 'aiq') VOZ.draft = e.target.value; });
window.addEventListener('hashchange', () => { if (VOZ.on && RTM.route().base !== 'ia') micStop(false); });

const send = async q => { q = (q || '').trim(); if (!q || busy) return; busy = true; const voice = VOZ.byVoice; VOZ.byVoice = false; VOZ.draft = '';
  msgs.push({ role: 'user', content: q }); const a = { role: 'assistant', content: '' }; msgs.push(a);
  if (RTM.route().base !== 'ia') location.hash = 'ia'; RTM.render(); paint();
  try { await ask(msgs.slice(0, -1).map(m => ({ role: m.role, content: m.content })).slice(-20), t => { a.content = t; paint(); }); }
  catch (e) { a.content = '⚠️ ' + e.message; }
  busy = false; RTM.render(); paint(); if (voice && !a.content.startsWith('⚠️')) speak(a.content); };
A.aiAsk = d => send(d.q);
A.aiOpen = () => { location.hash = 'ia'; };
A.aiClear = () => { msgs.length = 0; RTM.render(); };
A.aiKeySave = () => { const v = ($('#aikin') || {}).value || ''; if (!/^sk-ant-/.test(v.trim())) return RTM.toast('Esa clave no parece válida (empieza con sk-ant-)'); try { localStorage.setItem('aikey', JSON.stringify(v.trim())); } catch {} RTM.toast('Clave guardada en este dispositivo'); RTM.render(); };
A.aiKeyDel = () => { try { localStorage.removeItem('aikey'); } catch {} RTM.toast('Clave borrada de este dispositivo'); RTM.render(); };
document.addEventListener('submit', e => { if (e.target.id !== 'aiform') return; e.preventDefault(); if (VOZ.on) return micStop(true); const t = $('#aiq'); const q = t.value; t.value = ''; t.blur(); send(q); });
document.addEventListener('keydown', e => { if (e.target.id === 'aiq' && e.key === 'Enter' && !e.shiftKey && matchMedia('(min-width:900px)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
})();
