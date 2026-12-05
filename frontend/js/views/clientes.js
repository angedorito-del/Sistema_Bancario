'use strict';

/**
 * Controlador de Vista de Administrador / Panel Admin (clientes.html).
 * Lista clientes vía AJAX y filtra dinámicamente.
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('administrador');
    if (!user) return;

    const searchInput = document.getElementById('clients-search');
    const refreshBtn = document.getElementById('btn-refresh-clients');
    const countEl = document.getElementById('clients-count');
    const tbody = document.getElementById('admin-clients-body');

    let allClients = [];

    const flashMsg = sessionStorage.getItem('bb_admin_flash_msg');
    if (flashMsg) {
        sessionStorage.removeItem('bb_admin_flash_msg');
        AppUI.showAlert('admin-alert', flashMsg, 'success');
        AppUI.showToast(flashMsg, 'success');
    }

    const clientDeleter = AppUI.createClientDeleter({
        alertId: 'admin-alert',
        onDeleted: async (_client, res) => {
            const okMsg = res.message || 'Cliente eliminado correctamente.';
            AppUI.showAlert('admin-alert', okMsg, 'success');
            AppUI.showToast(okMsg, 'success');
            await loadClients(false);
        },
        onError: async () => {
            await loadClients(false);
        }
    });

    function renderClients(clients) {
        if (countEl) countEl.textContent = String(clients.length);
        if (!clients.length) {
            tbody.replaceChildren(AppUI.createEmptyRow(6, 'No hay clientes registrados que coincidan con la búsqueda.'));
            return;
        }

        const rows = clients.map((c) => {
            const tr = document.createElement('tr');
            const balanceNum = Number(c.Balance) || 0;
            const isZeroBalance = AppUI.isZeroBalance(balanceNum);

            const tdId = document.createElement('td');
            tdId.className = 'bb-tabular text-body-secondary';
            tdId.textContent = String(c.ID_Usuario);

            const tdUser = document.createElement('td');
            const userDiv = document.createElement('div');
            userDiv.className = 'd-flex align-items-center gap-2';
            const avatar = document.createElement('span');
            avatar.className = 'bb-avatar';
            avatar.textContent = AppUI.getInitials(c.Nombre);
            const nameWrap = document.createElement('div');
            const strong = document.createElement('div');
            strong.className = 'fw-semibold';
            strong.textContent = c.Nombre;
            const sub = document.createElement('small');
            sub.className = 'text-body-secondary';
            sub.textContent = 'Cliente';
            nameWrap.append(strong, sub);
            userDiv.append(avatar, nameWrap);
            tdUser.appendChild(userDiv);

            const tdPhone = document.createElement('td');
            tdPhone.className = 'bb-tabular';
            tdPhone.textContent = c.Telefono || '—';

            const tdAcc = document.createElement('td');
            tdAcc.className = 'bb-tabular fw-medium';
            tdAcc.textContent = AppUI.formatAccount(c.Numero_cuenta);

            const tdBalance = document.createElement('td');
            const balBadge = document.createElement('span');
            balBadge.className = `badge bb-tabular ${isZeroBalance ? 'text-bg-secondary' : 'text-bg-success'}`;
            balBadge.textContent = AppUI.formatMoney(balanceNum);
            tdBalance.appendChild(balBadge);

            const tdActions = document.createElement('td');
            tdActions.className = 'text-end';

            const actionsWrap = document.createElement('div');
            actionsWrap.className = 'd-inline-flex align-items-center justify-content-end gap-2';

            const detailLink = document.createElement('a');
            detailLink.href = `cliente-detalle.html?id=${encodeURIComponent(c.ID_Usuario)}`;
            detailLink.className = 'btn btn-sm btn-outline-primary';
            detailLink.innerHTML = '<i class="bi bi-eye me-1"></i>Ver detalle';

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.innerHTML = '<i class="bi bi-trash me-1"></i>Eliminar';
            AppUI.configureDeleteClientButton(deleteBtn, balanceNum, 'btn btn-sm');
            deleteBtn.addEventListener('click', () => clientDeleter.requestDelete(c, deleteBtn));

            actionsWrap.append(detailLink, deleteBtn);
            tdActions.appendChild(actionsWrap);

            tr.append(tdId, tdUser, tdPhone, tdAcc, tdBalance, tdActions);
            return tr;
        });

        tbody.replaceChildren(...rows);
    }

    /**
     * Filtro dinámico del directorio (rúbrica: "opción de búsqueda/filtrado dinámico").
     * Se hace en el navegador sobre la lista ya cargada; el backend no cambia.
     * Busca por ID, usuario, teléfono o número de cuenta (ignora mayúsculas y guiones).
     */
    function applyClientFilter() {
        const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
        const qDigits = q.replace(/\D/g, '');
        const filtered = !q ? allClients : allClients.filter((c) => {
            const text = [c.ID_Usuario, c.Nombre, c.Telefono, c.Numero_cuenta].join(' ').toLowerCase();
            const digits = [c.Telefono, c.Numero_cuenta].join(' ').replace(/\D/g, '');
            return text.includes(q) || (qDigits.length > 0 && digits.includes(qDigits));
        });
        renderClients(filtered);
    }

    async function loadClients(showSpinner = false) {
        if (showSpinner) AppUI.setButtonBusy(refreshBtn, true, 'Actualizando...');
        tbody.replaceChildren(AppUI.createEmptyRow(6, 'Cargando clientes...'));

        try {
            const res = await AppAPI.getAdminClients();
            if (!res.status) {
                AppUI.showAlert('admin-alert', res.message || 'No se pudo cargar el listado de clientes.', 'danger');
                tbody.replaceChildren(AppUI.createEmptyRow(6, 'Error al cargar clientes.'));
                return;
            }
            allClients = res.clients || [];
            applyClientFilter();
        } finally {
            if (showSpinner) AppUI.setButtonBusy(refreshBtn, false);
        }
    }

    if (searchInput) {
        searchInput.addEventListener('input', applyClientFilter);
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => loadClients(true));
    }

    await loadClients(false);
});
