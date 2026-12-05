'use strict';

/**
 * Controlador de Vista de Detalle de Cliente (cliente-detalle.html) para Administrador.
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('administrador');
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const clientId = parseInt(params.get('id') || '0', 10);
    if (!clientId) {
        window.location.replace('clientes.html');
        return;
    }

    const avatarEl = document.getElementById('detail-avatar');
    const usernameEl = document.getElementById('detail-username');
    const handleEl = document.getElementById('detail-user-handle');
    const accountEl = document.getElementById('detail-account');
    const phoneEl = document.getElementById('detail-phone');
    const balanceEl = document.getElementById('detail-balance');
    const deleteBtn = document.getElementById('btn-delete-client');
    const deleteHintEl = document.getElementById('detail-delete-hint');

    const countEl = document.getElementById('detail-movements-count');
    const searchEl = document.getElementById('detail-movements-search');
    const filterGroup = document.getElementById('detail-filter-group');
    const tbody = document.getElementById('detail-movements-body');

    let currentClient = null;
    let clientMovements = [];
    let activeFilter = 'todos';

    function syncDeleteControls(client) {
        if (!deleteBtn) return;
        const zeroBalance = AppUI.isZeroBalance(client.Balance);
        AppUI.configureDeleteClientButton(deleteBtn, client.Balance, 'btn w-100');
        deleteBtn.classList.remove('d-none');
        if (deleteHintEl) {
            deleteHintEl.textContent = zeroBalance
                ? 'La cuenta no tiene dinero ingresado ($0.00 MXN) y puede eliminarse.'
                : 'No se puede eliminar mientras la cuenta tenga dinero ingresado.';
            deleteHintEl.classList.remove('d-none');
        }
    }

    function renderFilteredMovements() {
        const query = searchEl ? searchEl.value : '';
        const filtered = clientMovements.filter((m) => AppUI.movementMatchesFilter(m, activeFilter, query));
        if (countEl) countEl.textContent = String(filtered.length);
        AppUI.renderMovementsTable(tbody, filtered);
    }

    async function loadClientDetail(clearAlert = true) {
        if (clearAlert) AppUI.showAlert('detail-alert', '');
        const res = await AppAPI.getClientDetails(clientId);
        if (!res.status || !res.client) {
            currentClient = null;
            if (deleteBtn) deleteBtn.classList.add('d-none');
            if (deleteHintEl) deleteHintEl.classList.add('d-none');
            AppUI.showAlert('detail-alert', res.message || 'Cliente no encontrado.', 'danger');
            tbody.replaceChildren(AppUI.createEmptyRow(4, 'No se pudo cargar el expediente del cliente.'));
            return false;
        }

        currentClient = res.client;
        clientMovements = res.movements || [];

        const balanceNum = Number(currentClient.Balance) || 0;

        avatarEl.textContent = AppUI.getInitials(currentClient.Nombre);
        usernameEl.textContent = currentClient.Nombre;
        handleEl.textContent = `@${currentClient.Nombre}`;
        accountEl.textContent = AppUI.formatAccount(currentClient.Numero_cuenta);
        phoneEl.textContent = currentClient.Telefono || '—';
        balanceEl.textContent = AppUI.formatMoney(balanceNum);

        syncDeleteControls(currentClient);
        renderFilteredMovements();
        return true;
    }

    const clientDeleter = AppUI.createClientDeleter({
        alertId: 'detail-alert',
        onDeleted: async (_client, res) => {
            sessionStorage.setItem('bb_admin_flash_msg', res.message || 'Cliente eliminado correctamente.');
            window.location.replace('clientes.html');
        },
        onError: async () => {
            await loadClientDetail(false);
        }
    });

    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            if (currentClient) {
                clientDeleter.requestDelete(currentClient, deleteBtn);
            }
        });
    }

    if (searchEl) {
        searchEl.addEventListener('input', renderFilteredMovements);
    }

    if (filterGroup) {
        filterGroup.querySelectorAll('button[data-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                filterGroup.querySelectorAll('button[data-filter]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                activeFilter = btn.dataset.filter || 'todos';
                renderFilteredMovements();
            });
        });
    }

    await loadClientDetail();
});
