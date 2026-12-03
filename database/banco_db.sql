CREATE DATABASE Bank;
USE Bank;

CREATE TABLE Usuarios(
	ID_Usuario INT AUTO_INCREMENT NOT NULL UNIQUE PRIMARY KEY,
    Nombre VARCHAR(50) NOT NULL UNIQUE,
    Contrasena VARCHAR(255) NOT NULL,
    Telefono VARCHAR(15) NOT NULL,
    Rol VARCHAR(20) NOT NULL,
    Estado VARCHAR(20) NOT NULL DEFAULT 'activo');

CREATE TABLE Cuentas(
	ID_cuenta INT AUTO_INCREMENT NOT NULL UNIQUE PRIMARY KEY,
    ID_Usuario INT NOT NULL UNIQUE,
    Balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    Numero_cuenta VARCHAR(20) NOT NULL UNIQUE,
    FOREIGN KEY(ID_Usuario) REFERENCES Usuarios(ID_Usuario));

CREATE TABLE Codigos(
	ID_Codigo INT AUTO_INCREMENT NOT NULL UNIQUE PRIMARY KEY,
    ID_Usuario INT NULL,
    Codigo VARCHAR(20) NOT NULL,
    Tipo_codigo VARCHAR(30) NOT NULL,
    Monto DECIMAL(12,2) NOT NULL DEFAULT 0,
    Estado VARCHAR(20) NOT NULL,
    FOREIGN KEY(ID_Usuario) REFERENCES Usuarios(ID_Usuario));

CREATE TABLE Depositos(
	ID_Deposito INT AUTO_INCREMENT NOT NULL UNIQUE PRIMARY KEY,
    ID_cuenta INT NOT NULL,
    ID_Codigo INT NOT NULL,
    Cantidad DECIMAL(12,2) NOT NULL,
    Fecha_Deposito DATETIME NOT NULL DEFAULT NOW(),
    FOREIGN KEY(ID_cuenta) REFERENCES Cuentas(ID_cuenta),
    FOREIGN KEY(ID_Codigo) REFERENCES Codigos(ID_Codigo));

CREATE TABLE Transferencias(
	ID_Transferencia INT AUTO_INCREMENT NOT NULL UNIQUE PRIMARY KEY,
    Cuenta_origen INT NOT NULL,
    Cuenta_destino INT NOT NULL,
    Monto DECIMAL(12,2) NOT NULL,
    Fecha_Transferencia DATETIME NOT NULL DEFAULT NOW(),
    Estatus VARCHAR(20) NOT NULL,
    FOREIGN KEY(Cuenta_origen) REFERENCES Cuentas(ID_cuenta),
    FOREIGN KEY(Cuenta_destino) REFERENCES Cuentas(ID_cuenta));


INSERT INTO Codigos(ID_Codigo, ID_Usuario, Codigo, Tipo_codigo, Monto, Estado)
	VALUES(NULL, NULL, 'ADMIN-2026-A1', 'admin_acceso', 0, 'disponible'),
		  (NULL, NULL, 'ADMIN-2026-B2', 'admin_acceso', 0, 'disponible'),
		  (NULL, NULL, 'DEP-8000-MXN', 'deposito', 8000, 'disponible'),
		  (NULL, NULL, 'DEP-1000-MXN', 'deposito', 1000, 'disponible'),
		  (NULL, NULL, 'DEP-500-MXN', 'deposito', 500, 'disponible'),
		  (NULL, NULL, 'DEP-2500-MXN', 'deposito', 2500, 'disponible');

-- Contrasena de prueba de los tres usuarios: Prueba123
INSERT INTO Usuarios(ID_Usuario, Nombre, Contrasena, Telefono, Rol)
	VALUES(NULL, 'admin1', '$2y$10$QsbQEPIN7H6sckQPr4WvvOb222xhVKT2aatB.R0hMBB5EusUnqxhW', '524490000000', 'administrador'),
		  (NULL, 'Messi', '$2y$10$QsbQEPIN7H6sckQPr4WvvOb222xhVKT2aatB.R0hMBB5EusUnqxhW', '524492372576', 'cliente'),
		  (NULL, 'Cristiano', '$2y$10$QsbQEPIN7H6sckQPr4WvvOb222xhVKT2aatB.R0hMBB5EusUnqxhW', '524491111111', 'cliente');

INSERT INTO Cuentas(ID_cuenta, ID_Usuario, Balance, Numero_cuenta)
	VALUES(NULL, 2, 7500, '1000000001'),
		  (NULL, 3, 500, '1000000002');

INSERT INTO Depositos(ID_Deposito, ID_cuenta, ID_Codigo, Cantidad)
	VALUES(NULL, 1, 3, 8000);

INSERT INTO Transferencias(ID_Transferencia, Cuenta_origen, Cuenta_destino, Monto, Estatus)
	VALUES(NULL, 1, 2, 500, 'Exitosa');

INSERT INTO Codigos(ID_Codigo, ID_Usuario, Codigo, Tipo_codigo, Monto, Estado)
	VALUES(NULL, 2, '482913', 'sms_validacion', 0, 'disponible');


-- Transferencias con cuenta y usuario de origen y destino
SELECT
	T.ID_Transferencia,
    T.Monto,
    T.Fecha_Transferencia,
    T.Estatus,
    CO.Numero_cuenta AS cuenta_origen,
    CD.Numero_cuenta AS cuenta_destino,
    UO.Nombre AS usuario_origen,
    UD.Nombre AS usuario_destino
FROM Transferencias T
INNER JOIN Cuentas CO
ON T.Cuenta_origen = CO.ID_cuenta
INNER JOIN Cuentas CD
ON T.Cuenta_destino = CD.ID_cuenta
INNER JOIN Usuarios UO
ON CO.ID_Usuario = UO.ID_Usuario
INNER JOIN Usuarios UD
ON CD.ID_Usuario = UD.ID_Usuario;

-- Depositos con el nombre del usuario
SELECT
	U.Nombre,
    C.Numero_cuenta,
    CG.Codigo,
    D.Cantidad,
    D.Fecha_Deposito
FROM Depositos D
INNER JOIN Cuentas C
ON D.ID_cuenta = C.ID_cuenta
INNER JOIN Usuarios U
ON C.ID_Usuario = U.ID_Usuario
INNER JOIN Codigos CG
ON D.ID_Codigo = CG.ID_Codigo;

-- Clientes con su cuenta y balance
SELECT
	U.Nombre,
    U.Telefono,
    C.Numero_cuenta,
    C.Balance
FROM Usuarios U
INNER JOIN Cuentas C
ON U.ID_Usuario = C.ID_Usuario;
