<?php
class User {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function register(string $nombre, string $contrasena, string $telefono, bool $esAdmin, string $codigoAdmin = ''): array {
        $nombre   = trim($nombre);
        $telefono = trim($telefono);

        // Validaciones de entrada (antes de abrir la transacción)
        if (!preg_match('/^[A-Za-z0-9_.]{3,50}$/', $nombre)) {
            return ['status' => false, 'message' => 'El usuario debe tener de 3 a 50 caracteres (letras, números, punto o guion bajo).'];
        }
        if (strlen($contrasena) < 6) {
            return ['status' => false, 'message' => 'La contraseña debe tener al menos 6 caracteres.'];
        }
        if (!preg_match('/^[0-9]{10,15}$/', $telefono)) {
            return ['status' => false, 'message' => 'El número telefónico debe contener de 10 a 15 dígitos.'];
        }

        $this->db->beginTransaction();
        try {
            $rol = 'cliente';
            if ($esAdmin) {
                if (empty(trim($codigoAdmin))) {
                    throw new Exception("Debe ingresar el código de verificación de administrador.");
                }
                $stmtCode = $this->db->prepare("SELECT ID_Codigo FROM Codigos WHERE Codigo = :codigo AND Tipo_codigo = 'admin_acceso' AND Estado = 'disponible' LIMIT 1 FOR UPDATE");
                $stmtCode->execute([':codigo' => trim($codigoAdmin)]);
                $codeRow = $stmtCode->fetch();
                if (!$codeRow) {
                    throw new Exception("Código de verificación de administrador inválido o ya utilizado.");
                }
                // El código de administrador es de un solo uso
                $this->db->prepare("UPDATE Codigos SET Estado = 'usado' WHERE ID_Codigo = :id")
                         ->execute([':id' => $codeRow['ID_Codigo']]);
                $rol = 'administrador';
            }

            // Verificar usuario duplicado
            $check = $this->db->prepare("SELECT ID_Usuario FROM Usuarios WHERE Nombre = :n");
            $check->execute([':n' => $nombre]);
            if ($check->fetch()) {
                throw new Exception("El nombre de usuario ya está registrado.");
            }

            $hash = password_hash($contrasena, PASSWORD_BCRYPT);
            $stmtUser = $this->db->prepare("INSERT INTO Usuarios (Nombre, Contrasena, Telefono, Rol) VALUES (:n, :c, :t, :r)");
            $stmtUser->execute([
                ':n' => $nombre,
                ':c' => $hash,
                ':t' => $telefono,
                ':r' => $rol
            ]);
            $idUsuario = (int)$this->db->lastInsertId();

            // Solo el cliente queda ligado a una cuenta; el administrador no tiene cuenta
            if ($rol === 'administrador') {
                $this->db->commit();
                return ['status' => true, 'message' => 'Registro exitoso (administrador).'];
            }

            $numeroCuenta = $this->generateAccountNumber();
            $stmtAcc = $this->db->prepare("INSERT INTO Cuentas (ID_Usuario, Balance, Numero_cuenta) VALUES (:uid, 0, :num)");
            $stmtAcc->execute([':uid' => $idUsuario, ':num' => $numeroCuenta]);

            $this->db->commit();
            return ['status' => true, 'message' => "Registro exitoso (cliente). Cuenta asignada: $numeroCuenta"];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Inicio de sesión en dos pasos (sin LEFT JOIN):
     * 1) Se busca al usuario solo en Usuarios y se verifica la contraseña.
     * 2) Si es cliente, se obtiene su cuenta con INNER JOIN Cuentas ↔ Usuarios.
     */
    public function login(string $nombre, string $contrasena): array {
        $stmt = $this->db->prepare("SELECT ID_Usuario, Nombre, Contrasena, Telefono, Rol, Estado FROM Usuarios WHERE Nombre = :n LIMIT 1");
        $stmt->execute([':n' => trim($nombre)]);
        $usuario = $stmt->fetch();

        if (!$usuario || !password_verify($contrasena, $usuario['Contrasena'])) {
            return ['status' => false, 'message' => 'Usuario o contraseña incorrectos.'];
        }
        if ($usuario['Estado'] !== 'activo') {
            return ['status' => false, 'message' => 'Este usuario fue suspendido por un administrador.'];
        }
        unset($usuario['Contrasena'], $usuario['Estado']);
        $usuario['ID_Usuario'] = (int)$usuario['ID_Usuario'];

        if ($usuario['Rol'] === 'cliente') {
            $sql = "SELECT C.ID_cuenta, C.Numero_cuenta, C.Balance
                    FROM Cuentas C
                    INNER JOIN Usuarios U ON C.ID_Usuario = U.ID_Usuario
                    WHERE U.ID_Usuario = :id
                    LIMIT 1";
            $stmtAcc = $this->db->prepare($sql);
            $stmtAcc->execute([':id' => $usuario['ID_Usuario']]);
            $cuenta = $stmtAcc->fetch();
            if (!$cuenta) {
                return ['status' => false, 'message' => 'El cliente no tiene una cuenta asignada.'];
            }
            $cuenta['ID_cuenta'] = (int)$cuenta['ID_cuenta'];
            $usuario += $cuenta;
        }

        return ['status' => true, 'message' => 'Acceso concedido.', 'user' => $usuario];
    }

