<?php
// Versionado de recursos para evitar caché del navegador tras cambios
$cssVer = @filemtime(__DIR__ . '/assets/css/console.css') ?: 1;
$jsVer  = @filemtime(__DIR__ . '/assets/js/app.js') ?: 1;
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sistema Bancario</title>
    <link rel="stylesheet" href="assets/css/console.css?v=<?= $cssVer ?>">
</head>
<body>
    <h1>Sistema Bancario</h1>
    <button id="header-action" type="button" hidden></button>
    <h2 id="header-title">Iniciar sesión</h2>
    <p id="global-alert" role="status" hidden></p>

    <!-- 1. VISTA LOGIN -->
    <section id="view-login" class="view-section">
        <form id="form-login">
            <p>
                <label for="login-username">Usuario:</label><br>
                <input type="text" id="login-username" autocomplete="username" required>
            </p>
            <p>
                <label for="login-password">Contraseña:</label><br>
                <input type="password" id="login-password" autocomplete="current-password" required>
            </p>
            <button type="submit">Iniciar sesión</button>
            <button type="button" data-goto="view-register">Registrarse</button>
        </form>
    </section>

    <!-- 2. VISTA DE REGISTRO -->
    <section id="view-register" class="view-section" hidden>
        <form id="form-register" autocomplete="off">
            <p>
                <label for="reg-username">Usuario:</label><br>
                <input type="text" id="reg-username" maxlength="50" required>
            </p>
            <p>
                <label for="reg-password">Contraseña (mínimo 6 caracteres):</label><br>
                <input type="password" id="reg-password" autocomplete="new-password" required>
            </p>
            <p>
                <label for="reg-phone">Número telefónico (10 a 15 dígitos):</label><br>
                <input type="text" id="reg-phone" inputmode="numeric" maxlength="15" required>
            </p>
            <p>
                <label><input type="checkbox" id="reg-is-admin"> Registrarse como administrador</label>
            </p>
            <p id="admin-code-group" hidden>
                <label for="reg-admin-code">Código de verificación:</label><br>
                <input type="text" id="reg-admin-code">
            </p>
            <button type="submit">Registrar usuario</button>
            <button type="button" data-goto="view-login">Volver</button>
        </form>
    </section>

    <!-- 3. VISTA DE USUARIO (PANEL DEL CLIENTE) -->
    <section id="view-user" class="view-section" hidden>
        <p>Número de cuenta: <span id="user-account">—</span></p>
        <p>Saldo actual: <span id="user-balance">—</span></p>
        <button type="button" data-goto="view-transfer">Realizar transferencias</button>
        <button type="button" data-goto="view-movements">Consultar movimientos</button>
        <button type="button" data-goto="view-deposit">Depositar dinero</button>
    </section>

    <!-- 4. VISTA DE ADMINISTRADOR -->
    <section id="view-admin" class="view-section" hidden>
        <div class="tabla">
            <table>
                <thead>
                    <tr><th>ID</th><th>Usuario</th><th>Teléfono</th><th>N° Cuenta</th><th>Saldo</th><th>Acción</th></tr>
                </thead>
                <tbody id="admin-clients-body"></tbody>
            </table>
        </div>
    </section>

    <!-- 5. VISTA DE MOVIMIENTOS -->
    <section id="view-movements" class="view-section" hidden>
        <div class="tabla">
            <table>
                <thead>
                    <tr><th>Fecha</th><th>Cantidad</th><th>Destinatario (Usuario / Cuenta)</th></tr>
                </thead>
                <tbody id="movements-body"></tbody>
            </table>
        </div>
    </section>

    <!-- 6. VISTA DE TRANSFERENCIAS -->
    <section id="view-transfer" class="view-section" hidden>
        <form id="form-transfer" autocomplete="off">
            <p>Saldo disponible: <span id="transfer-available">—</span></p>
            <div>
                <label for="transfer-search">Cuenta o cliente a buscar:</label><br>
                <input type="text" id="transfer-search" size="40"
                       role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="transfer-results">
                <ul id="transfer-results" role="listbox" hidden></ul>
            </div>
            <p>
                <label for="transfer-amount">Cantidad a transferir ($ MXN):</label><br>
                <input type="number" id="transfer-amount" min="0.01" step="0.01" required>
            </p>
            <button type="submit">Transferir</button>
        </form>
    </section>

    <!-- 7. VISTA DE DEPÓSITO -->
    <section id="view-deposit" class="view-section" hidden>
        <form id="form-deposit" autocomplete="off">
            <p>
                <label for="deposit-amount">Cantidad a ingresar ($ MXN):</label><br>
                <input type="number" id="deposit-amount" min="0.01" step="0.01" required>
            </p>
            <p>
                <label for="deposit-code">Código de validación:</label><br>
                <input type="text" id="deposit-code" required>
            </p>
            <button type="submit">Validar y depositar</button>
        </form>
    </section>

    <!-- 8. VISTA DE DETALLE DE CLIENTE (SOLO ADMIN) -->
    <section id="view-client-detail" class="view-section" hidden>
        <p>Usuario: <span id="detail-username">—</span></p>
        <p>Teléfono: <span id="detail-phone">—</span></p>
        <p>Número de cuenta: <span id="detail-account">—</span></p>
        <p>Saldo: <span id="detail-balance">—</span></p>
        <h3>Movimientos del cliente</h3>
        <div class="tabla">
            <table>
                <thead>
                    <tr><th>Fecha</th><th>Cantidad</th><th>Destinatario (Usuario / Cuenta)</th></tr>
                </thead>
                <tbody id="detail-movements-body"></tbody>
            </table>
        </div>
    </section>

    <script src="assets/js/app.js?v=<?= $jsVer ?>"></script>
</body>
</html>
