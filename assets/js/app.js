'use strict';

let currentUser = null;
let selectedTarget = null;   // { account_number, username, account_formatted }

const API_URL = 'controllers/ApiController.php';

// Configuración del encabezado de cada una de las 8 vistas
const VIEWS = {
    'view-login':         { title: () => 'TERMINAL BANCARIA // ACCESO AL SISTEMA', tag: '[v1.0]' },
    'view-register':      { title: () => 'TERMINAL BANCARIA // REGISTRO DE ASOCIADO', tag: '[NUEVO]' },
    'view-user':          { title: () => `CONSOLA DE CLIENTE // BIENVENIDO: ${(currentUser?.username || '').toUpperCase()}`, action: '[SALIR]', onAction: () => logout() },
    'view-admin':         { title: () => 'CONSOLA ADMINISTRATIVA // DIRECTORIO DE CLIENTES', action: '[SALIR]', onAction: () => logout() },
    'view-movements':     { title: () => `HISTORIAL DE MOVIMIENTOS // CUENTA: ${formatAccount(currentUser?.account_number)}`, action: '[VOLVER]', onAction: () => showView('view-user') },
    'view-transfer':      { title: () => 'TRANSFERENCIA ENTRE ASOCIADOS', action: '[VOLVER]', onAction: () => showView('view-user') },
    'view-deposit':       { title: () => 'INGRESO DE CAPITAL MEDIANTE CÓDIGO', action: '[VOLVER]', onAction: () => showView('view-user') },
    'view-client-detail': { title: () => 'EXPEDIENTE DE CLIENTE // AUDITORÍA ADMINISTRATIVA', action: '[VOLVER A CLIENTES]', onAction: () => loadAdminClients() },
};

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

async function apiRequest(action, data = {}) {
    try {
        const response = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(data)
        });
        const json = await response.json();
        if (response.status === 401 && json.auth === false && currentUser) {
            // La sesión expiró en el servidor: regresar al login
            resetClientState();
            showView('view-login');
        }
        return json;
    } catch (err) {
        return { status: false, message: 'No se pudo comunicar con el servidor. Verifique que Apache y MySQL estén activos.' };
    }
}

let alertTimer = null;
function showAlert(msg, ok = false) {
    const box = $('global-alert');
    box.textContent = msg;
    box.className = 'alert-box ' + (ok ? 'ok' : 'error');
    box.style.display = 'block';
    clearTimeout(alertTimer);
    alertTimer = setTimeout(hideAlert, 6000);
}
function hideAlert() {
    $('global-alert').style.display = 'none';
}

const moneyFmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function formatMoney(value, signed = false) {
    const n = Number(value) || 0;
    const sign = signed ? (n < 0 ? '-' : '+') : (n < 0 ? '-' : '');
    return `${sign}$${moneyFmt.format(Math.abs(n))} MXN`;
}

function formatAccount(n) {
    if (!n) return '—';
    const s = String(n);
    return s.length === 12 ? `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}` : s;
}

function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v);
    });
    children.forEach(c => node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return node;
}

function emptyRow(tbody, cols, text) {
    tbody.replaceChildren(el('tr', {}, [el('td', { className: 'empty', colspan: String(cols), text })]));
}

async function withBusy(form, fn) {
    const buttons = form.querySelectorAll('button');
    buttons.forEach(b => b.disabled = true);
    try { return await fn(); }
    finally { buttons.forEach(b => b.disabled = false); }
}

/* ------------------------------------------------------------------ */
/* Navegación entre vistas                                             */
/* ------------------------------------------------------------------ */

function showView(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    $(viewId).classList.add('active');

    const cfg = VIEWS[viewId];
    $('header-title').textContent = cfg.title();
    $('header-tag').textContent = cfg.tag || '';
    $('header-tag').classList.toggle('hidden', !cfg.tag);
    const actionBtn = $('header-action');
    actionBtn.textContent = cfg.action || '';
    actionBtn.classList.toggle('hidden', !cfg.action);
    actionBtn.onclick = cfg.onAction || null;

    // Cargas al entrar a cada vista
    if (viewId === 'view-user') refreshSession();
    if (viewId === 'view-movements') loadMovements();
    if (viewId === 'view-transfer') resetTransferForm();
    if (viewId === 'view-deposit') $('form-deposit').reset();

    const firstInput = $(viewId).querySelector('input');
    if (firstInput && window.matchMedia('(pointer: fine)').matches) firstInput.focus();
}

function toggleAdminField() {
    const checked = $('reg-is-admin').checked;
    $('admin-code-group').classList.toggle('hidden', !checked);
    if (!checked) $('reg-admin-code').value = '';
}

/* ------------------------------------------------------------------ */
/* Autenticación                                                       */
/* ------------------------------------------------------------------ */

