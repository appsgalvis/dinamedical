-- MIGRACIÓN 081: Segunda IPS simulada para pruebas R3 (aislamiento entre instituciones)
SET QUOTED_IDENTIFIER ON;
GO

USE dinamedical;
GO

IF NOT EXISTS (SELECT 1 FROM ips WHERE LOWER(LTRIM(RTRIM(nombre))) = LOWER(N'IPS Salud Sur Simulada'))
BEGIN
    INSERT INTO ips (nombre, nit, direccion, telefono, activo)
    VALUES (N'IPS Salud Sur Simulada', N'900999888-1', N'Calle 100 # 20-30, Bogotá (simulado)', N'6015550200', 1);
    PRINT 'IPS Salud Sur Simulada insertada.';
END
ELSE
    PRINT 'IPS Salud Sur Simulada ya existe.';
GO