    /** Listado de clientes para el administrador (INNER JOIN Usuarios ↔ Cuentas). */
    public function getAllClients(): array {
        $sql = "SELECT U.ID_Usuario, U.Nombre, U.Telefono,
                       C.ID_cuenta, C.Numero_cuenta, C.Balance
                FROM Usuarios U
                INNER JOIN Cuentas C ON U.ID_Usuario = C.ID_Usuario
                WHERE U.Rol = 'cliente' AND U.Estado = 'activo'
                ORDER BY U.ID_Usuario ASC";
        return $this->db->query($sql)->fetchAll();
    }

    public function isActive(int $idUsuario): bool {
        $stmt = $this->db->prepare("SELECT Estado FROM Usuarios WHERE ID_Usuario = :id");
        $stmt->execute([':id' => $idUsuario]);
        return $stmt->fetchColumn() === 'activo';
    }

    /**
     * Eliminación de cliente por el administrador (regla 9): solo si el Balance de su cuenta es 0.
     * No se borra el registro (la base no usa ON DELETE CASCADE y se conserva el historial):
     * el usuario pasa a Estado = 'suspendido', ya no puede iniciar sesión ni aparece en listados.
     */
    public function deactivateClient(int $idUsuario): array {
        $this->db->beginTransaction();
        try {
            $sql = "SELECT U.Nombre, U.Rol, U.Estado, C.Balance
                    FROM Usuarios U
                    INNER JOIN Cuentas C ON U.ID_Usuario = C.ID_Usuario
                    WHERE U.ID_Usuario = :id
                    FOR UPDATE";
            $stmt = $this->db->prepare($sql);
            $stmt->execute([':id' => $idUsuario]);
            $cliente = $stmt->fetch();

            if (!$cliente || $cliente['Rol'] !== 'cliente' || $cliente['Estado'] !== 'activo') {
                throw new Exception("Cliente no encontrado.");
            }
            if ((float)$cliente['Balance'] !== 0.0) {
                throw new Exception("No se puede eliminar a {$cliente['Nombre']}: su cuenta tiene saldo de $" . number_format((float)$cliente['Balance'], 2) . " MXN. Solo se eliminan clientes con saldo en 0.");
            }

            $this->db->prepare("UPDATE Usuarios SET Estado = 'suspendido' WHERE ID_Usuario = :id")
                     ->execute([':id' => $idUsuario]);

            $this->db->commit();
            return ['status' => true, 'message' => "Cliente {$cliente['Nombre']} suspendido."];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }

    /** Número de cuenta único de 10 dígitos que empieza con 1 (mismo formato que los datos semilla). */
    private function generateAccountNumber(): string {
        $check = $this->db->prepare("SELECT ID_cuenta FROM Cuentas WHERE Numero_cuenta = :n");
        do {
            $numero = '1' . str_pad((string)random_int(0, 999999999), 9, '0', STR_PAD_LEFT);
            $check->execute([':n' => $numero]);
        } while ($check->fetch());
        return $numero;
    }
}
