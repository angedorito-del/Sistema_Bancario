<?php
class Transfer {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function executeTransfer(int $senderAccountId, string $targetSearch, float $amount): array {
        $amount = round($amount, 2);
        if ($amount <= 0) {
            return ['status' => false, 'message' => 'Ingrese un monto válido mayor a cero.'];
        }
        $term = str_replace('-', '', trim($targetSearch));
        if ($term === '') {
            return ['status' => false, 'message' => 'Seleccione un destinatario.'];
        }

        $this->db->beginTransaction();
        try {
            // 1. Obtener cuenta origen con bloqueo de fila
            $stmtSender = $this->db->prepare("SELECT id, balance FROM accounts WHERE id = :id FOR UPDATE");
            $stmtSender->execute([':id' => $senderAccountId]);
            $sender = $stmtSender->fetch();

            if (!$sender || (float)$sender['balance'] < $amount) {
                throw new Exception("Saldo insuficiente para realizar la transferencia.");
            }

            // 2. Buscar cuenta destinatario por número de cuenta o nombre de usuario usando INNER JOIN
            $sqlRec = "SELECT a.id, a.account_number, u.username
                       FROM accounts a
                       INNER JOIN users u ON a.user_id = u.id
                       WHERE (a.account_number = :q1 OR u.username = :q2) AND u.role = 'client'
                       LIMIT 1 FOR UPDATE";
            $stmtRec = $this->db->prepare($sqlRec);
            $stmtRec->execute([':q1' => $term, ':q2' => trim($targetSearch)]);
            $receiver = $stmtRec->fetch();

            if (!$receiver) {
                throw new Exception("No se encontró el cliente o número de cuenta destinatario.");
            }
            if ((int)$receiver['id'] === $senderAccountId) {
                throw new Exception("No puede transferir fondos a su propia cuenta.");
            }

            // 3. Descontar de origen y acreditar a destino
            $this->db->prepare("UPDATE accounts SET balance = balance - :amt WHERE id = :id")
                     ->execute([':amt' => $amount, ':id' => $senderAccountId]);

            $this->db->prepare("UPDATE accounts SET balance = balance + :amt WHERE id = :id")
                     ->execute([':amt' => $amount, ':id' => $receiver['id']]);

            // 4. Registrar movimiento
            $ins = $this->db->prepare("INSERT INTO transfers (sender_account_id, receiver_account_id, amount) VALUES (:s, :r, :amt)");
            $ins->execute([
                ':s'   => $senderAccountId,
                ':r'   => $receiver['id'],
                ':amt' => $amount
            ]);

            $this->db->commit();
            return [
                'status'  => true,
                'message' => 'Transferencia de $' . number_format($amount, 2) . ' MXN enviada a ' .
                             $receiver['username'] . ' (' . User::formatAccount($receiver['account_number']) . ').'
            ];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Historial completo de una cuenta: transferencias (consulta maestra con 4 INNER JOIN)
     * más depósitos con código (INNER JOIN deposits ↔ accounts ↔ users), ordenado por fecha.
     */
    public function getHistory(int $accountId): array {
        $sqlTransfers = "SELECT
                t.id,
                t.created_at              AS fecha_movimiento,
                t.amount                  AS cantidad_transferida,
                t.sender_account_id,
                acc_orig.account_number   AS cuenta_origen,
                usr_orig.username         AS usuario_origen,
                acc_dest.account_number   AS cuenta_destinatario,
                usr_dest.username         AS usuario_destinatario
            FROM transfers t
            INNER JOIN accounts acc_orig ON t.sender_account_id = acc_orig.id
            INNER JOIN users usr_orig    ON acc_orig.user_id = usr_orig.id
            INNER JOIN accounts acc_dest ON t.receiver_account_id = acc_dest.id
            INNER JOIN users usr_dest    ON acc_dest.user_id = usr_dest.id
            WHERE t.sender_account_id = :acc1 OR t.receiver_account_id = :acc2
            ORDER BY t.created_at DESC";
        $stmt = $this->db->prepare($sqlTransfers);
        $stmt->execute([':acc1' => $accountId, ':acc2' => $accountId]);

        $movements = [];
        foreach ($stmt->fetchAll() as $t) {
            $outgoing = (int)$t['sender_account_id'] === $accountId;
            $movements[] = [
                'tipo'       => $outgoing ? 'transferencia_enviada' : 'transferencia_recibida',
                'id'         => (int)$t['id'],
                'fecha'      => $t['fecha_movimiento'],
                'cantidad'   => ($outgoing ? -1 : 1) * (float)$t['cantidad_transferida'],
                'contraparte_usuario' => $outgoing ? $t['usuario_destinatario'] : $t['usuario_origen'],
                'contraparte_cuenta'  => User::formatAccount($outgoing ? $t['cuenta_destinatario'] : $t['cuenta_origen']),
            ];
        }

        $sqlDeposits = "SELECT d.id, d.created_at, d.amount, c.code, u.username, a.account_number
                        FROM deposits d
                        INNER JOIN accounts a ON d.account_id = a.id
                        INNER JOIN users u    ON a.user_id = u.id
                        INNER JOIN codes c    ON d.code_id = c.id
                        WHERE d.account_id = :acc";
        $stmtDep = $this->db->prepare($sqlDeposits);
        $stmtDep->execute([':acc' => $accountId]);
        foreach ($stmtDep->fetchAll() as $d) {
            $movements[] = [
                'tipo'       => 'deposito',
                'id'         => (int)$d['id'],
                'fecha'      => $d['created_at'],
                'cantidad'   => (float)$d['amount'],
                'contraparte_usuario' => $d['username'],
                'contraparte_cuenta'  => 'Depósito / Código ' . $d['code'],
            ];
        }

        usort($movements, fn($a, $b) => [$b['fecha'], $b['id']] <=> [$a['fecha'], $a['id']]);
        return $movements;
    }
}
