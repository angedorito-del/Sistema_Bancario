<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/Database.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/Account.php';
require_once __DIR__ . '/../models/Deposit.php';
require_once __DIR__ . '/../models/Transfer.php';

function respond(array $data, int $httpCode = 200): void {
    http_response_code($httpCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/** Exige sesión activa; opcionalmente un Rol específico ('cliente' o 'administrador'). Devuelve el usuario en sesión. */
function requireSession(?string $rol = null): array {
    global $userModel;
    if (!isset($_SESSION['user'])) {
        respond(['status' => false, 'message' => 'Sesión no iniciada o expirada.', 'auth' => false], 401);
    }
    // Si un administrador eliminó a este usuario mientras tenía la sesión abierta, se cierra
    if (!$userModel->isActive((int)$_SESSION['user']['ID_Usuario'])) {
        $_SESSION = [];
        respond(['status' => false, 'message' => 'Este usuario fue suspendido por un administrador.', 'auth' => false], 401);
    }
    if ($rol !== null && $_SESSION['user']['Rol'] !== $rol) {
        respond(['status' => false, 'message' => 'Acceso denegado para su rol.'], 403);
    }
    return $_SESSION['user'];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(['status' => false, 'message' => 'Método no permitido.'], 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
} catch (Exception $e) {
    respond(['status' => false, 'message' => 'No fue posible conectar con la base de datos. Verifique que MySQL esté iniciado y que exista la BD Bank.'], 500);
}

$userModel     = new User($db);
$accountModel  = new Account($db);
$depositModel  = new Deposit($db);
$transferModel = new Transfer($db);

$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $_GET['action'] ?? ($input['action'] ?? '');

try {
    switch ($action) {
        case 'register':
            $res = $userModel->register(
                (string)($input['username'] ?? ''),
                (string)($input['password'] ?? ''),
                (string)($input['phone'] ?? ''),
                (bool)($input['is_admin'] ?? false),
                (string)($input['admin_code'] ?? '')
            );
            respond($res);

        case 'login':
            $res = $userModel->login((string)($input['username'] ?? ''), (string)($input['password'] ?? ''));
            if ($res['status']) {
                session_regenerate_id(true);
                $_SESSION['user'] = $res['user'];
            }
            respond($res);

        case 'logout':
            $_SESSION = [];
            session_destroy();
            respond(['status' => true, 'message' => 'Sesión cerrada.']);

        case 'session_info':
            if (!isset($_SESSION['user']) || !$userModel->isActive((int)$_SESSION['user']['ID_Usuario'])) {
                $_SESSION = [];
                respond(['status' => false]);
            }
            // El administrador no tiene cuenta: solo se refresca el Balance del cliente
            if ($_SESSION['user']['Rol'] === 'cliente') {
                $fresh = $accountModel->getAccountByUserId((int)$_SESSION['user']['ID_Usuario']);
                if (!$fresh) {
                    $_SESSION = [];
                    respond(['status' => false]);
                }
                $_SESSION['user']['Balance'] = $fresh['Balance'];
            }
            respond(['status' => true, 'user' => $_SESSION['user']]);

        case 'search_clients':
            $user = requireSession('cliente');
            $q = trim((string)($input['query'] ?? ''));
            if (mb_strlen($q) < 1) {
                respond(['status' => true, 'results' => []]);
            }
            respond(['status' => true, 'results' => $accountModel->searchRecipients($q, (int)$user['ID_cuenta'])]);

        case 'transfer':
            $user = requireSession('cliente');
            $res = $transferModel->executeTransfer(
                (int)$user['ID_cuenta'],
                (string)($input['target'] ?? ''),
                (float)($input['amount'] ?? 0)
            );
            respond($res);

        case 'deposit':
            $user = requireSession('cliente');
            $res = $depositModel->makeDeposit(
                (int)$user['ID_cuenta'],
                (float)($input['amount'] ?? 0),
                (string)($input['code'] ?? '')
            );
            respond($res);

        case 'history':
            $user = requireSession('cliente');
            respond([
                'status'    => true,
                'account'   => $user['Numero_cuenta'],
                'movements' => $transferModel->getHistory((int)$user['ID_cuenta'])
            ]);

        case 'admin_clients':
            requireSession('administrador');
            respond(['status' => true, 'clients' => $userModel->getAllClients()]);

        case 'client_details':
            requireSession('administrador');
            $client = $accountModel->getAccountByUserId((int)($input['user_id'] ?? 0));
            if (!$client || $client['Rol'] !== 'cliente' || $client['Estado'] !== 'activo') {
                respond(['status' => false, 'message' => 'Cliente no encontrado.']);
            }
            respond([
                'status'    => true,
                'client'    => $client,
                'movements' => $transferModel->getHistory((int)$client['ID_cuenta'])
            ]);

        case 'delete_client':
            requireSession('administrador');
            respond($userModel->deactivateClient((int)($input['user_id'] ?? 0)));

        default:
            respond(['status' => false, 'message' => 'Acción no válida.'], 400);
    }
} catch (Throwable $e) {
    error_log('[sistema_bancario] ' . $e->getMessage());
    respond(['status' => false, 'message' => 'Error interno del servidor.'], 500);
}
