/* RTM · Analizador de deals: preventa antojable, paquete de terminados y unidad de urgido.
   Todo se calcula al momento; "Investigar con IA" busca rentas, Airbnb y precio por m² en internet. */
(function () {
'use strict';
const RTM = window.RTM, V = RTM.V, A = RTM.A, S = RTM.S, esc = RTM.esc, $ = s => document.querySelector(s);

const TIPOS = {
  preventa: { t: 'Preventa antojable', d: 'Desarrollo en preventa que todos van a querer. Se compra hoy con la mejor lista y se vende o renta ya terminado.' },
  terminado: { t: 'Paquete de terminados', d: 'Deptos terminados sin vender en un mismo desarrollo. Se compran juntos, abajo del precio de mercado.' },
  urgido: { t: 'Unidad de urgido', d: 'Un depto de alguien que necesita vender ya, o que bajó mucho de precio. Aquí se tira a matar.' } };

const BASE = { tipo: 'terminado', nombre: '', zona: '', rec: 2, banos: 1, est: 0, m2: 50, n: 1,
  lista: 5000000, desc: 0, listaNum: 0, antes: 0,
  engDev: 30, mensDev: 30, meses: 24,
  m2Mercado: 100000, plus: 8,
  renta: 25000, airbnb: false, noche: 1800, noches: 22, admin: 20, servAirbnb: 3000,
  mantM2: 70, predial: 0, escr: 6, muebles: 200000,
  eng: 20, tasa: 10.5, plazo: 20, margen: 10, comision: 5, notas: '', research: null };

const EJEMPLOS = [
  { ...BASE, ejemplo: true, tipo: 'terminado', nombre: 'Ejemplo: University Tower', zona: 'University Tower, CDMX', rec: 2, banos: 2, est: 1, m2: 50, n: 4, lista: 5000000, m2Mercado: 180000, renta: 50000, eng: 10 },
  { ...BASE, ejemplo: true, tipo: 'preventa', nombre: 'Ejemplo: Château Reforma', zona: 'Reforma, frente al Ángel de la Independencia, CDMX', rec: 2, banos: 1, est: 0, m2: 50, n: 4, lista: 4500000, listaNum: 0, desc: 8, m2Mercado: 110000, renta: 28000, airbnb: true, noche: 2000, noches: 25 },
  { ...BASE, ejemplo: true, tipo: 'urgido', nombre: 'Ejemplo: Nuevo Polanco', zona: 'Nuevo Polanco, CDMX', rec: 2, banos: 2, est: 1, m2: 85, n: 1, antes: 7000000, lista: 5500000, desc: 12, m2Mercado: 82000, renta: 40000 }];

let cur = null, curId = null, dirty = false, busyAI = false;
const fresh = () => ({ ...BASE, nombre: '' });

/* ---------- cálculo ---------- */
const pmt = (tasa, años) => { const i = tasa / 1200, n = años * 12; return i ? i / (1 - Math.pow(1 + i, -n)) : 1 / n; };
const N = v => Number(v) || 0;
function calc(x) {
  const compra = N(x.lista) * (1 - N(x.desc) / 100);
  const valor = N(x.m2) * N(x.m2Mercado);
  const descMercado = valor ? 1 - compra / valor : 0;
  const mant = N(x.mantM2) * N(x.m2);
  const predial = N(x.predial) || Math.round(valor * 0.001);         // si no lo sabes: ≈0.1% del valor al año
  const fijos = mant + predial / 12;
  const rentaT = N(x.renta), netaT = rentaT - fijos;
  const brutoA = N(x.noche) * N(x.noches), netaA = x.airbnb ? brutoA * (1 - N(x.admin) / 100) - N(x.servAirbnb) - fijos : -Infinity;
  const usaAirbnb = x.airbnb && netaA > netaT, neta = usaAirbnb ? netaA : netaT, bruta = usaAirbnb ? brutoA : rentaT;
  const P = compra * (1 + N(x.margen) / 100);                       // precio al que RTM le vende al inversionista
  const f = pmt(N(x.tasa), N(x.plazo)), credito = P * (1 - N(x.eng) / 100), hipoteca = credito * f;
  const flujo = neta - hipoteca;
  const bolsa = P * N(x.eng) / 100 + P * N(x.escr) / 100 + N(x.muebles);
  const rend = compra ? bruta * 12 / compra : 0;
  const gananciaRTM = P * (1 - N(x.comision) / 100) - compra;
  const maxP = (1 - N(x.eng) / 100) > 0 ? neta / ((1 - N(x.eng) / 100) * f) : 0, maxCompra = maxP / (1 + N(x.margen) / 100);
  // preventa: pagos al desarrollador
  const pv = x.tipo === 'preventa' ? { eng: compra * N(x.engDev) / 100, mens: N(x.meses) ? compra * N(x.mensDev) / 100 / N(x.meses) : 0, entrega: compra * (1 - (N(x.engDev) + N(x.mensDev)) / 100),
    valorFut: valor * Math.pow(1 + N(x.plus) / 100, N(x.meses) / 12) } : null;
  if (pv) pv.plusvalia = pv.valorFut - compra;
  // semáforo con las 3 pruebas
  const tests = [
    { ok: flujo >= 0, mid: flujo >= -0.12 * hipoteca, t: 'La renta paga todo (regla de tu papá)', v: (flujo >= 0 ? 'Le sobran ' : 'Le faltan ') + money(Math.abs(flujo)) + ' al mes' },
    { ok: descMercado >= 0.30, mid: descMercado >= 0.15, t: 'Descuento contra el mercado (meta 30–40%)', v: pct(descMercado) + ' abajo del mercado' },
    { ok: rend >= 0.10, mid: rend >= 0.07, t: 'Renta al año contra precio de compra (meta 12%)', v: pct(rend) + ' al año' }];
  const score = tests.reduce((s, t) => s + (t.ok ? 2 : t.mid ? 1 : 0), 0);
  const ver = score >= 5 ? { c: 'ok', t: 'Deal increíble: cómpralo', s: 'Pasa las pruebas. Muévete rápido.' } : score >= 3 ? { c: 'mid', t: 'Negociable', s: 'Tiene algo bueno, pero hay que bajar el precio o confirmar la renta.' } : { c: 'bad', t: 'Pásale', s: 'Así como está no conviene. Solo con un descuento mucho mayor.' };
  return { compra, valor, descMercado, mant, predial, rentaT, netaT, brutoA, netaA, usaAirbnb, neta, bruta, P, credito, hipoteca, flujo, bolsa, rend, gananciaRTM, maxCompra, pv, tests, ver };
}
const money = v => isFinite(v) ? '$' + Math.round(v).toLocaleString('es-MX') : '—';
const short = v => { if (!isFinite(v)) return '—'; const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + ' M' : s + '$' + Math.round(a).toLocaleString('es-MX'); };
const pct = v => isFinite(v) ? (v * 100).toFixed(1).replace('.0', '') + '%' : '—';

/* ---------- campos ---------- */
const MONEY = new Set(['lista', 'antes', 'm2Mercado', 'renta', 'noche', 'servAirbnb', 'predial', 'muebles']);
const ro = () => S.role !== 'admin';
const fld = (k, label, hint, suf) => `<label class="dl-f"><span>${label}${hint ? `<em>${hint}</em>` : ''}</span><span class="dl-in"><input data-k="${k}" inputmode="decimal" value="${esc(MONEY.has(k) ? (N(cur[k]) ? N(cur[k]).toLocaleString('es-MX') : '') : cur[k] ?? '')}" ${ro() ? 'readonly' : ''}>${suf ? `<i>${suf}</i>` : ''}</span></label>`;
const txt = (k, label, ph) => `<label class="dl-f dl-wide"><span>${label}</span><span class="dl-in"><input data-k="${k}" data-t="1" value="${esc(cur[k] || '')}" placeholder="${esc(ph || '')}" ${ro() ? 'readonly' : ''}></span></label>`;
const sec = (t, body, sub) => `<section class="card dl-sec"><h3>${t}</h3>${sub ? `<p class="dl-sub">${sub}</p>` : ''}<div class="dl-g">${body}</div></section>`;

function form() {
  const t = cur.tipo;
  const deal = sec('El deal', `${txt('nombre', 'Nombre', 'Ej. Château Reforma, Torre B')}${txt('zona', 'Dónde está', 'Colonia, edificio o dirección')}
    ${fld('m2', 'Metros cuadrados', '', 'm²')}${fld('rec', 'Recámaras')}${fld('banos', 'Baños')}${fld('est', 'Estacionamientos')}${fld('n', 'Número de deptos', 'del paquete')}`)
    + `<div class="dl-ai">${ro() ? '' : `<button type="button" class="btn pri" data-act="dlResearch" ${busyAI ? 'disabled' : ''}>${busyAI ? 'Investigando en internet…' : '🔎 Investigar con IA'}</button>`}<span class="sm mut">${busyAI ? 'Buscando rentas, Airbnb y precio por m² de la zona. Tarda como un minuto.' : 'Busca en internet cuánto se renta (normal y Airbnb), el precio por m² de la zona, mantenimiento y predial, y llena los números.'}</span></div>${research()}`;
  const precio = t === 'preventa'
    ? sec('Precio de preventa', `${fld('lista', 'Precio de lista por depto', 'aprox., cambia por piso y vista')}${fld('listaNum', 'Número de lista', '0 es la mejor')}${fld('desc', 'Descuento que nos dan', 'sobre lista', '%')}
      ${fld('engDev', 'Enganche al desarrollador', '', '%')}${fld('mensDev', 'En mensualidades', '', '%')}${fld('meses', 'Meses hasta la entrega')}`, `Lista ${N(cur.listaNum)}: entre más baja, mejor precio. El resto se paga a la entrega, normalmente con crédito.`)
    : t === 'urgido'
    ? sec('Precio', `${fld('antes', 'Precio antes', 'lo que pedía')}${fld('lista', 'Precio ahora', 'lo que pide hoy')}${fld('desc', 'Descuento que le ofrecemos', 'sobre lo que pide hoy', '%')}`, 'Si bajó mucho de precio, le urge. Ofrece abajo y deja que él suba.')
    : sec('Precio', `${fld('lista', 'Precio que pide el desarrollador por depto')}${fld('desc', 'Descuento que negociamos', 'por paquete y pago rápido', '%')}`);
  const mercado = sec('Mercado', `${fld('m2Mercado', 'Precio por m² en la zona', t === 'preventa' ? 'de deptos terminados' : 'lo que se pide en línea', '/m²')}${t === 'preventa' ? fld('plus', 'Plusvalía al año', 'estimada', '%') : ''}`);
  const renta = sec('Renta', `${fld('renta', 'Renta tradicional al mes', t === 'preventa' ? 'aproximada' : '')}
    <label class="dl-f dl-chk"><input type="checkbox" data-k="airbnb" ${cur.airbnb ? 'checked' : ''} ${ro() ? 'disabled' : ''}> <span>Se puede rentar en Airbnb</span></label>
    ${cur.airbnb ? `${fld('noche', 'Precio por noche')}${fld('noches', 'Noches rentadas al mes', 'promedio')}${fld('admin', 'Administración + Airbnb', '', '%')}${fld('servAirbnb', 'Luz, internet y limpieza al mes')}` : ''}`);
  const gastos = sec('Gastos', `${fld('mantM2', 'Mantenimiento por m²', 'normal $50 a $100', '/m²')}${fld('predial', 'Predial al año', 'vacío = estimado')}${fld('escr', 'Escrituras y gastos de compra', '', '%')}${fld('muebles', 'Muebles por depto', 'negociar que los ponga el desarrollador')}`,
    'Escrituras: entre 5 y 6% más el ISAI. Revisa el arancel notarial con 2 o 3 notarías.');
  const cred = sec('Crédito del inversionista', `${fld('eng', 'Enganche', '', '%')}${fld('tasa', 'Tasa anual', 'aprox.', '%')}${fld('plazo', 'Plazo', '', 'años')}`);
  const vta = sec('Reventa al inversionista', `${fld('margen', 'Ganancia de RTM', 'sobre lo que compramos', '%')}${fld('comision', 'Comisión de venta', '4 a 6%', '%')}`);
  const notas = `<section class="card dl-sec"><h3>Notas</h3><textarea data-k="notas" data-t="1" placeholder="Contacto, condiciones, lo que falta confirmar…" ${ro() ? 'readonly' : ''}>${esc(cur.notas || '')}</textarea></section>`;
  return deal + precio + mercado + renta + gastos + cred + vta + notas;
}

function research() { const r = cur.research; if (!r) return '';
  const comp = (xs, f) => (xs || []).slice(0, 6).map(c => `<li><a href="${esc(/^https?:/.test(c.url || '') ? c.url : '#')}" target="_blank" rel="noopener">${esc(c.titulo || c.url || 'Anuncio')}</a> <b class="num">${esc(f(c))}</b></li>`).join('');
  const blk = (t, v, xs, f) => xs && xs.length || v ? `<div class="dl-rb"><b>${t}</b>${v ? `<span class="num">${v}</span>` : ''}${xs && xs.length ? `<ul>${comp(xs, f)}</ul>` : ''}</div>` : '';
  return `<div class="dl-res"><div class="dl-rh">Lo que encontró la IA <span class="sm mut">${esc(RTM.fmtD((r.at || '').slice(0, 10)))}</span></div>
    ${blk('Renta tradicional', r.renta && r.renta.med ? `${money(r.renta.min)} – ${money(r.renta.max)} · usamos ${money(r.renta.med)}` : '', r.renta && r.renta.comparables, c => [c.precio ? money(c.precio) : '', c.m2 ? c.m2 + ' m²' : ''].filter(Boolean).join(' · '))}
    ${blk('Airbnb', r.airbnb && r.airbnb.noche ? `${money(r.airbnb.noche)} la noche · ${r.airbnb.noches || '?'} noches al mes` : '', r.airbnb && r.airbnb.comparables, c => c.precio ? money(c.precio) + '/noche' : '')}
    ${blk('Precio de venta por m²', r.m2 && r.m2.valor ? money(r.m2.valor) + ' /m²' : '', r.m2 && r.m2.comparables, c => [c.precio ? money(c.precio) : '', c.m2 ? c.m2 + ' m²' : ''].filter(Boolean).join(' · '))}
    ${r.notas ? `<p class="sm">${esc(r.notas)}</p>` : ''}<p class="sm mut">Son estimaciones de anuncios publicados; confírmalas con el administrador del edificio o un broker.</p></div>`; }

function results() { const x = cur, r = calc(x), n = Math.max(1, N(x.n));
  const row = (a, b, c) => `<li><span>${a}</span><b class="num ${c || ''}">${b}</b></li>`;
  return `<div class="dl-ver ${r.ver.c}"><div class="dl-vt">${r.ver.t}</div><div class="sm">${r.ver.s}</div></div>
   <ul class="dl-tests">${r.tests.map(t => `<li class="${t.ok ? 'ok' : t.mid ? 'mid' : 'bad'}"><i>${t.ok ? '✓' : t.mid ? '~' : '✕'}</i><span>${t.t}<b class="num">${t.v}</b></span></li>`).join('')}</ul>
   <div class="dl-kp">
    <div><span>Compramos en</span><b class="num">${short(r.compra)}</b><em>${short(N(x.m2) ? r.compra / N(x.m2) : 0)}/m² · mercado ${short(r.valor)}</em></div>
    <div><span>Máximo a ofrecer</span><b class="num">${short(r.maxCompra)}</b><em>para que la renta pague todo</em></div>
    <div><span>RTM gana</span><b class="num ${r.gananciaRTM >= 0 ? 'pos' : 'neg'}">${short(r.gananciaRTM * n)}</b><em>${n > 1 ? `${n} deptos · ${short(r.gananciaRTM)} c/u` : 'vendiendo al inversionista'}</em></div>
    <div><span>El inversionista pone</span><b class="num">${short(r.bolsa)}</b><em>${pct(r.P ? r.bolsa / r.P : 0)} del precio; el banco ${pct(r.P ? r.credito / r.P : 0)}</em></div>
   </div>
   <ul class="dl-rows">
    ${row('Precio al inversionista', money(r.P))}
    ${row(`Renta ${r.usaAirbnb ? 'Airbnb' : 'tradicional'} neta al mes`, money(r.neta))}
    ${x.airbnb ? row(r.usaAirbnb ? 'Renta tradicional neta (menos)' : 'Airbnb neto (menos)', money(r.usaAirbnb ? r.netaT : r.netaA)) : ''}
    ${row('Mantenimiento + predial al mes', money(r.mant + r.predial / 12))}
    ${row('Hipoteca al mes', money(r.hipoteca))}
    ${row('Le queda al inversionista cada mes', (r.flujo >= 0 ? '+' : '−') + money(Math.abs(r.flujo)), r.flujo >= 0 ? 'pos' : 'neg')}
    ${r.pv ? row('Enganche al desarrollador', money(r.pv.eng)) + row(`Mensualidad (${N(x.meses)} meses)`, money(r.pv.mens)) + row('Pago a la entrega', money(r.pv.entrega)) + row('Valor estimado a la entrega', money(r.pv.valorFut)) + row('Plusvalía por depto', short(r.pv.plusvalia), r.pv.plusvalia >= 0 ? 'pos' : 'neg') : ''}
    ${x.tipo === 'urgido' && N(x.antes) ? row('Ya bajó de precio', pct(1 - N(x.lista) / N(x.antes))) : ''}
   </ul>`; }

/* ---------- vista ---------- */
V.analizar = () => {
  if (!cur) { const last = RTM.list('analisis').sort((a, b) => (b.updatedAt || '') > (a.updatedAt || '') ? 1 : -1)[0]; if (last) { cur = { ...BASE, ...last }; curId = last.id; } else { cur = { ...EJEMPLOS[0] }; curId = null; } }
  const saved = RTM.list('analisis').sort((a, b) => (b.updatedAt || '') > (a.updatedAt || '') ? 1 : -1);
  return `<div class="ph"><h1>Analizador de deals</h1></div>
  <div class="dl-pick">${saved.map(s => `<button type="button" data-act="dlOpen" data-id="${esc(s.id)}" class="${s.id === curId ? 'on' : ''}">${esc(s.nombre || 'Sin nombre')}<small>${esc(TIPOS[s.tipo] ? TIPOS[s.tipo].t : '')}</small></button>`).join('')}
    ${EJEMPLOS.map((e, i) => `<button type="button" data-act="dlEx" data-i="${i}" class="ex ${cur.ejemplo && cur.nombre === e.nombre ? 'on' : ''}">${esc(e.nombre)}<small>${esc(TIPOS[e.tipo].t)}</small></button>`).join('')}
    ${ro() ? '' : '<button type="button" data-act="dlNew" class="new">＋ Nuevo análisis</button>'}</div>
  <div class="dl-tipo" role="group" aria-label="Tipo de deal">${Object.entries(TIPOS).map(([k, v]) => `<button type="button" data-act="dlTipo" data-t="${k}" class="${cur.tipo === k ? 'on' : ''}" ${ro() ? 'disabled' : ''}>${v.t}</button>`).join('')}</div>
  <p class="dl-td">${esc(TIPOS[cur.tipo].d)}</p>
  <div class="dl-wrap"><div class="dl-form">${form()}</div>
   <aside class="dl-side"><div class="card dl-out" id="dlres">${results()}</div>
    ${ro() ? '' : `<div class="dl-save">${RTM.btn(curId ? (dirty ? 'Guardar cambios' : '✓ Guardado') : 'Guardar análisis', 'dlSave', {}, 'pri')}${curId ? RTM.btn('Borrar', 'dlDel', {}, 'gh') : ''}</div>`}
    <p class="sm mut" style="margin:8px 4px">${cur.ejemplo ? 'Este es un ejemplo con números de muestra. ' : ''}Todo es estimado; confirma renta y precios antes de ofertar.</p></aside></div>`; };
V.calculadora = V.analizar;

const refresh = () => { const o = $('#dlres'); if (o) o.innerHTML = results(); const sv = $('.dl-save .btn.pri'); if (sv && curId) sv.textContent = dirty ? 'Guardar cambios' : '✓ Guardado'; };
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (!k || !e.target.closest('.dl-form')) return;
  if (e.target.type === 'checkbox') return; cur[k] = e.target.dataset.t ? e.target.value : Number(String(e.target.value).replace(/[^\d.\-]/g, '')) || 0; dirty = true; if (cur.ejemplo) cur.ejemplo = false; refresh(); });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.k; if (!k || !e.target.closest('.dl-form')) return;
  if (e.target.type === 'checkbox') { cur[k] = e.target.checked; dirty = true; RTM.render(); return; }
  if (MONEY.has(k)) e.target.value = N(cur[k]) ? N(cur[k]).toLocaleString('es-MX') : '';
  if (k === 'listaNum') RTM.render(); });

