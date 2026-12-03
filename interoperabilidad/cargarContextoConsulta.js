const { obtenerConexion } = require('../configuracion/baseDatos');

const EVENTOS_DENGUE = new Set(['210', '220', '580']);

async function cargarContextoConsulta(consultaId) {
    const pool = await obtenerConexion();
    const consultaR = await pool.request()
        .input('id', consultaId)
        .query(`
            SELECT co.*, i.nombre AS ips_nombre,
                   pp.tipo_documento_codigo, pp.numero_documento, pp.primer_nombre, pp.segundo_nombre,
                   pp.primer_apellido, pp.segundo_apellido, pp.sexo_codigo,
                   CONVERT(VARCHAR(10), pp.fecha_nacimiento, 23) AS fecha_nacimiento_paciente
            FROM consultas co
            INNER JOIN ips i ON i.id = co.ips_id
            INNER JOIN personas pp ON pp.id_persona = co.paciente_persona_id
            WHERE co.id = @id
        `);
    const consulta = consultaR.recordset[0];
    if (!consulta) return null;

    const codigo = String(consulta.codigo_evento || '').trim();
    if (!EVENTOS_DENGUE.has(codigo)) {
        const err = new Error(`La consulta no corresponde a evento dengue (210/220/580); código actual: ${codigo || 'vacío'}`);
        err.codigo = 'EVENTO_NO_SOPORTADO';
        throw err;
    }

    const fichaR = await pool.request()
        .input('cid', consultaId)
        .query(`SELECT TOP 1 * FROM ficha_datos_basicos WHERE consulta_id = @cid ORDER BY id DESC`);
    const ficha = fichaR.recordset[0] || null;

    const respR = await pool.request()
        .input('cid', consultaId)
        .query(`SELECT ref, valor FROM detalle_eventos_respuestas WHERE consulta_id = @cid`);
    const detalleRespuestas = {};
    for (const row of respR.recordset) {
        let v = row.valor;
        if (typeof v === 'string' && v.startsWith('[')) {
            try { v = JSON.parse(v); } catch { /* mantener string */ }
        }
        detalleRespuestas[row.ref] = v;
    }

    return { consulta, ficha, detalleRespuestas, pool };
}

module.exports = { cargarContextoConsulta, EVENTOS_DENGUE };