-- MIGRACIÓN 080: Registro de intercambios interoperables simulados (Fase 5 / TRL 5)
SET QUOTED_IDENTIFIER ON;
GO

USE dinamedical;
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'intercambios_simulados')
BEGIN
    CREATE TABLE intercambios_simulados (
        id INT IDENTITY(1,1) PRIMARY KEY,
        consulta_id INT NULL REFERENCES consultas(id),
        usuario_id INT NULL REFERENCES usuarios(id),
        tipo NVARCHAR(50) NOT NULL,
        payload_resumen NVARCHAR(500) NULL,
        estado NVARCHAR(50) NOT NULL DEFAULT 'recibido_ok',
        respuesta_json NVARCHAR(MAX) NULL,
        recibido_en DATETIME2 NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_intercambios_consulta ON intercambios_simulados(consulta_id);
    CREATE INDEX IX_intercambios_tipo ON intercambios_simulados(tipo);
    PRINT 'Tabla intercambios_simulados creada.';
END
ELSE
    PRINT 'Tabla intercambios_simulados ya existe.';
GO