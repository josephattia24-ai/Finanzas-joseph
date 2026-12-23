/* RTM formularios y acciones */
'use strict';
(() => {
const { S, esc, fmtM, fmtD, K, pill, table, kv } = RTM;
const A = RTM.A = {};
const $ = s => document.querySelector(s);
const opts = (obj, sel) => Object.entries(obj).map(([k,v]) => `<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(v)}</option>`).join('');
const F = (label, name, val='', type='text', extra='') => `<label class="fl">${esc(label)}<input name="${name}" type="${type}" value="${esc(val ?? '')}" ${extra}></label>`;
const M = (label, name, cents, extra='') => `<label class="fl">${esc(label)}<input name="${name}" inputmode="decimal" value="${cents!=null&&cents!==''?esc((cents/100).toFixed(2)):''}" placeholder="0.00" ${extra}></label>`;
const Sel = (label, name, obj, sel, extra='') => `<label class="fl">${esc(label)}<select name="${name}" ${extra}>${opts(obj, sel)}</select></label>`;
const TA = (label, name, val='', cls='full') => `<label class="fl ${cls}">${esc(label)}<textarea name="${name}">${esc(val ?? '')}</textarea></label>`;
const foot = (label='Guardar') => `<div class="mf"><span class="sp mut sm" id="ferr"></span><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri" id="fsave">${esc(label)}</button></div>`;
const form = (title, inner, sub='', btnL='Guardar', wide=false) => { RTM.modal(`<form id="frm" novalidate>${RTM.mhead(title, sub)}<div class="mb">${inner}</div>${foot(btnL)}</form>`, {wide}); return $('#frm'); };
const fd = f => Object.fromEntries(new FormData(f).entries());
const money = (v, label, req=false) => { const c = RTM.parseM(v); if (c === null) { if (req) throw new Error(`${label}: requerido`); return null; } if (Number.isNaN(c)) throw new Error(`${label}: importe no válido`); return c; };
const date = (v, label, req=false) => { if (!v) { if (req) throw new Error(`${label}: requerida`); return ''; } if (!RTM.isD(v)) throw new Error(`${label}: fecha no válida`); return v; };
const onSubmit = (f, fn) => f.addEventListener('submit', async e => { e.preventDefault(); const b = $('#fsave'), er = $('#ferr'); er.textContent=''; er.className='sp sm r';
  try { b.disabled = true; b.textContent = 'Guardando…'; await fn(fd(f)); } catch (x) { er.textContent = x.message || String(x && x.code || x); b.disabled = false; b.textContent = 'Guardar'; console.warn(x); } });
const done = (msg, go) => { RTM.closeModal(); RTM.toast(msg); if (go) RTM.go(go); };
const need = what => { if (!RTM.can(what)) { RTM.toast('Tu rol no tiene permiso para esta acción.'); return false; } return true; };
RTM.F = {F, M, Sel, TA, form, onSubmit, done, money, date, opts};

/* ======================= PROYECTOS ======================= */
A.newProject = () => A.editProject({});
A.editProject = ({id}) => { if (!need('all')) return; const p = (id && RTM.get('projects', id)) || {};
  const f = form(id ? 'Editar proyecto' : 'Nuevo proyecto', `<div class="f">
    ${F('Nombre *','name',p.name,'text','required autofocus')}${F('Clave corta (para identificar unidades) *','code',p.code,'text','required maxlength="12" placeholder="Ej. WISH"')}
    ${F('Desarrollador','developer',p.developer)}${Sel('Etapa','stage',{'':'—',...K.projStage},p.stage||'')}
    ${F('Dirección','address',p.address,'text','class="full"')}${F('Liga de ubicación (https://…)','mapsUrl',p.mapsUrl)}
    ${F('Entrega estimada','deliveryPlanned',p.deliveryPlanned,'date')}${F('Entrega real','deliveryActual',p.deliveryActual,'date')}
    ${TA('Descripción','description',p.description)}${TA('Condiciones comerciales y financiamiento','conditions',p.conditions)}${TA('Comisión acordada con el desarrollador (texto del acuerdo)','commissionTerms',p.commissionTerms)}
    ${TA('Contactos (uno por línea: nombre; puesto; teléfono; correo)','contacts',(p.contacts||[]).map(c=>[c.name,c.role,c.phone,c.email].join('; ')).join('\n'))}</div>`);
  onSubmit(f, async v => {
    const code = v.code.trim().toUpperCase().replace(/[^A-Z0-9]/g,''); if (!v.name.trim() || !code) throw new Error('Nombre y clave son requeridos');
    if (RTM.D().projects.some(x => x.code === code && x.id !== id)) throw new Error('Ya existe un proyecto con esa clave');
    if (v.mapsUrl && !/^https:\/\//.test(v.mapsUrl)) throw new Error('La liga de ubicación debe empezar con https://');
    const contacts = v.contacts.split('\n').map(l => l.split(';').map(s=>s.trim())).filter(a=>a[0]).map(([name,role,phone,email]) => ({name,role:role||'',phone:phone||'',email:email||''}));
    const nid = id || RTM.uid('p');
    await RTM.save('projects', nid, { name:v.name.trim(), code, developer:v.developer.trim(), stage:v.stage, address:v.address.trim(), mapsUrl:v.mapsUrl.trim(), deliveryPlanned:date(v.deliveryPlanned,'Entrega estimada'), deliveryActual:date(v.deliveryActual,'Entrega real'), description:v.description, conditions:v.conditions, commissionTerms:v.commissionTerms, contacts, requiredDocs: p.requiredDocs || RTM.defaultReq(), schemes: p.schemes || [], blocks: p.blocks || [] }, v.name);
    done('Proyecto guardado', 'proyecto-'+nid);
  });
};
A.editReq = ({project}) => { const p = RTM.get('projects', project); const req = p.requiredDocs || RTM.defaultReq();
  const f = form('Documentos requeridos', `<p class="mut sm">Uno por línea: <b>categoría; nombre</b> (agrega <b>; opcional</b> si no es obligatorio). Se piden una vez por cliente y sirven para todos sus departamentos. Categorías: ${Object.keys(K.docCat).map(esc).join(', ')}.</p>${TA('Lista','req',req.map(r=>[r.key,r.label].concat(r.optional?['opcional']:[]).join('; ')).join('\n'))}`);
  onSubmit(f, async v => { const list = v.req.split('\n').map(l=>l.split(';').map(s=>s.trim())).filter(a=>a[0]).map(([key,label,scope]) => { if (!K.docCat[key]) throw new Error('Categoría desconocida: '+key); return {key, label:label||K.docCat[key], scope:'cliente', ...(/opcional/i.test(scope||'')?{optional:true}:{})}; });
    await RTM.patch('projects', project, {requiredDocs:list}, 'Documentos requeridos'); done('Lista actualizada'); }); };
A.editBlock = ({project, block}) => { const p = RTM.get('projects', project), b = (p.blocks||[]).find(x=>x.id===block) || {}; const us = RTM.D().units.filter(u=>u.projectId===project);
  const f = form(block?'Editar paquete':'Nuevo paquete negociado', `<div class="f">${F('Nombre *','name',b.name,'text','required')}${F('Descuento / condición de precio','discount',b.discount,'text','placeholder="Ej. 8% sobre lista"')}${M('Precio preferencial por unidad','pref',b.prefCents)}${Sel('Moneda','currency',{MXN:'MXN',USD:'USD'},b.currency||'MXN')}${F('Fecha límite','deadline',b.deadline,'date')}${TA('Condiciones particulares','conditions',b.conditions)}</div>
    <fieldset style="margin-top:14px"><legend>Unidades del paquete</legend><div class="f">${us.map(u=>`<label class="ck"><input type="checkbox" name="u_${esc(u.id)}" ${(b.unitIds||[]).includes(u.id)?'checked':''}> ${esc(u.code)}</label>`).join('')||'<span class="mut">Primero registra unidades.</span>'}</div></fieldset>`);
  onSubmit(f, async v => { const unitIds = us.filter(u => v['u_'+u.id]).map(u=>u.id); const nb = {id:b.id||RTM.uid('b'), name:v.name, discount:v.discount, prefCents:money(v.pref,'Precio'), currency:v.currency, deadline:date(v.deadline,'Fecha límite'), conditions:v.conditions, unitIds};
    const blocks = (p.blocks||[]).filter(x=>x.id!==nb.id).concat([nb]); await RTM.patch('projects', project, {blocks}, 'Paquete '+nb.name);
    for (const u of us) { const inB = unitIds.includes(u.id); if (inB && u.blockId !== nb.id) await RTM.patch('units', u.id, {blockId:nb.id}); if (!inB && u.blockId === nb.id) await RTM.patch('units', u.id, {blockId:''}); }
    done('Paquete guardado'); }); };

/* ======================= UNIDADES ======================= */
A.newUnit = ({project}) => A.editUnit({project});
A.editUnit = ({id, project}) => { if (!need('all')) return; const u = (id && RTM.get('units', id)) || {projectId:project};
  const ps = RTM.D().projects; if (!ps.length) return RTM.toast('Primero registra un proyecto');
  const f = form(id?'Editar unidad':'Nueva unidad', `<div class="f">
    ${Sel('Proyecto *','projectId',Object.fromEntries(ps.map(p=>[p.id,p.name])),u.projectId||ps[0].id, id?'disabled':'')}${F('Torre','tower',u.tower)}${F('Piso','floor',u.floor)}${F('Número de departamento *','number',u.number,'text','required')}
    ${F('Tipología','typology',u.typology,'text','placeholder="Ej. 2 recámaras"')}${F('m² interiores','m2Int',u.m2Int,'number','step="0.01" inputmode="decimal"')}${F('m² terraza','m2Terr',u.m2Terr,'number','step="0.01" inputmode="decimal"')}${F('m² totales','m2Total',u.m2Total,'number','step="0.01" inputmode="decimal"')}${F('Estacionamientos','parking',u.parking,'number','min="0"')}
    ${Sel('Moneda','currency',{MXN:'MXN',USD:'USD'},u.currency||'MXN')}${M('Precio de lista','list',u.listCents)}${M('Precio negociado por RTM','neg',u.negotiatedCents)}
    ${Sel('Estado (sin operación activa)','status',K.unitStatus,u.status||'disponible')}${Sel('Tipo de participación','ownership',K.ownership,u.ownership||'comercializa')}
    ${TA('Características','features',u.features)}${TA('Notas','notes',u.notes)}</div><p class="mut sm">Apartada y vendida se calculan automáticamente a partir de las operaciones.</p>`);
  onSubmit(f, async v => { const pid = u.projectId || v.projectId, p = RTM.get('projects', pid);
    const code = [p.code, v.tower.trim(), v.number.trim()].filter(Boolean).join('-').toUpperCase().replace(/\s+/g,'');
    if (!v.number.trim()) throw new Error('Número requerido');
    if (RTM.D().units.some(x => x.code === code && x.id !== id)) throw new Error(`Ya existe la unidad ${code}`);
    const num = x => x === '' ? null : Number(x);
    const nid = id || RTM.uid('u');
    await RTM.save('units', nid, { projectId:pid, code, tower:v.tower.trim(), floor:v.floor.trim(), number:v.number.trim(), typology:v.typology, m2Int:num(v.m2Int), m2Terr:num(v.m2Terr), m2Total:num(v.m2Total) ?? ((num(v.m2Int)||0)+(num(v.m2Terr)||0) || null), parking:num(v.parking), currency:v.currency, listCents:money(v.list,'Precio de lista'), negotiatedCents:money(v.neg,'Precio negociado'), status:v.status, ownership:v.ownership, features:v.features, notes:v.notes }, code);
    done('Unidad guardada', 'unidad-'+nid); }); };
A.bulkUnits = ({project}) => { if (!need('all')) return; const p = RTM.get('projects', project);
  const f = form('Alta masiva de unidades', `<p class="mut sm">Pega una unidad por línea con columnas separadas por coma o tabulador (puedes copiar de Excel):<br><b>torre, piso, número, tipología, m² interiores, m² terraza, estacionamientos, precio de lista, precio negociado, moneda</b><br>Las columnas vacías se pueden completar después. Se valida antes de guardar.</p>${TA('Unidades','rows','')}<div id="bprev" style="margin-top:12px"></div>`, p.name, 'Revisar');
  let parsed = null;
  onSubmit(f, async v => {
    if (!parsed) { const lines = v.rows.split('\n').map(l => l.includes('\t') ? l.split('\t') : l.split(',')).map(a=>a.map(s=>s.trim())).filter(a=>a.some(Boolean));
      const ex = new Set(RTM.D().units.map(u=>u.code)), seen = new Set(); parsed = [];
      const rows = lines.map(a => { const [tower,floor,number,typ,mi,mt,pk,lp,np,cur] = a; const code = [p.code,tower,number].filter(Boolean).join('-').toUpperCase().replace(/\s+/g,''); let err = '';
        if (!number) err = 'Falta número'; else if (ex.has(code)) err = 'Ya existe'; else if (seen.has(code)) err = 'Repetida en la lista';
        const lc = RTM.parseM(lp), nc = RTM.parseM(np); if (Number.isNaN(lc)||Number.isNaN(nc)) err = err || 'Importe no válido';
        if (cur && !['MXN','USD'].includes(cur.toUpperCase())) err = err || 'Moneda no válida';
        seen.add(code); if (!err) parsed.push({code, tower:tower||'', floor:floor||'', number, typology:typ||'', m2Int:mi?Number(mi):null, m2Terr:mt?Number(mt):null, parking:pk?Number(pk):null, listCents:lc, negotiatedCents:nc, currency:(cur||'MXN').toUpperCase()});
        return `<tr><td>${esc(code)}</td><td>${esc(typ||'')}</td><td class="n num">${esc(fmtM(lc,(cur||'MXN').toUpperCase()))}</td><td>${err?pill(err,'r'):pill('Nueva','g')}</td></tr>`; });
      $('#bprev').innerHTML = `<div class="okb">${parsed.length} unidad(es) nuevas · ${lines.length-parsed.length} rechazada(s)</div>${table([['Unidad'],['Tipología'],['Lista','n'],['Resultado']], rows, {stack:false})}`;
      $('#fsave').disabled = false; $('#fsave').textContent = parsed.length ? `Confirmar ${parsed.length} unidad(es)` : 'Revisar'; if (!parsed.length) parsed = null; return; }
    for (const [n,r] of parsed.entries()) { $('#fsave').textContent = `Guardando ${n+1}/${parsed.length}…`; await RTM.save('units', RTM.uid('u'), Object.assign({projectId:project, status:'disponible', ownership:'comercializa', m2Total:(r.m2Int||0)+(r.m2Terr||0)||null}, r), r.code); }
    done(`${parsed.length} unidades registradas`); }); };

/* ======================= CLIENTES ======================= */
A.newClient = () => A.editClient({});
A.editClient = ({id}) => { if (!need(id?'clientEdit':'client')) return; const c = (id && RTM.get('clients', id)) || {kind:'fisica'};
  const f = form(id?'Editar cliente':'Nuevo cliente', `<div class="f">
    ${F('Nombre completo o razón social *','name',c.name,'text','required autofocus')}${Sel('Tipo','kind',{fisica:'Persona física',moral:'Persona moral'},c.kind)}
    ${F('Teléfono','phone',c.phone,'tel')}${F('WhatsApp (si es distinto)','whatsapp',c.whatsapp,'tel')}${F('Correo','email',c.email,'email')}${F('Representante legal','legalRep',c.legalRep)}
    ${F('Domicilio','address',c.address,'text')}${F('Fuente del contacto','source',c.source,'text','placeholder="Referido, Instagram, evento…"')}${F('Referido por','referredBy',c.referredBy)}${TA('Notas','notes',c.notes)}</div>
    <div id="dupbox" style="margin-top:12px"></div><p class="mut sm">Solo el nombre es obligatorio; el expediente se completa después.</p>`);
  let confirmed = false;
  onSubmit(f, async v => { if (!v.name.trim()) throw new Error('El nombre es requerido');
    const dups = id ? [] : RTM.findDups(v);
    if (dups.length && !confirmed) { $('#dupbox').innerHTML = `<div class="warn"><b>Posibles duplicados:</b><br>${dups.map(d=>`<a href="#cliente-${esc(d.id)}" data-act="close">${esc(d.name)}</a> — ${esc(d.why)}`).join('<br>')}<br>Si es la misma persona, abre su expediente. Si no, vuelve a presionar Guardar para crearlo de todos modos.</div>`; confirmed = true; $('#fsave').disabled=false; $('#fsave').textContent='Crear de todos modos'; return; }
    const nid = id || RTM.uid('c');
    await RTM.save('clients', nid, { name:v.name.trim(), kind:v.kind, phone:v.phone.trim(), whatsapp:v.whatsapp.trim(), email:v.email.trim().toLowerCase(), legalRep:v.legalRep, address:v.address, source:v.source, referredBy:v.referredBy, notes:v.notes, nextAction:c.nextAction||null }, v.name);
    if (!id) await RTM.logAct('sistema', 'Expediente creado', [{t:'client', id:nid}]);
    if (RTM._pickClient) { const cb = RTM._pickClient; RTM._pickClient = null; RTM.closeModal(); cb(nid); return; }
    done('Cliente guardado', 'cliente-'+nid); }); };
A.editSensitive = ({id}) => { if (S.role !== 'admin') return; const x = RTM.get('clientSensitive', id) || {};
  const f = form('Datos fiscales e identificación', `<div class="f">${F('RFC','rfc',x.rfc)}${F('CURP','curp',x.curp)}${F('Régimen fiscal','regime',x.regime)}${F('Domicilio fiscal','fiscalAddress',x.fiscalAddress)}${F('Tipo de identificación','idType',x.idType,'text','placeholder="INE, pasaporte…"')}${F('Número de identificación','idNumber',x.idNumber)}${F('Fecha de nacimiento / constitución','birth',x.birth,'date')}</div><p class="mut sm">Solo administradores pueden ver o modificar estos datos (regla del servidor).</p>`, RTM.clientName(id));
  onSubmit(f, async v => { await RTM.save('clientSensitive', id, {rfc:v.rfc.trim().toUpperCase(), curp:v.curp.trim().toUpperCase(), regime:v.regime, fiscalAddress:v.fiscalAddress, idType:v.idType, idNumber:v.idNumber, birth:date(v.birth,'Fecha')}, 'Datos fiscales'); done('Datos guardados'); }); };
A.nextAction = ({id}) => { const c = RTM.get('clients', id), n = c.nextAction || {};
  const f = form('Siguiente acción', `<div class="f">${F('Qué sigue *','text',n.text,'text','required autofocus class="full"')}${F('Fecha','due',n.due||RTM.today(),'date')}${F('Responsable','owner',n.owner||'Joseph')}</div>`, c.name);
  onSubmit(f, async v => { await RTM.patch('clients', id, {nextAction:{text:v.text, due:date(v.due,'Fecha'), owner:v.owner}}, 'Siguiente acción'); done('Guardado'); }); };
A.mergeClient = async ({id}) => { if (S.role !== 'admin') return; const c = RTM.get('clients', id); const dups = RTM.findDups(c).filter(x=>x.id!==id);
  const f = form('Fusionar expedientes', `<p>Se moverán operaciones, pagos, documentos, tareas y notas de <b>${esc(c.name)}</b> al expediente elegido. El expediente de origen queda archivado (no se borra).</p>${Sel('Conservar el expediente de','target',Object.fromEntries(dups.map(d=>[d.id,d.name+' · '+d.why])),dups[0]&&dups[0].id)}`, '', 'Fusionar');
  onSubmit(f, async v => { const to = v.target, D = RTM.D();
    for (const x of D.deals.filter(x => (x.buyers||[]).some(b=>b.clientId===id))) await RTM.patch('deals', x.id, {buyers:x.buyers.map(b=>b.clientId===id?{...b,clientId:to}:b), repId: x.repId===id?to:x.repId}, `Fusión ${id}→${to}`);
    for (const sc of RTM.list('schedules').filter(s => (s.items||[]).some(o=>o.clientId===id))) await RTM.patch('schedules', sc.id, {items:sc.items.map(o=>o.clientId===id?{...o,clientId:to}:o)}, 'Fusión de cliente');
    for (const p of D.pays.filter(p=>p.clientId===id)) await RTM.patch('payments', p.id, {clientId:to}, 'Fusión de cliente');
    for (const col of ['documents','tasks','activity']) for (const r of RTM.list(col).filter(r=>(r.links||[]).some(l=>l.id===id))) await RTM.patch(col, r.id, {links:r.links.map(l=>l.id===id?{...l,id:to}:l)});
    await RTM.patch('clients', id, {space:'archivo', mergedInto:to}, 'Expediente fusionado');
    done('Expedientes fusionados', 'cliente-'+to); }); };

/* ======================= ESQUEMA DE PAGOS ======================= */
const rowHTML = (kind, r={}) => {
  if (kind === 'anticipos') return `<div class="rrow f" style="margin-bottom:8px">${F('Concepto','label',r.label||'Anticipo')}${Sel('Tipo','type',{pct:'% del precio',monto:'Importe'},r.type||'pct')}${F('Valor (% o importe)','val',r.type==='monto'?(r.cents!=null?(r.cents/100).toFixed(2):''):(r.pct!=null?r.pct/10000:''),'text','inputmode="decimal"')}${F('Fecha','date',r.date,'date')}<button type="button" class="btn sm dan" data-act="delRow">Quitar</button></div>`;
  if (kind === 'extras') return `<div class="rrow f" style="margin-bottom:8px">${F('Concepto','label',r.label||'Pago extraordinario')}${M('Importe','cents',r.cents)}${F('Fecha','date',r.date,'date')}<button type="button" class="btn sm dan" data-act="delRow">Quitar</button></div>`;
  return `<div class="rrow f" style="margin-bottom:8px">${F('Concepto','label',r.label||'Muebles')}${M('Importe','cents',r.cents)}${F('Fecha','date',r.date,'date')}${Sel('Lo recibe','benef',K.benef,r.benef||'desarrollador')}<button type="button" class="btn sm dan" data-act="delRow">Quitar</button></div>`;
};
RTM.rowHTML = rowHTML;
RTM.schemeForm = (c, opt={}) => { c = Object.assign(RTM.blankCfg(), c||{}); const ap=c.apartado, en=c.enganche, me=c.mensualidades, sd=c.saldo;
  const pv = (o) => o.type==='monto' ? (o.cents!=null?(o.cents/100).toFixed(2):'') : (o.pct!=null?o.pct/10000:'');
  return `<div id="scheme">
  <fieldset><legend>Apartado</legend><div class="f">${M('Importe del apartado','ap_c',ap.cents)}${F('Fecha','ap_d',ap.date,'date')}${Sel('¿Cómo se aplica?','ap_m',{enganche:'Forma parte del enganche (se descuenta)',adicional:'Adicional al enganche (abona al precio)',fuera:'Fuera del precio (depósito)'},ap.mode)}</div></fieldset>
  <fieldset><legend>Enganche</legend><div class="f">${Sel('Tipo','en_t',{pct:'% del precio',monto:'Importe fijo'},en.type)}${F('Valor (% o importe)','en_v',pv(en),'text','inputmode="decimal"')}${F('Número de pagos','en_n',en.n||1,'number','min="1"')}${F('Fecha del primer pago','en_d',en.date,'date')}</div></fieldset>
  <fieldset><legend>Mensualidades</legend><div class="f">${Sel('Tipo','me_t',{pct:'% del precio (total a repartir)',monto:'Importe total a repartir'},me.type)}${F('Valor total (% o importe)','me_v',pv(me),'text','inputmode="decimal"')}${F('Número de mensualidades','me_n',me.n||0,'number','min="0"')}${F('Primera mensualidad','me_d',me.start,'date')}${Sel('Distribución','me_m',{iguales:'Iguales',manual:'Diferentes (capturar)'},me.mode)}
    <label class="fl full" id="me_man" ${me.mode==='manual'?'':'hidden'}>Mensualidades diferentes: una por línea “fecha; importe” (AAAA-MM-DD; 12345.67)<textarea name="me_list">${esc((me.manual||[]).map(r=>`${r.date}; ${(r.cents/100).toFixed(2)}`).join('\n'))}</textarea></label></div>
    <div class="sm mut" style="margin-top:6px">El porcentaje es el <b>total</b> que se reparte entre todas las mensualidades, no un porcentaje mensual.</div></fieldset>
  <fieldset><legend>Anticipos adicionales</legend><div data-rows="anticipos">${(c.anticipos||[]).map(r=>rowHTML('anticipos',r)).join('')}</div><button type="button" class="btn sm" data-act="addRow" data-k="anticipos">＋ Anticipo</button></fieldset>
  <fieldset><legend>Pagos extraordinarios</legend><div data-rows="extras">${(c.extras||[]).map(r=>rowHTML('extras',r)).join('')}</div><button type="button" class="btn sm" data-act="addRow" data-k="extras">＋ Pago extraordinario</button></fieldset>
  <fieldset><legend>Saldo</legend><div class="f">${F('Concepto','sd_l',sd.label)}${Sel('Se liquida con','sd_s',{propios:'Recursos propios',credito:'Crédito hipotecario'},sd.source)}${F('Fecha (si ya se conoce)','sd_d',sd.date,'date')}${Sel('Los pagos del precio los recibe','benef',K.benef,c.benef||'desarrollador')}</div><div class="sm mut" style="margin-top:6px">El saldo se calcula solo: precio − todo lo programado.</div></fieldset>
  <fieldset><legend>Conceptos fuera del precio (muebles, gastos de escritura…)</legend><div data-rows="adicionales">${(c.adicionales||[]).map(r=>rowHTML('adicionales',r)).join('')}</div><button type="button" class="btn sm" data-act="addRow" data-k="adicionales">＋ Concepto</button></fieldset></div>`; };
RTM.readScheme = root => { const g = n => (root.querySelector(`[name="${n}"]`)||{}).value || '';
  const val = (t, v, l) => t === 'pct' ? { type:'pct', pct: (() => { const p = RTM.parsePct(v); if (Number.isNaN(p)) throw new Error(l+': porcentaje no válido'); return p; })(), cents:null } : { type:'monto', cents: money(v, l), pct:null };
  const rows = k => [...root.querySelectorAll(`[data-rows="${k}"] .rrow`)].map(r => { const q = n => (r.querySelector(`[name="${n}"]`)||{}).value||''; return {r, q}; });
  const cfg = {
    apartado: { cents: money(g('ap_c'),'Apartado'), date: date(g('ap_d'),'Fecha de apartado'), mode: g('ap_m') },
    enganche: Object.assign(val(g('en_t'), g('en_v'), 'Enganche'), { n: Math.max(1, parseInt(g('en_n'))||1), date: date(g('en_d'),'Fecha de enganche') }),
    mensualidades: Object.assign(val(g('me_t'), g('me_v'), 'Mensualidades'), { n: Math.max(0, parseInt(g('me_n'))||0), start: date(g('me_d'),'Primera mensualidad'), mode: g('me_m'), manual: [] }),
    anticipos: rows('anticipos').map(({q}) => Object.assign(val(q('type'), q('val'), 'Anticipo'), {label:q('label'), date:date(q('date'),'Fecha de anticipo')})),
    extras: rows('extras').map(({q}) => ({label:q('label'), cents:money(q('cents'),'Pago extraordinario'), date:date(q('date'),'Fecha')})),
    saldo: { label: g('sd_l') || 'Saldo contra escrituración', source: g('sd_s'), date: date(g('sd_d'),'Fecha de saldo') },
    adicionales: rows('adicionales').map(({q}) => ({label:q('label'), cents:money(q('cents'),'Concepto adicional'), date:date(q('date'),'Fecha'), benef:q('benef')})),
    benef: g('benef') || 'desarrollador' };
  if (cfg.mensualidades.mode === 'manual') { cfg.mensualidades.manual = g('me_list').split('\n').map(l=>l.trim()).filter(Boolean).map(l => { const [d, a] = l.split(/[;\t]/).map(s=>s.trim()); return { date: date(d,'Mensualidad'), cents: money(a,'Mensualidad', true) }; }); cfg.mensualidades.n = cfg.mensualidades.manual.length; }
  return cfg; };
RTM.reconHTML = (r, cur) => {
  const groups = []; r.lines.forEach(l => { const g = groups[groups.length-1]; if (g && l.kind==='mensualidad' && g.kind==='mensualidad') { g.items.push(l); } else groups.push({kind:l.kind, items:[l]}); });
  const rows = groups.map(g => { if (g.kind==='mensualidad' && g.items.length > 2) { const tot = g.items.reduce((a,l)=>a+l.cents,0), a = g.items[0], z = g.items[g.items.length-1], same = g.items.every(l=>l.cents===a.cents);
      return `<tr><td>${g.items.length} mensualidades ${same?`de ${esc(fmtM(a.cents,cur))}`:'(importes diferentes)'}</td><td class="num">${fmtD(a.due)} – ${fmtD(z.due)}</td><td class="n num">${esc(fmtM(tot,cur))}</td><td>${l2(a)}</td></tr>`; }
    return g.items.map(l => `<tr><td>${esc(l.concept)}${l.inPrice?'':' '+pill('fuera de precio')}${l.source==='credito'?' '+pill('crédito','b'):''}</td><td class="num">${l.due?fmtD(l.due):'<span class="mut">por definir</span>'}</td><td class="n num">${esc(fmtM(l.cents,cur))}</td><td>${l2(l)}</td></tr>`).join(''); });
  function l2(l){ return esc(K.benef[l.benef]||''); }
  return `<table class="rec"><thead><tr><th>Concepto</th><th>Vence</th><th class="n">Importe</th><th>Recibe</th></tr></thead><tbody>${rows.join('')}
    <tr class="tot"><td>Total programado dentro del precio${r.retained?' (nuevo)':''}</td><td></td><td class="n num">${esc(fmtM(r.inPrice,cur))}</td><td></td></tr>
    ${r.retained?`<tr><td>Ya programado en versiones anteriores (se conserva)</td><td></td><td class="n num">${esc(fmtM(r.retained,cur))}</td><td></td></tr>`:''}
    <tr><td><b>Precio de la unidad</b></td><td></td><td class="n num"><b>${esc(fmtM(r.price,cur))}</b></td><td></td></tr>
    <tr><td>Diferencia sin programar</td><td></td><td class="n num ${r.diff?'r':'gr'}"><b>${esc(fmtM(r.diff,cur))}</b></td><td></td></tr>
    ${r.outside?`<tr><td>Conceptos fuera del precio</td><td></td><td class="n num">${esc(fmtM(r.outside,cur))}</td><td></td></tr>`:''}</tbody></table>
    ${r.warnings.length?`<div class="warn" style="margin-top:10px">${r.warnings.map(esc).join('<br>')}</div>`:''}${r.ok?'<div class="okb" style="margin-top:10px">Conciliado: precio = conceptos programados.</div>':`<div class="err" style="margin-top:10px">No cuadra: corrige antes de guardar.</div>`}`; };
A.editScheme = ({project, scheme}) => { if (!need('all')) return; const p = RTM.get('projects', project), s = (p.schemes||[]).find(x=>x.id===scheme) || {name:'', cfg:RTM.blankCfg()};
  const f = form(scheme?'Editar esquema':'Nuevo esquema de financiamiento', `<div class="f">${F('Nombre del esquema *','name',s.name,'text','required placeholder="Ej. 10% enganche + 5% en 40 meses"')}${M('Precio de ejemplo para la vista previa','demo',240000000)}</div>${RTM.schemeForm(s.cfg)}<h3 style="margin:16px 0 8px">Vista previa con el precio de ejemplo</h3><div id="recon"></div>`, p.name, 'Guardar', true);
  const upd = () => { try { const c = RTM.readScheme(f); const pr = RTM.parseM(f.querySelector('[name=demo]').value)||0; $('#recon').innerHTML = RTM.reconHTML(RTM.buildSchedule(c, pr), 'MXN'); } catch (e) { $('#recon').innerHTML = `<div class="err">${esc(e.message)}</div>`; } };
  f.addEventListener('input', upd); f.addEventListener('change', upd); RTM._schemeUpd = upd; upd();
  onSubmit(f, async v => { if (!v.name.trim()) throw new Error('Nombre requerido'); const cfg = RTM.readScheme(f); const ns = {id:s.id||RTM.uid('s'), name:v.name.trim(), cfg};
    await RTM.patch('projects', project, {schemes:(p.schemes||[]).filter(x=>x.id!==ns.id).concat([ns])}, 'Esquema '+ns.name); done('Esquema guardado'); }); };

/* ======================= OPERACIONES ======================= */
const genItems = (deal, cfg, price, v, retained=0) => {
  const r = RTM.buildSchedule(cfg, price, retained), out = [];
  const buyers = deal.buyers || [];
  r.lines.forEach(l => {
    const base = { kind:l.kind, concept:l.concept, due:l.due||'', benef:l.benef, inPrice:l.inPrice, source:l.source||'', v };
    if (buyers.length > 1 && deal.payMode === 'separado') { const parts = RTM.splitBy(l.cents, buyers.map(b=>b.pct)); buyers.forEach((b,i) => { if (parts[i] > 0) out.push(Object.assign({id:RTM.uid('o'), clientId:b.clientId, cents:parts[i]}, base)); }); }
    else out.push(Object.assign({id:RTM.uid('o'), clientId: deal.payMode==='representante' && deal.repId ? deal.repId : (buyers[0]||{}).clientId, cents:l.cents}, base));
  });
  return { items:out, r };
};
RTM.genItems = genItems;
const unitBusy = async unitId => { const snap = await S.db.collection('deals').where('unitId','==',unitId).get(); return snap.docs.map(d=>Object.assign({id:d.id},d.data())).filter(x => ['apartado','vendido'].includes(x.stage)); };
A.newDeal = ({project, unit, client}) => { if (!need('all')) return; const D = RTM.D(); if (!D.projects.length) return RTM.toast('Primero registra un proyecto');
  const st = { project: project || (unit && RTM.get('units',unit).projectId) || D.projects[0].id, units: unit ? [unit] : [], buyers: client ? [{clientId:client, pct:10000}] : [] };
  const draw = () => {
    const p = RTM.get('projects', st.project), us = D.units.filter(u => u.projectId === st.project).sort((a,b)=>a.code.localeCompare(b.code,'es',{numeric:true}));
    const sch = p.schemes || [];
    const f = form('Nueva operación', `
    <fieldset><legend>1 · Proyecto y unidad(es)</legend><div class="f">${Sel('Proyecto','project',Object.fromEntries(D.projects.map(x=>[x.id,x.name])),st.project,'data-act="dealProj"')}</div>
      <div class="f" style="margin-top:10px">${us.map(u => { const i = D.unitInfo.get(u.id), busy = ['apartada','vendida'].includes(i.com) || u.status==='no_disponible'; return `<label class="ck" style="${busy?'opacity:.5':''}"><input type="checkbox" name="unit_${esc(u.id)}" ${st.units.includes(u.id)?'checked':''} ${busy?'disabled':''}> ${esc(u.code)} <span class="sm mut">${busy?esc(i.com):esc(fmtM(u.negotiatedCents??u.listCents,u.currency,{noDec:true}))}</span></label>`; }).join('') || '<span class="mut">Este proyecto no tiene unidades.</span>'}</div>
      <div class="sm mut" style="margin-top:6px">Si eliges varias unidades se registra un paquete: una operación por departamento, con su propio precio y calendario.</div></fieldset>
    <fieldset><legend>2 · Compradores</legend><div id="buyers">${st.buyers.map((b,i) => `<div class="row" style="margin-bottom:8px"><b style="flex:1">${esc(RTM.clientName(b.clientId))}</b><label class="fl" style="width:110px">% participación<input name="pct_${i}" inputmode="decimal" value="${b.pct/100}"></label><button type="button" class="btn sm dan" data-act="delBuyer" data-i="${i}">Quitar</button></div>`).join('') || '<div class="mut">Agrega al menos un comprador.</div>'}</div>
      <div class="row">${Sel('Agregar cliente existente','addb',{'':'Elegir…',...Object.fromEntries(D.clients.filter(c=>!st.buyers.some(b=>b.clientId===c.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[c.id,c.name]))},'','data-act="addBuyer"')}<button type="button" class="btn sm" data-act="newBuyer">＋ Cliente nuevo</button></div>
      ${st.buyers.length>1?`<div class="f" style="margin-top:10px">${Sel('Forma de pago de los copropietarios','payMode',{separado:'Cada uno paga su parte por separado',representante:'Paga un representante'},st.payMode||'separado')}${Sel('Representante','repId',Object.fromEntries(st.buyers.map(b=>[b.clientId,RTM.clientName(b.clientId)])),st.repId||st.buyers[0].clientId)}</div>`:''}</fieldset>
    <fieldset><legend>3 · Venta</legend><div class="f">${Sel('Etapa','stage',{apartado:'Apartado',vendido:'Vendido (contrato firmado)',negociacion:'En negociación (sin calendario activo)'},st.stage||'apartado')}${F('Fecha de apartado / operación','date',st.date||RTM.today(),'date')}${F('Vence el apartado','holdExpires',st.holdExpires||RTM.addDays(RTM.today(),15),'date')}${F('Fecha de venta (firma)','soldDate',st.soldDate||'','date')}${Sel('Moneda','currency',{MXN:'MXN',USD:'USD'},st.currency||(st.units[0]&&RTM.get('units',st.units[0]).currency)||'MXN')}${F('Responsable comercial','salesperson',st.salesperson||'Joseph Attia')}${TA('Notas','notes',st.notes||'')}</div>
      <div id="prices" style="margin-top:12px">${st.units.map(id => { const u = RTM.get('units', id); return `<div class="f" style="margin-bottom:8px;align-items:end"><b style="align-self:center">${esc(u.code)}</b>${M('Precio de lista','list_'+id, st['list_'+id] ?? u.listCents)}${M('Descuento','disc_'+id, st['disc_'+id] ?? null)}${M('Precio final *','price_'+id, st['price_'+id] ?? (u.negotiatedCents ?? u.listCents), 'required')}</div>`; }).join('')}</div></fieldset>
    <fieldset><legend>4 · Esquema de pagos</legend>${sch.length?`<div class="row" style="margin-bottom:10px">${Sel('Partir de un esquema del proyecto','tpl',{'':'—',...Object.fromEntries(sch.map(s=>[s.id,s.name]))},st.tpl||'','data-act="dealTpl"')}</div>`:''}${RTM.schemeForm(st.cfg)}</fieldset>
    <fieldset><legend>5 · Conciliación antes de guardar</legend><div id="recon"></div></fieldset>
    <fieldset><legend>6 · Comisión / ingreso RTM (opcional)</legend><div class="f">${Sel('Modelo','com_m',{'':'Registrar después',...K.comModel},st.com_m||'')}${F('% de comisión (si es porcentual)','com_p',st.com_p||'','text','inputmode="decimal"')}${M('Importe (fijo, margen u otro)','com_c',st.com_c??null)}${F('Quién paga a RTM','com_payer',st.com_payer||p.developer||'Desarrollador')}${F('Evento que genera el derecho a cobrar','com_trig',st.com_trig||'Firma de contrato de compraventa')}${F('Fecha estimada de cobro','com_due',st.com_due||'','date')}</div><div class="sm mut" style="margin-top:6px">La utilidad no se calcula como precio de venta menos precio negociado: captura el acuerdo real.</div></fieldset>`, '', 'Guardar operación', true);
    const keep = () => { const v = fd(f); Object.keys(v).forEach(k => { if (/^(price_|list_|disc_|com_c$)/.test(k)) { const c = RTM.parseM(v[k]); v[k] = Number.isNaN(c) ? null : c; } }); Object.assign(st, v); st.units = us.filter(u => v['unit_'+u.id]).map(u=>u.id); st.buyers = st.buyers.map((b,i) => ({...b, pct: Math.round((parseFloat(v['pct_'+i])||0)*100)})); try { st.cfg = RTM.readScheme(f); } catch {} };
    RTM._dealKeep = keep;
    RTM._dealState = st;
    const upd = () => { const box = $('#recon'); try { keep(); const cfg = RTM.readScheme(f); if (!st.units.length) { box.innerHTML = '<div class="mut">Elige al menos una unidad.</div>'; return; }
        box.innerHTML = st.units.map(id => { const pr = st['price_'+id] || 0; return `<h3 style="margin:8px 0">${esc(RTM.unitLabel(id))}</h3>` + RTM.reconHTML(RTM.buildSchedule(cfg, pr), st.currency||'MXN'); }).join('') + (st.buyers.length && st.buyers.reduce((a,b)=>a+b.pct,0) !== 10000 ? '<div class="err" style="margin-top:10px">Los porcentajes de los compradores deben sumar 100%.</div>' : '');
      } catch (e) { box.innerHTML = `<div class="err">${esc(e.message)}</div>`; } };
    f.addEventListener('input', upd); f.addEventListener('change', e => { if (e.target.name && e.target.name.startsWith('unit_')) { keep(); draw(); } else upd(); }); RTM._schemeUpd = upd; upd();
    onSubmit(f, async v => { keep(); const cfg = RTM.readScheme(f);
      if (!st.units.length) throw new Error('Elige al menos una unidad'); if (!st.buyers.length) throw new Error('Agrega al menos un comprador');
      if (st.buyers.reduce((a,b)=>a+b.pct,0) !== 10000) throw new Error('Los porcentajes de los compradores deben sumar 100%');
      const stage = v.stage, pkg = st.units.length > 1 ? RTM.uid('k') : '';
      const checks = st.units.map(id => ({id, price: money(v['price_'+id], 'Precio final de '+RTM.unitLabel(id), true), list: money(v['list_'+id],'Precio de lista'), disc: money(v['disc_'+id],'Descuento')}));
      for (const c of checks) { const r = RTM.buildSchedule(cfg, c.price); if (!r.ok) throw new Error(`${RTM.unitLabel(c.id)}: el calendario no cuadra con el precio`); }
      if (stage !== 'negociacion') for (const c of checks) { const busy = await unitBusy(c.id); if (busy.length) throw new Error(`${RTM.unitLabel(c.id)} ya tiene una operación activa. No se puede vender dos veces.`); }
      let first = null;
      for (const c of checks) { const id = RTM.uid('d'); first = first || id;
        const deal = { projectId:st.project, unitId:c.id, packageId:pkg, stage, date:date(v.date,'Fecha',true), holdExpires: stage==='apartado'?date(v.holdExpires,'Vencimiento del apartado'):'', soldDate: date(v.soldDate,'Fecha de venta') || (stage==='vendido'?v.date:''), currency:v.currency, listCents:c.list, discountCents:c.disc, priceCents:c.price, buyers:st.buyers, payMode: st.buyers.length>1 ? (v.payMode||'separado') : 'unico', repId: v.repId||'', salesperson:v.salesperson, notes:v.notes, closing:{fund:cfg.saldo.source, creditStatus: cfg.saldo.source==='credito'?'por_solicitar':'na'},
          versions:[{v:1, at:RTM.nowISO(), by:S.me, effective:v.date, reason:'Condiciones originales', cfg, priceCents:c.price}] };
        $('#fsave').textContent = `Guardando ${RTM.unitLabel(c.id)}…`;
        await RTM.save('deals', id, deal, `Operación ${RTM.unitLabel(c.id)}`);
        if (stage !== 'negociacion') { const g = genItems(deal, cfg, c.price, 1); await RTM.save('schedules', id, {items:g.items}, 'Calendario v1'); }
        if (v.com_m) { const pct = RTM.parsePct(v.com_p); const cents = v.com_m==='porcentaje' && pct ? RTM.pctOf(c.price, pct) : money(v.com_c,'Comisión');
          await RTM.save('commissions', RTM.uid('m'), {dealId:id, projectId:st.project, model:v.com_m, pct: v.com_m==='porcentaje'?pct:null, baseCents:c.price, cents:cents||0, currency:v.currency, payer:v.com_payer, trigger:v.com_trig, due:date(v.com_due,'Fecha de cobro'), accrued:false, receipts:[]}, 'Comisión'); }
        await RTM.logAct('sistema', `Operación registrada (${RTM.K.dealStage[stage]}) · ${RTM.unitLabel(c.id)} · ${fmtM(c.price, v.currency)}`, [{t:'deal', id}, ...st.buyers.map(b=>({t:'client', id:b.clientId}))]);
      }
      done(st.units.length>1 ? `${st.units.length} operaciones registradas (paquete)` : 'Operación registrada', 'operacion-'+first);
    });
  };
  RTM._dealDraw = draw; draw();
};
A.dealProj = (d, el) => { const st = RTM._dealState; RTM._dealKeep(); st.project = el.value; st.units = []; st.tpl = ''; RTM._dealDraw(); };
A.dealTpl = (d, el) => { const st = RTM._dealState; const p = RTM.get('projects', st.project); const s = (p.schemes||[]).find(x=>x.id===el.value); RTM._dealKeep(); st.tpl = el.value; if (s) st.cfg = JSON.parse(JSON.stringify(s.cfg)); RTM._dealDraw(); };
A.addBuyer = (d, el) => { if (!el.value) return; const st = RTM._dealState; RTM._dealKeep(); st.buyers.push({clientId:el.value, pct:0}); if (st.buyers.length === 1) st.buyers[0].pct = 10000; else { const e = RTM.splitEven(10000, st.buyers.length); st.buyers.forEach((b,i)=>b.pct=e[i]); } RTM._dealDraw(); };
A.delBuyer = ({i}) => { const st = RTM._dealState; RTM._dealKeep(); st.buyers.splice(+i,1); if (st.buyers.length===1) st.buyers[0].pct=10000; RTM._dealDraw(); };
A.newBuyer = () => { const st = RTM._dealState; RTM._dealKeep(); const back = RTM._dealDraw; RTM._pickClient = id => { st.buyers.push({clientId:id, pct: st.buyers.length?0:10000}); if (st.buyers.length>1) { const e = RTM.splitEven(10000, st.buyers.length); st.buyers.forEach((b,i)=>b.pct=e[i]); } setTimeout(back, 50); }; A.editClient({}); };
A.addRow = ({k}) => { const box = document.querySelector(`[data-rows="${k}"]`); box.insertAdjacentHTML('beforeend', rowHTML(k)); RTM._schemeUpd && RTM._schemeUpd(); };
A.delRow = (d, el) => { el.closest('.rrow').remove(); RTM._schemeUpd && RTM._schemeUpd(); };

A.editDeal = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id);
  const f = form('Editar datos de la operación', `<div class="f">${F('Fecha de apartado / operación','date',x.date,'date')}${F('Vence el apartado','holdExpires',x.holdExpires,'date')}${F('Fecha de venta (firma)','soldDate',x.soldDate,'date')}${F('Responsable comercial','salesperson',x.salesperson)}${TA('Notas','notes',x.notes)}</div>
  <p class="mut sm">El precio, los compradores y el calendario se modifican con <b>Renegociar</b>, para conservar el historial.</p>
  ${(x.buyers||[]).length>1?`<fieldset><legend>Participación de copropietarios</legend>${x.buyers.map((b,i)=>`<label class="fl">${esc(RTM.clientName(b.clientId))} (%)<input name="pct_${i}" inputmode="decimal" value="${b.pct/100}"></label>`).join('')}<div class="sm mut">Cambiar porcentajes no modifica obligaciones ya generadas; renegocia para regenerarlas.</div></fieldset>`:''}`, RTM.dealLabel(x));
  onSubmit(f, async v => { const patch = {date:date(v.date,'Fecha',true), holdExpires:date(v.holdExpires,'Vencimiento'), soldDate:date(v.soldDate,'Fecha de venta'), salesperson:v.salesperson, notes:v.notes};
    if ((x.buyers||[]).length>1) { const b = x.buyers.map((b,i)=>({...b, pct:Math.round((parseFloat(v['pct_'+i])||0)*100)})); if (b.reduce((a,c)=>a+c.pct,0)!==10000) throw new Error('Los porcentajes deben sumar 100%'); patch.buyers = b; }
    await RTM.patch('deals', id, patch, 'Datos de operación'); done('Operación actualizada'); }); };
A.dealStage = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id);
  const f = form('Cambiar etapa', `<div class="f">${Sel('Nueva etapa','stage',K.dealStage,x.stage)}${F('Fecha','d',RTM.today(),'date')}${TA('Motivo / comentario','reason','')}</div><p class="mut sm">Al cancelar, las obligaciones sin pagos verificados se cancelan; las pagadas se conservan para conciliar devoluciones. Pasar de negociación a apartado o vendido genera el calendario.</p>`, RTM.dealLabel(x));
  onSubmit(f, async v => { const to = v.stage; if (to === x.stage) return done('Sin cambios');
    if (['apartado','vendido'].includes(to) && !['apartado','vendido'].includes(x.stage)) { const busy = (await unitBusy(x.unitId)).filter(y=>y.id!==id); if (busy.length) throw new Error('La unidad ya tiene otra operación activa'); }
    const patch = {stage:to}; if (to==='vendido' && !x.soldDate) patch.soldDate = date(v.d,'Fecha',true); if (to==='cancelado') { patch.cancelledAt = v.d; patch.cancelReason = v.reason; }
    await RTM.patch('deals', id, patch, `Etapa ${x.stage} → ${to}`);
    const sc = RTM.get('schedules', id), D = RTM.D();
    if (to === 'cancelado' && sc) await RTM.patch('schedules', id, {items: sc.items.map(o => o.cancelled || (D.oInfo.get(o.id)||{}).paid > 0 ? o : {...o, cancelled:true, cancelReason:'Operación cancelada', cancelledAt:v.d})}, 'Cancelación');
    if (['apartado','vendido'].includes(to) && !sc) { const ver = (x.versions||[]).slice(-1)[0]; const g = genItems(x, ver.cfg, x.priceCents, ver.v); await RTM.save('schedules', id, {items:g.items}, 'Calendario v'+ver.v); }
    await RTM.logAct('sistema', `Etapa: ${K.dealStage[x.stage]} → ${K.dealStage[to]}${v.reason?' · '+v.reason:''}`, [{t:'deal', id}]);
    done('Etapa actualizada'); }); };
