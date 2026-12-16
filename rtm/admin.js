/* RTM: administración de usuarios (versión independiente) */
'use strict';
(() => {
if (!window.RTM_STANDALONE) return;
const { esc } = RTM, A = RTM.A, sb = RTM_STANDALONE.sb;
const ROLES = {admin:'Administrador', secretaria:'Secretaria', consulta:'Consulta', pendiente:'Pendiente (sin acceso)'};
let users = null, loading = false;
const load = async () => { if (loading) return; loading = true; const { data } = await sb.from('profiles').select('*').order('created_at'); users = data || []; loading = false; paint(); };
const paint = () => { const el = document.getElementById('userscard'); if (!el) return; if (!users) { load(); return; }
  const me = RTM_STANDALONE.session.user.id;
  el.innerHTML = `<h3>Usuarios</h3><p class="mut sm">Quien se registre con su correo en la app aparece aquí como pendiente; tú decides su rol. Comparte la liga de la app con tu secretaria para que cree su cuenta.</p><div class="list">${users.map(u => `<div><div style="flex:1"><b>${esc(u.name || u.email)}</b><div class="sm mut">${esc(u.email)}</div></div>${u.user_id === me ? RTM.pill('Tú · ' + ROLES[u.role]) : `<select class="inp" style="width:auto" data-act="setRole" data-id="${esc(u.user_id)}">${Object.entries(ROLES).map(([k,l]) => `<option value="${k}" ${u.role===k?'selected':''}>${l}</option>`).join('')}</select>`}</div>`).join('')}</div>`; };
new MutationObserver(() => { const el = document.getElementById('userscard'); if (el && !el.dataset.done) { el.dataset.done = '1'; paint(); } }).observe(document.getElementById('main'), { childList: true, subtree: true });
A.setRole = async (d, el) => { const { error } = await sb.from('profiles').update({ role: el.value }).eq('user_id', d.id); if (error) RTM.toast('No se pudo cambiar: ' + error.message); else { RTM.toast('Rol actualizado'); users = null; } };
A.signOut = async () => { if (await RTM.confirmBox('Cerrar sesión', 'Tendrás que volver a entrar con tu correo y contraseña.', 'Cerrar sesión')) await RTM_STANDALONE.signOut(); };
})();