async function registerUser(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const payload = {
        username: $('reg-username').value.trim(),
        password: $('reg-password').value,
        phone: $('reg-phone').value.trim(),
        is_admin: $('reg-is-admin').checked,
        admin_code: $('reg-admin-code').value.trim()
    };
    const res = await withBusy(form, () => apiRequest('register', payload));
    showAlert(res.message, res.status);
    if (res.status) {
        form.reset();
        toggleAdminField();
        $('login-username').value = payload.username;
        showView('view-login');
        $('login-password').focus();
    }
}

async function login(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const res = await withBusy(form, () => apiRequest('login', {
        username: $('login-username').value.trim(),
        password: $('login-password').value
    }));
    if (!res.status) return showAlert(res.message);

    hideAlert();
    form.reset();
    enterSession(res.user);
}

function enterSession(user) {
    currentUser = user;
    if (currentUser.role === 'admin') {
        loadAdminClients();
    } else {
        renderUserDashboard();
        showView('view-user');
    }
}

async function logout() {
    await apiRequest('logout');
    resetClientState();
    showView('view-login');
    showAlert('Sesión cerrada correctamente.', true);
}

function resetClientState() {
    currentUser = null;
    selectedTarget = null;
}

/* ------------------------------------------------------------------ */
/* Panel del cliente                                                   */
/* ------------------------------------------------------------------ */

function renderUserDashboard() {
    if (!currentUser) return;
    $('user-account').textContent = formatAccount(currentUser.account_number);
    $('user-balance').textContent = formatMoney(currentUser.balance);
    $('transfer-available').textContent = formatMoney(currentUser.balance);
}

async function refreshSession() {
    const res = await apiRequest('session_info');
    if (res.status) {
        currentUser = res.user;
        renderUserDashboard();
    }
}

async function loadMovements() {
    const tbody = $('movements-body');
    emptyRow(tbody, 3, 'Cargando movimientos...');
    const res = await apiRequest('history');
    if (!res.status) {
        emptyRow(tbody, 3, res.message || 'No fue posible cargar el historial.');
        return;
    }
    renderMovements(tbody, res.movements, true);
}

function renderMovements(tbody, movements, signed) {
    if (!movements.length) {
        emptyRow(tbody, 3, 'Sin movimientos registrados en esta cuenta.');
        return;
    }
    tbody.replaceChildren(...movements.map(m => {
        let detalle;
        if (m.tipo === 'deposito') {
            detalle = `${m.contraparte_usuario} (${m.contraparte_cuenta})`;
        } else if (m.tipo === 'transferencia_recibida') {
            detalle = `${m.contraparte_usuario} (${m.contraparte_cuenta}) - Recibido`;
        } else {
            detalle = `${m.contraparte_usuario} (${m.contraparte_cuenta})`;
        }
        return el('tr', {}, [
            el('td', { className: 'num', text: m.fecha }),
            el('td', { className: 'num ' + (m.cantidad < 0 ? 'neg' : 'pos'), text: formatMoney(m.cantidad, signed) }),
            el('td', { text: detalle })
        ]);
    }));
}

/* ------------------------------------------------------------------ */
/* Transferencias con búsqueda AJAX en tiempo real                     */
/* ------------------------------------------------------------------ */

let searchTimer = null;
let searchSeq = 0;
let focusedIndex = -1;

function resetTransferForm() {
    $('form-transfer').reset();
    selectedTarget = null;
    $('transfer-search').classList.remove('selected');
    closeResults();
    renderUserDashboard();
}

function closeResults() {
    $('transfer-results').classList.add('hidden');
    $('transfer-search').setAttribute('aria-expanded', 'false');
    focusedIndex = -1;
}

function onSearchInput() {
    // Al escribir de nuevo se descarta la selección previa
    if (selectedTarget) {
        selectedTarget = null;
        $('transfer-search').classList.remove('selected');
    }
    clearTimeout(searchTimer);
    const q = $('transfer-search').value.trim();
    if (!q) return closeResults();
    searchTimer = setTimeout(() => runSearch(q), 250);
}

async function runSearch(q) {
    const seq = ++searchSeq;
    const res = await apiRequest('search_clients', { query: q });
    if (seq !== searchSeq) return; // respuesta obsoleta
    const list = $('transfer-results');
    focusedIndex = -1;

    if (!res.status) {
        list.replaceChildren(el('li', { className: 'none', text: res.message }));
    } else if (!res.results.length) {
        list.replaceChildren(el('li', { className: 'none', text: 'Sin coincidencias.' }));
    } else {
        list.replaceChildren(...res.results.map(r => el('li', {
            role: 'option',
            text: `${r.username} (${r.account_formatted})`,
            onmousedown: (ev) => { ev.preventDefault(); selectRecipient(r); }
        })));
    }
    list.classList.remove('hidden');
    $('transfer-search').setAttribute('aria-expanded', 'true');
}