A.renegotiate = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id), sc = RTM.get('schedules', id) || {items:[]}, D = RTM.D(), last = (x.versions||[]).slice(-1)[0];
  const st = { eff: RTM.today(), price: x.priceCents };
  const calc = (eff) => { const keep = [], drop = [], trim = [];
    sc.items.forEach(o => { if (o.cancelled) return; const i = D.oInfo.get(o.id); if (o.inPrice === false) { keep.push(o); return; }
      if (i.bal <= 0 || (o.due && o.due < eff)) keep.push(o); else if (i.paid > 0) trim.push(o); else drop.push(o); });
    const retained = [...keep, ...trim].filter(o=>o.inPrice!==false).reduce((a,o) => a + (trim.includes(o) ? D.oInfo.get(o.id).paid : o.cents), 0);
    const pendingRep = [...drop, ...trim].filter(o => D.oInfo.get(o.id).rep > 0);
    return {keep, drop, trim, retained, pendingRep}; };
  const f = form('Renegociar calendario', `<div class="okb" style="background:var(--paper2);color:var(--ink)">Se crea la <b>versión ${(last?last.v:0)+1}</b>. Los pagos verificados y las obligaciones anteriores a la fecha de aplicación se conservan; las posteriores sin pagos se sustituyen (quedan en el historial) y las parcialmente pagadas se cierran por lo pagado.</div>
    <div class="f" style="margin-top:12px">${F('Aplica a partir de *','eff',st.eff,'date','required')}${M('Precio final (si cambia)','price',x.priceCents)}${TA('Motivo de la renegociación *','reason','')}</div><div id="rinfo" style="margin:10px 0"></div>${RTM.schemeForm(Object.assign(RTM.blankCfg(), {saldo:(last&&last.cfg.saldo)||RTM.blankCfg().saldo, benef:(last&&last.cfg.benef)||'desarrollador', apartado:{cents:null,date:'',mode:'adicional'}, enganche:{type:'monto',cents:null,n:1,date:''}}))}<h3 style="margin:14px 0 8px">Conciliación</h3><div id="recon"></div>`, RTM.dealLabel(x), 'Guardar nueva versión', true);
  const upd = () => { try { const eff = f.querySelector('[name=eff]').value || RTM.today(); const pr = money(f.querySelector('[name=price]').value,'Precio') ?? x.priceCents; const c = calc(eff);
      $('#rinfo').innerHTML = `<div class="sm">Se conservan <b>${c.keep.length}</b> obligación(es) · se cierran por lo pagado <b>${c.trim.length}</b> · se sustituyen <b>${c.drop.length}</b>.</div>${c.pendingRep.length?`<div class="warn" style="margin-top:6px">Hay pagos por verificar aplicados a obligaciones que se sustituirán. Al verificarlos, reaplícalos al nuevo calendario.</div>`:''}`;
      $('#recon').innerHTML = RTM.reconHTML(RTM.buildSchedule(RTM.readScheme(f), pr, c.retained), x.currency); } catch (e) { $('#recon').innerHTML = `<div class="err">${esc(e.message)}</div>`; } };
  f.addEventListener('input', upd); f.addEventListener('change', upd); RTM._schemeUpd = upd; upd();
  onSubmit(f, async v => { if (!v.reason.trim()) throw new Error('Indica el motivo'); const eff = date(v.eff,'Fecha de aplicación',true); const pr = money(v.price,'Precio') ?? x.priceCents; const cfg = RTM.readScheme(f); const c = calc(eff);
    const r = RTM.buildSchedule(cfg, pr, c.retained); if (!r.ok) throw new Error('El nuevo calendario no cuadra con el precio');
    const nv = (last?last.v:0) + 1; const g = genItems(x, cfg, pr, nv, c.retained);
    const items = sc.items.map(o => c.drop.includes(o) ? {...o, cancelled:true, cancelledByV:nv, cancelReason:v.reason, cancelledAt:eff} : c.trim.includes(o) ? {...o, origCents:o.cents, cents:D.oInfo.get(o.id).paid, concept:o.concept+' (cerrada por renegociación)', closedByV:nv} : o).concat(g.items);
    await RTM.save('schedules', id, {items}, `Calendario v${nv}`);
    await RTM.patch('deals', id, {priceCents:pr, versions:(x.versions||[]).concat([{v:nv, at:RTM.nowISO(), by:S.me, effective:eff, reason:v.reason, cfg, priceCents:pr, prevPriceCents:x.priceCents}])}, `Renegociación v${nv}: ${v.reason}`);
    await RTM.logAct('sistema', `Renegociación v${nv} (aplica desde ${eff}): ${v.reason}`, [{t:'deal', id}]);
    done('Nueva versión del calendario guardada'); }); };
