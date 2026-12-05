'use strict';

/**
 * Controlador de Vista de Depósito (depositar.html).
 * Valida monto y código de depósito contra el backend y confirma mediante modal Bootstrap.
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('cliente');
    if (!user) return;

    const form = document.getElementById('form-deposit');
    const accountEl = document.getElementById('deposit-account');
    const currentBalanceEl = document.getElementById('deposit-current-balance');
    const amountInput = document.getElementById('deposit-amount');
    const codeInput = document.getElementById('deposit-code');
    const submitBtn = document.getElementById('btn-deposit-submit');

    const summaryAccountEl = document.getElementById('summary-deposit-account');
    const summaryAmountEl = document.getElementById('summary-deposit-amount');
    const summaryProjectedEl = document.getElementById('summary-deposit-projected');

    const modalEl = document.getElementById('confirmDepositModal');
    const confirmModalBtn = document.getElementById('btn-confirm-deposit');
    const confirmModal = modalEl && window.bootstrap ? new window.bootstrap.Modal(modalEl) : null;

    let currentBalance = Number(user.Balance) || 0;

    function refreshSummary() {
        const formattedAccount = AppUI.formatAccount(user.Numero_cuenta);
        accountEl.textContent = formattedAccount;
        summaryAccountEl.textContent = formattedAccount;
        currentBalanceEl.textContent = AppUI.formatMoney(currentBalance);

        const amt = parseFloat(amountInput.value);
        const validAmt = !Number.isNaN(amt) && amt > 0 ? amt : 0;
        summaryAmountEl.textContent = AppUI.formatMoney(validAmt);
        summaryProjectedEl.textContent = AppUI.formatMoney(currentBalance + validAmt);
    }

    function validateAmount() {
        const raw = amountInput.value.trim();
        const amt = parseFloat(raw);
        if (!raw || Number.isNaN(amt) || amt <= 0) {
            AppUI.setFieldInvalid(amountInput, 'Ingresa una cantidad válida mayor a $0.00 MXN.');
            return false;
        }
        if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
            AppUI.setFieldInvalid(amountInput, 'El monto puede tener máximo 2 decimales.');
            return false;
        }
        return true;
    }

    amountInput.addEventListener('input', () => {
        AppUI.setFieldValid(amountInput);
        refreshSummary();
    });

    codeInput.addEventListener('input', () => {
        AppUI.setFieldValid(codeInput);
    });

    async function executeDeposit() {
        const amount = parseFloat(amountInput.value);
        const code = codeInput.value.trim();

        AppUI.setButtonBusy(submitBtn, true, 'Validando...');
        AppUI.setButtonBusy(confirmModalBtn, true, 'Acreditando...');

        try {
            const res = await AppAPI.deposit(amount, code);
            if (confirmModal) confirmModal.hide();

            if (!res.status) {
                AppUI.showAlert('deposit-alert', res.message || 'No se pudo acreditar el depósito.', 'danger');
                return;
            }

            if (res.Balance !== undefined) {
                currentBalance = Number(res.Balance);
            } else {
                const session = await AppAPI.getSession();
                if (session.status && session.user) {
                    currentBalance = Number(session.user.Balance);
                }
            }

            form.reset();
            AppUI.clearValidation(form);
            AppUI.showAlert('deposit-alert', res.message, 'success');
            AppUI.showToast('Depósito acreditado correctamente.', 'success');
            refreshSummary();
        } finally {
            AppUI.setButtonBusy(submitBtn, false);
            AppUI.setButtonBusy(confirmModalBtn, false);
        }
    }

    form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        AppUI.clearValidation(form);
        AppUI.showAlert('deposit-alert', '');

        let ok = validateAmount();
        const code = codeInput.value.trim();
        if (!code) {
            AppUI.setFieldInvalid(codeInput, 'Ingresa el código de validación proporcionado por el banco.');
            ok = false;
        }
        if (!ok) return;

        if (confirmModal) {
            document.getElementById('modal-deposit-account').textContent = AppUI.formatAccount(user.Numero_cuenta);
            document.getElementById('modal-deposit-amount').textContent = AppUI.formatMoney(parseFloat(amountInput.value));
            document.getElementById('modal-deposit-code').textContent = code;
            confirmModal.show();
        } else {
            executeDeposit();
        }
    });

    if (confirmModalBtn) {
        confirmModalBtn.addEventListener('click', executeDeposit);
    }

    refreshSummary();
});
