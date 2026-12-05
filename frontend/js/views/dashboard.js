'use strict';

/**
 * Controlador de Vista de Usuario / Panel de Cliente (inicio.html).
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('cliente');
    if (!user) return;

    const greetingEl = document.getElementById('dashboard-greeting');
    const balanceEl = document.getElementById('dashboard-balance');
    const accountEl = document.getElementById('dashboard-account');
    const incomeEl = document.getElementById('dashboard-income');
    const expenseEl = document.getElementById('dashboard-expense');
    const toggleBtn = document.getElementById('btn-toggle-balance');
    const recentBody = document.getElementById('dashboard-recent-body');

    let balanceHidden = false;
    const formattedBalance = AppUI.formatMoney(user.Balance);

    if (greetingEl) {
        greetingEl.textContent = `Bienvenido, ${user.Nombre}`;
    }
    if (balanceEl) {
        balanceEl.textContent = formattedBalance;
    }
    if (accountEl) {
        accountEl.textContent = AppUI.formatAccount(user.Numero_cuenta);
    }

    if (toggleBtn && balanceEl) {
        toggleBtn.addEventListener('click', () => {
            balanceHidden = !balanceHidden;
            balanceEl.textContent = balanceHidden ? '$ •••••• MXN' : formattedBalance;
            const icon = toggleBtn.querySelector('i');
            if (icon) {
                icon.className = balanceHidden ? 'bi bi-eye-slash' : 'bi bi-eye';
            }
        });
    }

    const res = await AppAPI.getHistory();
    if (!res.status) {
        AppUI.showAlert('dashboard-alert', res.message || 'No fue posible cargar los movimientos.', 'danger');
        recentBody.replaceChildren(AppUI.createEmptyRow(4, 'No fue posible cargar la actividad reciente.'));
        return;
    }

    const movements = res.movements || [];
    let totalIncome = 0;
    let totalExpense = 0;
    movements.forEach((m) => {
        const amt = Number(m.cantidad) || 0;
        if (amt >= 0) totalIncome += amt;
        else totalExpense += Math.abs(amt);
    });

    if (incomeEl) incomeEl.textContent = AppUI.formatMoney(totalIncome);
    if (expenseEl) expenseEl.textContent = AppUI.formatMoney(totalExpense);

    AppUI.renderMovementsTable(recentBody, movements.slice(0, 5));
});