A.editClosing = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id), c = x.closing || {};
  const f = form('Escrituración y entrega', `<div class="f">${F('Notaría','notary',c.notary)}${F('Contacto de la notaría','notaryContact',c.notaryContact)}${Sel('El saldo se paga con','fund',{propios:'Recursos propios',credito:'Crédito hipotecario'},c.fund||'propios')}${F('Banco / institución de crédito','creditBank',c.creditBank)}${Sel('Estado del crédito','creditStatus',K.credit,c.creditStatus||'na')}
    ${F('Firma de escritura · prevista','deedP',c.deed&&c.deed.planned,'date')}${F('Firma de escritura · real','deedA',c.deed&&c.deed.actual,'date')}${F('Entrega física · prevista','delP',c.delivery&&c.delivery.planned,'date')}${F('Entrega física · real','delA',c.delivery&&c.delivery.actual,'date')}
    ${TA('Agregar incidencia o pendiente posterior (una por línea)','issues','')}</div><p class="mut sm">El acta de entrega se sube en Documentos con la categoría “Acta de entrega”.</p>`, RTM.dealLabel(x));
  onSubmit(f, async v => { const issues = (c.issues||[]).concat(v.issues.split('\n').map(s=>s.trim()).filter(Boolean).map(text => ({text, done:false, at:RTM.today()})));
    await RTM.patch('deals', id, {closing:{...c, notary:v.notary, notaryContact:v.notaryContact, fund:v.fund, creditBank:v.creditBank, creditStatus:v.creditStatus, deed:{planned:date(v.deedP,'Fecha'), actual:date(v.deedA,'Fecha')}, delivery:{planned:date(v.delP,'Fecha'), actual:date(v.delA,'Fecha')}, issues}}, 'Escrituración y entrega');
    done('Seguimiento actualizado'); }); };
