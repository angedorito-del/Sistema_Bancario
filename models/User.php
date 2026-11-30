<?php
class User {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function register(string $username, string $password, string $phone, bool $isAdmin, string $adminCode = ''): array {
        $username = trim($username);
        $phone    = trim($phone);

        // Validaciones de entrada (antes de abrir la transacción)
        if (!preg_match('/^[A-Za-z0-9_.]{3,50}$/', $username)) {
            return ['status' => false, 'message' => 'El usuario debe tener de 3 a 50 caracteres (letras, números, punto o guion bajo).'];
        }
        if (strlen($password) < 6) {
            return ['status' => false, 'message' => 'La contraseña debe tener al menos 6 caracteres.'];
        }
        if (!preg_match('/^[0-9]{10}$/', $phone)) {
            return ['status' => false, 'message' => 'El número telefónico debe contener exactamente 10 dígitos.'];
        }

        $this->db->beginTransaction();
        try {
            $role = 'client';
            if ($isAdmin) {
                if (empty(trim($adminCode))) {
                    throw new Exception("Debe ingresar el código de verificación de administrador.");
                }
                $stmtCode = $this->db->prepare("SELECT id FROM codes WHERE code = :code AND type = 'admin_reg' AND is_used = 0 LIMIT 1 FOR UPDATE");
                $stmtCode->execute([':code' => trim($adminCode)]);
                $codeRow = $stmtCode->fetch();
                if (!$codeRow) {
                    throw new Exception("Código de verificación de administrador inválido o ya utilizado.");
                }
                // El código de administrador es de un solo uso
                $this->db->prepare("UPDATE codes SET is_used = 1 WHERE id = :id")
                         ->execute([':id' => $codeRow['id']]);
                $role = 'admin';
            }

            // Verificar usuario duplicado
            $check = $this->db->prepare("SELECT id FROM users WHERE username = :u");
            $check->execute([':u' => $username]);
            if ($check->fetch()) {
                throw new Exception("El nombre de usuario ya está registrado.");
            }

            $hash = password_hash($password, PASSWORD_BCRYPT);
            $stmtUser = $this->db->prepare("INSERT INTO users (username, password, phone, role) VALUES (:u, :p, :ph, :r)");
            $stmtUser->execute([
                ':u'  => $username,
                ':p'  => $hash,
                ':ph' => $phone,
                ':r'  => $role
            ]);
            $userId = (int)$this->db->lastInsertId();

            // Generar número de cuenta único de 12 dígitos
            $accountNumber = $this->generateAccountNumber();
            $stmtAcc = $this->db->prepare("INSERT INTO accounts (user_id, account_number, balance) VALUES (:uid, :acc, 0.00)");
            $stmtAcc->execute([':uid' => $userId, ':acc' => $accountNumber]);

            $this->db->commit();
            $label = $role === 'admin' ? 'administrador' : 'cliente';
            return ['status' => true, 'message' => "Registro exitoso ($label). Cuenta asignada: " . self::formatAccount($accountNumber)];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }

    public function login(string $username, string $password): array {
        $sql = "SELECT u.id, u.username, u.password, u.phone, u.role,
                       a.id AS account_id, a.account_number, a.balance
                FROM users u
                INNER JOIN accounts a ON a.user_id = u.id
                WHERE u.username = :u
                LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':u' => trim($username)]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, $row['password'])) {
            return ['status' => false, 'message' => 'Usuario o contraseña incorrectos.'];
        }

        unset($row['password']);
        $row['id']         = (int)$row['id'];
        $row['account_id'] = (int)$row['account_id'];
        return ['status' => true, 'message' => 'Acceso concedido.', 'user' => $row];
    }

    /** Listado de clientes para la consola administrativa (INNER JOIN users ↔ accounts). */
    public function getAllClients(): array {
        $sql = "SELECT u.id, u.username, u.phone, u.created_at,
                       a.id AS account_id, a.account_number, a.balance
                FROM users u
                INNER JOIN accounts a ON a.user_id = u.id
                WHERE u.role = 'client'
                ORDER BY u.id ASC";
        return $this->db->query($sql)->fetchAll();
    }

    private function generateAccountNumber(): string {
        $check = $this->db->prepare("SELECT id FROM accounts WHERE account_number = :n");
        do {
            $number = '4001' . str_pad((string)random_int(0, 99999999), 8, '0', STR_PAD_LEFT);
            $check->execute([':n' => $number]);
        } while ($check->fetch());
        return $number;
    }

    public static function formatAccount(string $n): string {
        return strlen($n) === 12 ? substr($n, 0, 4) . '-' . substr($n, 4, 4) . '-' . substr($n, 8, 4) : $n;
    }
}
