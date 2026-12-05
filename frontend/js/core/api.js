'use strict';

/**
 * Capa de comunicación asíncrona AJAX (Fetch API) con el backend PHP.
 *
 * Propuesta 2: las vistas usan directamente los nombres en español que devuelve
 * el backend (Nombre, Rol, Balance, Numero_cuenta, ID_Usuario…), los mismos de la
 * base de datos Bank. No hay traducción de nombres y el backend no se modifica.
 */
window.AppAPI = (() => {
    const API_URL = '../controllers/ApiController.php';

    async function request(action, data = {}, options = {}) {
        const { redirectOnAuthError = true } = options;

        if (window.location.protocol === 'file:') {
            return {
                status: false,
                message: 'Abre el proyecto desde un servidor web con PHP (por ejemplo http://localhost/sistema_bancario/) en lugar de abrir el archivo local directamente.'
            };
        }

        try {
            const response = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify(data)
            });

            let payload;
            try {
                payload = await response.json();
            } catch {
                return {
                    status: false,
                    message: 'Respuesta inválida del servidor. Verifique que PHP esté ejecutándose correctamente.'
                };
            }

            if (response.status === 401 && payload && payload.auth === false && redirectOnAuthError) {
                window.location.replace('index.html?expired=1');
                return payload;
            }

            return payload;
        } catch (err) {
            return {
                status: false,
                message: 'No se pudo conectar con el servidor. Verifique que Apache/PHP y MySQL estén activos.'
            };
        }
    }

    return {
        register: (payload) => request('register', payload, { redirectOnAuthError: false }),
        login: (username, password) => request('login', { username, password }, { redirectOnAuthError: false }),
        logout: () => request('logout', {}, { redirectOnAuthError: false }),
        getSession: () => request('session_info', {}, { redirectOnAuthError: false }),
        searchClients: (query) => request('search_clients', { query }),
        transfer: (target, amount) => request('transfer', { target, amount }),
        deposit: (amount, code) => request('deposit', { amount, code }),
        getHistory: () => request('history'),
        getAdminClients: () => request('admin_clients'),
        getClientDetails: (userId) => request('client_details', { user_id: userId }),
        deleteClient: (userId) => request('delete_client', { user_id: userId })
    };
})();
