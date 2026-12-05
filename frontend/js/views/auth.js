'use strict';

/**
 * Controlador de vistas de autenticación: Login (index.html) y Registro (registro.html).
 */
document.addEventListener('DOMContentLoaded', async () => {
    const loginForm = document.getElementById('form-login');
    const registerForm = document.getElementById('form-register');

    // Si ya existe una sesión activa, redirigir al panel correspondiente según rol
    const sessionRes = await AppAPI.getSession();
    if (sessionRes.status && sessionRes.user) {
        window.location.replace(sessionRes.user.Rol === 'administrador' ? 'clientes.html' : 'inicio.html');
        return;
    }

    function wirePasswordToggle(buttonId, inputId) {
        const btn = document.getElementById(buttonId);
        const input = document.getElementById(inputId);
        if (!btn || !input) return;
        btn.addEventListener('click', () => {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            const icon = btn.querySelector('i');
            if (icon) {
                icon.className = show ? 'bi bi-eye-slash' : 'bi bi-eye';
            }
        });
    }

    /* ------------------------------------------------------------------ */
    /* Vista Login                                                        */
    /* ------------------------------------------------------------------ */
    if (loginForm) {
        const usernameEl = document.getElementById('login-username');
        const passwordEl = document.getElementById('login-password');
        const submitBtn = document.getElementById('btn-login-submit');
        wirePasswordToggle('toggle-login-password', 'login-password');

        const params = new URLSearchParams(window.location.search);
        const flash = sessionStorage.getItem('bb_flash_msg');
        if (flash) {
            sessionStorage.removeItem('bb_flash_msg');
            AppUI.showAlert('login-alert', flash, 'success');
        } else if (params.get('expired') === '1') {
            AppUI.showAlert('login-alert', 'Tu sesión expiró. Inicia sesión nuevamente.', 'warning');
        } else if (params.get('logged_out') === '1') {
            AppUI.showAlert('login-alert', 'Sesión cerrada correctamente.', 'success');
        }

        const prefillUser = params.get('user');
        if (prefillUser) {
            usernameEl.value = prefillUser;
            passwordEl.focus();
        }

        [usernameEl, passwordEl].forEach((el) => {
            el.addEventListener('input', () => AppUI.setFieldValid(el));
        });

        loginForm.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            AppUI.clearValidation(loginForm);
            AppUI.showAlert('login-alert', '');

            const username = usernameEl.value.trim();
            const password = passwordEl.value;
            let valid = true;

            if (!username) {
                AppUI.setFieldInvalid(usernameEl, 'Ingresa tu nombre de usuario.');
                valid = false;
            }
            if (!password) {
                AppUI.setFieldInvalid(passwordEl, 'Ingresa tu contraseña.');
                valid = false;
            }
            if (!valid) return;

            AppUI.setButtonBusy(submitBtn, true, 'Verificando...');
            try {
                const res = await AppAPI.login(username, password);
                if (!res.status) {
                    AppUI.showAlert('login-alert', res.message || 'Credenciales incorrectas.', 'danger');
                    return;
                }
                window.location.replace(res.user.Rol === 'administrador' ? 'clientes.html' : 'inicio.html');
            } finally {
                AppUI.setButtonBusy(submitBtn, false);
            }
        });
    }

    /* ------------------------------------------------------------------ */
    /* Vista Registro                                                     */
    /* ------------------------------------------------------------------ */
    if (registerForm) {
        const usernameEl = document.getElementById('reg-username');
        const phoneEl = document.getElementById('reg-phone');
        const passwordEl = document.getElementById('reg-password');
        const isAdminEl = document.getElementById('reg-is-admin');
        const adminGroupEl = document.getElementById('admin-code-group');
        const adminCodeEl = document.getElementById('reg-admin-code');
        const submitBtn = document.getElementById('btn-register-submit');
        wirePasswordToggle('toggle-reg-password', 'reg-password');

        function syncAdminFieldVisibility() {
            const isAdmin = isAdminEl.checked;
            adminGroupEl.classList.toggle('d-none', !isAdmin);
            adminCodeEl.required = isAdmin;
            if (!isAdmin) {
                adminCodeEl.value = '';
                AppUI.setFieldValid(adminCodeEl);
            }
        }

        isAdminEl.addEventListener('change', syncAdminFieldVisibility);
        syncAdminFieldVisibility();

        [usernameEl, phoneEl, passwordEl, adminCodeEl].forEach((el) => {
            el.addEventListener('input', () => AppUI.setFieldValid(el));
        });

        registerForm.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            AppUI.clearValidation(registerForm);
            AppUI.showAlert('register-alert', '');

            const username = usernameEl.value.trim();
            const phone = phoneEl.value.trim();
            const password = passwordEl.value;
            const isAdmin = isAdminEl.checked;
            const adminCode = adminCodeEl.value.trim();
            let valid = true;

            // Mismas reglas que valida el backend (models/User.php -> register)
            if (!username) {
                AppUI.setFieldInvalid(usernameEl, 'Ingresa un nombre de usuario.');
                valid = false;
            } else if (!/^[A-Za-z0-9_.]{3,50}$/.test(username)) {
                AppUI.setFieldInvalid(usernameEl, 'Usa de 3 a 50 caracteres: letras, números, punto o guion bajo.');
                valid = false;
            }
            if (!phone) {
                AppUI.setFieldInvalid(phoneEl, 'Ingresa tu número telefónico.');
                valid = false;
            } else if (!/^\d{10,15}$/.test(phone)) {
                AppUI.setFieldInvalid(phoneEl, 'El teléfono debe tener solo números, de 10 a 15 dígitos.');
                valid = false;
            }
            if (password.length < 6) {
                AppUI.setFieldInvalid(passwordEl, 'La contraseña debe tener al menos 6 caracteres.');
                valid = false;
            }
            if (isAdmin && !adminCode) {
                AppUI.setFieldInvalid(adminCodeEl, 'Ingresa el código de verificación de administrador.');
                valid = false;
            }
            if (!valid) return;

            AppUI.setButtonBusy(submitBtn, true, 'Registrando...');
            try {
                const res = await AppAPI.register({
                    username,
                    password,
                    phone,
                    is_admin: isAdmin,
                    admin_code: adminCode
                });

                if (!res.status) {
                    AppUI.showAlert('register-alert', res.message || 'No se pudo completar el registro.', 'danger');
                    return;
                }

                sessionStorage.setItem('bb_flash_msg', res.message);
                window.location.replace(`index.html?user=${encodeURIComponent(username)}`);
            } finally {
                AppUI.setButtonBusy(submitBtn, false);
            }
        });
    }
});
