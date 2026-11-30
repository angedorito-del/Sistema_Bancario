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

/** Exige sesión activa; opcionalmente un rol específico. Devuelve el usuario en sesión. */
function requireSession(?string $role = null): array {
    if (!isset($_SESSION['user'])) {
        respond(['status' => false, 'message' => 'Sesión no iniciada o expirada.', 'auth' => false], 401);
    }
    if ($role !== null && $_SESSION['user']['role'] !== $role) {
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
    respond(['status' => false, 'message' => 'No fue posible conectar con la base de datos. Verifique que MySQL esté iniciado y que exista la BD sistema_bancario.'], 500);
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
            if (!isset($_SESSION['user'])) {
                respond(['status' => false]);
            }
            $fresh = $accountModel->getAccountByUserId((int)$_SESSION['user']['id']);
            if (!$fresh) {
                $_SESSION = [];
                respond(['status' => false]);
            }
            $_SESSION['user']['balance'] = $fresh['balance'];
            respond(['status' => true, 'user' => $_SESSION['user']]);

        case 'search_clients':
            $user = requireSession('client');
            $q = trim((string)($input['query'] ?? ''));
            if (mb_strlen($q) < 1) {
                respond(['status' => true, 'results' => []]);
            }
            $results = $accountModel->searchRecipients($q, (int)$user['account_id']);
            foreach ($results as &$r) {
                $r['account_formatted'] = User::formatAccount($r['account_number']);
            }
            respond(['status' => true, 'results' => $results]);

        case 'transfer':
            $user = requireSession('client');
            $res = $transferModel->executeTransfer(
                (int)$user['account_id'],
                (string)($input['target'] ?? ''),
                (float)($input['amount'] ?? 0)
            );
            respond($res);

        case 'deposit':
            $user = requireSession('client');
            $res = $depositModel->makeDeposit(
                (int)$user['account_id'],
                (float)($input['amount'] ?? 0),
                (string)($input['code'] ?? '')
            );
            respond($res);

        case 'history':
            $user = requireSession('client');
            respond([
                'status'    => true,
                'account'   => User::formatAccount($user['account_number']),
                'movements' => $transferModel->getHistory((int)$user['account_id'])
            ]);

        case 'admin_clients':
            requireSession('admin');
            $clients = $userModel->getAllClients();
            foreach ($clients as &$c) {
                $c['account_formatted'] = User::formatAccount($c['account_number']);
            }
            respond(['status' => true, 'clients' => $clients]);

        case 'client_details':
            requireSession('admin');
            $clientId = (int)($input['user_id'] ?? 0);
            $client = $accountModel->getAccountByUserId($clientId);
            if (!$client || $client['role'] !== 'client') {
                respond(['status' => false, 'message' => 'Cliente no encontrado.']);
            }
            $client['account_formatted'] = User::formatAccount($client['account_number']);
            respond([
                'status'    => true,
                'client'    => $client,
                'movements' => $transferModel->getHistory((int)$client['account_id'])
            ]);

        default:
            respond(['status' => false, 'message' => 'Acción no válida.'], 400);
    }
} catch (Throwable $e) {
    error_log('[sistema_bancario] ' . $e->getMessage());
    respond(['status' => false, 'message' => 'Error interno del servidor.'], 500);
}
