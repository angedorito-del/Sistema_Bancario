-- =====================================================================
-- Sistema Bancario de Transferencias entre Asociados
-- Script de creación de base de datos, tablas, llaves y datos semilla
-- Ejecutar en phpMyAdmin (pestaña SQL) o con:  mysql -u root < banco_db.sql
-- =====================================================================

CREATE DATABASE IF NOT EXISTS sistema_bancario CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sistema_bancario;

-- 1. Entidad USER
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    role ENUM('client', 'admin') NOT NULL DEFAULT 'client',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Entidad ACCOUNTS
CREATE TABLE IF NOT EXISTS accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    account_number VARCHAR(16) NOT NULL UNIQUE,
    balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_account_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Entidad CODES
CREATE TABLE IF NOT EXISTS codes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    type ENUM('admin_reg', 'deposit') NOT NULL,
    amount DECIMAL(12,2) DEFAULT 0.00,
    is_used TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- 4. Entidad DEPOSITS
CREATE TABLE IF NOT EXISTS deposits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    account_id INT NOT NULL,
    code_id INT NOT NULL UNIQUE,
    amount DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_deposit_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_deposit_code FOREIGN KEY (code_id) REFERENCES codes(id)
) ENGINE=InnoDB;

-- 5. Entidad TRANSFERS
CREATE TABLE IF NOT EXISTS transfers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_account_id INT NOT NULL,
    receiver_account_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_transfer_sender FOREIGN KEY (sender_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_transfer_receiver FOREIGN KEY (receiver_account_id) REFERENCES accounts(id)
) ENGINE=InnoDB;

-- DATOS SEMILLA (Códigos de verificación para pruebas)
-- INSERT IGNORE permite volver a ejecutar el script sin errores por duplicados.
INSERT IGNORE INTO codes (code, type, amount, is_used) VALUES
    ('ADM-2026-MASTER',  'admin_reg',    0.00, 0),
    ('ADM-2026-AUDIT',   'admin_reg',    0.00, 0),
    ('DEP-1000-MXN',     'deposit',   1000.00, 0),
    ('DEP-1000-MXN-B',   'deposit',   1000.00, 0),
    ('DEP-500-MXN',      'deposit',    500.00, 0),
    ('DEP-2500-MXN',     'deposit',   2500.00, 0),
    ('DEP-5000-MXN',     'deposit',   5000.00, 0),
    ('DEP-10000-MXN',    'deposit',  10000.00, 0);
