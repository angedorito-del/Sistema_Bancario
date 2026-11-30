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
    <title>Sistema Bancario - Consola de Asociados</title>
    <link rel="stylesheet" href="assets/css/console.css?v=<?= $cssVer ?>">
</head>
<body>
<div class="console-wrapper">
    <div class="console-header">
        <span id="header-title" class="header-title">TERMINAL BANCARIA // ACCESO AL SISTEMA</span>
        <span id="header-tag" class="header-tag">[v1.0]</span>
        <button id="header-action" class="hidden" type="button"></button>
    </div>

    <div style="padding: 12px 20px 0 20px;">
        <div id="global-alert" class="alert-box" role="status" aria-live="polite"></div>
    </div>

    <!-- 1. VISTA LOGIN -->
    <section id="view-login" class="view-section active">
        <form id="form-login" autocomplete="on">
            <div class="form-group">
                <label for="login-username">Usuario:</label>
                <input type="text" id="login-username" placeholder="Ingrese su nombre de usuario..." autocomplete="username" required>
            </div>
            <div class="form-group">
                <label for="login-password">Contraseña:</label>
                <input type="password" id="login-password" placeholder="Ingrese su contraseña..." autocomplete="current-password" required>
            </div>
            <div class="btn-row">
                <button type="submit">[ INICIAR SESIÓN ]</button>
            </div>
            <p style="margin-top: 14px;">
                <button type="button" class="btn-link" data-goto="view-register">&gt; ¿No tiene cuenta? Ir a Vista de Registro</button>
            </p>
        </form>
    </section>

    <!-- 2. VISTA DE REGISTRO -->
    <section id="view-register" class="view-section">
        <form id="form-register" autocomplete="off">
            <div class="form-group">
                <label for="reg-username">Usuario:</label>
                <input type="text" id="reg-username" placeholder="Ejemplo: carlos_mendoza" maxlength="50" required>
            </div>
            <div class="form-group">
                <label for="reg-password">Contraseña:</label>
                <input type="password" id="reg-password" placeholder="Mínimo 6 caracteres" autocomplete="new-password" required>
            </div>
            <div class="form-group">
                <label for="reg-phone">Número telefónico:</label>
                <input type="text" id="reg-phone" placeholder="Ejemplo: 4491234567" inputmode="numeric" maxlength="10" required>
            </div>
            <div class="form-group">
                <label class="check"><input type="checkbox" id="reg-is-admin"> Registrarse como Administrador (Activa campo de código)</label>
            </div>
            <div id="admin-code-group" class="form-group hidden">
                <label for="reg-admin-code">Código de verificación Admin:</label>
                <input type="text" id="reg-admin-code" placeholder="Ej: ADM-2026-MASTER">
            </div>
            <div class="btn-row">
                <button type="submit">[ REGISTRAR USUARIO ]</button>
                <button type="button" class="btn-secondary" data-goto="view-login">[ VOLVER A LOGIN ]</button>
            </div>
        </form>
    </section>

    <!-- 3. VISTA DE USUARIO (PANEL DEL CLIENTE) -->
    <section id="view-user" class="view-section">
        <div class="info-box">
            <span><strong>NÚMERO DE CUENTA:</strong> <span id="user-account">—</span></span>
            <span class="sep">|</span>
            <span><strong>SALDO ACTUAL:</strong> <span id="user-balance">—</span></span>
        </div>
        <h2>OPERACIONES DISPONIBLES:</h2>
        <div class="btn-row">
            <button type="button" data-goto="view-transfer">[ REALIZAR TRANSFERENCIAS ]</button>
            <button type="button" class="btn-secondary" data-goto="view-movements">[ CONSULTAR MOVIMIENTOS ]</button>
            <button type="button" class="btn-secondary" data-goto="view-deposit">[ DEPOSITAR DINERO ]</button>
        </div>
    </section>

    <!-- 4. VISTA DE ADMINISTRADOR -->
    <section id="view-admin" class="view-section">
        <h2>CLIENTES REGISTRADOS EN EL SISTEMA:</h2>
        <div class="table-wrap">
            <table>
                <thead>
                    <tr><th>ID</th><th>Usuario</th><th>Teléfono</th><th>N° Cuenta</th><th>Saldo</th><th>Acción</th></tr>
                </thead>
                <tbody id="admin-clients-body"></tbody>
            </table>
        </div>
    </section>

    <!-- 5. VISTA DE MOVIMIENTOS -->
    <section id="view-movements" class="view-section">
        <div class="table-wrap">
            <table>
                <thead>
                    <tr><th>Fecha del movimiento</th><th>Cantidad transferida</th><th>Destinatario (Usuario / Cuenta)</th></tr>
                </thead>
                <tbody id="movements-body"></tbody>
            </table>
        </div>
    </section>

    <!-- 6. VISTA DE TRANSFERENCIAS -->
    <section id="view-transfer" class="view-section">
        <form id="form-transfer" autocomplete="off">
            <div class="form-group">
                <label for="transfer-search">Cuenta o cliente a buscar (Búsqueda en tiempo real con AJAX):</label>
                <div class="search-box">
                    <input type="text" id="transfer-search" placeholder="Escriba usuario o número de cuenta..."
                           role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="transfer-results">
                    <ul id="transfer-results" class="search-results hidden" role="listbox"></ul>
                </div>
                <p class="hint">Saldo disponible: <span id="transfer-available">—</span></p>
            </div>
            <div class="form-group">
                <label for="transfer-amount">Cantidad a transferir ($ MXN):</label>
                <input type="number" id="transfer-amount" min="0.01" step="0.01" placeholder="0.00" required>
            </div>
            <div class="btn-row">
                <button type="submit">[ TRANSFERIR ]</button>
            </div>
        </form>
    </section>

    <!-- 7. VISTA DE DEPÓSITO -->
    <section id="view-deposit" class="view-section">
        <form id="form-deposit" autocomplete="off">
            <div class="form-group">
                <label for="deposit-amount">Cantidad a ingresar a la cuenta ($ MXN):</label>
                <input type="number" id="deposit-amount" min="0.01" step="0.01" placeholder="1000.00" required>
            </div>
            <div class="form-group">
                <label for="deposit-code">Código de validación:</label>
                <input type="text" id="deposit-code" placeholder="DEP-1000-MXN" required>
            </div>
            <div class="btn-row">
                <button type="submit">[ VALIDAR Y DEPOSITAR ]</button>
            </div>
        </form>
    </section>

    <!-- 8. VISTA DE DETALLE DE CLIENTE (SOLO ADMIN) -->
    <section id="view-client-detail" class="view-section">
        <div class="info-box">
            <span><strong>Usuario:</strong> <span id="detail-username">—</span></span>
            <span class="sep">|</span>
            <span><strong>Teléfono:</strong> <span id="detail-phone">—</span></span>
            <span class="sep">|</span>
            <span><strong>Número de cuenta:</strong> <span id="detail-account">—</span></span>
            <span class="sep">|</span>
            <span><strong>Saldo:</strong> <span id="detail-balance">—</span></span>
        </div>
        <h2>MOVIMIENTOS DEL CLIENTE EN CONSULTA:</h2>
        <div class="table-wrap">
            <table>
                <thead>
                    <tr><th>Fecha del movimiento</th><th>Cantidad transferida</th><th>Destinatario (Usuario / Cuenta)</th></tr>
                </thead>
                <tbody id="detail-movements-body"></tbody>
            </table>
        </div>
    </section>
</div>

<script src="assets/js/app.js?v=<?= $jsVer ?>"></script>
</body>
</html>
