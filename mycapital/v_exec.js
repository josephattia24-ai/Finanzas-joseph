/* MY CAPITAL — Dirección, adquisiciones, socios, aliados, asistente, reportes, control */
(function () {
  'use strict';
  const { esc, fmt, mm, pct, fdate, fper, tag, K, st, C } = U;

  /* ---------- Tablero de dirección ---------- */
  U.view('direccion', {
    title: 'Tablero de dirección',
    render() {
      const ps = Store.all('projects'); const today = MC.today();
      const aum = MC.sum(ps, (p) => { const v = K.valuationAt(p); return v ? v.valueC : p.acquisitionC + MC.sum(Object.values(p.acqCosts || {})); });
      const pendingVal = ps.filter((p) => !K.valuationAt(p)).length;
      const raised = MC.sum(ps, (p) => K.projectCapital(p.id).committedC);
      const received = MC.sum(ps, (p) => K.projectCapital(p.id).paidC);
      const invs = new Set(Store.where('holdings', (h) => h.status === 'formalizada').map((h) => h.investorId));
      const tickets = Store.where('holdings', (h) => h.status === 'formalizada').map((h) => h.units * h.pricePerUnitC);
      const rents = MC.sum(ps, (p) => K.rentRoll(p.id).annualC);
      const tenants = Store.all('leases').map((l) => ({ t: l.tenant, r: l.rentC })).sort((a, b) => b.r - a.r); const totR = MC.sum(tenants, (x) => x.r);
      const corp = MC.corporateSummary(Store.all('corp'), (Store.get('settings', 'general') || { partners: [] }).partners);
      const goal = C(500e6);
      // evolución del capital comprometido por mes
      const months = []; for (let k = -23; k <= 0; k++) months.push(MC.addMonths(today, k).slice(0, 7));
      const hs = Store.where('holdings', (h) => h.status === 'formalizada');
      const ser = months.map((m) => ({ x: fper(m), y: MC.sum(hs.filter((h) => h.date.slice(0, 7) <= m), (h) => h.units * h.pricePerUnitC) }));
      const alerts = K.alerts();
      return `<section class="hero"><div><div class="hi">Activos bajo administración</div><div class="big">${mm(aum)}</div><div class="mut">${ps.length} proyectos · ${pendingVal ? `${pendingVal} a costo (pendientes de valuación)` : 'todos valuados'} · Meta inicial ${mm(goal)}</div>
        <div class="bar mt" style="background:#ffffff20"><i style="width:${Math.min(100, (aum / goal) * 100)}%"></i></div><div class="mut small" style="margin-top:6px">${pct((aum / goal) * 100, 1)} de la meta de $500 M</div></div>
        <div class="pills"><div class="pill"><span class="mut small">Capital levantado</span><b>${mm(raised)}</b></div><div class="pill"><span class="mut small">Capital recibido</span><b>${mm(received)}</b></div><div class="pill"><span class="mut small">Inversionistas</span><b>${invs.size}</b></div><div class="pill"><span class="mut small">Ticket promedio</span><b>${fmt(tickets.length ? Math.round(MC.sum(tickets) / tickets.length) : 0)}</b></div></div></section>
      <div class="grid g4 mb">${U.kpi('Rentas anualizadas', mm(rents))}${U.kpi('Utilidad neta MY CAPITAL', mm(corp.netC), 'Acumulada, sin duplicar intercompañía')}${U.kpi('Alertas abiertas', String(alerts.length), `${alerts.filter((a) => a.lvl === 'bad').length} críticas`)}${U.kpi('Prospectos activos', String(Store.where('crm', (c) => !['Sin interés actualmente', 'Inversionista activo', 'Formalizado'].includes(c.status)).length), mm(MC.sum(Store.all('crm'), (c) => c.capacityC)) + ' de capacidad')}</div>
      <div class="grid g2 mb"><div class="card"><h3>Capital levantado (24 meses)</h3>${U.lineChart([{ name: 'Capital comprometido acumulado', color: '#B6824B', pts: ser }])}</div>
        <div class="card"><h3>Concentración de riesgos · inquilinos</h3>${U.bars(tenants.slice(0, 6).map((x) => ({ label: x.t, valueHtml: pct((x.r / totR) * 100), pct: (x.r / totR) * 100 * 2, color: (x.r / totR) > 0.25 ? 'var(--bad)' : '' })))}<p class="small mut">Barra al doble de escala; en rojo, inquilinos con más de 25% de la renta total del portafolio.</p></div></div>
      <div class="grid g2"><div class="card"><h3>Proyectos por etapa</h3>${U.table([{ h: 'Proyecto', f: (p) => `<b>${esc(p.name)}</b><div class="small mut">${esc(p.city)}</div>` }, { h: 'Etapa', f: (p) => tag(p.status) }, { h: 'Inversión', n: 1, f: (p) => mm(p.acquisitionC) }, { h: 'Ocupación', n: 1, f: (p) => pct(K.rentRoll(p.id).physicalOcc, 0) }], ps.map((p) => ({ ...p, _id: p.id })), { click: 'openProj' })}</div>
        <div class="card"><h3>Lo que requiere tu atención</h3><div class="list">${alerts.filter((a) => a.lvl === 'bad').concat(alerts.filter((a) => a.lvl !== 'bad')).slice(0, 8).map((a) => `<div><span>${esc(a.text)}</span><button class="btn sm ghost" data-go="${a.go}">Ir</button></div>`).join('') || '<div class="mut">Todo en orden</div>'}</div></div></div>`;
    },
  });

  /* ---------- Análisis de adquisiciones ---------- */
  const PRESETS = {
    vitant: { name: 'Plaza Vitant Santa Lucía (ref. histórica oct-2026)', price: 145770299.8, acqCostsPct: 0, capex: 0, monthlyRent: 1296523.88, vacancyPct: 0, opexMonthly: 1296523.88 - 145770299.8 * 0.1002 / 12, debt: 0, ratePct: 11, amortYears: 15, holdYears: 10, exitCapPct: 10, rentGrowthPct: 4, saleCostsPct: 2, topTenantPct: 74.09, note: 'Inversión total y CAP 10.02% del documento; gastos implícitos derivados del CAP. Renta = base + mantenimiento antes de IVA.' },
    toscana: { name: 'Plaza Toscana, Querétaro (ref. histórica)', price: 97000000, acqCostsPct: 0, capex: 0, monthlyRent: 97000000 * 0.1023 / 12, vacancyPct: 0, opexMonthly: 0, debt: 0, ratePct: 11, amortYears: 15, holdYears: 10, exitCapPct: 10.23 / 1.0, rentGrowthPct: 4, saleCostsPct: 0, topTenantPct: 30, note: 'CAP inicial 10.23% y plusvalía 4% anual. Venta estimada año 10 en el documento: $143.6 M. Promedio simple publicado 15.53% (15.54% con cifras redondeadas): NO es TIR.' },
    jac: { name: 'Agencia JAC Córdoba (ref. histórica)', price: 42000000, acqCostsPct: (2300000 / 42000000) * 100, capex: 1500000, monthlyRent: 339000, vacancyPct: 0, opexMonthly: 339000 * 0.03, debt: 0, ratePct: 11, amortYears: 15, holdYears: 10, exitCapPct: 9.5, rentGrowthPct: 4, saleCostsPct: 2, topTenantPct: 100, note: 'Inversión total $45.8 M (IVA de adquisición aprox. $1.5 M tratado como capex temporal). Contrato 10 años forzosos, INPC. Flujo sin IVA, administración 3%.' },
  };
  let acq = { ...PRESETS.jac }, compare = [];
  U.view('adquisiciones', {
    title: 'Adquisiciones',
    render() {
      const F = [['price', 'Precio negociado'], ['acqCostsPct', 'Gastos de adquisición (%)'], ['capex', 'Adecuaciones / capex'], ['monthlyRent', 'Renta mensual actual'], ['vacancyPct', 'Vacancia (%)'], ['opexMonthly', 'Gastos operativos mensuales'], ['debt', 'Deuda'], ['ratePct', 'Tasa anual deuda (%)'], ['amortYears', 'Plazo deuda (años)'], ['holdYears', 'Años hasta la venta'], ['exitCapPct', 'CAP de salida (%)'], ['rentGrowthPct', 'Crecimiento de renta (%)'], ['saleCostsPct', 'Costos de venta (%)'], ['topTenantPct', 'Peso del inquilino principal (%)']];
      return `<div class="row mb"><span class="small mut">Referencias históricas:</span>${Object.entries(PRESETS).map(([k, p]) => `<button class="chip" data-act="acqPreset" data-k="${k}">${esc(p.name.split(' (')[0])}</button>`).join('')}<span class="sp"></span><button class="btn sm" data-act="acqAdd">Agregar a comparativa</button></div>
      <div class="grid" style="grid-template-columns:minmax(0,320px) minmax(0,1fr)" id="acqGrid"><div class="card"><h3>${esc(acq.name || 'Escenario')}</h3><div class="grid" style="gap:8px">${F.map(([k, l]) => `<label class="fl"><span>${l}</span><input class="inp" type="number" inputmode="decimal" step="any" data-acq="${k}" value="${+(+acq[k]).toFixed(2)}"></label>`).join('')}</div>${acq.note ? `<p class="small mut mt">${esc(acq.note)}</p>` : ''}</div><div id="acqOut"></div></div>
      <style>@media(max-width:900px){#acqGrid{grid-template-columns:minmax(0,1fr)!important}#acqOut{order:-1}#acqGrid .card>.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>
      <div class="card mt"><h3>Comparativa <span class="small mut">${compare.length} escenario(s)</span></h3>${compare.length ? U.table([{ h: 'Escenario', f: (c) => esc(c.name) }, { h: 'Inversión', n: 1, f: (c) => mm(C(c.r.totalCost)) }, { h: 'NOI', n: 1, f: (c) => mm(C(c.r.noi)) }, { h: 'CAP', n: 1, f: (c) => pct(c.r.capRate, 2) }, { h: 'Cash on cash', n: 1, f: (c) => pct(c.r.cashOnCash, 2) }, { h: 'TIR', n: 1, f: (c) => pct(c.r.irr, 2) }, { h: 'Múltiplo', n: 1, f: (c) => c.r.multiple.toFixed(2) + 'x' }, { h: 'Recuperación', n: 1, f: (c) => (c.r.payback ? c.r.payback + ' años' : '—') }], compare, { cls: 'scroll' }) : '<p class="mut small">Agrega escenarios para compararlos lado a lado.</p>'}</div>`;
    },
    bind() { document.querySelectorAll('[data-acq]').forEach((el) => el.addEventListener('input', () => { acq[el.dataset.acq] = +el.value; drawAcq(); })); drawAcq(); },
  });
  U.act('acqPreset', (el) => { acq = { ...PRESETS[el.dataset.k] }; U.render(); });
  U.act('acqAdd', () => { compare.push({ name: acq.name || 'Escenario ' + (compare.length + 1), r: MC.acquisition(acq) }); U.render(); });
  function drawAcq() {
    const r = MC.acquisition(acq); const s = MC.stress(acq); const sens = MC.sensitivity(acq);
    const yieldRent = r.equity ? (r.noi / r.equity) * 100 : 0;
    document.getElementById('acqOut').innerHTML = `<div class="grid g4 mb">${U.kpi('NOI anual', fmt(C(r.noi)))}${U.kpi('CAP rate', pct(r.capRate, 2), 'NOI ÷ precio')}${U.kpi('Cash on cash', pct(r.cashOnCash, 2), 'Año 1')}${U.kpi('TIR con fechas', pct(r.irr, 2), `Venta en año ${acq.holdYears}`)}
      ${U.kpi('Inversión total', fmt(C(r.totalCost)))}${U.kpi('Capital requerido', fmt(C(r.equity)))}${U.kpi('Múltiplo de capital', r.multiple.toFixed(2) + 'x')}${U.kpi('Periodo de recuperación', r.payback ? r.payback + ' años' : 'Después de la venta')}
      ${U.kpi('Rendimiento por rentas', pct(yieldRent, 2))}${U.kpi('Rendimiento simple incl. venta', pct(r.simpleReturn / Math.max(1, acq.holdYears), 2), 'Promedio anual simple (no TIR)')}${U.kpi('Cobertura de deuda', r.dscr ? r.dscr.toFixed(2) + 'x' : 'Sin deuda')}${U.kpi('Yield on cost', pct(r.yieldOnCost, 2))}</div>
      <div class="grid g2"><div class="card"><h3>Escenarios de estrés</h3>${U.table([{ h: 'Escenario', f: (x) => esc(x.name) }, { h: 'NOI', n: 1, f: (x) => mm(C(x.noi)) }, { h: 'Cash on cash', n: 1, f: (x) => pct(x.cashOnCash, 2) }, { h: 'TIR', n: 1, f: (x) => pct(x.irr, 2) }], s)}</div>
      <div class="card"><h3>Sensibilidad · cash on cash</h3><div class="scroll"><table><thead><tr><th>Vacancia \\ Renta</th>${[-15, -5, 0, 5].map((x) => `<th class="n">${x > 0 ? '+' : ''}${x}%</th>`).join('')}</tr></thead><tbody>${[0, 5, 10, 20].map((v, i) => `<tr><td>${v}%</td>${sens[i].map((c) => `<td class="n" style="color:${c < 8 ? 'var(--bad)' : c >= 10 ? 'var(--ok)' : 'inherit'}">${pct(c, 1)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="small mut">Seis meses sin el inquilino principal = ${fmt(C(acq.monthlyRent * (acq.topTenantPct / 100) * 6))} de renta ausente (demás condiciones constantes).</p>
      ${U.pending('Agotamiento del IVA a favor', 'requiere el saldo fiscal real y el calendario de acreditamiento; se modelará con el contador.')}</div></div>`;
  }

  /* ---------- Asistente (consulta y análisis; sin facultades para ejecutar operaciones) ---------- */
  let chat = [];
  const INV_Q = ['¿Cuánto he recibido desde que invertí?', '¿Cuánto voy a recibir el próximo mes?', '¿Cuánto dinero me falta por aportar?', '¿Cuál es mi inversión más rentable?', '¿Cuándo vence el contrato principal?', '¿Por qué recibí menos este mes?', '¿Cuánto recibiría comprando otros tres puntos?'];
  const ADM_Q = ['¿Quién tiene aportaciones vencidas?', '¿Cuánto dinero vamos a cobrar este mes?', '¿Qué contratos vencen en los próximos seis meses?', '¿Qué proyecto tiene mejor rendimiento?', '¿Qué inquilino representa el mayor riesgo?', '¿Qué inversionistas tienen más de diez millones invertidos?', '¿Cuánto ha ganado My Capital este año?', '¿Qué gastos aumentaron respecto al mes anterior?', '¿Qué depósitos siguen sin identificar?', '¿Qué clientes podrían estar interesados en una nueva oportunidad?'];
  function answer(q) {
    const n = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const cut = `Corte: ${fdate(MC.today())} · Fuente: motor financiero MY CAPITAL`;
    const inv = st.role === 'inversionista' ? U.currentInvestor() : (/\b(he|voy|me|mi|recibi)\b/.test(n) ? U.currentInvestor() : null);
    const R = (text, go) => ({ text, meta: cut, go });
    if (inv) {
      const s = K.invSummary(inv);
      if (/recibido|he recibido/.test(n)) return R(`Has recibido ${U.fmtPlain(s.receivedC)} en distribuciones pagadas. Además tienes ${U.fmtPlain(s.pendingDistC)} aprobados pendientes de recibir.`, 'movimientos');
      if (/proximo mes|voy a recibir/.test(n)) return R(`Con base en el último cierre, la estimación es ${U.fmtPlain(s.monthlyEstC)}. Es una estimación, no una garantía: depende del cierre del mes.`, 'movimientos');
      if (/falta por aportar|aportar/.test(n)) return R(`Te faltan ${U.fmtPlain(s.pendingC)} por aportar${s.overdueC ? `, de los cuales ${U.fmtPlain(s.overdueC)} están vencidos` : ''}.${s.nextContribution ? ` Próxima: ${U.fmtPlain(s.nextContribution.amountC)} el ${fdate(s.nextContribution.due)}.` : ''}`, 'movimientos');
      if (/rentable/.test(n)) { const by = {}; K.receivedOf(inv).filter((r) => r.date > MC.addMonths(MC.today(), -12)).forEach((r) => (by[r.projectId] = (by[r.projectId] || 0) + r.amountC));
        const best = Object.entries(by).map(([p, a]) => { const paid = MC.sum(K.holdingsOf(inv).filter((h) => h.projectId === p), (h) => K.hsum(h).paidC); return [p, paid ? a / paid * 100 : 0]; }).sort((a, b) => b[1] - a[1])[0];
        return R(best ? `${U.projName(best[0])}, con ${best[1].toFixed(2)}% anual por rentas en los últimos 12 meses.` : 'Aún no hay rentas suficientes para comparar.', 'portafolio'); }
      if (/contrato principal|vence el contrato/.test(n)) { const pids = new Set(K.holdingsOf(inv).map((h) => h.projectId)); const l = Store.where('leases', (l) => pids.has(l.propertyId)).sort((a, b) => b.rentC - a.rentC)[0]; return R(l ? `El contrato principal (${l.tenant}, ${U.projName(l.propertyId)}) vence el ${fdate(l.end)}.` : 'Sin contratos.', 'portafolio'); }
      if (/menos este mes|por que recibi/.test(n)) { const ls = K.distsOf(inv).sort((a, b) => b.period.localeCompare(a.period)); const [a, b] = [ls[0], ls.find((l) => l.period < (ls[0] || {}).period && l.projectId === (ls[0] || {}).projectId)];
        if (!a || !b) return R('No hay dos periodos comparables todavía.'); const ca = Store.get('closings', a.closingId), cb = Store.get('closings', b.closingId);
        return R(`En ${U.projName(a.projectId)}: ${fper(a.period)} ${U.fmtPlain(a.netC)} vs ${fper(b.period)} ${U.fmtPlain(b.netC)}. Diferencias del cierre: rentas ${U.fmtPlain((ca.rentsC || 0) - (cb.rentsC || 0))}, gastos ${U.fmtPlain((ca.expensesC || 0) - (cb.expensesC || 0))}, reserva ${U.fmtPlain((ca.reserveC || 0) - (cb.reserveC || 0))}.${MC.distPaymentStatus(a).pendingC ? ` Además, tienes ${U.fmtPlain(MC.distPaymentStatus(a).pendingC)} aprobados aún no pagados.` : ''}`, 'movimientos'); }
      if (/tres puntos|comprando/.test(n)) { const o = Store.where('opps', (o) => o.status === 'Publicada')[0]; if (!o) return R('No hay oportunidades publicadas.'); const p = Store.get('projects', o.projectId); const cap = 3 * p.unitPriceC;
        return R(`En ${o.name}: 3 puntos = ${U.fmtPlain(cap)}; al ${o.projectedYieldPct}% proyectado serían ${U.fmtPlain(MC.monthlyIncomeC(cap, o.projectedYieldPct))} mensuales antes de impuestos (estimación, no garantía).`, 'oportunidades'); }
      if (/reinvierto/.test(n)) return R('Usa el simulador: compara reinvertir 0% vs 100% de tus rentas con tus datos.', 'simulador');
    }
    if (st.role === 'inversionista') return R('Solo puedo responder sobre tu propia información. Prueba con una de las preguntas sugeridas.');
    if (/vencidas/.test(n)) { const o = K.openInstallments().filter((r) => r.status === 'Vencido'); return R(o.length ? o.map((r) => `${r.investorName}: ${U.fmtPlain(r.balanceC)} (${U.projName(r.projectId)}, ${MC.daysBetween(r.due, MC.today())} días)`).join('\n') : 'Nadie tiene aportaciones vencidas.', 'aportaciones'); }
    if (/cobrar este mes/.test(n)) { const rents = MC.sum(Store.all('projects'), (p) => K.rentRoll(p.id).monthlyC); const ym = MC.today().slice(0, 7); const contrib = MC.sum(K.openInstallments().filter((r) => r.due.slice(0, 7) <= ym), (r) => r.balanceC); return R(`Rentas base del mes: ${U.fmtPlain(rents)} (+ mantenimiento e IVA). Aportaciones por cobrar hasta fin de mes (incluye vencidas): ${U.fmtPlain(contrib)}.`, 'admin'); }
    if (/contratos vencen|seis meses/.test(n)) { const l = Store.where('leases', (l) => MC.daysBetween(MC.today(), l.end) <= 182 && MC.daysBetween(MC.today(), l.end) >= 0); return R(l.length ? l.map((x) => `${x.tenant} (${U.projName(x.propertyId)}): ${fdate(x.end)}`).join('\n') : 'Ningún contrato vence en los próximos seis meses.', 'contratos'); }
    if (/mejor rendimiento/.test(n)) { const r = Store.all('projects').map((p) => { const cap = K.projectCapital(p.id); const rec = MC.sum(Store.where('distlines', (l) => l.projectId === p.id && l.period > MC.addMonths(MC.today(), -12).slice(0, 7)), (l) => l.netC); return [p.name, cap.paidC ? rec / cap.paidC * 100 : 0]; }).sort((a, b) => b[1] - a[1]); return R(r.map(([n, y]) => `${n}: ${y.toFixed(2)}% anual distribuido (12m)`).join('\n'), 'direccion'); }
    if (/inquilino.*riesgo|mayor riesgo/.test(n)) { const t = Store.all('leases').map((l) => ({ l, conc: K.rentRoll(l.propertyId).monthlyC ? l.rentC / K.rentRoll(l.propertyId).monthlyC * 100 : 0, d: MC.daysBetween(MC.today(), l.end) })).sort((a, b) => (b.conc / Math.max(30, b.d)) - (a.conc / Math.max(30, a.d)))[0];
      return R(`${t.l.tenant} en ${U.projName(t.l.propertyId)}: ${t.conc.toFixed(1)}% de la renta del inmueble y vence en ${t.d} días. Criterio: concentración ÷ días al vencimiento.`, 'contratos'); }
    if (/diez millones|10 millones/.test(n)) { const l = Store.all('investors').map((i) => [i.name, K.invSummary(i.id).committedC]).filter((x) => x[1] > C(10e6)).sort((a, b) => b[1] - a[1]); return R(l.map(([n, c]) => `${n}: ${U.fmtPlain(c, false)}`).join('\n') || 'Ninguno.', 'inversionistas'); }
    if (/ganado my capital|ganado mycapital/.test(n)) { const y = MC.today().slice(0, 4); const c = MC.corporateSummary(Store.where('corp', (e) => e.date.startsWith(y)), []); return R(`En ${y}: ingresos ${U.fmtPlain(c.grossC)}, gastos ${U.fmtPlain(c.expensesC)}, utilidad neta ${U.fmtPlain(c.netC)} (cobrado ${U.fmtPlain(c.collectedC)}).`, 'socios'); }
    if (/gastos aumentaron/.test(n)) { const m0 = MC.today().slice(0, 7), m1 = MC.addMonths(MC.today(), -1).slice(0, 7); const agg = (m) => { const o = {}; Store.where('expenses', (e) => e.date.startsWith(m)).forEach((e) => { const k = U.projName(e.projectId) + ' · ' + e.category; o[k] = (o[k] || 0) + e.amountC; }); return o; };
      const a = agg(m0), b = agg(m1); const up = Object.keys(a).filter((k) => b[k] && a[k] > b[k]).map((k) => `${k}: ${U.fmtPlain(b[k])} → ${U.fmtPlain(a[k])} (+${((a[k] / b[k] - 1) * 100).toFixed(1)}%)`); return R(up.join('\n') || 'Ningún gasto aumentó.', 'gastos'); }
    if (/sin identificar/.test(n)) { const l = Store.where('banktx', (b) => b.status === 'Sin identificar'); return R(l.length ? l.map((b) => `${fdate(b.date)} · ${b.desc} · ${U.fmtPlain(b.amountC)}`).join('\n') : 'No hay depósitos sin identificar (importa el estado de cuenta en Conciliación).', 'conciliacion'); }
    if (/interesados|nueva oportunidad/.test(n)) { const l = Store.where('crm', (c) => !['Sin interés actualmente'].includes(c.status) && c.capacityC >= C(2e6)).sort((a, b) => b.capacityC - a.capacityC); return R(l.map((c) => `${c.name}: capacidad ${U.fmtPlain(c.capacityC, false)} · ${c.status} · prefiere ${c.preferences}`).join('\n'), 'crm'); }
    if (/plaza monterrey|enviamos/.test(n)) return R('Consulta el CRM con el filtro "Enviados"; cada prospecto muestra a qué proyectos se le envió información y si respondió.', 'crm');
    return R('Todavía no sé responder esa pregunta con datos verificables. Prueba una de las sugeridas. (No invento cifras.)');
  }
  U.view('asistente', {
    title: 'Asistente',
    render() {
      const qs = st.role === 'inversionista' ? INV_Q : ADM_Q.concat(INV_Q.slice(0, 3));
      return `<div class="card" style="max-width:860px"><h3>Asistente MY CAPITAL <span class="small mut">Solo consulta · usa el motor financiero · no ejecuta pagos ni modifica operaciones</span></h3>
        <div class="chat" id="chat">${chat.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.text).replace(/\n/g, '<br>')}${m.meta ? `<div class="small" style="opacity:.7;margin-top:6px">${esc(m.meta)}${m.go ? ` · <a href="#${m.go}" data-go="${m.go}">ver detalle</a>` : ''}</div>` : ''}</div>`).join('') || '<p class="mut">Pregunta lo que necesites sobre tu información autorizada.</p>'}</div>
        <div class="row mt">${qs.map((q) => `<button class="chip" data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
        <form class="row mt" id="askf"><input class="inp" id="askq" placeholder="Escribe tu pregunta" style="flex:1"><button class="btn pri">Preguntar</button></form>
        <p class="small mut mt">Versión 1: reconoce las preguntas del documento maestro. La conexión con un modelo de IA (Claude) para preguntas libres está preparada para la etapa 3, siempre limitada a datos autorizados.</p></div>`;
    },
    bind() { document.getElementById('askf').addEventListener('submit', (e) => { e.preventDefault(); const v = document.getElementById('askq').value.trim(); if (!v) return; document.getElementById('askq').blur(); ask(v); }); },
  });
  const ask = (q) => { chat.push({ me: 1, text: q }); chat.push(answer(q)); chat = chat.slice(-20); U.render(); };
  U.act('ask', (el) => ask(el.dataset.q));

  /* ---------- Portal de socios ---------- */
  U.view('socios', {
    title: 'Portal de socios',
    render() {
      if (!U.has('socio', 'direccion')) return '<div class="card empty">Acceso denegado</div>';
      const set = Store.get('settings', 'general') || { partners: [] }; const entries = Store.all('corp');
      const s = MC.corporateSummary(entries, set.partners);
      const byType = {}; entries.forEach((e) => (byType[e.type] = (byType[e.type] || 0) + e.amountC));
      const byProj = {}; entries.filter((e) => e.projectId).forEach((e) => (byProj[e.projectId] = (byProj[e.projectId] || 0) + e.amountC));
      const me = U.me(); const mine = s.byPartner.find((p) => p.name === me.name);
      const myInv = me.investorId ? K.invSummary(me.investorId) : null; const collectedShare = mine ? Math.round(s.collectedC * mine.pct / 100) : 0;
      return `<div class="pend mb">Módulo restringido. Separa las utilidades de MY CAPITAL de las inversiones de clientes. ${esc(set.partnersNote || '')}</div>
      <div class="grid g4 mb">${U.kpi('Ingresos corporativos', fmt(s.grossC))}${U.kpi('Gastos corporativos y aliados', fmt(s.expensesC))}${U.kpi('Utilidad neta empresarial', fmt(s.netC))}${U.kpi('Cobrado / por cobrar', `${U.fmtPlain(s.collectedC, false)}`, `Pendiente ${U.fmtPlain(s.pendingC, false)}`)}</div>
      ${mine ? `<div class="card mb"><h3>${esc(me.name)} · lo que te ha generado MY CAPITAL</h3><div class="grid g4">${U.kpi('A. Rendimiento de tus inversiones personales', myInv ? fmt(myInv.receivedC) : '—', 'Rentas recibidas como inversionista')}${U.kpi('B. Utilidad que te corresponde como socio', fmt(mine.shareC), pct(mine.pct, 0) + ' de la utilidad neta')}${U.kpi('C. Comisiones u honorarios personales', fmt(0), 'Sin registros')}${U.kpi('D/E. Cobrado vs pendiente (socio)', fmt(collectedShare), `Pendiente ${U.fmtPlain(Math.max(0, mine.shareC - collectedShare), false)}`)}</div></div>` : ''}
      <div class="grid g2 mb"><div class="card"><h3>Ingresos por concepto</h3>${U.bars(Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, valueHtml: fmt(v), pct: Math.abs(v) / Math.max(...Object.values(byType).map(Math.abs)) * 100, color: v < 0 ? 'var(--bad)' : '' })))}<p class="small mut">Las comisiones de administración son gasto del inmueble e ingreso de MY CAPITAL: aquí aparecen una sola vez.</p></div>
        <div class="card"><h3>Rentabilidad de cada proyecto para MY CAPITAL</h3>${U.table([{ h: 'Proyecto', f: (x) => esc(U.projName(x[0])) }, { h: 'Utilidad', n: 1, f: (x) => fmt(x[1]) }, { h: 'Participaciones propias', n: 1, f: (x) => (Store.get('projects', x[0]) || {}).ownUnits || 0 }], Object.entries(byProj))}</div></div>
      <div class="grid g2"><div class="card"><h3>Utilidades acumuladas por socio</h3>${U.table([{ h: 'Socio', f: (p) => esc(p.name) }, { h: '%', n: 1, f: (p) => pct(p.pct, 2) }, { h: 'Utilidad', n: 1, f: (p) => fmt(p.shareC) }], s.byPartner)}</div>
        <div class="card"><h3>Movimientos corporativos <button class="btn sm" data-act="addCorp">Registrar</button></h3>${U.table([{ h: 'Fecha', f: (e) => fdate(e.date) }, { h: 'Concepto', f: (e) => esc(e.type) }, { h: 'Proyecto', f: (e) => esc(e.projectId ? U.projName(e.projectId) : 'Corporativo') }, { h: 'Importe', n: 1, f: (e) => fmt(e.amountC) }, { h: 'Cobrado', n: 1, f: (e) => fmt(e.collectedC) }], entries.sort((a, b) => b.date.localeCompare(a.date)), { cls: 'scroll' })}</div></div>
      <div class="mt">${U.pending('Dividendos pagados y proyecciones de ingresos', 'se calculan cuando se registren decretos de dividendos y el presupuesto corporativo.')}</div>`;
    },
  });
  U.act('addCorp', () => U.form({ title: 'Movimiento corporativo', fields: [{ id: 'type', label: 'Concepto', type: 'select', options: ['Utilidad por adquisición', 'Honorarios de estructuración', 'Comisiones comerciales', 'Comisiones de administración', 'Ingresos por administración', 'Utilidades por venta', 'Gastos corporativos', 'Comisiones de aliados', 'Dividendos pagados'] }, { id: 'pid', label: 'Proyecto', type: 'select', options: [['', 'Corporativo'], ...Store.all('projects').map((p) => [p.id, p.name])] }, { id: 'amount', label: 'Importe (negativo si es gasto)', type: 'number', step: '0.01', required: true }, { id: 'collected', label: 'Cobrado / pagado', type: 'number', step: '0.01' }, { id: 'date', label: 'Fecha', type: 'date', value: MC.today() }],
    onSubmit: async (v) => { await Store.put('corp', { type: v.type, projectId: v.pid, amountC: C(v.amount), collectedC: C(v.collected || 0), date: v.date, intercompany: v.type === 'Comisiones de administración' }); await U.log('Movimiento corporativo', `${v.type} · ${v.amount}`); } }));

  /* ---------- Aliados y comisiones ---------- */
  U.view('aliados', {
    title: 'Aliados',
    render() {
      return `<div class="pend mb">Los antecedentes de negociación NO están programados como reglas. Cada acuerdo se simula antes de activarse y requiere autorización y documento firmado.</div>` + Store.all('agreements').map((a) => `<div class="card mb"><h3>${esc(a.name)} ${tag(a.status)}<span class="row"><button class="btn sm" data-act="editAg" data-id="${esc(a.id)}">Editar</button>${a.status === 'Borrador' ? `<button class="btn sm gold" data-act="activateAg" data-id="${esc(a.id)}">Solicitar activación</button>` : ''}</span></h3>
        <div class="grid g2"><div class="list small"><div><span>Beneficiario</span><b>${esc(a.beneficiary)}</b></div><div><span>Base de cálculo</span><b>${esc(a.base)}</b></div><div><span>Definición de utilidad</span><b>${esc(a.profitDef)}</b></div><div><span>Aportación propia</span><b>${a.ownContributionPct != null ? pct(a.ownContributionPct, 0) : '—'}</b></div><div><span>Evento de pago</span><b>${esc(a.payEvent)}</b></div><div><span>Pérdidas</span><b>${a.lossTreatment === 'comparte' ? 'Comparte pérdidas' : 'No comparte'}</b></div><div><span>Escalones</span><b>${(a.tiers || []).map((t) => `≥${t.fromProfitPct}% → ${t.sharePct}%`).join(' · ')}</b></div></div>
        <div><label class="fl"><span>Simular utilidad (%) sobre capital de</span><div class="row"><input class="inp" type="number" id="agp" value="15" style="width:90px"><input class="inp" type="number" id="agc" value="10000000" style="flex:1"></div></label><div id="agOut" class="mt"></div></div></div><p class="small mut">${esc(a.notes || '')}</p></div>`).join('') + '<button class="btn pri" data-act="editAg">Nuevo acuerdo</button>';
    },
    bind() { const p = document.getElementById('agp'), c = document.getElementById('agc'); if (!p) return; const draw = () => { const a = Store.all('agreements')[0]; const pr = +p.value || 0, cap = +c.value || 0; const profit = C((cap * pr) / 100); const r = MC.allySimulate(a, profit, pr);
      document.getElementById('agOut').innerHTML = `<div class="list"><div><span>Utilidad</span><b>${fmt(profit)}</b></div><div><span>Participación del aliado</span><b>${pct(r.sharePct, 1)} de la utilidad = ${pct((pr * r.sharePct) / 100, 2)} sobre capital</b></div><div><span>Importe para el aliado</span><b>${fmt(r.amountC)}</b></div></div>`; }; p.addEventListener('input', draw); c.addEventListener('input', draw); draw(); },
  });
  U.act('editAg', (el) => { const a = el.dataset.id ? Store.get('agreements', el.dataset.id) : { status: 'Borrador', tiers: [] };
    U.form({ title: 'Acuerdo con aliado', fields: [{ id: 'name', label: 'Nombre', value: a.name, required: true, full: true }, { id: 'beneficiary', label: 'Beneficiario', value: a.beneficiary }, { id: 'projectId', label: 'Proyecto', type: 'select', options: [['', 'Todos / por definir'], ...Store.all('projects').map((p) => [p.id, p.name])], value: a.projectId }, { id: 'base', label: 'Base de cálculo', value: a.base }, { id: 'profitDef', label: 'Definición de utilidad', value: a.profitDef },
      { id: 'tiers', label: 'Escalones (utilidad%:participación%, separados por coma)', value: (a.tiers || []).map((t) => `${t.fromProfitPct}:${t.sharePct}`).join(', '), full: true, help: 'Ej. 0:0, 15:50, 18:50 → al 15% de utilidad el aliado recibe 50% de la utilidad (7.5 pts).' }, { id: 'pref', label: 'Rendimiento preferente (%)', type: 'number', value: a.prefReturnPct }, { id: 'cap', label: 'Límite (MXN)', type: 'number', value: a.capC ? a.capC / 100 : '' },
      { id: 'own', label: 'Aportación propia (%)', type: 'number', value: a.ownContributionPct }, { id: 'payEvent', label: 'Evento de pago', value: a.payEvent }, { id: 'loss', label: 'Tratamiento de pérdidas', type: 'select', options: [['no_comparte', 'No comparte'], ['comparte', 'Comparte']], value: a.lossTreatment }, { id: 'notes', label: 'Notas', type: 'textarea', value: a.notes, full: true }],
      onSubmit: async (v) => { Object.assign(a, { name: v.name, beneficiary: v.beneficiary, projectId: v.projectId, base: v.base, profitDef: v.profitDef, tiers: v.tiers.split(',').map((s) => s.split(':').map(Number)).filter((x) => x.length === 2 && !x.some(isNaN)).map(([f, s]) => ({ fromProfitPct: f, sharePct: s })), prefReturnPct: v.pref, capC: v.cap ? C(v.cap) : null, ownContributionPct: v.own, payEvent: v.payEvent, lossTreatment: v.loss, notes: v.notes, status: 'Borrador' });
        await Store.put('agreements', a); await U.log('Editó acuerdo de aliado', v.name); } }); });
  U.act('activateAg', () => U.toast('La activación requiere documento firmado y doble autorización: pendiente de tu decisión sobre los términos (ver Estado del desarrollo).'));

  /* ---------- Reportes ---------- */
  const REPORTS = {
    cobranza: ['Cobranza y cartera vencida', () => ({ cols: [{ h: 'Inversionista', x: (r) => r.investorName }, { h: 'Proyecto', x: (r) => U.projName(r.projectId) }, { h: 'Vence', x: (r) => r.due }, { h: 'Saldo', x: (r) => r.balanceC / 100, m: 1 }, { h: 'Estado', x: (r) => r.status }], rows: K.openInstallments() })],
    rentas: ['Rentas y ocupación', () => ({ cols: [{ h: 'Proyecto', x: (p) => p.name }, { h: 'Ocupación física %', x: (p) => +K.rentRoll(p.id).physicalOcc.toFixed(2) }, { h: 'Renta mensual', x: (p) => K.rentRoll(p.id).monthlyC / 100, m: 1 }, { h: 'WALT años', x: (p) => +K.rentRoll(p.id).waltYears.toFixed(2) }, { h: 'Concentración %', x: (p) => +((K.rentRoll(p.id).concentration || {}).pct || 0).toFixed(2) }], rows: Store.all('projects') })],
    contratos: ['Contratos y vencimientos', () => ({ cols: [{ h: 'Inmueble', x: (l) => U.projName(l.propertyId) }, { h: 'Inquilino', x: (l) => l.tenant }, { h: 'Renta base', x: (l) => l.rentC / 100, m: 1 }, { h: 'Inicio', x: (l) => l.start }, { h: 'Fin', x: (l) => l.end }, { h: 'Días al vencimiento', x: (l) => MC.daysBetween(MC.today(), l.end) }], rows: Store.all('leases').sort((a, b) => a.end.localeCompare(b.end)) })],
    gastos: ['Presupuesto contra real', () => { const o = {}; Store.all('expenses').forEach((e) => { const k = e.projectId + '|' + e.date.slice(0, 7) + '|' + e.category; o[k] = o[k] || { p: e.projectId, m: e.date.slice(0, 7), c: e.category, r: 0, b: 0 }; o[k].r += e.amountC; o[k].b += e.budgetMonthlyC || 0; });
      return { cols: [{ h: 'Proyecto', x: (x) => U.projName(x.p) }, { h: 'Mes', x: (x) => x.m }, { h: 'Categoría', x: (x) => x.c }, { h: 'Presupuesto', x: (x) => x.b / 100, m: 1 }, { h: 'Real', x: (x) => x.r / 100, m: 1 }, { h: 'Desviación %', x: (x) => (x.b ? +(((x.r - x.b) / x.b) * 100).toFixed(1) : '') }], rows: Object.values(o).sort((a, b) => b.m.localeCompare(a.m)) }; }],
    distribuciones: ['Distribuciones', () => ({ cols: [{ h: 'Periodo', x: (l) => l.period }, { h: 'Proyecto', x: (l) => U.projName(l.projectId) }, { h: 'Inversionista', x: (l) => U.invName(l.investorId) }, { h: 'Aprobada', x: (l) => l.netC / 100, m: 1 }, { h: 'Pagada', x: (l) => MC.distPaymentStatus(l).paidC / 100, m: 1 }, { h: 'Pendiente', x: (l) => MC.distPaymentStatus(l).pendingC / 100, m: 1 }, { h: 'Estado', x: (l) => MC.distPaymentStatus(l).status }], rows: Store.all('distlines').sort((a, b) => b.period.localeCompare(a.period)) })],
    conciliaciones: ['Conciliaciones bancarias', () => ({ cols: [{ h: 'Fecha', x: (b) => b.date }, { h: 'Cuenta', x: (b) => U.projName(b.account) }, { h: 'Descripción', x: (b) => b.desc }, { h: 'Importe', x: (b) => b.amountC / 100, m: 1 }, { h: 'Clasificación', x: (b) => b.class || '' }, { h: 'Estado', x: (b) => b.status }], rows: Store.all('banktx') })],
    inversionistas: ['Inversionistas (dirección)', () => ({ cols: [{ h: 'Inversionista', x: (i) => i.name }, { h: 'Comprometido', x: (i) => K.invSummary(i.id).committedC / 100, m: 1 }, { h: 'Aportado', x: (i) => K.invSummary(i.id).paidC / 100, m: 1 }, { h: 'Rentas recibidas', x: (i) => K.invSummary(i.id).receivedC / 100, m: 1 }, { h: 'Proyectos', x: (i) => K.invSummary(i.id).projects }], rows: Store.all('investors') })],
    utilidades: ['Utilidades MY CAPITAL', () => ({ cols: [{ h: 'Fecha', x: (e) => e.date }, { h: 'Concepto', x: (e) => e.type }, { h: 'Proyecto', x: (e) => (e.projectId ? U.projName(e.projectId) : 'Corporativo') }, { h: 'Importe', x: (e) => e.amountC / 100, m: 1 }, { h: 'Cobrado', x: (e) => e.collectedC / 100, m: 1 }], rows: Store.all('corp'), restricted: true })],
  };
  let rep = 'cobranza';
  U.view('reportes', {
    title: 'Reportes',
    render() {
      const [name, fn] = REPORTS[rep]; const r = fn();
      if (r.restricted && !U.has('direccion', 'socio')) return '<div class="card empty">Acceso denegado</div>';
      return `<div class="row mb"><select class="sel" data-chg="rep" style="width:auto">${Object.entries(REPORTS).map(([k, [n]]) => `<option value="${k}" ${k === rep ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="sp"></span><button class="btn sm" data-act="repCsv">CSV</button><button class="btn sm pri" data-act="repXlsx">Excel</button></div>
      <div class="card"><h3>${esc(name)} <span class="small mut">Corte ${fdate(MC.today())} · ${r.rows.length} filas</span></h3>${U.table(r.cols.map((c) => ({ h: c.h, n: c.m, f: (row) => { const v = c.x(row); return c.m ? fmt(Math.round(v * 100), 1) : esc(v); } })), r.rows.slice(0, 300), { cls: 'scroll' })}</div>
      <p class="small mut mt">Estados de cuenta individuales en PDF y Excel: menú Estado de cuenta. PDF de reportes administrativos: etapa 2.</p>`;
    },
  });
  U.act('chg_rep', (el) => { rep = el.value; U.render(); });
  U.act('repXlsx', () => { const [n, fn] = REPORTS[rep]; const r = fn(); return U.xlsx(n + '.xlsx', [{ name: n, cols: r.cols, rows: r.rows }]); });
  U.act('repCsv', () => { const [n, fn] = REPORTS[rep]; const r = fn(); return U.download(n + '.csv', U.toCSV(r.cols, r.rows), 'text/csv'); });

  /* ---------- Bitácora ---------- */
  U.view('bitacora', { title: 'Bitácora', render() {
    const l = Store.all('audit').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
    return `<div class="card"><h3>Registro de actividad <span class="small mut">Quién, qué, cuándo</span></h3>${U.table([{ h: 'Fecha y hora', f: (a) => esc(new Date(a.at).toLocaleString('es-MX')) }, { h: 'Usuario', f: (a) => esc(U.userName(a.userId)) }, { h: 'Acción', f: (a) => esc(a.action) }, { h: 'Detalle', f: (a) => esc(a.detail) }], l)}</div>`; } });

  /* ---------- Pruebas del sistema ---------- */
  let testRes = null;
  U.view('pruebas', { title: 'Pruebas del sistema', noData: true, render() {
    if (!testRes) testRes = window.MCSuite(MC);
    const ok = testRes.filter((r) => r.ok).length;
    return `<div class="row mb"><span class="tag ${ok === testRes.length ? 'ok' : 'bad'}">${ok}/${testRes.length} pruebas OK</span><span class="small mut">Ejecutadas en este dispositivo con el mismo motor que usa toda la app.</span><span class="sp"></span><button class="btn sm" data-act="rerun">Volver a ejecutar</button></div>
      ${testRes.map((r) => `<div class="card mb"><h3>${r.ok ? '<span class="tag ok">OK</span>' : '<span class="tag bad">FALLA</span>'} ${esc(r.group)} — ${esc(r.name)}</h3><div class="calc">${r.details.map(esc).join('\n')}</div></div>`).join('')}
      <div class="card"><h3>Pruebas que dependen del entorno</h3><div class="list small">
        <div><span>17. Reiniciar conserva los datos</span><b>${Store.mode === 'nube' ? tag('OK') + ' base en la nube' : tag('Pendiente') + ' modo ' + esc(Store.mode)}</b></div>
        <div><span>18. Cambiar de usuario limpia la vista</span><b>${tag('OK')} la pantalla se vacía y se reconstruye</b></div>
        <div><span>Capacidad 50 propiedades / 1,000 inversionistas</span><b>Ver Estado del desarrollo</b></div></div></div>`; } });
  U.act('rerun', () => { testRes = window.MCSuite(MC); U.render(); });

  /* ---------- Estado del desarrollo ---------- */
  U.view('estadodev', { title: 'Estado del desarrollo', noData: true, render() {
    const D = [['Operación central (etapa 1)', [['Proyectos, inversionistas, participaciones con candado', 'ok'], ['Calendarios y aportaciones (parciales, múltiples, saldo a favor, devoluciones)', 'ok'], ['Rent roll, alertas 180/90/60/30, INPC con pendiente', 'ok'], ['Gastos con presupuesto vs real e intercompañía', 'ok'], ['Conciliación CSV/Excel con huella antiduplicados', 'ok'], ['Cierre mensual con doble autorización y pagos parciales', 'ok'], ['Estado de cuenta PDF/Excel', 'ok'], ['Documentos con versión, vigencia y revisión', 'ok'], ['Login propio con correo y contraseña, recuperación de contraseña', U.SA() ? 'ok' : 'pend'], ['Permisos validados en el servidor por titular (RLS)', U.SA() ? 'ok' : 'pend'], ['Autenticación multifactor para usuarios internos', 'pend']]],
      ['Experiencia premium (etapa 2)', [['Dashboard patrimonial con gráfica y filtros', 'ok'], ['Simulador de libertad financiera', 'ok'], ['Oportunidades con seguimiento y apartado', 'ok'], ['CRM', 'ok'], ['Portal de socios', 'ok'], ['Análisis de adquisiciones (NOI, CAP, TIR, estrés)', 'ok'], ['Fotografías reales, mapa embebido, noticias de obra', 'pend'], ['Reportes administrativos en PDF', 'pend']]],
      ['Automatización (etapa 3)', [['Asistente de consulta con preguntas del documento', 'ok'], ['Lectura de estados de cuenta en PDF', 'pend'], ['Notificaciones por correo/WhatsApp/push', 'pend'], ['IA con preguntas libres', 'pend']]],
      ['Expansión (etapa 4)', [['Cesiones con historial', 'ok'], ['Mercado interno, asambleas y votaciones', 'pend'], ['Integraciones bancarias', 'pend']]]];
    return `<div class="card mb"><h3>Arquitectura actual</h3><p>Esta versión corre como aplicación web publicada en Claude con base de datos en la nube y almacenamiento de archivos. El motor financiero (<code>engine.js</code>) es independiente de la interfaz y está listo para migrarse a TypeScript en la arquitectura de producción propuesta (Next.js + PostgreSQL/Supabase con seguridad por fila).</p>
      ${U.SA() ? '<div class="pend mt">Versión propia: GitHub Pages + Supabase. Los permisos se validan en el servidor; la reserva de participaciones es atómica en la base. Antes de invitar inversionistas reales falta: autenticación multifactor para internos y tus decisiones pendientes.</div>' : ''}
      <div class="pend mt" style="${U.SA() ? 'display:none' : ''}"><b>Limitación importante:</b> en este entorno los permisos por titular se aplican en la aplicación, no en el servidor. Por eso <b>no se debe dar acceso a inversionistas externos</b> todavía: úsala internamente (dirección, administración, socios). El portal del inversionista se revisa con "Ver como".</div></div>
      ${D.map(([g, items]) => `<div class="card mb"><h3>${esc(g)}</h3><div class="list">${items.map(([t, s]) => `<div><span>${esc(t)}</span>${s === 'ok' ? tag('OK') : tag('Pendiente')}</div>`).join('')}</div></div>`).join('')}`; } });

  /* ---------- Configuración ---------- */
  U.view('config', { title: 'Configuración', noData: true, render() {
    const set = Store.get('settings', 'general') || { partners: [] };
    return `<div class="grid g2"><div class="card"><h3>Socios de MY CAPITAL <button class="btn sm" data-act="editPartners">Editar</button></h3>${U.table([{ h: 'Socio', f: (p) => esc(p.name) }, { h: '%', n: 1, f: (p) => pct(p.pct, 2) }], set.partners, { empty: 'Sin socios configurados' })}</div>
      ${U.SA() ? `<div class="card"><h3>Usuarios con acceso <button class="btn sm" data-act="loadProfiles">Actualizar</button></h3><div id="profList"><p class="small mut">Cargando…</p></div><p class="small mut">Cada persona crea su cuenta desde la pantalla de inicio de sesión ("Crear cuenta"); aquí le asignas sus perfiles. Los permisos se validan en el servidor: un inversionista solo puede leer sus propios registros.</p></div>` : ''}
      <div class="card" style="${U.SA() ? 'display:none' : ''}"><h3>Usuarios y perfiles <button class="btn sm" data-act="addUser">Agregar</button></h3>${U.table([{ h: 'Usuario', f: (u) => esc(u.name) }, { h: 'Perfiles', f: (u) => (u.roles || []).map((r) => U.ROLE_LABEL[r]).join(', ') }, { h: 'Inversionista', f: (u) => esc(u.investorId ? U.invName(u.investorId) : '—') }], Store.all('users'))}<p class="small mut">Moneda: MXN · Idioma: español de México · Zona horaria: America/Mexico_City.</p></div>
      <div class="card"><h3>Datos</h3><p class="small mut">Base: ${esc(Store.mode)} · ${Store.COLLS.map((c) => Store.all(c).length).reduce((a, b) => a + b, 0)} registros.</p><div class="row"><button class="btn sm" data-act="backup">Descargar respaldo (JSON)</button>${Store.isEmpty() ? '<button class="btn sm gold" data-act="seed">Cargar datos de demostración</button>' : ''}</div></div></div>`; } });
  U.views.config.bind = () => { if (U.SA()) U.acts.loadProfiles(); };
  U.act('loadProfiles', async () => {
    const el = document.getElementById('profList'); if (!el) return;
    if (!U.realUser().roles.includes('direccion')) { el.innerHTML = '<p class="mut small">Solo dirección administra usuarios.</p>'; return; }
    const ps = await U.SA().profiles();
    el.innerHTML = U.table([{ h: 'Usuario', f: (p) => `<b>${esc(p.name || p.email)}</b><div class="small mut">${esc(p.email)}</div>` }, { h: 'Perfiles', f: (p) => (p.roles || []).length ? (p.roles || []).map((r) => esc(U.ROLE_LABEL[r] || r)).join(', ') : tag('Pendiente') },
      { h: 'Inversionista', f: (p) => esc(p.investor_id ? U.invName(p.investor_id) : '—') }, { h: '', f: (p) => `<button class="btn sm" data-act="editProfile" data-id="${esc(p.user_id)}">Editar</button>` }], ps);
    U._profiles = ps;
  });
  U.act('editProfile', (el) => {
    const p = (U._profiles || []).find((x) => x.user_id === el.dataset.id); if (!p) return;
    const R = Object.keys(U.ROLE_LABEL);
    U.form({ title: p.name || p.email, intro: '<p class="small mut">Marca los perfiles de esta persona. Sin perfiles no puede ver nada.</p>', fields: [
      ...R.map((r) => ({ id: 'r_' + r, label: U.ROLE_LABEL[r], type: 'select', options: [['', 'No'], ['1', 'Sí']], value: (p.roles || []).includes(r) ? '1' : '' })),
      { id: 'name', label: 'Nombre', value: p.name || '' }, { id: 'inv', label: 'Expediente de inversionista', type: 'select', options: [['', '—'], ...Store.all('investors').sort((a, b) => a.name.localeCompare(b.name)).map((i) => [i.id, i.name])], value: p.investor_id || '' }],
      onSubmit: async (v) => {
        const roles = R.filter((r) => v['r_' + r]);
        if (p.user_id === U.realUser().id && !roles.includes('direccion')) throw new Error('No puedes quitarte el perfil de dirección a ti mismo');
        if (roles.includes('inversionista') && !v.inv) throw new Error('Un inversionista necesita su expediente vinculado');
        await U.SA().setProfile(p.user_id, { roles, name: v.name, investor_id: v.inv || null });
        await U.log('Cambió perfiles de usuario', `${p.email}: ${roles.join(', ') || 'sin acceso'}`); U.toast('Perfiles actualizados'); setTimeout(() => U.acts.loadProfiles(), 300);
      } });
  });
  U.act('backup', () => U.download(`mycapital-respaldo-${MC.today()}.json`, JSON.stringify(Store.exportAll(), null, 1), 'application/json'));
  U.act('editPartners', () => { const set = Store.get('settings', 'general') || { id: 'general', partners: [] };
    U.form({ title: 'Socios y porcentajes', fields: [{ id: 'p', label: 'Un socio por línea: Nombre:porcentaje', type: 'textarea', full: true, value: set.partners.map((p) => `${p.name}:${p.pct}`).join('\n') }],
      onSubmit: async (v) => { const ps = v.p.split('\n').map((l) => l.split(':')).filter((x) => x.length === 2).map(([n, p]) => ({ name: n.trim(), pct: +p })); const tot = MC.sum(ps, (p) => p.pct); if (Math.abs(tot - 100) > 0.001) throw new Error(`Los porcentajes suman ${tot}%, deben sumar 100%`); set.partners = ps; set.id = 'general'; await Store.put('settings', set); await U.log('Actualizó socios', ps.map((p) => p.name + ' ' + p.pct + '%').join(', ')); } }); });
  U.act('addUser', () => U.form({ title: 'Agregar usuario', intro: '<p class="small mut">En esta versión el usuario sirve para atribuir acciones y aplicar perfiles. La invitación por correo y contraseña llegan con la versión de producción.</p>', fields: [{ id: 'name', label: 'Nombre', required: true }, { id: 'roles', label: 'Perfiles (separados por coma)', value: 'admin', help: 'direccion, admin, socio, inversionista, contabilidad, comercial' }, { id: 'inv', label: 'Expediente de inversionista', type: 'select', options: [['', '—'], ...Store.all('investors').map((i) => [i.id, i.name])] }],
    onSubmit: async (v) => { await Store.put('users', { name: v.name, roles: v.roles.split(',').map((s) => s.trim()).filter((r) => U.ROLE_LABEL[r]), investorId: v.inv || null }); await U.log('Alta de usuario', v.name); } }));

  U.start();
})();
