<?php
class Deposit {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function makeDeposit(int $idCuenta, float $cantidad, string $codigo): array {
        $cantidad = round($cantidad, 2);
        if ($cantidad <= 0) {
            return ['status' => false, 'message' => 'La cantidad a ingresar debe ser mayor a 0.'];
        }
        if (trim($codigo) === '') {
            return ['status' => false, 'message' => 'Ingrese el código de validación.'];
        }

        $this->db->beginTransaction();
        try {
            // Los códigos de depósito son reutilizables: su Estado no cambia.
            // Solo se valida que el código exista, sea de tipo 'deposito' y que el monto coincida.
            $stmtCode = $this->db->prepare("SELECT ID_Codigo, Monto FROM Codigos WHERE Codigo = :c AND Tipo_codigo = 'deposito' LIMIT 1");
            $stmtCode->execute([':c' => trim($codigo)]);
            $codeRow = $stmtCode->fetch();

            if (!$codeRow) {
                throw new Exception("El código de validación no existe.");
            }
            if (abs((float)$codeRow['Monto'] - $cantidad) > 0.001) {
                throw new Exception("El código ingresado corresponde exactamente a $" . number_format((float)$codeRow['Monto'], 2) . " MXN.");
            }

            // Incrementar el balance de la cuenta
            $updAcc = $this->db->prepare("UPDATE Cuentas SET Balance = Balance + :cant WHERE ID_cuenta = :cta");
            $updAcc->execute([':cant' => $cantidad, ':cta' => $idCuenta]);
            if ($updAcc->rowCount() !== 1) {
                throw new Exception("La cuenta destino del depósito no existe.");
            }

            // Registrar el depósito con el código usado
            $insDep = $this->db->prepare("INSERT INTO Depositos (ID_cuenta, ID_Codigo, Cantidad) VALUES (:cta, :cod, :cant)");
            $insDep->execute([
                ':cta'  => $idCuenta,
                ':cod'  => $codeRow['ID_Codigo'],
                ':cant' => $cantidad
            ]);

            $this->db->commit();
            return ['status' => true, 'message' => 'Depósito de $' . number_format($cantidad, 2) . ' MXN acreditado correctamente a su cuenta.'];
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            return ['status' => false, 'message' => $e->getMessage()];
        }
    }
}