A.dlTipo = ({ t }) => { cur.tipo = t; dirty = true; RTM.render(); };
A.dlEx = ({ i }) => { cur = { ...EJEMPLOS[+i] }; curId = null; dirty = false; RTM.render(); };
A.dlNew = () => { cur = fresh(); curId = null; dirty = false; RTM.render(); setTimeout(() => { const n = document.querySelector('.dl-form input[data-k=nombre]'); if (n) n.focus(); }, 50); };
A.dlOpen = ({ id }) => { const s = RTM.get('analisis', id); if (!s) return; cur = { ...BASE, ...s }; delete cur.id; curId = id; dirty = false; RTM.render(); };
A.dlSave = async () => { if (!cur.nombre) { cur.nombre = cur.zona || 'Deal sin nombre'; }
  const data = { ...cur }; delete data.ejemplo; data.nombre = String(data.nombre).replace(/^Ejemplo:\s*/, ''); cur.nombre = data.nombre; delete data.id; const id = curId || RTM.uid('an');
  try { await RTM.save('analisis', id, data, 'Análisis de deal: ' + data.nombre); curId = id; dirty = false; cur.ejemplo = false; RTM.toast('Análisis guardado'); RTM.render(); }
  catch (e) { RTM.toast('No se pudo guardar: ' + (e.message || e.code || e)); } };