A.toggleIssue = async ({id, n}) => { const x = RTM.get('deals', id), c = x.closing || {}; const issues = (c.issues||[]).map((s,i)=> i===+n ? {...s, done:!s.done} : s); await RTM.patch('deals', id, {closing:{...c, issues}}, 'Incidencia'); };
/* ======================= MUEBLES ======================= */
/* Detalle de cobro de muebles: quién pagó, cuánto y cuánto le falta */
A.furnDetail = ({pid, f}) => { const D = RTM.D();
  const deals = D.deals.filter(x => x.projectId === pid && x.stage !== 'cancelado' && RTM.inEtapa('pe'+pid, x.unitId) && RTM.furn(x).want === 'si');
  let L = deals.map(x => ({ x, m:RTM.furn(x), cli:(x.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(', ') || '—', u:RTM.unitLabel(x.unitId) }));
  if (f === 'cobrado') L = L.filter(o => o.m.paid > 0); if (f === 'falta') L = L.filter(o => o.m.bal > 0);
  L.sort((a,b) => f === 'falta' ? b.m.bal - a.m.bal : (b.m.paid - a.m.paid) || a.u.localeCompare(b.u,'es',{numeric:true}));
  const cur = (deals[0]||{}).currency || 'MXN'; const sP = L.reduce((a,o)=>a+o.m.paid,0), sF = L.reduce((a,o)=>a+o.m.bal,0), sT = L.reduce((a,o)=>a+o.m.total,0);
  const tit = { cobrado:'Muebles · quién ya pagó', falta:'Muebles · quién debe', todos:'Muebles · todos los deptos' }[f] || 'Muebles';
  const $m = c => esc(fmtM(c,cur).replace(/\.00(?=\D|$)/,'').replace(/\s?MXN$/,''));
  const fila = o => `<div class="card lk" data-act="furnGo" data-id="${esc(o.x.id)}" role="button" tabindex="0" style="cursor:pointer;padding:12px 14px;margin-bottom:8px">
      <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><b>${esc(o.cli)}</b><span class="sm mut" style="white-space:nowrap">Depto ${esc(o.u)}</span></div>
      <div class="row sm" style="justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap"><span>Pagado <b class="num" style="color:#2E6B47">${$m(o.m.paid)}</b></span><span>${o.m.bal?`Falta <b class="num">${$m(o.m.bal)}</b>`:pill('Liquidado','g')}</span><span class="mut">de ${$m(o.m.total)}</span></div></div>`;
  const resumen = L.length ? `<div class="card" style="padding:12px 14px;margin-bottom:12px;background:var(--bg2,#F6F1E7)"><div class="row sm" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span>Total <b class="num">${$m(sT)}</b></span><span>Pagado <b class="num" style="color:#2E6B47">${$m(sP)}</b></span><span>Falta <b class="num">${$m(sF)}</b></span></div></div>` : '';
  RTM.modal(RTM.mhead(tit, `${L.length} depto${L.length===1?'':'s'}`) + `<div class="mb">${L.length ? resumen + L.map(fila).join('') : RTM.empty(f==='cobrado'?'Nadie ha pagado muebles todavía':'No hay deptos aquí')}<p class="sm mut" style="margin-top:10px">Toca un cliente para ver sus pagos de muebles o registrar uno nuevo.</p></div>`);
};
A.furnGo = ({id}) => { RTM.tabState['d'+id] = 'mue'; RTM.closeModal(); RTM.go('operacion-'+id); };
A.editFurn = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id), f = x.furniture || {};
  const fm = form('Muebles', `<div class="f">${Sel('¿Quiere muebles?','want',{'':'Por definir', si:'Sí', no:'No'}, f.want||'')}${M('Total de muebles','total',f.totalCents)}
    ${F('Diseñadoras (empresa)','designer',f.designer||'')}${TA('Notas','notes',f.notes||'')}</div><p class="mut sm">Los muebles se cobran aparte del precio del depto. Los pagos se registran en la pestaña Muebles de la operación.</p>`, RTM.dealLabel(x));
  onSubmit(fm, async v => { const total = money(v.total, 'Total de muebles');
    await RTM.patch('deals', id, {furniture:{...f, want:v.want, totalCents: total ?? f.totalCents ?? null, designer:v.designer.trim(), notes:v.notes, payments:f.payments||[]}}, 'Muebles');
    done('Muebles guardados'); }); };
