<?php
class Deposit {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function makeDeposit(int $accountId, float $amount, string $validationCode): array {
        $amount = round($amount, 2);
        if ($amount <= 0) {
            return ['status' => false, 'message' => 'La cantidad a ingresar debe ser mayor a 0.'];
        }
        if (trim($validationCode) === '') {
            return ['status' => false, 'message' => 'Ingrese el código de validación.'];
        }

        $this->db->beginTransaction();
        try {
            // Bloquear fila del código para evitar doble uso concurrente
            $stmtCode = $this->db->prepare("SELECT id, amount, is_used FROM codes WHERE code = :c AND type = 'deposit' FOR UPDATE");
            $stmtCode->execute([':c' => trim($validationCode)]);
            $codeRow = $stmtCode->fetch();

            if (!$codeRow) {
                throw new Exception("El código de validación no existe.");
            }
            if ((int)$codeRow['is_used'] === 1) {
                throw new Exception("Este código de validación ya fue utilizado previamente.");
            }
            if (abs((float)$codeRow['amount'] - $amount) > 0.001) {
                throw new Exception("El código ingresado corresponde exactamente a $" . number_format((float)$codeRow['amount'], 2) . " MXN.");
            }

            // Marcar código como usado
            $updCode = $this->db->prepare("UPDATE codes SET is_used = 1 WHERE id = :id");
            $updCode->execute([':id' => $codeRow['id']]);

            // Incrementar saldo de la cuenta
            $updAcc = $this->db->prepare("UPDATE accounts SET balance = balance + :amt WHERE id = :acc");
            $updAcc->execute([':amt' => $amount, ':acc' => $accountId]);
            if ($updAcc->rowCount() !== 1) {
                throw new Exception("La cuenta destino del depósito no existe.");
            }

            // Registrar en historial de depósitos
            $insDep = $this->db->prepare("INSERT INTO deposits (account_id, code_id, amount) VALUES (:acc, :cid, :amt)");
            $insDep->execute([
                ':acc' => $accountId,
                ':cid' => $codeRow['id'],
                ':amt' => $amount
            ]);

            $this->db->commit();
            return ['status' => true, 'message' => 'Depósito de $' . number_format($amount, 2) . ' MXN acreditado correctamente a su cuenta.'];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }
}