A.dlDel = async () => { if (!curId || !(await RTM.confirmBox('Borrar análisis', `Se borra "${cur.nombre}".`, 'Borrar', true))) return;
  try { await S.db.doc('analisis/' + curId).delete(); cur = null; curId = null; RTM.toast('Análisis borrado'); RTM.render(); } catch (e) { RTM.toast('No se pudo borrar'); } };

/* ---------- Investigar con IA (Claude + búsqueda web) ---------- */
const PROMPT = x => `Eres analista inmobiliario en México. Investiga en internet (Inmuebles24, Mercado Libre Inmuebles, Lamudi, Vivanuncios, Propiedades.com, Airbnb y fuentes de datos de rentas cortas como AirDNA o similares) para este departamento:
- Ubicación / desarrollo: ${x.zona || x.nombre}
- ${N(x.m2)} m², ${N(x.rec)} recámaras, ${N(x.banos)} baños, ${N(x.est)} estacionamientos
- Tipo de deal: ${TIPOS[x.tipo].t}

Busca departamentos comparables (misma zona o edificio, tamaño parecido) y estima:
1. Renta tradicional mensual: mínimo, mediana y máximo, con 3 a 6 anuncios comparables.
2. Airbnb: precio promedio por noche y noches ocupadas al mes en promedio para la zona, con comparables si los hay.
3. Precio de venta por m² de deptos terminados en la zona, con comparables.
4. Mantenimiento aproximado por m² al mes en edificios así.
5. Predial anual aproximado para ese depto.
Sé conservador: los anuncios piden más de lo que se cierra; usa la mediana tirándole a lo bajo. Solo usa URLs que realmente encontraste.
Responde SOLO con un JSON dentro de <json></json> con esta forma (números sin comas ni signos):
{"renta":{"min":0,"med":0,"max":0,"comparables":[{"titulo":"","precio":0,"m2":0,"url":""}]},"airbnb":{"noche":0,"noches":0,"comparables":[{"titulo":"","precio":0,"url":""}]},"m2":{"valor":0,"comparables":[{"titulo":"","precio":0,"m2":0,"url":""}]},"mantenimiento_m2":0,"predial_anual":0,"notas":"una o dos frases con lo importante"}`;