A.furnPay = ({id}) => { if (!need('all')) return; const x = RTM.get('deals', id), f = x.furniture || {}, m = RTM.furn(x);
  const fm = form('Pago de muebles', `<div class="f">${F('Fecha *','date',RTM.today(),'date','required')}${M('Importe *','amount',m.bal||null,'required')}${Sel('Método','method',K.method,'transferencia')}${F('Referencia','reference','')}${TA('Notas','notes','')}</div>`, `${RTM.dealLabel(x)} · falta ${fmtM(m.bal, m.cur)}`);
  onSubmit(fm, async v => { const cents = money(v.amount, 'Importe', true); if (cents <= 0) throw new Error('Importe: debe ser mayor a cero');
    const pay = {id:RTM.uid('fp'), date:date(v.date,'Fecha',true), cents, method:v.method, reference:v.reference.trim(), notes:v.notes, at:RTM.nowISO(), by:S.me};
    await RTM.patch('deals', id, {furniture:{...f, want:f.want||'si', payments:(f.payments||[]).concat([pay])}}, `Pago de muebles ${fmtM(cents, m.cur)}`);
    done('Pago de muebles registrado'); }); };
A.delFurnPay = ({id, pid}) => { if (!need('all')) return; const x = RTM.get('deals', id), f = x.furniture || {}, p = (f.payments||[]).find(q => q.id === pid); if (!p) return;
  const fm = form('Quitar pago de muebles', `<p>¿Quitar el pago de <b>${esc(fmtM(p.cents, x.currency))}</b> del ${esc(fmtD(p.date))}? Queda registrado en el historial.</p>`, RTM.dealLabel(x), 'Sí, quitar');
  onSubmit(fm, async () => { await RTM.patch('deals', id, {furniture:{...f, payments:(f.payments||[]).filter(q => q.id !== pid)}}, `Pago de muebles quitado ${fmtM(p.cents, x.currency)}`); done('Pago quitado'); }); };
A.toggleCancelled = ({id}) => { RTM.tabState['dx'+id] = !RTM.tabState['dx'+id]; RTM.render(); };

