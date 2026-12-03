const { obtenerConexion } = require('../configuracion/baseDatos');

function validarPayload(payload) {
    if (!payload || typeof payload !== 'object') {
        return { ok: false, error: 'Cuerpo JSON requerido' };
    }
    if (payload.resourceType === 'Bundle') {
        if (!Array.isArray(payload.entry)) {
            return { ok: false, error: 'Bundle sin entry' };
        }
        const tipos = payload.entry.map(e => e.resource?.resourceType).filter(Boolean);
        const requeridos = ['Patient', 'Encounter', 'Condition'];
        const faltan = requeridos.filter(t => !tipos.includes(t));
        if (faltan.length) {
            return { ok: false, error: `Bundle incompleto; faltan: ${faltan.join(', ')}` };
        }
        return { ok: true, tipo: 'fhir_bundle' };
    }
    if (payload.meta?.tipo === 'notificacion_sivigila_simulada') {
        return { ok: true, tipo: 'sivigila_simulado' };
    }
    return { ok: false, error: 'Tipo no reconocido; envíe Bundle FHIR o paquete SIVIGILA simulado' };
}

async function registrarIntercambio({ consultaId, usuarioId, tipo, payload, validacion }) {
    const pool = await obtenerConexion();
    const resumen = JSON.stringify({
        resourceType: payload.resourceType || payload.meta?.tipo,
        identificador: payload.identifier?.value || payload.meta?.identificador_caso,
        validacion
    }).slice(0, 500);

    const ins = await pool.request()
        .input('consulta_id', consultaId || null)
        .input('usuario_id', usuarioId || null)
        .input('tipo', tipo)
        .input('payload_resumen', resumen)
        .input('estado', 'recibido_ok')
        .input('respuesta_json', JSON.stringify({ validacion, recibidoEn: new Date().toISOString() }))
        .query(`
            INSERT INTO intercambios_simulados (consulta_id, usuario_id, tipo, payload_resumen, estado, respuesta_json)
            OUTPUT INSERTED.id
            VALUES (@consulta_id, @usuario_id, @tipo, @payload_resumen, @estado, @respuesta_json)
        `);

    const id = ins.recordset[0].id;
    return {
        id,
        estado: 'recibido_ok',
        recibidoEn: new Date().toISOString(),
        tipo,
        validacion
    };
}

async function procesarRecepcion(payload, meta = {}) {
    const validacion = validarPayload(payload);
    if (!validacion.ok) {
        const err = new Error(validacion.error);
        err.codigo = 'PAYLOAD_INVALIDO';
        err.validacion = validacion;
        throw err;
    }
    return registrarIntercambio({
        consultaId: meta.consultaId || null,
        usuarioId: meta.usuarioId || null,
        tipo: validacion.tipo,
        payload,
        validacion
    });
}

module.exports = { validarPayload, registrarIntercambio, procesarRecepcion };