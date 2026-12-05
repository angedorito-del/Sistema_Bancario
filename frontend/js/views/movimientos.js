'use strict';

/**
 * Controlador de Vista de Movimientos (movimientos.html).
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('cliente');
    if (!user) return;

    const accountEl = document.getElementById('movements-account');
    const countEl = document.getElementById('movements-count');
    const searchEl = document.getElementById('movements-search');
    const filterGroup = document.getElementById('movements-filter-group');
    const refreshBtn = document.getElementById('btn-refresh-movements');
    const tbody = document.getElementById('movements-table-body');

    let allMovements = [];
    let activeFilter = 'todos';

    if (accountEl) {
        accountEl.textContent = AppUI.formatAccount(user.Numero_cuenta);
    }

    function applyFilters() {
        const query = searchEl ? searchEl.value : '';
        const filtered = allMovements.filter((m) => AppUI.movementMatchesFilter(m, activeFilter, query));
        if (countEl) countEl.textContent = String(filtered.length);
        AppUI.renderMovementsTable(tbody, filtered);
    }

    async function loadHistory(showSpinner = false) {
        if (showSpinner) AppUI.setButtonBusy(refreshBtn, true, 'Actualizando...');
        tbody.replaceChildren(AppUI.createEmptyRow(4, 'Cargando movimientos...'));

        try {
            const res = await AppAPI.getHistory();
            if (!res.status) {
                AppUI.showAlert('movements-alert', res.message || 'No fue posible cargar el historial.', 'danger');
                tbody.replaceChildren(AppUI.createEmptyRow(4, 'Error al cargar movimientos.'));
                return;
            }
            AppUI.showAlert('movements-alert', '');
            allMovements = res.movements || [];
            applyFilters();
        } finally {
            if (showSpinner) AppUI.setButtonBusy(refreshBtn, false);
        }
    }

    if (searchEl) {
        searchEl.addEventListener('input', applyFilters);
    }

    if (filterGroup) {
        filterGroup.querySelectorAll('button[data-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                filterGroup.querySelectorAll('button[data-filter]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                activeFilter = btn.dataset.filter || 'todos';
                applyFilters();
            });
        });
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => loadHistory(true));
    }

    await loadHistory(false);
});