function selectRecipient(r) {
    selectedTarget = r;
    const input = $('transfer-search');
    input.value = `${r.username} (${r.account_formatted}) - Seleccionado`;
    input.classList.add('selected');
    closeResults();
    $('transfer-amount').focus();
}

function onSearchKeydown(e) {
    const list = $('transfer-results');
    const items = [...list.querySelectorAll('li[role="option"]')];
    if (list.classList.contains('hidden') || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        focusedIndex = (focusedIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((li, i) => li.classList.toggle('focused', i === focusedIndex));
        items[focusedIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && focusedIndex >= 0) {
        e.preventDefault();
        items[focusedIndex].dispatchEvent(new MouseEvent('mousedown'));
    } else if (e.key === 'Escape') {
        closeResults();
    }
}

async function submitTransfer(e) {
    e.preventDefault();
    if (!selectedTarget) return showAlert('Seleccione un destinatario de la lista de resultados.');
    const amount = parseFloat($('transfer-amount').value);
    if (!(amount > 0)) return showAlert('Ingrese un monto válido mayor a cero.');
    if (currentUser && amount > Number(currentUser.balance)) return showAlert('Saldo insuficiente para realizar la transferencia.');

    const res = await withBusy(e.currentTarget, () => apiRequest('transfer', {
        target: selectedTarget.account_number,
        amount
    }));
    showAlert(res.message, res.status);
    if (res.status) {
        await refreshSession();
        resetTransferForm();
    }
}

/* ------------------------------------------------------------------ */
/* Depósitos                                                           */
/* ------------------------------------------------------------------ */

async function submitDeposit(e) {
    e.preventDefault();
    const amount = parseFloat($('deposit-amount').value);
    const code = $('deposit-code').value.trim();
    if (!(amount > 0)) return showAlert('La cantidad a ingresar debe ser mayor a 0.');
    if (!code) return showAlert('Ingrese el código de validación.');

    const form = e.currentTarget;
    const res = await withBusy(form, () => apiRequest('deposit', { amount, code }));
    showAlert(res.message, res.status);
    if (res.status) {
        form.reset();
        await refreshSession();
        showView('view-user');
    }
}

/* ------------------------------------------------------------------ */
/* Administración                                                      */
/* ------------------------------------------------------------------ */

async function loadAdminClients() {
    showView('view-admin');
    const tbody = $('admin-clients-body');
    emptyRow(tbody, 6, 'Cargando clientes...');
    const res = await apiRequest('admin_clients');
    if (!res.status) {
        emptyRow(tbody, 6, res.message || 'No fue posible cargar los clientes.');
        return;
    }
    if (!res.clients.length) {
        emptyRow(tbody, 6, 'Aún no hay clientes registrados.');
        return;
    }
    tbody.replaceChildren(...res.clients.map(c => el('tr', {}, [
        el('td', { text: String(c.id) }),
        el('td', { text: c.username }),
        el('td', { text: c.phone }),
        el('td', { className: 'num', text: c.account_formatted }),
        el('td', { className: 'num', text: formatMoney(c.balance).replace(' MXN', '') }),
        el('td', {}, [el('button', { type: 'button', className: 'btn-secondary', text: '[ Detalles de cliente ]', onclick: () => loadClientDetails(c.id) })])
    ])));
}

async function loadClientDetails(userId) {
    const res = await apiRequest('client_details', { user_id: userId });
    if (!res.status) return showAlert(res.message);
    const c = res.client;
    $('detail-username').textContent = c.username;
    $('detail-phone').textContent = c.phone;
    $('detail-account').textContent = c.account_formatted;
    $('detail-balance').textContent = formatMoney(c.balance);
    renderMovements($('detail-movements-body'), res.movements, true);
    showView('view-client-detail');
}

/* ------------------------------------------------------------------ */
/* Inicialización                                                      */
/* ------------------------------------------------------------------ */

document.addEventListener('DOMContentLoaded', async () => {
    $('form-login').addEventListener('submit', login);
    $('form-register').addEventListener('submit', registerUser);
    $('form-transfer').addEventListener('submit', submitTransfer);
    $('form-deposit').addEventListener('submit', submitDeposit);
    $('reg-is-admin').addEventListener('change', toggleAdminField);
    $('reg-phone').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });

    const search = $('transfer-search');
    search.addEventListener('input', onSearchInput);
    search.addEventListener('keydown', onSearchKeydown);
    search.addEventListener('blur', () => setTimeout(closeResults, 100));

    document.querySelectorAll('[data-goto]').forEach(btn =>
        btn.addEventListener('click', () => { hideAlert(); showView(btn.dataset.goto); })
    );

    // Restaurar sesión activa si el usuario recarga la página
    const res = await apiRequest('session_info');
    if (res.status) enterSession(res.user);
    else showView('view-login');
});
