/* Micrófono de alta precisión: dictar en cualquier campo de texto de la app.
   Tocas el micrófono, hablas lo que quieras, tocas ✓ y el texto aparece en el campo.
   Usa el mismo transcriptor que las notas de voz (OpenAI), no el dictado del iPhone. */
(function () {
const RTM = window.RTM, $ = s => document.querySelector(s);
const MIC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const D = { on: false, busy: false, field: null, btn: null, rec: null, stream: null, chunks: [], t0: 0, timer: null };
const fmt = n => `${Math.floor(n / 60)}:${String(Math.floor(n) % 60).padStart(2, '0')}`;
/* Micrófono reutilizable: el iPhone pide permiso cada vez que una app web abre el micrófono de cero.
   Lo abrimos una sola vez y lo dejamos "en pausa" entre usos; se suelta cuando la app se va al fondo. */
const micGet = async () => { const M = window.__mic || (window.__mic = { s:null });
  if (!M.ev) { M.ev = 1; document.addEventListener('visibilitychange', () => { if (document.hidden && M.s && !M.uso) { try { M.s.getTracks().forEach(t => t.stop()); } catch (e) {} M.s = null; } }); }
  if (!(M.s && M.s.getAudioTracks().some(t => t.readyState === 'live'))) M.s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  M.uso = true; M.s.getAudioTracks().forEach(t => { t.enabled = true; }); return M.s; };
const micSoltar = () => { const M = window.__mic; if (!M || !M.s) return; M.uso = false; M.s.getAudioTracks().forEach(t => { t.enabled = false; }); if (document.hidden) { try { M.s.getTracks().forEach(t => t.stop()); } catch (e) {} M.s = null; } };
const stopStream = () => { try { D.stream && micSoltar(); } catch {} D.stream = null; };
const paint = () => document.querySelectorAll('.dmic').forEach(b => {
  const mine = b === D.btn;
  b.classList.toggle('on', mine && D.on); b.classList.toggle('busy', mine && D.busy);
  b.disabled = (D.on || D.busy) && !mine;
  b.classList.toggle('retry', !!b._retry && !mine);
  b.innerHTML = mine && D.busy ? '<span class="dspin"></span>' : !mine && b._retry ? '↻' : mine && D.on ? `<span class="dt">${fmt((Date.now() - D.t0) / 1000)}</span><b>✓</b>` : MIC;
  b.setAttribute('aria-label', mine && D.on ? 'Terminar de dictar' : 'Dictar con el micrófono de alta precisión');
  const x = b.parentElement && b.parentElement.querySelector('.dmicx'); if (x) x.hidden = !(mine && D.on); });

async function start(btn, field) {
  if (D.on || D.busy) return;
  if (!(navigator.mediaDevices && window.MediaRecorder)) return RTM.toast('Este teléfono no permite grabar desde la app');
  if (!RTM.oaKey || !RTM.oaKey()) {
    RTM.toast('Para el micrófono de alta precisión falta la clave de OpenAI (la de tu app de Finanzas)');
    if (RTM.openKeys && RTM.S && RTM.S.role === 'admin') { if (!$('#modal').hidden) RTM.closeModal(); RTM.openKeys(); }
    return; }
  try { D.stream = await micGet(); }
  catch { return RTM.toast('Dale permiso de micrófono a la app (Ajustes del iPhone → Safari → Micrófono)'); }
  if (window.speechSynthesis) speechSynthesis.cancel();
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  D.chunks = []; D.rec = new MediaRecorder(D.stream, mime ? { mimeType: mime } : undefined);
  D.rec.ondataavailable = e => { if (e.data && e.data.size) D.chunks.push(e.data); };
  D.rec.onerror = () => finish(true); try { D.stream.getAudioTracks()[0].onended = () => D.on && finish(true); } catch {}
  D.rec.start(250); D.on = true; D.t0 = Date.now(); D.btn = btn; D.field = field;
  clearInterval(D.timer); D.timer = setInterval(() => { if (!D.btn || !D.btn.isConnected) return finish(true); paint(); if ((Date.now() - D.t0) > 600000) finish(true); }, 250);
  paint(); }

function finish(keep) {
  if (!D.on) return; const r = D.rec, secs = (Date.now() - D.t0) / 1000; clearInterval(D.timer); D.on = false;
  r.onstop = async () => { stopStream(); const blob = new Blob(D.chunks, { type: r.mimeType || 'audio/mp4' }); D.chunks = [];
    if (!keep || secs < 0.8 || !blob.size) { if (keep) RTM.toast('Muy cortito, no alcancé a escuchar'); D.btn = null; return paint(); }
    D.busy = true; paint();
    await run(D.btn, D.field, blob); };
  try { r.stop(); } catch { stopStream(); D.btn = null; paint(); } }

async function run(btn, field, blob) {
  D.busy = true; D.btn = btn; paint();
  try { const text = await RTM.transcribe(blob); btn._retry = null; if (text) insert(field, text); else RTM.toast('No se escuchó nada'); }
  catch (e) { btn._retry = blob; RTM.toast(e.message); }
  D.busy = false; D.btn = null; paint(); }
function insert(f, text) {
  if (!f || !f.isConnected) return RTM.toast('Dictado: ' + text);
  const v = f.value || '', a = f.selectionStart ?? v.length, b = f.selectionEnd ?? v.length;
  const before = v.slice(0, a), after = v.slice(b);
  const pre = before && !/\s$/.test(before) ? ' ' : '', post = after && !/^\s/.test(after) ? ' ' : '';
  f.value = before + pre + text + post + after;
  const p = (before + pre + text).length; try { f.focus({ preventScroll: true }); f.setSelectionRange(p, p); } catch {}
  f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); }

/* Ponerle micrófono a cada campo de texto (no al chat del asistente, que ya tiene sus notas de voz) */
const SKIP = '#aiq, [readonly], [disabled], [type=password]';
function attach() {
  document.querySelectorAll('textarea, #q').forEach(f => {
    if (f.dataset.dmic || f.matches(SKIP)) return; f.dataset.dmic = '1';
    const host = f.id === 'q' ? f.parentElement : f.closest('label') || f.parentElement;
    host.classList.add('dmhost'); if (f.id === 'q') host.classList.add('dmq');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dmic'; b.innerHTML = MIC; b.setAttribute('aria-label', 'Dictar con el micrófono de alta precisión');
    const x = document.createElement('button'); x.type = 'button'; x.className = 'dmicx'; x.hidden = true; x.textContent = '✕'; x.setAttribute('aria-label', 'Cancelar dictado');
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (D.on && D.btn === b) return finish(true); if (b._retry && !D.on && !D.busy) return run(b, f, b._retry); start(b, f); });
    x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); finish(false); });
    f.after(b, x); }); }
new MutationObserver(() => { clearTimeout(attach._t); attach._t = setTimeout(attach, 30); }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', attach); attach();
RTM.dictar = { stop: () => finish(false) };
})();
