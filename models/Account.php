<?php
class Account {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    /** Datos del cliente y su cuenta (INNER JOIN Cuentas ↔ Usuarios). Devuelve null si el usuario no tiene cuenta. */
    public function getAccountByUserId(int $idUsuario): ?array {
        $sql = "SELECT U.ID_Usuario, U.Nombre, U.Telefono, U.Rol, U.Estado, C.ID_cuenta, C.Numero_cuenta, C.Balance
                FROM Cuentas C
                INNER JOIN Usuarios U ON C.ID_Usuario = U.ID_Usuario
                WHERE U.ID_Usuario = :uid LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':uid' => $idUsuario]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function searchRecipients(string $consulta, int $excluirCuentaId): array {
        $sql = "SELECT C.ID_cuenta, C.Numero_cuenta, U.Nombre
                FROM Cuentas C
                INNER JOIN Usuarios U ON C.ID_Usuario = U.ID_Usuario
                WHERE (U.Nombre LIKE :q1 OR C.Numero_cuenta LIKE :q2)
                  AND C.ID_cuenta != :excluir
                  AND U.Rol = 'cliente'
                  AND U.Estado = 'activo'
                ORDER BY U.Nombre ASC
                LIMIT 10";
        $stmt = $this->db->prepare($sql);
        $term = '%' . trim($consulta) . '%';
        $stmt->execute([
            ':q1' => $term,
            ':q2' => $term,
            ':excluir' => $excluirCuentaId
        ]);
        return $stmt->fetchAll();
    }
}
