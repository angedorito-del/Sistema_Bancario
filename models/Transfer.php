<?php
class Transfer {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function executeTransfer(int $cuentaOrigen, string $destino, float $monto): array {
        $monto = round($monto, 2);
        if ($monto <= 0) {
            return ['status' => false, 'message' => 'Ingrese un monto válido mayor a cero.'];
        }
        $destino = trim($destino);
        if ($destino === '') {
            return ['status' => false, 'message' => 'Seleccione un destinatario.'];
        }

        $this->db->beginTransaction();
        try {
            // 1. Obtener cuenta origen con bloqueo de fila
            $stmtOrigen = $this->db->prepare("SELECT ID_cuenta, Balance FROM Cuentas WHERE ID_cuenta = :id FOR UPDATE");
            $stmtOrigen->execute([':id' => $cuentaOrigen]);
            $origen = $stmtOrigen->fetch();

            if (!$origen || (float)$origen['Balance'] < $monto) {
                throw new Exception("Saldo insuficiente para realizar la transferencia.");
            }

            // 2. Buscar cuenta destino por número de cuenta o nombre de usuario (INNER JOIN)
            $sqlDest = "SELECT C.ID_cuenta, C.Numero_cuenta, U.Nombre
                        FROM Cuentas C
                        INNER JOIN Usuarios U ON C.ID_Usuario = U.ID_Usuario
                        WHERE (C.Numero_cuenta = :q1 OR U.Nombre = :q2) AND U.Rol = 'cliente' AND U.Estado = 'activo'
                        LIMIT 1 FOR UPDATE";
            $stmtDest = $this->db->prepare($sqlDest);
            $stmtDest->execute([':q1' => $destino, ':q2' => $destino]);
            $dest = $stmtDest->fetch();

            if (!$dest) {
                throw new Exception("No se encontró el cliente o número de cuenta destinatario.");
            }
            if ((int)$dest['ID_cuenta'] === $cuentaOrigen) {
                throw new Exception("No puede transferir fondos a su propia cuenta.");
            }

            // 3. Descontar de origen y acreditar a destino
            $this->db->prepare("UPDATE Cuentas SET Balance = Balance - :m WHERE ID_cuenta = :id")
                     ->execute([':m' => $monto, ':id' => $cuentaOrigen]);

            $this->db->prepare("UPDATE Cuentas SET Balance = Balance + :m WHERE ID_cuenta = :id")
                     ->execute([':m' => $monto, ':id' => $dest['ID_cuenta']]);

            // 4. Registrar la transferencia
            $ins = $this->db->prepare("INSERT INTO Transferencias (Cuenta_origen, Cuenta_destino, Monto, Estatus) VALUES (:o, :d, :m, 'Exitosa')");
            $ins->execute([
                ':o' => $cuentaOrigen,
                ':d' => $dest['ID_cuenta'],
                ':m' => $monto
            ]);

            $this->db->commit();
            return [
                'status'  => true,
                'message' => 'Transferencia de $' . number_format($monto, 2) . ' MXN enviada a ' .
                             $dest['Nombre'] . ' (' . $dest['Numero_cuenta'] . ').'
            ];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Historial de una cuenta: transferencias (INNER JOIN Transferencias ↔ Cuentas ↔ Usuarios)
     * más depósitos (INNER JOIN Depositos ↔ Cuentas ↔ Usuarios ↔ Codigos), ordenado por fecha.
     */
    public function getHistory(int $idCuenta): array {
        $sqlTransferencias = "SELECT
                T.ID_Transferencia,
                T.Monto,
                T.Fecha_Transferencia,
                T.Estatus,
                T.Cuenta_origen,
                CO.Numero_cuenta AS cuenta_origen,
                CD.Numero_cuenta AS cuenta_destino,
                UO.Nombre AS usuario_origen,
                UD.Nombre AS usuario_destino
            FROM Transferencias T
            INNER JOIN Cuentas CO ON T.Cuenta_origen = CO.ID_cuenta
            INNER JOIN Cuentas CD ON T.Cuenta_destino = CD.ID_cuenta
            INNER JOIN Usuarios UO ON CO.ID_Usuario = UO.ID_Usuario
            INNER JOIN Usuarios UD ON CD.ID_Usuario = UD.ID_Usuario
            WHERE T.Cuenta_origen = :c1 OR T.Cuenta_destino = :c2";
        $stmt = $this->db->prepare($sqlTransferencias);
        $stmt->execute([':c1' => $idCuenta, ':c2' => $idCuenta]);

        $movimientos = [];
        foreach ($stmt->fetchAll() as $t) {
            $enviada = (int)$t['Cuenta_origen'] === $idCuenta;
            $movimientos[] = [
                'tipo'                => $enviada ? 'transferencia_enviada' : 'transferencia_recibida',
                'id'                  => (int)$t['ID_Transferencia'],
                'fecha'               => $t['Fecha_Transferencia'],
                'cantidad'            => ($enviada ? -1 : 1) * (float)$t['Monto'],
                'contraparte_usuario' => $enviada ? $t['usuario_destino'] : $t['usuario_origen'],
                'contraparte_cuenta'  => $enviada ? $t['cuenta_destino'] : $t['cuenta_origen'],
            ];
        }

        $sqlDepositos = "SELECT D.ID_Deposito, D.Cantidad, D.Fecha_Deposito, CG.Codigo, U.Nombre
                         FROM Depositos D
                         INNER JOIN Cuentas C   ON D.ID_cuenta = C.ID_cuenta
                         INNER JOIN Usuarios U  ON C.ID_Usuario = U.ID_Usuario
                         INNER JOIN Codigos CG  ON D.ID_Codigo = CG.ID_Codigo
                         WHERE D.ID_cuenta = :c";
        $stmtDep = $this->db->prepare($sqlDepositos);
        $stmtDep->execute([':c' => $idCuenta]);
        foreach ($stmtDep->fetchAll() as $d) {
            $movimientos[] = [
                'tipo'                => 'deposito',
                'id'                  => (int)$d['ID_Deposito'],
                'fecha'               => $d['Fecha_Deposito'],
                'cantidad'            => (float)$d['Cantidad'],
                'contraparte_usuario' => $d['Nombre'],
                'contraparte_cuenta'  => 'Depósito / Código ' . $d['Codigo'],
            ];
        }

        // Más reciente primero; con la misma fecha, el depósito se considera anterior a la transferencia
        $orden = ['deposito' => 0, 'transferencia_recibida' => 1, 'transferencia_enviada' => 1];
        usort($movimientos, fn($a, $b) => [$b['fecha'], $orden[$b['tipo']], $b['id']] <=> [$a['fecha'], $orden[$a['tipo']], $a['id']]);
        return $movimientos;
    }
}
