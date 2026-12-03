/**
 * Segunda IPS + médico demo para pruebas R3 (aislamiento).
 * Ejecutar después de migraciones 001, 081 y roles existentes.
 *   node scripts/semilla-prueba-dos-ips.js
 */
const bcrypt = require('bcryptjs');
const { obtenerConexion } = require('../configuracion/baseDatos');

const IPS_SUR_NOMBRE = 'IPS Salud Sur Simulada';
const MEDICO_SUR = {
    email: 'medico.sur@dinamedical.com',
    clave: 'MedicoSur123!',
    rol: 'profesional_ips',
    cargo: 'Médico general IPS Sur (demo)',
    persona: {
        tipo_documento_codigo: 'CC',
        primer_nombre: 'María',
        segundo_nombre: 'E',
        primer_apellido: 'Vega',
        segundo_apellido: 'López'
    }
};

(async () => {
    const pool = await obtenerConexion();

    let ipsSur = (await pool.request()
        .input('n', IPS_SUR_NOMBRE)
        .query("SELECT id, nombre FROM ips WHERE LOWER(LTRIM(RTRIM(nombre))) = LOWER(@n)")).recordset[0];

    if (!ipsSur) {
        const ins = await pool.request()
            .input('n', IPS_SUR_NOMBRE)
            .query(`INSERT INTO ips (nombre, nit, activo) OUTPUT INSERTED.id, INSERTED.nombre VALUES (@n, N'900999888-1', 1)`);
        ipsSur = ins.recordset[0];
        console.log('IPS Sur creada:', ipsSur.id);
    } else {
        console.log('IPS Sur existente:', ipsSur.id, ipsSur.nombre);
    }

    const rolId = (await pool.request()
        .input('c', MEDICO_SUR.rol)
        .query('SELECT id FROM roles WHERE codigo = @c')).recordset[0]?.id;
    if (!rolId) throw new Error(`Rol ${MEDICO_SUR.rol} no encontrado`);

    const email = MEDICO_SUR.email.toLowerCase();
    const hash = await bcrypt.hash(MEDICO_SUR.clave, 10);

    const per = await pool.request()
        .input('td', MEDICO_SUR.persona.tipo_documento_codigo)
        .input('pn', MEDICO_SUR.persona.primer_nombre)
        .input('sn', MEDICO_SUR.persona.segundo_nombre)
        .input('pa', MEDICO_SUR.persona.primer_apellido)
        .input('sa', MEDICO_SUR.persona.segundo_apellido)
        .input('ips', ipsSur.id)
        .query(`INSERT INTO personas (tipo_documento_codigo, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, ips_id, activo)
                OUTPUT INSERTED.id_persona
                VALUES (@td, @pn, @sn, @pa, @sa, @ips, 1)`);
    const personaId = per.recordset[0].id_persona;

    const prev = await pool.request().input('e', email)
        .query('SELECT id FROM usuarios WHERE LOWER(email) = @e');
    let usuarioId;
    if (prev.recordset[0]) {
        usuarioId = prev.recordset[0].id;
        await pool.request()
            .input('id', usuarioId)
            .input('hash', hash)
            .input('pid', personaId)
            .input('ips', ipsSur.id)
            .input('cargo', MEDICO_SUR.cargo)
            .query(`UPDATE usuarios SET clave_hash=@hash, persona_id=@pid, ips_id=@ips, cargo=@cargo, activo=1 WHERE id=@id`);
    } else {
        const u = await pool.request()
            .input('e', email)
            .input('hash', hash)
            .input('pid', personaId)
            .input('ips', ipsSur.id)
            .input('cargo', MEDICO_SUR.cargo)
            .query(`INSERT INTO usuarios (email, clave_hash, persona_id, ips_id, cargo, activo)
                    OUTPUT INSERTED.id VALUES (@e, @hash, @pid, @ips, @cargo, 1)`);
        usuarioId = u.recordset[0].id;
    }

    await pool.request()
        .input('uid', usuarioId)
        .input('rid', rolId)
        .input('ips', ipsSur.id)
        .query(`IF NOT EXISTS (SELECT 1 FROM usuario_rol WHERE usuario_id=@uid AND rol_id=@rid AND ips_id=@ips)
                INSERT INTO usuario_rol (usuario_id, rol_id, ips_id) VALUES (@uid, @rid, @ips)`);

    const pacSur = await pool.request()
        .input('ips', ipsSur.id)
        .query(`SELECT TOP 1 id_persona FROM personas WHERE ips_id = @ips AND activo = 1 ORDER BY id_persona DESC`);
    let pacienteId = pacSur.recordset[0]?.id_persona;
    if (!pacienteId) {
        const np = await pool.request()
            .input('ips', ipsSur.id)
            .query(`INSERT INTO personas (tipo_documento_codigo, numero_documento, primer_nombre, primer_apellido, ips_id, activo)
                    OUTPUT INSERTED.id_persona
                    VALUES ('CC', 'SYN-SUR-001', N'Pedro', N'Castro', @ips, 1)`);
        pacienteId = np.recordset[0].id_persona;
    }

    const consultaExist = await pool.request()
        .input('ips', ipsSur.id)
        .query(`SELECT TOP 1 id FROM consultas WHERE ips_id = @ips AND codigo_evento IN ('210','220','580') ORDER BY id DESC`);
    let consultaSurId = consultaExist.recordset[0]?.id;
    if (!consultaSurId) {
        const insC = await pool.request()
            .input('ips', ipsSur.id)
            .input('pid', pacienteId)
            .input('uid', usuarioId)
            .query(`INSERT INTO consultas (ips_id, paciente_persona_id, profesional_usuario_id, codigo_evento, nombre_evento, estado)
                    OUTPUT INSERTED.id
                    VALUES (@ips, @pid, @uid, '210', N'Dengue', 'cerrada')`);
        consultaSurId = insC.recordset[0].id;
    }

    const rNorte = await pool.request()
        .input('sur', ipsSur.id)
        .query(`SELECT TOP 1 c.id, c.ips_id, i.nombre ips_nombre
                FROM consultas c INNER JOIN ips i ON i.id = c.ips_id
                WHERE c.codigo_evento IN ('210','220','580') AND c.ips_id <> @sur
                ORDER BY c.id`);

    console.log('--- Semilla R3 ---');
    console.log('IPS Sur id:', ipsSur.id);
    console.log('Médico Sur:', email, '/', MEDICO_SUR.clave);
    console.log('Consulta IPS Sur (dengue):', consultaSurId);
    console.log('Consulta otra IPS (referencia cruce):', rNorte.recordset[0] || '(ninguna; crear datos en IPS norte)');

    process.exit(0);
})().catch(err => {
    console.error(err);
    process.exit(1);
});