/* ======================= PAGOS ======================= */
A.newPayment = ({client, deal}) => A.editPayment({client, deal});
A.editPayment = ({id, client, deal}) => { if (!need('payment')) return; const D = RTM.D(); const p = (id && RTM.get('payments', id)) || {};
  if (id && D.payInfo.get(id).st !== 'reportado') return RTM.toast('Un pago verificado no se edita: usa Revertir.');
  const st = { client: p.clientId || client || (deal && RTM.get('deals',deal).buyers[0].clientId) || '', deal: p.dealId || deal || '' };
  const draw = () => {
    const cDeals = st.client ? (D.dealsByClient.get(st.client)||[]).filter(x=>x.stage!=='cancelado') : [];
    const cur = st.currency || p.currency || (cDeals[0] && cDeals[0].currency) || 'MXN';
    const obls = st.client ? D.obls.filter(o => !o.cancelled && o.currency === cur && (o.clientId === st.client || (st.deal && o.dealId === st.deal)) && (!st.deal || o.dealId === st.deal) && (D.oInfo.get(o.id).bal > 0 || (p.apps||[]).some(a=>a.obligationId===o.id))).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1) : [];
    const appOf = oid => { const a = (st.apps||p.apps||[]).find(a=>a.obligationId===oid); return a ? a.cents : null; };
    const f = form(id ? 'Editar pago reportado' : 'Registrar pago', `<div class="f">
      ${Sel('Cliente *','client',{'':'Elegir…',...Object.fromEntries(D.clients.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[c.id,c.name]))},st.client,'data-act="payRedraw" required')}
      ${Sel('Operación','deal',{'':'Todas sus operaciones',...Object.fromEntries(cDeals.map(x=>[x.id,RTM.unitLabel(x.unitId)]))},st.deal,'data-act="payRedraw"')}
      ${F('Fecha del pago *','date',st.date||p.date||RTM.today(),'date','required')}${M('Importe *','amount',st.amount??p.cents,'required')}${Sel('Moneda','currency',{MXN:'MXN',USD:'USD'},cur,'data-act="payRedraw"')}${Sel('Método','method',K.method,st.method||p.method||'transferencia')}
      ${F('Quién pagó','payerName',st.payerName??p.payerName??(st.client?RTM.clientName(st.client):''))}${Sel('Quién recibió *','receiver',K.benef,st.receiver||p.receiver||'desarrollador')}${F('Nombre de quien recibió','receiverName',st.receiverName??p.receiverName??'')}${F('Referencia / folio','reference',st.reference??p.reference??'')}
      <label class="fl">Comprobante (PDF o imagen)<input type="file" name="proof" accept="application/pdf,image/*"></label>${TA('Notas','notes',st.notes??p.notes??'')}</div>
      <fieldset style="margin-top:14px"><legend>Aplicar a obligaciones</legend>${obls.length ? `<div class="row" style="margin-bottom:8px"><span class="mut sm" style="flex:1">Se aplica de la más antigua a la más reciente; puedes ajustar.</span><button type="button" class="btn sm" data-act="payAuto">Distribuir automáticamente</button></div>
        ${obls.map(o => { const i = D.oInfo.get(o.id); return `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:180px">${esc(o.concept)} · ${esc(RTM.unitLabel(o.unitId))}<div class="sm mut">${fmtD(o.due)} · saldo ${esc(fmtM(i.bal,o.currency))} · recibe ${esc(K.benef[o.benef]||'')}${i.rep?` · ${esc(fmtM(i.rep,o.currency))} ya reportado`:''}</div></div><input class="inp" style="width:150px" name="app_${esc(o.id)}" inputmode="decimal" placeholder="0.00" value="${appOf(o.id)!=null?(appOf(o.id)/100).toFixed(2):''}" data-bal="${i.bal}"></div>`; }).join('')}<div id="payrem" style="margin-top:10px"></div>` : '<div class="mut">Elige un cliente con obligaciones pendientes en esta moneda. El pago puede quedar sin aplicar como saldo a favor.</div>'}</fieldset>
      <div id="dupw" style="margin-top:10px"></div><p class="mut sm">El pago queda <b>por verificar</b>: no reduce la deuda hasta que un administrador lo verifique.</p>`, '', id?'Guardar cambios':'Registrar pago');
    const keep = () => { const v = fd(f); st.client = v.client; st.deal = v.deal; st.currency = v.currency; Object.assign(st, {date:v.date, amount:RTM.parseM(v.amount), method:v.method, payerName:v.payerName, receiver:v.receiver, receiverName:v.receiverName, reference:v.reference, notes:v.notes}); st.apps = obls.map(o => ({obligationId:o.id, cents:RTM.parseM(v['app_'+o.id])||0})).filter(a=>a.cents>0); };
    const rem = () => { const box = $('#payrem'); if (!box) return; keep(); const amt = st.amount||0, ap = (st.apps||[]).reduce((a,x)=>a+x.cents,0), over = (st.apps||[]).filter(a => { const i = D.oInfo.get(a.obligationId); return a.cents > i.bal; });
      box.innerHTML = `<div class="${ap>amt?'err':'okb'}">Aplicado ${esc(fmtM(ap,cur))} de ${esc(fmtM(amt,cur))}${amt-ap>0?` · <b>${esc(fmtM(amt-ap,cur))}</b> quedará como saldo a favor pendiente de aplicación`:''}${ap>amt?' · lo aplicado excede el pago':''}</div>${over.length?'<div class="warn" style="margin-top:6px">Alguna aplicación excede el saldo de la obligación.</div>':''}`; };
    RTM._payKeep = keep; RTM._payDraw = () => { keep(); draw(); }; RTM._payRem = rem;
    RTM._payAuto = () => { keep(); let left = st.amount||0; obls.forEach(o => { const inp = f.querySelector(`[name="app_${o.id}"]`), b = +inp.dataset.bal; const c = Math.min(b, left); left -= c; inp.value = c>0 ? (c/100).toFixed(2) : ''; }); rem(); };
    f.addEventListener('input', rem); rem();
    let confirmedDup = false;
    onSubmit(f, async v => { keep(); const amt = money(v.amount,'Importe',true); if (!v.client) throw new Error('Elige el cliente'); if (amt <= 0) throw new Error('El importe debe ser mayor a cero');
      const apps = st.apps; const ap = apps.reduce((a,x)=>a+x.cents,0); if (ap > amt) throw new Error('Lo aplicado excede el importe del pago');
      const dups = D.pays.filter(q => q.id !== id && q.clientId === v.client && q.cents === amt && !q.cancelled && (q.date === v.date || (v.reference && q.reference === v.reference)) && D.payInfo.get(q.id).st !== 'rechazado');
      if (dups.length && !confirmedDup) { $('#dupw').innerHTML = `<div class="warn">Posible pago duplicado: ya existe un pago de ${esc(fmtM(amt,v.currency))} del ${fmtD(dups[0].date)}${dups[0].reference?' ref. '+esc(dups[0].reference):''}. Presiona otra vez para registrarlo de todos modos.</div>`; confirmedDup = true; $('#fsave').disabled=false; $('#fsave').textContent='Registrar de todos modos'; return; }
      const pid = id || RTM.uid('y'); let proofDocId = p.proofDocId || '';
      const file = f.querySelector('[name=proof]').files[0];
      if (file) proofDocId = await RTM.uploadFile(file, {category:'comprobante_pago', status:'revision', links:[{t:'client', id:v.client}, ...(v.deal?[{t:'deal', id:v.deal}]:[])], date:v.date});
      await RTM.save('payments', pid, {clientId:v.client, dealId:v.deal, date:date(v.date,'Fecha',true), cents:amt, currency:v.currency, method:v.method, payerName:v.payerName, receiver:v.receiver, receiverName:v.receiverName, reference:v.reference.trim(), notes:v.notes, apps, proofDocId}, `Pago ${fmtM(amt,v.currency)}`);
      if (!id) await RTM.logAct('sistema', `Pago reportado ${fmtM(amt,v.currency)} · recibió ${K.benef[v.receiver]}`, [{t:'client', id:v.client}, ...(v.deal?[{t:'deal', id:v.deal}]:[])]);
      done('Pago registrado · pendiente de verificación'); });
  };
  draw();
};
A.payRedraw = () => RTM._payDraw && RTM._payDraw();
A.payAuto = () => RTM._payAuto && RTM._payAuto();
const verDoc = id => RTM.get('verifications', id);
A.verify = ({id}) => { if (S.role !== 'admin') return; const p = RTM.get('payments', id), D = RTM.D(); const proof = p.proofDocId && RTM.get('documents', p.proofDocId);
  const obls = D.obls.filter(o => !o.cancelled && o.currency === p.currency && (o.clientId === p.clientId || (p.dealId && o.dealId === p.dealId)) && (D.oInfo.get(o.id).bal > 0 || (p.apps||[]).some(a=>a.obligationId===o.id))).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  const appOf = oid => { const a = (p.apps||[]).find(a=>a.obligationId===oid); return a ? a.cents : null; };
  const f = form('Verificar pago', `${kv([['Cliente', esc(RTM.clientName(p.clientId))],['Fecha', fmtD(p.date)],['Importe reportado', `<b>${esc(fmtM(p.cents,p.currency))}</b>`],['Método', esc(K.method[p.method]||'')],['Pagó', esc(p.payerName)],['Recibió', esc((K.benef[p.receiver]||'')+' '+(p.receiverName||''))],['Referencia', esc(p.reference)],['Comprobante', proof?`<a href="${esc(proof.url)}" target="_blank" rel="noopener">${esc(proof.name)}</a>`:'Sin comprobante'],['Registró', esc(RTM.userName(p.createdBy))+' · '+RTM.fmtTS(p.createdAt)]])}
    <div class="f" style="margin-top:12px">${M('Importe confirmado *','cents',p.cents)}${TA('Nota de verificación','note','')}</div>
    <fieldset style="margin-top:12px"><legend>Aplicación confirmada</legend>${obls.map(o => { const i = D.oInfo.get(o.id); return `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:180px">${esc(o.concept)} · ${esc(RTM.unitLabel(o.unitId))}<div class="sm mut">${fmtD(o.due)} · saldo verificado ${esc(fmtM(i.bal,o.currency))}</div></div><input class="inp" style="width:150px" name="app_${esc(o.id)}" inputmode="decimal" value="${appOf(o.id)!=null?(appOf(o.id)/100).toFixed(2):''}"></div>`; }).join('') || '<div class="mut">Sin obligaciones abiertas: el pago quedará como saldo a favor.</div>'}</fieldset>
    <label class="ck" style="margin-top:12px"><input type="checkbox" name="reject"> Rechazar este pago (no se aplicará)</label>`, '', 'Confirmar');
  onSubmit(f, async v => { const cents = money(v.cents,'Importe',true); const apps = obls.map(o => ({obligationId:o.id, cents:RTM.parseM(v['app_'+o.id])||0})).filter(a=>a.cents>0);
    if (apps.reduce((a,x)=>a+x.cents,0) > cents) throw new Error('Lo aplicado excede el importe');
    const verdict = v.reject ? 'rechazado' : 'verificado'; if (verdict==='rechazado' && !v.note.trim()) throw new Error('Indica el motivo del rechazo');
    const prev = verDoc(id); const log = ((prev&&prev.log)||[]).concat([{verdict, at:RTM.nowISO(), by:S.me, note:v.note, cents, apps}]);
    await RTM.save('verifications', id, {verdict, cents, currency:p.currency, clientId:p.clientId, date:p.date, receiver:p.receiver, reference:p.reference, apps: verdict==='verificado'?apps:[], at:RTM.nowISO(), by:S.me, note:v.note, log}, `Pago ${verdict}`);
    if (p.proofDocId && verdict==='verificado') { const d = RTM.get('documents', p.proofDocId); if (d && d.status==='revision') await RTM.patch('documents', d.id, {status:'aprobado'}); }
    await RTM.logAct('sistema', `Pago ${verdict} ${fmtM(cents,p.currency)}${v.note?' · '+v.note:''}`, [{t:'client', id:p.clientId}, ...(p.dealId?[{t:'deal', id:p.dealId}]:[])]);
    done(verdict==='verificado'?'Pago verificado y aplicado':'Pago rechazado'); }); };
A.reverse = async ({id}) => { if (S.role !== 'admin') return; const p = RTM.get('payments', id), v = verDoc(id);
  const reason = await RTM.ask('Revertir pago verificado', `Motivo de la reversión de ${fmtM(v.cents,p.currency)} (queda en el historial):`); if (!reason) return;
  await RTM.save('verifications', id, {...v, verdict:'revertido', apps:[], at:RTM.nowISO(), by:S.me, note:reason, log:(v.log||[]).concat([{verdict:'revertido', at:RTM.nowISO(), by:S.me, note:reason}])}, 'Pago revertido');
  await RTM.logAct('sistema', `Pago revertido ${fmtM(v.cents,p.currency)}: ${reason}`, [{t:'client', id:p.clientId}]); RTM.toast('Pago revertido; las obligaciones se recalcularon'); };
A.applyCredit = ({id}) => { if (S.role !== 'admin') return; const p = RTM.get('payments', id), v = verDoc(id), D = RTM.D(), i = D.payInfo.get(id);
  const obls = D.obls.filter(o => !o.cancelled && o.currency === p.currency && o.clientId === p.clientId && D.oInfo.get(o.id).bal > 0).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  const f = form('Aplicar saldo a favor', `<div class="okb">Disponible: <b>${esc(fmtM(i.credit,p.currency))}</b></div>${obls.map(o => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><div style="flex:1">${esc(o.concept)} · ${esc(RTM.unitLabel(o.unitId))}<div class="sm mut">${fmtD(o.due)} · saldo ${esc(fmtM(D.oInfo.get(o.id).bal,o.currency))}</div></div><input class="inp" style="width:150px" name="app_${esc(o.id)}" inputmode="decimal"></div>`).join('') || '<div class="mut">No hay obligaciones abiertas.</div>'}`, RTM.clientName(p.clientId), 'Aplicar');
  onSubmit(f, async val => { const add = obls.map(o => ({obligationId:o.id, cents:RTM.parseM(val['app_'+o.id])||0})).filter(a=>a.cents>0); const s = add.reduce((a,x)=>a+x.cents,0); if (s > i.credit) throw new Error('Excede el saldo a favor'); if (!s) throw new Error('Captura importes');
    const apps = (v.apps||[]).slice(); add.forEach(a => { const e = apps.find(x=>x.obligationId===a.obligationId); if (e) e.cents += a.cents; else apps.push(a); });
    await RTM.save('verifications', id, {...v, apps, log:(v.log||[]).concat([{verdict:'aplicacion', at:RTM.nowISO(), by:S.me, apps:add}])}, 'Aplicación de saldo a favor'); done('Saldo aplicado'); }); };

/* ======================= COMISIONES ======================= */
A.editCom = ({id, deal}) => { if (S.role !== 'admin') return; const c = (id && RTM.get('commissions', id)) || {}; const D = RTM.D(); const dl = RTM.get('deals', c.dealId || deal);
  const f = form(id?'Editar ingreso RTM':'Nuevo ingreso RTM', `<div class="f">${Sel('Operación','dealId',{'':'Sin operación (acuerdo general)',...Object.fromEntries(D.deals.map(x=>[x.id,RTM.dealLabel(x)]))},c.dealId||deal||'')}${Sel('Modelo','model',K.comModel,c.model||'porcentaje')}${F('% (si es porcentual)','pct',c.pct!=null?c.pct/10000:'','text','inputmode="decimal"')}${M('Base del porcentaje','base',c.baseCents ?? (dl&&dl.priceCents))}${M('Importe (si no es porcentual)','cents',c.model!=='porcentaje'?c.cents:null)}${Sel('Moneda','currency',{MXN:'MXN',USD:'USD'},c.currency||(dl&&dl.currency)||'MXN')}
    ${F('Quién debe pagar a RTM','payer',c.payer||(dl&&RTM.get('projects',dl.projectId)||{}).developer||'')}${F('Evento que genera el derecho a cobrar','trigger',c.trigger||'')}${F('Fecha de vencimiento del cobro','due',c.due,'date')}<label class="ck"><input type="checkbox" name="accrued" ${c.accrued?'checked':''}> Ya se generó el derecho (devengada)</label>${F('Fecha en que se devengó','accruedAt',c.accruedAt,'date')}${TA('Acuerdo / notas (documenta el margen u otro acuerdo)','notes',c.notes)}<label class="ck"><input type="checkbox" name="cancelled" ${c.cancelled?'checked':''}> Cancelada</label></div>
    <fieldset style="margin-top:14px"><legend>Comisión que RTM paga a un vendedor</legend><div class="f">${F('Nombre del vendedor','brokerName',c.brokerName||'')}${F('% del precio','brokerPct',c.brokerPct!=null&&c.brokerPct!==''?c.brokerPct/10000:'','text','inputmode="decimal"')}${M('Importe (si no es %)','brokerCents',c.brokerPct?null:c.brokerCents)}${Sel('¿Ya se le pagó?','brokerPaid',{'':'Por confirmar',si:'Sí',no:'No'},c.brokerPaid===true?'si':c.brokerPaid===false?'no':'')}${F('Fecha de pago al vendedor','brokerPaidDate',c.brokerPaidDate||'','date')}</div></fieldset>
    <fieldset><legend>Plan de cobro (opcional)</legend>${TA('Una parte por línea: concepto; %; evento; fecha (AAAA-MM-DD). Ej. «Al vender; 2; Firma de contrato;» y «Al terminar; 6; Entrega del desarrollo;»','tranches',(c.tranches||[]).map(t=>[t.label, t.pct!=null?t.pct/10000:'', t.trigger||'', t.due||''].join('; ')).join('\n'))}</fieldset>
    <p class="mut sm">El margen comercial solo aplica cuando RTM compra y revende; nunca se calcula automáticamente como precio de venta − precio negociado.</p>`, '', 'Guardar');
  onSubmit(f, async v => { const pct = RTM.parsePct(v.pct); if (Number.isNaN(pct)) throw new Error('% no válido'); const base = money(v.base,'Base');
    const cents = v.model === 'porcentaje' ? (pct && base ? RTM.pctOf(base, pct) : 0) : money(v.cents,'Importe',true);
    const x = RTM.get('deals', v.dealId);
    const bp = RTM.parsePct(v.brokerPct); if (Number.isNaN(bp)) throw new Error('% del vendedor no válido');
    const bc = bp ? RTM.pctOf(base || 0, bp) : money(v.brokerCents,'Comisión del vendedor');
    const tranches = v.tranches.split('\n').map(l=>l.trim()).filter(Boolean).map(l => { const [label, pc, trigger, due] = l.split(';').map(s=>(s||'').trim()); const tp = RTM.parsePct(pc); if (Number.isNaN(tp)) throw new Error('Plan de cobro: % no válido en «'+label+'»'); return {label, pct:tp, cents: tp && base ? RTM.pctOf(base, tp) : null, trigger, due: date(due,'Fecha del plan')}; });
    await RTM.save('commissions', id || RTM.uid('m'), {brokerName:v.brokerName.trim(), brokerPct:bp, brokerCents:bc||0, brokerPaid: v.brokerPaid==='si' ? true : v.brokerPaid==='no' ? false : null, brokerPaidDate:date(v.brokerPaidDate,'Fecha de pago al vendedor'), tranches, dealId:v.dealId, projectId:x?x.projectId:(c.projectId||''), model:v.model, pct:v.model==='porcentaje'?pct:null, baseCents:base, cents, currency:v.currency, payer:v.payer, trigger:v.trigger, due:date(v.due,'Vencimiento'), accrued:!!v.accrued, accruedAt:date(v.accruedAt,'Fecha'), notes:v.notes, cancelled:!!v.cancelled, receipts:c.receipts||[]}, `Comisión ${fmtM(cents,v.currency)}`);
    done('Ingreso guardado'); }); };
A.comReceipt = ({id}) => { const c = RTM.get('commissions', id), i = RTM.D().comInfo.get(id);
  const f = form('Registrar cobro de comisión', `<div class="f">${F('Fecha de cobro *','date',RTM.today(),'date','required')}${M('Importe cobrado *','cents',i.pend,'required')}${F('Referencia / factura','ref','')}</div><p class="mut sm">Pendiente: ${esc(fmtM(i.pend,c.currency))}. Este cobro es ingreso de RTM y es independiente de los pagos del cliente.</p>`);
  onSubmit(f, async v => { const cents = money(v.cents,'Importe',true); if (cents > i.pend) throw new Error('Excede lo pendiente');
    await RTM.patch('commissions', id, {accrued:true, accruedAt:c.accruedAt||v.date, receipts:(c.receipts||[]).concat([{date:date(v.date,'Fecha',true), cents, ref:v.ref, by:S.me, at:RTM.nowISO()}])}, `Cobro de comisión ${fmtM(cents,c.currency)}`);
    done('Cobro registrado'); }); };

/* ======================= DOCUMENTOS ======================= */
RTM.uploadFile = async (file, meta) => {
  if (!S.assets) throw new Error('Tu acceso no permite subir archivos.');
  const ok = /^(application\/pdf|image\/|text\/csv|text\/plain|application\/json|text\/markdown)/.test(file.type);
  if (!ok) throw new Error(`“${file.name}”: formato no admitido. Sube PDF o imagen (convierte Word/Excel a PDF).`);
  const buf = await file.arrayBuffer(); const hash = await RTM.sha256(buf);
  const ex = RTM.all('documents').find(d => d.hash === hash && !d.superseded);
  if (ex) { const links = (ex.links||[]).slice(); (meta.links||[]).forEach(l => { if (!links.some(x=>x.t===l.t&&x.id===l.id)) links.push(l); }); await RTM.patch('documents', ex.id, {links}, 'Vinculado a otro expediente (sin duplicar archivo)'); RTM.toast('Este archivo ya existía: se vinculó sin duplicarlo'); return ex.id; }
  const a = await S.assets.upload(new Blob([buf], {type:file.type}));
  const id = RTM.uid('f'); const prev = meta.prevId && RTM.get('documents', meta.prevId);
  await RTM.save('documents', id, {assetId:a.id, url:'/_blob/'+a.id, name:file.name, type:file.type, size:file.size, hash, category:meta.category, status:meta.status||'revision', links:meta.links||[], date:meta.date||RTM.today(), version: prev ? (prev.version||1)+1 : 1, groupId: prev ? (prev.groupId||prev.id) : id, shareable: !!meta.shareable}, file.name);
  if (prev) await RTM.patch('documents', prev.id, {superseded:true, supersededBy:id}, 'Nueva versión');
  return id; };
A.upload = ({t, id, cat, prev}) => { if (!need('doc')) return; const isProj = t === 'project' || t === 'unit';
  const same = RTM.D().docsFor(t, id);
  const f = form('Subir archivo', `<div class="f"><label class="fl full">Archivo(s) * — PDF o imagen<input type="file" name="file" multiple accept="application/pdf,image/*" required></label>
    ${Sel('Categoría','category',K.docCat,cat||(isProj?'render':'identificacion'))}${Sel('Estado','status',K.docStatus,'revision')}${F('Fecha del documento','date',RTM.today(),'date')}
    ${Sel('Es nueva versión de','prevId',{'':'— (documento nuevo)',...Object.fromEntries(same.map(d=>[d.id,`${d.name} · v${d.version||1}`]))},prev||'')}
    <label class="ck"><input type="checkbox" name="shareable" ${isProj?'checked':''}> Material comercial compartible (no contiene datos personales)</label></div><div id="upst" class="sm mut" style="margin-top:10px"></div>`, '', 'Subir');
  onSubmit(f, async v => { const files = [...f.querySelector('[name=file]').files]; if (!files.length) throw new Error('Elige un archivo');
    if (v.shareable && ['identificacion','fiscal','domicilio','comprobante_pago','credito'].includes(v.category)) throw new Error('Los documentos personales no pueden marcarse como compartibles');
    for (const [n, file] of files.entries()) { $('#upst').textContent = `Subiendo ${n+1}/${files.length}: ${file.name}`; await RTM.uploadFile(file, {category:v.category, status:v.status, date:v.date, links:[{t, id}], prevId: files.length===1 ? v.prevId : '', shareable:!!v.shareable}); }
    done(files.length>1?`${files.length} archivos subidos`:'Archivo subido'); }); };
A.docManage = ({id}) => { const d = RTM.get('documents', id), D = RTM.D();
  const versions = RTM.all('documents').filter(x => (x.groupId||x.id) === (d.groupId||d.id)).sort((a,b)=>(b.version||1)-(a.version||1));
  const lk = l => ({client:RTM.clientName, deal:i=>RTM.dealLabel(RTM.get('deals',i)), unit:RTM.unitLabel, project:RTM.projName}[l.t]||(x=>x))(l.id);
  const f = form('Editar documento', `<div class="f">${F('Nombre','name',d.name||'','text','class="full"')}${F('Fecha del documento','date',d.date||'','date')}${Sel('Categoría','category',K.docCat,d.category)}${Sel('Estado','status',K.docStatus,d.status)}
    <label class="fl full">Cambiar el archivo (se guarda como nueva versión)<input type="file" name="file" accept="application/pdf,image/*"></label><label class="ck"><input type="checkbox" name="shareable" ${d.shareable?'checked':''}> Compartible</label>
    ${Sel('Vincular también a cliente','addClient',{'':'—',...Object.fromEntries(D.clients.map(c=>[c.id,c.name]))},'')}${Sel('Vincular también a operación','addDeal',{'':'—',...Object.fromEntries(D.deals.map(x=>[x.id,RTM.dealLabel(x)]))},'')}</div>
    <h3 style="margin:14px 0 6px">Versiones</h3><div class="list">${versions.map(x=>`<div><a style="flex:1" href="${esc(x.url)}" target="_blank" rel="noopener">v${x.version||1} · ${esc(x.name)}</a>${x.superseded?pill('Anterior'):pill('Vigente','g')}<span class="sm mut">${fmtD(x.date)}</span></div>`).join('')}</div>
    ${(d.links||[]).length>1?`<h3 style="margin:14px 0 6px">Quitar de un expediente</h3>${(d.links||[]).map((l,i)=>`<label class="ck"><input type="checkbox" name="unlink${i}"> Quitar de ${esc(lk(l))}</label>`).join('')}`:''}
    <label class="ck" style="margin-top:12px"><input type="checkbox" name="remove"> <b>Eliminar este documento</b> (se quita de la app; queda en el historial)</label>
    <div id="upst" class="sm mut" style="margin-top:8px"></div>`, d.name, 'Guardar cambios');
  onSubmit(f, async v => { if (v.shareable && ['identificacion','fiscal','domicilio','comprobante_pago','credito'].includes(v.category)) throw new Error('Los documentos personales no pueden ser compartibles');
    const links = (d.links||[]).slice(); if (v.addClient && !links.some(l=>l.id===v.addClient)) links.push({t:'client', id:v.addClient}); if (v.addDeal && !links.some(l=>l.id===v.addDeal)) links.push({t:'deal', id:v.addDeal});
    if (v.remove) { await RTM.patch('documents', id, {superseded:true, removed:true, removedAt:RTM.nowISO()}, 'Documento eliminado'); return done('Documento eliminado'); }
    const keep = links.filter((l,i) => !v['unlink'+i]); if (!keep.length) throw new Error('El documento debe quedar en al menos un expediente (o márcalo para eliminar)');
    const file = f.querySelector('[name=file]').files[0];
    await RTM.patch('documents', id, {name:(v.name||'').trim()||d.name, date:v.date||d.date, category:v.category, status:v.status, shareable:!!v.shareable, links:keep}, 'Documento actualizado');
    if (file) { $('#upst').textContent = 'Subiendo el archivo nuevo…'; await RTM.uploadFile(file, {category:v.category, status:v.status, date:v.date||RTM.today(), links:keep, prevId:id, shareable:!!v.shareable}); }
    done(file ? 'Archivo reemplazado' : 'Documento actualizado'); }); };

/* ======================= SEGUIMIENTO ======================= */
A.newTask = ({t, id}) => { if (!need('task')) return; const D = RTM.D();
  const f = form('Nueva tarea', `<div class="f">${F('Tarea *','title','','text','required autofocus class="full"')}${F('Vence','due',RTM.today(),'date')}${Sel('Prioridad','priority',K.prio,'media')}${F('Responsable','owner','Joseph')}
    ${t ? '' : Sel('Relacionada con cliente','client',{'':'—',...Object.fromEntries(D.clients.map(c=>[c.id,c.name]))},'')}</div>`, t ? ({client:RTM.clientName, deal:i=>RTM.dealLabel(RTM.get('deals',i)), project:RTM.projName, unit:RTM.unitLabel}[t](id)) : '');
  onSubmit(f, async v => { const links = t ? [{t, id}] : v.client ? [{t:'client', id:v.client}] : [];
    await RTM.save('tasks', RTM.uid('t'), {title:v.title, due:date(v.due,'Fecha'), priority:v.priority, owner:v.owner, links, done:false}, v.title); done('Tarea creada'); }); };
A.taskDone = async ({id}, el) => { await RTM.patch('tasks', id, {done: el.checked, doneAt: el.checked ? RTM.nowISO() : ''}, el.checked?'Tarea completada':'Tarea reabierta'); };
A.newAct = ({t, id}) => { const f = form('Registrar seguimiento', `<div class="f">${Sel('Tipo','type',{nota:'Nota',llamada:'Llamada',reunion:'Reunión',correo:'Correo'},'nota')}${TA('Detalle *','text','')}</div>`);
  onSubmit(f, async v => { if (!v.text.trim()) throw new Error('Escribe el detalle'); await RTM.logAct(v.type, v.text.trim(), [{t, id}]); done('Registrado'); }); };

/* ======================= WHATSAPP ======================= */
const waTemplates = (c, x) => { const D = RTM.D(), first = (c.name||'').split(' ')[0];
  const obls = (D.oByClient.get(c.id)||[]).filter(o => !o.cancelled && D.oInfo.get(o.id).bal > 0 && (!x || o.dealId === x.id)).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  const next = obls[0], late = obls.filter(o => D.oInfo.get(o.id).st === 'vencida');
  const miss = D.clientReq(c.id).items.filter(s => s.st === 'falta' && !s.req.optional).map(s => s.req.label);
  const unit = next ? RTM.unitLabel(next.unitId) : x ? RTM.unitLabel(x.unitId) : '';
  return {
    proximo: ['Recordatorio de próximo pago', next ? `Hola ${first}, te saluda Joseph de Road to Monopoly. Te recuerdo que el ${fmtD(next.due)} vence tu pago de ${next.concept} del departamento ${unit} por ${fmtM(D.oInfo.get(next.id).bal, next.currency)}. Cuando lo realices, ¿me compartes el comprobante por aquí? Gracias.` : `Hola ${first}, te saluda Joseph de Road to Monopoly. `],
    vencido: ['Pago vencido', late.length ? `Hola ${first}, te saluda Joseph de Road to Monopoly. Tengo registrado pendiente ${late.map(o=>`${o.concept} (${unit}, vencido el ${fmtD(o.due)}) por ${fmtM(D.oInfo.get(o.id).bal,o.currency)}`).join('; ')}. ¿Me ayudas a confirmar cuándo podrías cubrirlo o, si ya lo pagaste, me compartes el comprobante? Gracias.` : `Hola ${first}, `],
    recibido: ['Confirmación de pago recibido', `Hola ${first}, confirmo que tu pago quedó verificado y aplicado a tu estado de cuenta del departamento ${unit}. Gracias por tu puntualidad.`],
    docs: ['Documentos faltantes', miss.length ? `Hola ${first}, para completar tu expediente del departamento ${unit} me faltan: ${[...new Set(miss)].join(', ')}. ¿Me los puedes enviar por aquí? Gracias.` : `Hola ${first}, tu expediente está completo. Gracias.`],
    libre: ['Mensaje libre', `Hola ${first}, `],
  }; };
const waOpen = (c, x) => { const phone = c.whatsapp || c.phone; if (!phone) return RTM.toast('El cliente no tiene teléfono registrado');
  const T = waTemplates(c, x);
  RTM.modal(RTM.mhead('Mensaje de WhatsApp', `${esc(c.name)} · ${esc(phone)}`) + `<div class="mb"><div class="chips">${Object.entries(T).map(([k,[l]],i)=>`<button type="button" data-act="waTpl" data-k="${k}" class="${i===0?'on':''}">${esc(l)}</button>`).join('')}</div>
    <label class="fl">Revisa y edita antes de enviar<textarea id="watext" style="min-height:160px">${esc(Object.values(T)[0][1])}</textarea></label>
    <div class="row" style="margin-top:12px"><a class="btn wa" id="walink" target="_blank" rel="noopener" href="#">Abrir en WhatsApp</a><button type="button" class="btn" data-act="waCopy">Copiar mensaje</button><span class="sm mut">Se abre WhatsApp con el mensaje listo; tú lo envías.</span></div></div>`);
  const ta = $('#watext'), ln = $('#walink'); const sync = () => { ln.href = RTM.waLink(phone, ta.value); }; ta.addEventListener('input', sync); sync();
  RTM._waT = T; ln.addEventListener('click', () => { RTM.logAct('whatsapp', 'Mensaje preparado: ' + ta.value.slice(0,140), [{t:'client', id:c.id}, ...(x?[{t:'deal', id:x.id}]:[])]); }); };
A.waClient = ({id}) => waOpen(RTM.get('clients', id));
A.waDeal = ({id}) => { const x = RTM.get('deals', id); waOpen(RTM.get('clients', x.payMode==='representante'&&x.repId ? x.repId : x.buyers[0].clientId), x); };
A.waTpl = ({k}, el) => { document.querySelectorAll('[data-act=waTpl]').forEach(b=>b.classList.toggle('on', b===el)); const ta = $('#watext'); ta.value = RTM._waT[k][1]; ta.dispatchEvent(new Event('input')); };
A.waCopy = async () => { try { await navigator.clipboard.writeText($('#watext').value); RTM.toast('Mensaje copiado'); } catch { RTM.toast('No se pudo copiar; selecciónalo manualmente'); } };

/* ======================= ESTADO DE CUENTA ======================= */
const loadJs = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el generador de PDF')); document.head.appendChild(s); });
RTM.statementData = dealId => { const D = RTM.D(), x = RTM.get('deals', dealId), i = D.dealInfo.get(dealId);
  const obls = (D.oByDeal.get(dealId)||[]).filter(o=>!o.cancelled).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);
  const pays = D.pays.filter(p => D.payInfo.get(p.id).st === 'verificado' && (p.dealId === dealId || D.payInfo.get(p.id).apps.some(a => (D.oById.get(a.obligationId)||{}).dealId === dealId))).sort((a,b)=>a.date<b.date?-1:1);
  return {D, x, i, obls, pays}; };
A.statement = ({deal}) => { const {D, x, i, obls, pays} = RTM.statementData(deal), cur = x.currency;
  RTM.modal(RTM.mhead('Estado de cuenta', esc(RTM.dealLabel(x))) + `<div class="mb"><div class="row" style="margin-bottom:12px"><b style="font:500 20px Fraunces,serif">Road to Monopoly</b><span class="sp"></span><span class="sm mut">Emitido ${fmtD(D.today)}</span></div>
    ${kv([['Cliente(s)', (x.buyers||[]).map(b=>esc(RTM.clientName(b.clientId))+((x.buyers.length>1)?` (${RTM.fmtPct(b.pct*100)})`:'')).join(', ')],['Proyecto', esc(RTM.projName(x.projectId))],['Unidad', esc(RTM.unitLabel(x.unitId))],['Precio final', esc(fmtM(x.priceCents,cur))]])}
    <div class="big3" style="margin:14px 0"><div><div class="l">Total programado</div><div class="v">${RTM.fmtTL(i.due,'$0.00')}</div></div><div><div class="l">Pagado verificado</div><div class="v gr">${RTM.fmtTL(i.paid,'$0.00')}</div></div><div><div class="l">Saldo</div><div class="v">${RTM.fmtTL(i.bal,'$0.00')}</div></div></div>
    <h3>Calendario</h3>${table([['Concepto'],['Vence'],['Importe','n'],['Pagado','n'],['Saldo','n'],['Estado']], obls.map(o => { const oi = D.oInfo.get(o.id); return `<tr><td>${esc(o.concept)}${x.payMode==='separado'&&x.buyers.length>1?' · '+esc(RTM.clientName(o.clientId)):''}</td><td>${fmtD(o.due)}</td><td class="n num">${esc(fmtM(o.cents,cur))}</td><td class="n num">${esc(fmtM(oi.paid,cur))}</td><td class="n num">${esc(fmtM(oi.bal,cur))}</td><td>${RTM.stPill.obl(oi.st,oi.late)}</td></tr>`; }), {stack:false})}
    <h3 style="margin-top:14px">Pagos verificados</h3>${table([['Fecha'],['Importe','n'],['Recibió'],['Referencia']], pays.map(p => `<tr><td>${fmtD(p.date)}</td><td class="n num">${esc(fmtM(D.payInfo.get(p.id).cents,p.currency))}</td><td>${esc(K.benef[p.receiver]||'')}</td><td>${esc(p.reference||'')}</td></tr>`), {stack:false, empty:'<div class="mut">Sin pagos verificados.</div>'})}
    <p class="sm mut" style="margin-top:10px">Solo incluye pagos verificados. ${RTM.fmtT(i.rep,'') ? 'Pagos reportados en revisión: '+esc(RTM.fmtT(i.rep)) : ''}</p>
    <div class="row" style="margin-top:12px">${S.downloads?'<button type="button" class="btn pri" data-act="statementPdf" data-deal="'+esc(deal)+'">Descargar PDF</button>':'<span class="mut sm">La descarga no está disponible en esta vista.</span>'}</div></div>`, {wide:true}); };
A.statementPdf = async ({deal}, el) => { el.disabled = true; el.textContent = 'Generando…';
  try { await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'); await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
    const {D, x, i, obls, pays} = RTM.statementData(deal), cur = x.currency; const m = c => fmtM(c,cur).replace('−','-');
    const doc = new window.jspdf.jsPDF({unit:'pt', format:'letter'}); const g = [86,112,79];
    doc.setFont('helvetica','bold'); doc.setFontSize(18); doc.setTextColor(43,39,32); doc.text('Road to Monopoly', 40, 50);
    doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(120,110,100); doc.text('OWN ASSETS. BUILD LEGACY.', 40, 63);
    doc.setFontSize(10); doc.setTextColor(43,39,32); doc.text('Estado de cuenta', 572, 50, {align:'right'}); doc.text('Emitido: ' + fmtD(D.today), 572, 63, {align:'right'});
    const info = [['Cliente(s)', (x.buyers||[]).map(b=>RTM.clientName(b.clientId)+(x.buyers.length>1?` (${RTM.fmtPct(b.pct*100)})`:'')).join(', ')],['Proyecto', RTM.projName(x.projectId)],['Unidad', RTM.unitLabel(x.unitId)],['Precio final', m(x.priceCents)],['Total programado', RTM.fmtT(i.due)],['Pagado verificado', RTM.fmtT(i.paid,'$0.00')],['Saldo', RTM.fmtT(i.bal,'$0.00')],['Vencido', RTM.fmtT(i.late,'$0.00')]];
    doc.autoTable({startY:80, body:info, theme:'plain', styles:{fontSize:9, cellPadding:2}, columnStyles:{0:{fontStyle:'bold', cellWidth:120}}});
    doc.autoTable({startY:doc.lastAutoTable.finalY+14, head:[['Concepto','Vence','Importe','Pagado','Saldo','Estado']], body:obls.map(o => { const oi = D.oInfo.get(o.id); return [o.concept + (x.payMode==='separado'&&x.buyers.length>1?' · '+RTM.clientName(o.clientId):''), fmtD(o.due), m(o.cents), m(oi.paid), m(oi.bal), {pendiente:'Pendiente',parcial:'Parcial',vencida:'Vencida',pagada:'Pagada'}[oi.st]||oi.st]; }), styles:{fontSize:8}, headStyles:{fillColor:g}, columnStyles:{2:{halign:'right'},3:{halign:'right'},4:{halign:'right'}}});
    doc.autoTable({startY:doc.lastAutoTable.finalY+14, head:[['Fecha de pago','Importe verificado','Recibió','Referencia']], body:pays.length?pays.map(p => [fmtD(p.date), fmtM(D.payInfo.get(p.id).cents,p.currency).replace('−','-'), K.benef[p.receiver]||'', p.reference||'']):[['Sin pagos verificados','','','']], styles:{fontSize:8}, headStyles:{fillColor:g}});
    doc.setFontSize(7); doc.setTextColor(120,110,100); doc.text('Incluye únicamente pagos verificados. Importes en ' + cur + '. Fechas en horario de Ciudad de México.', 40, doc.lastAutoTable.finalY + 18);
    const name = `Estado de cuenta ${RTM.unitLabel(x.unitId)} ${D.today}.pdf`;
    await S.downloads.save({filename:name, data:doc.output('arraybuffer')}); RTM.toast('PDF listo');
  } catch (e) { if (e && e.code !== 'declined') RTM.toast('No se pudo generar: ' + (e.message||e.code)); }
  el.disabled = false; el.textContent = 'Descargar PDF'; };

/* ======================= DATOS DEMO (ficticios, espacio separado) ======================= */
A.loadDemo = async (d, el) => { if (S.role !== 'admin') return; if (!await RTM.confirmBox('Cargar datos demo', 'Se cargará un ejemplo ficticio (2 proyectos, 10 unidades, 4 clientes, 3 operaciones, pagos y comisiones) en el espacio DEMO. No toca la operación real.', 'Cargar')) return;
  el.disabled = true; try { const ops = await (await fetch('demo.json')).json(); let n = 0;
    for (const o of ops) { if (o.data.space !== 'demo') continue; const [c, id] = o.path.split('/'); if (RTM.get(c, id)) continue; el.textContent = `Cargando ${++n}…`; await S.db.doc(o.path).set(Object.assign({}, o.data, {createdBy:S.me, updatedBy:S.me})); }
    S.space = 'demo'; try { localStorage.setItem('rtm_space','demo'); } catch {} RTM.toast(n ? 'Datos demo cargados' : 'Los datos demo ya estaban cargados'); RTM.go('inicio');
  } catch (e) { RTM.toast('No se pudo cargar: ' + (e.message||e.code)); } el.disabled = false; };
A.clearDemo = async (d, el) => { if (S.role !== 'admin') return; if (!await RTM.confirmBox('Borrar datos demo', 'Se eliminarán únicamente los registros marcados como DEMO. La operación real no se toca.', 'Borrar demo', true)) return;
  el.disabled = true; let n = 0; for (const c of RTM.COLS) for (const r of RTM.all(c).filter(r => r.space === 'demo')) { el.textContent = `Borrando ${++n}…`; await S.db.doc(c+'/'+r.id).delete(); }
  RTM.toast('Datos demo eliminados'); el.disabled = false; RTM.render(); };

/* ======================= EXPORTACIONES Y AJUSTES ======================= */
const save = async (filename, data) => { if (!S.downloads) return RTM.toast('Descargas no disponibles en esta vista'); try { await S.downloads.save({filename, data}); } catch (e) { if (e.code !== 'declined') RTM.toast('No se pudo descargar: ' + (e.message||e.code)); } };
const csvM = (c, cur) => c == null ? '' : (c/100).toFixed(2);
A.exportUnits = () => { const D = RTM.D(); save(`Unidades RTM ${D.today}.csv`, '﻿' + RTM.csv([['Unidad','Proyecto','Torre','Piso','Número','m2 total','Moneda','Precio lista','Precio negociado','Estado comercial','Cobranza','Entrega','Compradores','Precio final'], ...D.units.map(u => { const i = D.unitInfo.get(u.id); return [u.code, RTM.projName(u.projectId), u.tower, u.floor, u.number, u.m2Total, u.currency, csvM(u.listCents), csvM(u.negotiatedCents), i.com, i.cob, i.ent, i.deal?(i.deal.buyers||[]).map(b=>RTM.clientName(b.clientId)).join(' / '):'', i.deal?csvM(i.deal.priceCents):'']; })])); };
A.exportClients = () => { const D = RTM.D(); save(`Clientes RTM ${D.today}.csv`, '﻿' + RTM.csv([['Cliente','Tipo','Teléfono','Correo','Fuente','Unidades','Moneda','Programado','Pagado verificado','Saldo','Vencido'], ...D.clients.flatMap(c => { const i = D.clientInfo.get(c.id); const curs = [...new Set([...i.due.keys()])]; const us = (D.dealsByClient.get(c.id)||[]).map(x=>RTM.unitLabel(x.unitId)).join(' / '); return (curs.length?curs:['MXN']).map(k => [c.name, c.kind, c.phone, c.email, c.source, us, k, csvM(i.due.get(k)||0), csvM(i.paid.get(k)||0), csvM(i.bal.get(k)||0), csvM(i.late.get(k)||0)]); })])); };
A.exportObls = ({f}) => { const D = RTM.D(); const rows = D.obls.filter(o => !o.cancelled && D.oInfo.get(o.id).bal > 0); save(`Cobranza RTM ${D.today}.csv`, '﻿' + RTM.csv([['Cliente','Proyecto','Unidad','Concepto','Vence','Moneda','Importe','Pagado verificado','Por verificar','Saldo','Recibe','Estado','Días de atraso'], ...rows.map(o => { const i = D.oInfo.get(o.id); return [RTM.clientName(o.clientId), RTM.projName(o.projectId), RTM.unitLabel(o.unitId), o.concept, o.due, o.currency, csvM(o.cents), csvM(i.paid), csvM(i.rep), csvM(i.bal), K.benef[o.benef], i.st, i.late]; })])); };
A.exportPays = () => { const D = RTM.D(); save(`Pagos RTM ${D.today}.csv`, '﻿' + RTM.csv([['Fecha','Cliente','Moneda','Importe','Método','Recibió','Referencia','Estado','Aplicado','Saldo a favor'], ...D.pays.map(p => { const i = D.payInfo.get(p.id); return [p.date, RTM.clientName(p.clientId), p.currency, csvM(i.cents), K.method[p.method], K.benef[p.receiver], p.reference, i.st, csvM(i.applied), csvM(i.credit)]; })])); };
A.space = async ({v}) => { S.space = v; try { localStorage.setItem('rtm_space', v); } catch {} RTM.render(); };
A.uploadLogo = () => { const f = form('Subir logo', `<label class="fl">Imagen PNG, JPG o SVG (idealmente cuadrada y con fondo transparente)<input type="file" name="file" accept="image/*" required></label>`);
  onSubmit(f, async () => { const file = f.querySelector('[name=file]').files[0]; if (!file) throw new Error('Elige una imagen'); const a = await S.assets.upload(file); await RTM.save('settings', 'app', {logoAssetId:a.id, logoUrl:'/_blob/'+a.id, space:'global'}, 'Logo'); done('Logo actualizado'); }); };
A.removeLogo = async () => { await RTM.patch('settings', 'app', {logoUrl:'', logoAssetId:''}, 'Logo eliminado'); };
A.backup = () => { const out = {app:'Road to Monopoly', version:1, exportedAt:RTM.nowISO(), collections:{}}; RTM.COLS.filter(c => c!=='audit' || true).forEach(c => { out.collections[c] = Object.fromEntries([...(S.data[c]||new Map()).entries()].map(([k,v]) => { const o = {...v}; delete o.id; return [k, o]; })); });
  save(`Respaldo RTM ${RTM.today()}.json`, JSON.stringify(out, null, 1)); };
A.restore = () => { const f = form('Restaurar respaldo', `<p class="mut sm">Se comparan los registros del respaldo con los actuales. Solo se escriben los que faltan o cambiaron; nada se borra. Revisarás el resumen antes de aplicar.</p><label class="fl">Archivo de respaldo (.json)<input type="file" name="file" accept="application/json,.json" required></label><div id="rsum" style="margin-top:10px"></div>`, '', 'Revisar');
  let plan = null;
  onSubmit(f, async () => { if (!plan) { const file = f.querySelector('[name=file]').files[0]; if (!file) throw new Error('Elige el archivo'); let j; try { j = JSON.parse(await file.text()); } catch { throw new Error('El archivo no es un respaldo válido'); }
      if (!j.collections) throw new Error('El archivo no es un respaldo de RTM'); plan = [];
      Object.entries(j.collections).forEach(([c, docs]) => { if (!RTM.COLS.includes(c) || c==='audit') return; Object.entries(docs).forEach(([id, d]) => { const cur = RTM.get(c, id); const a = cur ? {...cur} : null; if (a) delete a.id; if (!a || JSON.stringify(a) !== JSON.stringify(d)) plan.push({c, id, d, nuevo:!a}); }); });
      $('#rsum').innerHTML = `<div class="okb">${plan.filter(p=>p.nuevo).length} registro(s) por recuperar · ${plan.filter(p=>!p.nuevo).length} por restaurar a la versión del respaldo</div>`; $('#fsave').disabled=false; $('#fsave').textContent = plan.length?'Aplicar':'Nada que restaurar'; if (!plan.length) plan = null; return; }
    for (const [n, p] of plan.entries()) { $('#fsave').textContent = `${n+1}/${plan.length}`; await S.db.doc(p.c+'/'+p.id).set(p.d); }
    await RTM.audit('sistema', 'restore', 'restaurar', `${plan.length} registros desde respaldo`); done('Respaldo restaurado'); }); };

/* ======================= AJUSTES A REGISTROS IMPORTADOS ======================= */
A.editPayMeta = ({id}) => { if (S.role !== 'admin') return; const p = RTM.get('payments', id), v = RTM.get('verifications', id);
  const f = form('Editar datos del pago', `<div class="f">${F('Fecha del pago','date',p.date,'date','required')}${Sel('Quién recibió','receiver',K.benef,p.receiver||'rtm')}${F('Nombre de quien recibió','receiverName',p.receiverName||'')}${Sel('Método','method',K.method,p.method||'otro')}${F('Referencia','reference',p.reference||'')}<label class="ck"><input type="checkbox" name="ok" ${p.dateTbc?'':'checked'}> Datos confirmados</label></div><p class="mut sm">El importe y su aplicación no se cambian aquí: para eso se revierte el pago y se registra de nuevo. El cambio queda en el historial.</p>`, `${fmtM(p.cents,p.currency)} · ${RTM.clientName(p.clientId)}`);
  onSubmit(f, async val => { const d = date(val.date,'Fecha',true); const patch = {date:d, receiver:val.receiver, receiverName:val.receiverName, method:val.method, reference:val.reference, dateTbc:!val.ok};
    await RTM.patch('payments', id, patch, 'Datos del pago corregidos');
    if (v) await RTM.save('verifications', id, {...v, date:d, receiver:val.receiver, reference:val.reference, log:(v.log||[]).concat([{verdict:'datos', at:RTM.nowISO(), by:S.me, note:`Fecha ${d}, recibió ${K.benef[val.receiver]}, método ${K.method[val.method]}`}])}, 'Datos del pago corregidos');
    done('Pago actualizado'); }); };
A.editDates = ({id}) => { if (!need('all')) return; const sc = RTM.get('schedules', id), D = RTM.D(), x = RTM.get('deals', id);
  const items = sc.items.map((o,i) => ({o, i})).filter(({o}) => !o.cancelled);
  const f = form('Capturar fechas del calendario', `<div class="okb" style="background:var(--paper2);color:var(--ink)">Atajo: pon la fecha del enganche y de la primera mensualidad y se llenan las demás mes a mes. Luego ajusta lo que quieras.</div>
    <div class="f" style="margin:12px 0">${F('Fecha de apartado / enganche','q_en','','date')}${F('Primera mensualidad','q_me','','date')}${F('Fecha de entrega / saldo','q_sd','','date')}<button type="button" class="btn" data-act="fillDates">Llenar fechas</button></div>
    ${items.map(({o,i}) => `<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><span style="flex:1;min-width:170px">${esc(o.concept)}${(x.buyers||[]).length>1?' · '+esc(RTM.clientName(o.clientId)):''} <span class="sm mut">${esc(fmtM(o.cents,x.currency))}</span></span><input class="inp" style="width:170px" type="date" name="d_${i}" data-kind="${esc(o.kind)}" value="${esc(o.due||'')}"></div>`).join('')}`, RTM.dealLabel(x), 'Guardar fechas', true);
  onSubmit(f, async v => { const n = sc.items.map((o,i) => v['d_'+i] !== undefined ? {...o, due: date(v['d_'+i],'Fecha')} : o);
    await RTM.patch('schedules', id, {items:n}, 'Fechas del calendario capturadas'); done('Fechas guardadas'); }); };
A.fillDates = () => { const f = document.querySelector('#frm'); const en = f.q_en.value, me = f.q_me.value, sd = f.q_sd.value; let k = 0;
  f.querySelectorAll('input[name^=d_]').forEach(inp => { const kind = inp.dataset.kind;
    if (['apartado','enganche','anticipo'].includes(kind) && en) inp.value = en;
    if (kind === 'mensualidad' && me) { const n = parseInt((inp.closest('.row').textContent.match(/Mensualidad (\d+)\//)||[])[1]||'1',10); inp.value = RTM.addMonths(me, n-1); }
    if (kind === 'saldo' && sd) inp.value = sd; }); RTM.toast('Fechas llenadas; revisa y guarda'); };
A.projectImage = ({id}) => { if (!need('all')) return;
  const f = form('Imagen o logo del proyecto', `<label class="fl">Imagen (JPG, PNG o WebP)<input type="file" name="file" accept="image/*" required></label><p class="mut sm">Se muestra en la tarjeta y la ficha del proyecto. Desde el iPhone puedes elegirla de tus fotos.</p>`, RTM.projName(id), 'Subir');
  onSubmit(f, async () => { const file = f.querySelector('[name=file]').files[0]; if (!file) throw new Error('Elige una imagen'); if (!/^image\//.test(file.type)) throw new Error('Debe ser una imagen');
    const a = await S.assets.upload(file); await RTM.patch('projects', id, {imageAssetId:a.id, imageUrl:'/_blob/'+a.id}, 'Imagen del proyecto'); done('Imagen actualizada'); }); };

A.deleteUnit = async ({id}) => { if (S.role !== 'admin') return RTM.toast('Solo un administrador puede eliminar unidades.');
  const u = RTM.get('units', id); if (!u) return; const D = RTM.D(); const ds = D.dealsByUnit.get(id) || [];
  if (ds.length) return RTM.confirmBox('No se puede eliminar', `${esc(u.code)} tiene ${ds.length} operación(es) registradas (aunque estén canceladas). Para no perder el historial, márcala como <b>No disponible</b> en Editar.`, 'Entendido').then(()=>{});
  const docs = D.docsFor('unit', id).length;
  if (!await RTM.confirmBox('Eliminar unidad', `Se eliminará <b>${esc(u.code)}</b> del inventario de ${esc(RTM.projName(u.projectId))}${docs?` (sus ${docs} archivo(s) quedan guardados en Documentos)`:''}. Esta acción no se puede deshacer desde la app.`, 'Eliminar', true)) return;
  const p = RTM.get('projects', u.projectId);
  if (p && (p.blocks||[]).some(b => (b.unitIds||[]).includes(id))) await RTM.patch('projects', p.id, {blocks: p.blocks.map(b => ({...b, unitIds:(b.unitIds||[]).filter(x => x !== id)}))}, `Unidad ${u.code} quitada del paquete`);
  await S.db.doc('units/'+id).delete();
  await RTM.audit('units', id, 'eliminar', `Unidad ${u.code} eliminada`);
  RTM.toast(`${u.code} eliminada`); RTM.go('proyecto-'+u.projectId); };
})();
RTM.A.go = ({to}) => { location.hash = to; };