async function askClaude(prompt) {
  const key = RTM.aiKey && RTM.aiKey(); if (!key) throw new Error('Falta tu clave de Claude: ponla en Asistente IA → ⚙︎.');
  const tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 10, user_location: { type: 'approximate', country: 'MX', city: 'Mexico City', timezone: 'America/Mexico_City' } }];
  let messages = [{ role: 'user', content: prompt }], out = '';
  for (let step = 0; step < 4; step++) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 240000);
    let r; try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: RTM.AI_MODEL || 'claude-opus-5-5', max_tokens: 6000, tools, messages }) }); }
    catch (e) { throw new Error(e.name === 'AbortError' ? 'La búsqueda tardó demasiado. Intenta otra vez.' : 'Sin internet: no pude investigar.'); }
    finally { clearTimeout(to); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = (j.error && j.error.message) || r.status;
      if (r.status === 401) throw new Error('Tu clave de Claude no es válida. Revísala en Asistente IA → ⚙︎.');
      if (/web.?search/i.test(m)) throw new Error('La búsqueda web no está activada en tu cuenta de Claude: actívala en console.anthropic.com → Settings → Privacy (Web search).');
      throw new Error('Claude no pudo investigar: ' + m); }
    out += (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    if (j.stop_reason !== 'pause_turn') break;
    messages = [...messages, { role: 'assistant', content: j.content }]; }
  return out; }

A.dlResearch = async () => { if (busyAI) return; if (!cur.zona && !cur.nombre) return RTM.toast('Primero escribe dónde está el depto');
  busyAI = true; RTM.render();
  try { const txtOut = await askClaude(PROMPT(cur)); const m = txtOut.match(/<json>([\s\S]*?)<\/json>/) || txtOut.match(/\{[\s\S]*\}/);
    const r = JSON.parse(m ? (m[1] || m[0]) : txtOut); r.at = RTM.nowISO();
    cur.research = r; const set = (k, v) => { if (N(v) > 0) cur[k] = Math.round(N(v)); };
    set('renta', r.renta && r.renta.med); if (r.airbnb && N(r.airbnb.noche) > 0) { set('noche', r.airbnb.noche); set('noches', r.airbnb.noches); }
    set('m2Mercado', r.m2 && r.m2.valor); set('mantM2', r.mantenimiento_m2); set('predial', r.predial_anual);
    dirty = true; RTM.toast('Listo: ya llené los números con lo que encontré'); }
  catch (e) { RTM.toast(e instanceof SyntaxError ? 'La IA no regresó los datos bien. Intenta otra vez.' : e.message); }
  busyAI = false; RTM.render(); };
})();
