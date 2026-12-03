const { obtenerConexion } = require('../configuracion/baseDatos');

async function obtenerConsultaIps(consultaId) {
    const pool = await obtenerConexion();
    const r = await pool.request()
        .input('id', consultaId)
        .query('SELECT id, ips_id, codigo_evento FROM consultas WHERE id = @id');
    return r.recordset[0] || null;
}

async function validarAccesoConsulta(req, consultaId) {
    const row = await obtenerConsultaIps(consultaId);
    if (!row) {
        const err = new Error('Consulta no encontrada');
        err.status = 404;
        throw err;
    }
    if (!req.esAdminDinamedical && row.ips_id !== req.usuario.ips_id) {
        const err = new Error('Sin acceso a esta consulta (otra IPS)');
        err.status = 403;
        throw err;
    }
    return row;
}

module.exports = { validarAccesoConsulta, obtenerConsultaIps };