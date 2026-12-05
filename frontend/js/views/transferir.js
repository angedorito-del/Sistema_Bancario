'use strict';

/**
 * Controlador de Vista de Transferencias (transferir.html).
 * Incluye búsqueda AJAX en tiempo real y confirmación mediante modal Bootstrap.
 */
document.addEventListener('DOMContentLoaded', async () => {
    const user = await AppUI.requireAuth('cliente');
    if (!user) return;

    const form = document.getElementById('form-transfer');
    const searchInput = document.getElementById('transfer-search');
    const searchBtn = document.getElementById('btn-search-recipient');
    const resultsList = document.getElementById('transfer-results');
    const recipientCard = document.getElementById('transfer-recipient-card');
    const recipientAvatar = document.getElementById('recipient-avatar');
    const recipientName = document.getElementById('recipient-name');
    const recipientAccount = document.getElementById('recipient-account');
    const clearRecipientBtn = document.getElementById('btn-clear-recipient');
    const amountInput = document.getElementById('transfer-amount');
    const availableEl = document.getElementById('transfer-available');
    const submitBtn = document.getElementById('btn-transfer-submit');

    // Resumen lateral y modal
    const summaryOrigin = document.getElementById('summary-origin');
    const summaryTarget = document.getElementById('summary-target');
    const summaryAmount = document.getElementById('summary-amount');
    const summaryTotal = document.getElementById('summary-total');
    const modalEl = document.getElementById('confirmTransferModal');
    const confirmModalBtn = document.getElementById('btn-confirm-transfer');
    const confirmModal = modalEl && window.bootstrap ? new window.bootstrap.Modal(modalEl) : null;

    let currentBalance = Number(user.Balance) || 0;
    let selectedRecipient = null;
    let searchTimer = null;
    let searchSeq = 0;
    let focusedIndex = -1;

    function getTargetValue() {
        return selectedRecipient ? selectedRecipient.Numero_cuenta : searchInput.value.trim();
    }

    function refreshSummary() {
        availableEl.textContent = AppUI.formatMoney(currentBalance);
        summaryOrigin.textContent = AppUI.formatAccount(user.Numero_cuenta);

        const rawTarget = searchInput.value.trim();
        summaryTarget.textContent = selectedRecipient
            ? `${selectedRecipient.Nombre} (${selectedRecipient.Numero_cuenta})`
            : (rawTarget || 'Sin seleccionar');

        const amt = parseFloat(amountInput.value);
        const validAmt = !Number.isNaN(amt) && amt > 0 ? amt : 0;
        const formatted = AppUI.formatMoney(validAmt);
        summaryAmount.textContent = formatted;
        summaryTotal.textContent = formatted;
    }

    function closeDropdown() {
        resultsList.classList.add('d-none');
        searchInput.setAttribute('aria-expanded', 'false');
        focusedIndex = -1;
    }

    function selectRecipient(recipient) {
        selectedRecipient = recipient;
        searchInput.value = `${recipient.Nombre} (${recipient.Numero_cuenta})`;
        AppUI.setFieldValid(searchInput);

        recipientAvatar.textContent = AppUI.getInitials(recipient.Nombre);
        recipientName.textContent = recipient.Nombre;
        recipientAccount.textContent = `Cuenta: ${recipient.Numero_cuenta}`;
        recipientCard.classList.remove('d-none');
        recipientCard.classList.add('d-flex');

        closeDropdown();
        refreshSummary();
        amountInput.focus();
    }

    function clearRecipient(keepInputText = false) {
        selectedRecipient = null;
        recipientCard.classList.add('d-none');
        recipientCard.classList.remove('d-flex');
        if (!keepInputText) {
            searchInput.value = '';
            searchInput.focus();
        }
        refreshSummary();
    }

    async function runRecipientSearch(query, explicitSearch = false) {
        const seq = ++searchSeq;
        const res = await AppAPI.searchClients(query);
        if (seq !== searchSeq) return;

        focusedIndex = -1;
        resultsList.replaceChildren();

        if (!res.status) {
            const li = document.createElement('li');
            li.className = 'list-group-item text-danger small';
            li.textContent = res.message || 'Error al buscar destinatarios.';
            resultsList.appendChild(li);
        } else if (!res.results || !res.results.length) {
            if (explicitSearch) {
                AppUI.showAlert('transfer-alert', 'No se encontraron destinatarios con ese criterio.', 'danger');
            }
            const li = document.createElement('li');
            li.className = 'list-group-item text-body-secondary small';
            li.textContent = 'No se encontraron clientes o cuentas coincidentes.';
            resultsList.appendChild(li);
        } else {
            if (explicitSearch && res.results.length === 1) {
                selectRecipient(res.results[0]);
                return;
            }
            res.results.forEach((r) => {
                const li = document.createElement('li');
                li.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center';
                li.setAttribute('role', 'option');

                const nameSpan = document.createElement('span');
                nameSpan.className = 'fw-semibold small';
                nameSpan.textContent = r.Nombre;

                const accSpan = document.createElement('span');
                accSpan.className = 'text-body-secondary small bb-tabular';
                accSpan.textContent = r.Numero_cuenta;

                li.append(nameSpan, accSpan);
                li.addEventListener('mousedown', (ev) => {
                    ev.preventDefault();
                    selectRecipient(r);
                });
                resultsList.appendChild(li);
            });
        }

        resultsList.classList.remove('d-none');
        searchInput.setAttribute('aria-expanded', 'true');
    }

    searchInput.addEventListener('input', () => {
        if (selectedRecipient) clearRecipient(true);
        AppUI.setFieldValid(searchInput);
        refreshSummary();
        clearTimeout(searchTimer);

        const q = searchInput.value.trim();
        if (!q) {
            closeDropdown();
            return;
        }
        searchTimer = setTimeout(() => runRecipientSearch(q, false), 250);
    });

    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            AppUI.showAlert('transfer-alert', '');
            const q = searchInput.value.trim();
            if (!q) {
                AppUI.setFieldInvalid(searchInput, 'Escribe un usuario o número de cuenta para buscar.');
                searchInput.focus();
                return;
            }
            runRecipientSearch(q, true);
        });
    }

    searchInput.addEventListener('keydown', (ev) => {
        const items = [...resultsList.querySelectorAll('li[role="option"]')];
        if (resultsList.classList.contains('d-none') || !items.length) return;

        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
            ev.preventDefault();
            focusedIndex = (focusedIndex + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items.forEach((li, idx) => li.classList.toggle('active', idx === focusedIndex));
            items[focusedIndex].scrollIntoView({ block: 'nearest' });
        } else if (ev.key === 'Enter' && focusedIndex >= 0) {
            ev.preventDefault();
            items[focusedIndex].dispatchEvent(new MouseEvent('mousedown'));
        } else if (ev.key === 'Escape') {
            closeDropdown();
        }
    });

    searchInput.addEventListener('blur', () => {
        setTimeout(closeDropdown, 150);
    });

    clearRecipientBtn.addEventListener('click', () => clearRecipient(false));

    amountInput.addEventListener('input', () => {
        AppUI.setFieldValid(amountInput);
        refreshSummary();
    });

    function validateRecipientAndAmount() {
        let ok = true;
        if (!getTargetValue()) {
            AppUI.setFieldInvalid(searchInput, 'Ingresa o selecciona un usuario o número de cuenta destinatario.');
            ok = false;
        }
        const raw = amountInput.value.trim();
        const amount = parseFloat(raw);
        if (!raw || Number.isNaN(amount) || amount <= 0) {
            AppUI.setFieldInvalid(amountInput, 'Ingresa un monto válido mayor a $0.00 MXN.');
            ok = false;
        } else if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
            AppUI.setFieldInvalid(amountInput, 'El monto puede tener máximo 2 decimales.');
            ok = false;
        } else if (amount > currentBalance) {
            AppUI.setFieldInvalid(amountInput, 'Saldo insuficiente para realizar esta transferencia.');
            ok = false;
        }
        return ok;
    }

    async function executeTransfer() {
        const target = getTargetValue();
        const amount = parseFloat(amountInput.value);

        AppUI.setButtonBusy(submitBtn, true, 'Transfiriendo...');
        AppUI.setButtonBusy(confirmModalBtn, true, 'Procesando...');

        try {
            const res = await AppAPI.transfer(target, amount);
            if (confirmModal) confirmModal.hide();

            if (!res.status) {
                AppUI.showAlert('transfer-alert', res.message || 'No se pudo completar la transferencia.', 'danger');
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
            clearRecipient(false);
            AppUI.clearValidation(form);
            AppUI.showAlert('transfer-alert', res.message, 'success');
            AppUI.showToast('Transferencia realizada con éxito.', 'success');
            refreshSummary();
        } finally {
            AppUI.setButtonBusy(submitBtn, false);
            AppUI.setButtonBusy(confirmModalBtn, false);
        }
    }

    form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        AppUI.clearValidation(form);
        AppUI.showAlert('transfer-alert', '');

        if (!validateRecipientAndAmount()) return;

        if (confirmModal) {
            document.getElementById('modal-transfer-target').textContent = selectedRecipient
                ? selectedRecipient.Nombre
                : searchInput.value.trim();
            document.getElementById('modal-transfer-account').textContent = selectedRecipient
                ? selectedRecipient.Numero_cuenta
                : searchInput.value.trim();
            document.getElementById('modal-transfer-amount').textContent = AppUI.formatMoney(parseFloat(amountInput.value));
            confirmModal.show();
        } else {
            executeTransfer();
        }
    });

    if (confirmModalBtn) {
        confirmModalBtn.addEventListener('click', executeTransfer);
    }

    refreshSummary();
});
