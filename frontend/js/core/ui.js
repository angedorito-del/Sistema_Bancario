'use strict';

/**
 * Utilidades compartidas de interfaz Bootstrap 5, validaciones, formateo y sesión por rol.
 */
window.AppUI = (() => {
    const moneyFormatter = new Intl.NumberFormat('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function formatMoney(value, signed = false) {
        const num = Number(value) || 0;
        const sign = signed ? (num < 0 ? '−' : '+') : (num < 0 ? '−' : '');
        return `${sign}$${moneyFormatter.format(Math.abs(num))} MXN`;
    }

    function formatAccount(accountNumber) {
        if (!accountNumber) return '—';
        const raw = String(accountNumber).replace(/\D/g, '');
        if (raw.length === 12) {
            return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
        }
        return String(accountNumber);
    }

    function formatDate(sqlTimestamp) {
        if (!sqlTimestamp) return '—';
        const normalized = String(sqlTimestamp).replace(' ', 'T');
        const date = new Date(normalized);
        if (Number.isNaN(date.getTime())) return String(sqlTimestamp);
        return new Intl.DateTimeFormat('es-MX', {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    function getInitials(name) {
        const clean = String(name || '').trim();
        if (!clean) return 'BB';
        const parts = clean.split(/[_\s.]+/).filter(Boolean);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return clean.slice(0, 2).toUpperCase();
    }

    function maskPhone(phone) {
        const digits = String(phone || '').replace(/\D/g, '');
        return digits.length >= 4 ? `••••••${digits.slice(-4)}` : '••••';
    }

    function getFeedbackElement(inputEl) {
        const group = inputEl.closest('.input-group');
        const scope = group ? group.parentElement : inputEl.parentElement;
        return scope ? scope.querySelector('.invalid-feedback') : null;
    }

    function setFieldInvalid(inputEl, message) {
        inputEl.classList.remove('is-valid');
        inputEl.classList.add('is-invalid');
        const feedback = getFeedbackElement(inputEl);
        if (feedback) {
            feedback.textContent = message;
            feedback.classList.add('d-block');
        }
    }

    function setFieldValid(inputEl) {
        inputEl.classList.remove('is-invalid');
        const feedback = getFeedbackElement(inputEl);
        if (feedback) {
            feedback.classList.remove('d-block');
        }
    }

    function clearValidation(formEl) {
        formEl.querySelectorAll('.is-invalid, .is-valid').forEach((el) => {
            el.classList.remove('is-invalid', 'is-valid');
        });
        formEl.querySelectorAll('.invalid-feedback').forEach((el) => {
            el.classList.remove('d-block');
        });
    }

    function setButtonBusy(buttonEl, busy, busyLabel = 'Procesando...') {
        if (!buttonEl) return;
        if (busy) {
            if (!buttonEl.dataset.originalHtml) {
                buttonEl.dataset.originalHtml = buttonEl.innerHTML;
            }
            buttonEl.disabled = true;
            buttonEl.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${busyLabel}`;
        } else {
            buttonEl.disabled = false;
            if (buttonEl.dataset.originalHtml) {
                buttonEl.innerHTML = buttonEl.dataset.originalHtml;
            }
        }
    }

    function showAlert(containerOrId, message, type = 'danger') {
        const container = typeof containerOrId === 'string'
            ? document.getElementById(containerOrId)
            : containerOrId;
        if (!container) return;

        if (!message) {
            container.replaceChildren();
            return;
        }

        const iconClass = type === 'success'
            ? 'bi-check-circle-fill'
            : (type === 'info' ? 'bi-chat-left-text-fill' : 'bi-exclamation-triangle-fill');

        const alertEl = document.createElement('div');
        alertEl.className = `alert alert-${type} alert-dismissible fade show d-flex align-items-start gap-2 mb-3`;
        alertEl.setAttribute('role', 'alert');

        const icon = document.createElement('i');
        icon.className = `bi ${iconClass} mt-1 flex-shrink-0`;

        const textWrap = document.createElement('div');
        textWrap.className = 'flex-grow-1';
        textWrap.textContent = message;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn-close';
        closeBtn.setAttribute('data-bs-dismiss', 'alert');
        closeBtn.setAttribute('aria-label', 'Cerrar');

        alertEl.append(icon, textWrap, closeBtn);
        container.replaceChildren(alertEl);
    }

    function ensureToastContainer() {
        let container = document.getElementById('bb-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'bb-toast-container';
            container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
            container.style.zIndex = '1080';
            document.body.appendChild(container);
        }
        return container;
    }

    function showToast(message, type = 'success') {
        const container = ensureToastContainer();
        const bgClass = type === 'success'
            ? 'text-bg-success'
            : (type === 'info' ? 'text-bg-primary' : 'text-bg-danger');

        const toastEl = document.createElement('div');
        toastEl.className = `toast align-items-center ${bgClass} border-0`;
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        toastEl.setAttribute('aria-atomic', 'true');

        const bodyWrap = document.createElement('div');
        bodyWrap.className = 'd-flex';

        const body = document.createElement('div');
        body.className = 'toast-body';
        body.textContent = message;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn-close btn-close-white me-2 m-auto';
        closeBtn.setAttribute('data-bs-dismiss', 'toast');
        closeBtn.setAttribute('aria-label', 'Cerrar');

        bodyWrap.append(body, closeBtn);
        toastEl.appendChild(bodyWrap);
        container.appendChild(toastEl);

        if (window.bootstrap && window.bootstrap.Toast) {
            const toast = new window.bootstrap.Toast(toastEl, { delay: 4500 });
            toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
            toast.show();
        } else {
            toastEl.classList.add('show');
            setTimeout(() => toastEl.remove(), 4500);
        }
    }

    function populateShell(user) {
        const nameEl = document.getElementById('nav-username');
        const roleEl = document.getElementById('nav-role-label');
        const avatarEl = document.getElementById('nav-avatar');
        const topAvatarEl = document.getElementById('topbar-avatar');
        const dateEl = document.getElementById('topbar-date');

        if (nameEl) nameEl.textContent = user.Nombre;
        if (roleEl) roleEl.textContent = user.Rol === 'administrador' ? 'Administrador' : 'Cuenta personal';
        const initials = getInitials(user.Nombre);
        if (avatarEl) avatarEl.textContent = initials;
        if (topAvatarEl) topAvatarEl.textContent = initials;
        if (dateEl) {
            dateEl.textContent = new Intl.DateTimeFormat('es-MX', {
                weekday: 'long',
                day: 'numeric',
                month: 'long'
            }).format(new Date());
        }

        // Mostrar únicamente enlaces permitidos según rol (Regla 1)
        document.querySelectorAll('[data-role]').forEach((el) => {
            const allowed = el.dataset.role === user.Rol;
            el.classList.toggle('d-none', !allowed);
        });

        document.querySelectorAll('[data-action="logout"]').forEach((btn) => {
            btn.addEventListener('click', async (ev) => {
                ev.preventDefault();
                btn.disabled = true;
                await AppAPI.logout();
                window.location.replace('index.html?logged_out=1');
            });
        });
    }

    async function requireAuth(expectedRole = null) {
        const res = await AppAPI.getSession();
        if (!res.status || !res.user) {
            window.location.replace('index.html');
            return null;
        }

        const user = res.user;
        if (expectedRole && user.Rol !== expectedRole) {
            window.location.replace(user.Rol === 'administrador' ? 'clientes.html' : 'inicio.html');
            return null;
        }

        populateShell(user);
        document.body.classList.remove('bb-auth-checking');
        return user;
    }

    function movementTypeMeta(tipo) {
        if (tipo === 'deposito') {
            return { label: 'Depósito', badgeClass: 'text-bg-success', isIncome: true };
        }
        if (tipo === 'transferencia_recibida') {
            return { label: 'Transferencia recibida', badgeClass: 'text-bg-primary', isIncome: true };
        }
        return { label: 'Transferencia enviada', badgeClass: 'text-bg-secondary', isIncome: false };
    }

    function movementMatchesFilter(movement, filterType = 'todos', searchText = '') {
        if (filterType === 'depositos' && movement.tipo !== 'deposito') return false;
        if (filterType === 'enviadas' && movement.tipo !== 'transferencia_enviada') return false;
        if (filterType === 'recibidas' && movement.tipo !== 'transferencia_recibida') return false;
        if (filterType === 'entradas' && Number(movement.cantidad) <= 0) return false;
        if (filterType === 'salidas' && Number(movement.cantidad) >= 0) return false;

        const q = searchText.trim().toLowerCase();
        if (!q) return true;
        const meta = movementTypeMeta(movement.tipo);
        const haystack = [
            movement.fecha,
            meta.label,
            movement.contraparte_usuario,
            movement.contraparte_cuenta,
            String(movement.cantidad)
        ].join(' ').toLowerCase();
        return haystack.includes(q);
    }

    function createEmptyRow(colspan, message) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = colspan;
        td.className = 'text-center text-body-secondary py-4';
        td.textContent = message;
        tr.appendChild(td);
        return tr;
    }

    function renderMovementsTable(tbodyEl, movements) {
        if (!tbodyEl) return;
        if (!movements || !movements.length) {
            tbodyEl.replaceChildren(createEmptyRow(4, 'No hay movimientos registrados para mostrar.'));
            return;
        }

        const rows = movements.map((m) => {
            const tr = document.createElement('tr');
            const meta = movementTypeMeta(m.tipo);
            const isPositive = Number(m.cantidad) >= 0;

            // Columna 1: Fecha del movimiento
            const tdDate = document.createElement('td');
            tdDate.className = 'bb-tabular text-body-secondary';
            tdDate.textContent = formatDate(m.fecha);

            // Columna 2: Tipo de movimiento (Regla 10)
            const tdType = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `badge ${meta.badgeClass}`;
            badge.textContent = meta.label;
            tdType.appendChild(badge);

            // Columna 3: Cantidad transferida / monto
            const tdAmount = document.createElement('td');
            tdAmount.className = `bb-tabular fw-semibold ${isPositive ? 'text-success' : 'text-danger'}`;
            tdAmount.textContent = formatMoney(m.cantidad, true);

            // Columna 4: Destinatario / Contraparte
            const tdTarget = document.createElement('td');
            const strong = document.createElement('div');
            strong.className = 'fw-medium';
            strong.textContent = m.contraparte_usuario || '—';
            const small = document.createElement('small');
            small.className = 'text-body-secondary bb-tabular';
            small.textContent = m.contraparte_cuenta || '';
            tdTarget.append(strong, small);

            tr.append(tdDate, tdType, tdAmount, tdTarget);
            return tr;
        });

        tbodyEl.replaceChildren(...rows);
    }

    function isZeroBalance(balance) {
        const num = Number(balance) || 0;
        return Math.abs(num) < 0.005;
    }

    function configureDeleteClientButton(btnEl, balance, baseClass = 'btn btn-sm') {
        if (!btnEl) return;
        const zero = isZeroBalance(balance);
        btnEl.className = `${baseClass} ${zero ? 'btn-outline-danger' : 'btn-outline-secondary opacity-75'}`;
        if (zero) {
            btnEl.removeAttribute('aria-disabled');
            btnEl.title = 'Eliminar cliente';
        } else {
            btnEl.setAttribute('aria-disabled', 'true');
            btnEl.title = 'No disponible: la cuenta tiene dinero ingresado ($0.00 MXN requerido).';
        }
    }

    function ensureDeleteClientModal() {
        let modalEl = document.getElementById('confirmDeleteClientModal');
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.className = 'modal fade';
        modalEl.id = 'confirmDeleteClientModal';
        modalEl.tabIndex = -1;
        modalEl.setAttribute('aria-labelledby', 'confirmDeleteClientLabel');
        modalEl.setAttribute('aria-hidden', 'true');
        modalEl.innerHTML = `
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2 class="modal-title h5 fw-bold text-danger" id="confirmDeleteClientLabel">
                            <i class="bi bi-exclamation-triangle me-2"></i>Confirmar eliminación
                        </h2>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                    </div>
                    <div class="modal-body">
                        <p class="text-body-secondary small mb-3">
                            El cliente quedará suspendido: ya no podrá iniciar sesión ni aparecerá en el directorio. Su historial de movimientos se conserva.
                        </p>
                        <ul class="list-group list-group-flush border rounded-3 small">
                            <li class="list-group-item d-flex justify-content-between">
                                <span class="text-body-secondary">Cliente</span>
                                <strong id="modal-delete-username">—</strong>
                            </li>
                            <li class="list-group-item d-flex justify-content-between">
                                <span class="text-body-secondary">Número de cuenta</span>
                                <strong class="bb-tabular" id="modal-delete-account">—</strong>
                            </li>
                            <li class="list-group-item d-flex justify-content-between">
                                <span class="text-body-secondary">Saldo actual</span>
                                <strong class="bb-tabular" id="modal-delete-balance">—</strong>
                            </li>
                        </ul>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-danger" id="btn-confirm-delete-client">
                            <i class="bi bi-trash me-1"></i>Eliminar cliente
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
        return modalEl;
    }

    function createClientDeleter({ alertId, onDeleted, onError } = {}) {
        const modalEl = ensureDeleteClientModal();
        const confirmBtn = modalEl.querySelector('#btn-confirm-delete-client');
        const usernameEl = modalEl.querySelector('#modal-delete-username');
        const accountEl = modalEl.querySelector('#modal-delete-account');
        const balanceEl = modalEl.querySelector('#modal-delete-balance');
        const confirmModal = window.bootstrap && window.bootstrap.Modal
            ? new window.bootstrap.Modal(modalEl)
            : null;

        let pendingClient = null;
        let pendingTriggerBtn = null;

        async function executeDelete() {
            if (!pendingClient) return;
            const target = pendingClient;
            const triggerBtn = pendingTriggerBtn;

            setButtonBusy(confirmBtn, true, 'Eliminando...');
            if (triggerBtn) triggerBtn.disabled = true;

            try {
                const res = await AppAPI.deleteClient(target.ID_Usuario);
                if (confirmModal) confirmModal.hide();

                if (!res.status) {
                    const errMsg = res.message || 'No se pudo eliminar al cliente.';
                    if (alertId) showAlert(alertId, errMsg, 'danger');
                    showToast(errMsg, 'danger');
                    if (typeof onError === 'function') {
                        await onError(target, res);
                    }
                    return;
                }

                if (typeof onDeleted === 'function') {
                    await onDeleted(target, res);
                }
            } finally {
                setButtonBusy(confirmBtn, false);
                if (triggerBtn && triggerBtn.isConnected) {
                    triggerBtn.disabled = false;
                }
                pendingClient = null;
                pendingTriggerBtn = null;
            }
        }

        if (confirmBtn) {
            confirmBtn.addEventListener('click', executeDelete);
        }

        modalEl.addEventListener('hidden.bs.modal', () => {
            if (!confirmBtn || !confirmBtn.disabled) {
                pendingClient = null;
                pendingTriggerBtn = null;
            }
        });

        function requestDelete(client, triggerBtn = null) {
            if (!client) return;
            if (alertId) showAlert(alertId, '');

            if (!isZeroBalance(client.Balance)) {
                const blockedMsg = `No se puede eliminar al cliente "${client.Nombre}" porque su cuenta tiene dinero ingresado (${formatMoney(client.Balance)}). Solo se pueden eliminar cuentas con saldo $0.00 MXN.`;
                if (alertId) showAlert(alertId, blockedMsg, 'danger');
                showToast(blockedMsg, 'danger');
                return;
            }

            pendingClient = client;
            pendingTriggerBtn = triggerBtn;

            if (usernameEl) usernameEl.textContent = client.Nombre || '—';
            if (accountEl) accountEl.textContent = formatAccount(client.Numero_cuenta);
            if (balanceEl) balanceEl.textContent = formatMoney(client.Balance);

            if (confirmModal) {
                confirmModal.show();
            } else if (window.confirm(`¿Eliminar (suspender) al cliente "${client.Nombre}"?`)) {
                executeDelete();
            } else {
                pendingClient = null;
                pendingTriggerBtn = null;
            }
        }

        return { requestDelete };
    }

    return {
        formatMoney,
        formatAccount,
        formatDate,
        getInitials,
        maskPhone,
        isZeroBalance,
        configureDeleteClientButton,
        setFieldInvalid,
        setFieldValid,
        clearValidation,
        setButtonBusy,
        showAlert,
        showToast,
        requireAuth,
        movementTypeMeta,
        movementMatchesFilter,
        createEmptyRow,
        renderMovementsTable,
        createClientDeleter
    };
})();
