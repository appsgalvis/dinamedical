/**
 * Paquete JSON simulado compatible con flujo de notificación (sin integración INS real).
 */
function generarPaqueteSivigila(contexto, identificadorCaso = null) {
    const { consulta, ficha, detalleRespuestas } = contexto;
    const idCaso = identificadorCaso || `CASO-${consulta.codigo_evento}-${String(consulta.id).padStart(3, '0')}`;

    return {
        meta: {
            tipo: 'notificacion_sivigila_simulada',
            version: '1.0',
            generado_en: new Date().toISOString(),
            identificador_caso: idCaso,
            codigo_evento: consulta.codigo_evento,
            nombre_evento: consulta.nombre_evento,
            ips_id: consulta.ips_id,
            ips_nombre: consulta.ips_nombre
        },
        datos_basicos: ficha ? {
            fecha_notificacion: ficha.fecha_notificacion,
            tipo_documento: ficha.tipo_documento,
            numero_documento: ficha.numero_documento,
            sexo: ficha.sexo,
            fecha_inicio_sintomas: ficha.fecha_inicio_sintomas,
            clasificacion_inicial: ficha.clasificacion_inicial,
            condicion_final: ficha.condicion_final,
            estado_notificacion: ficha.estado_notificacion
        } : null,
        consulta_clinica: {
            consulta_id: consulta.id,
            fecha_consulta: consulta.fecha_consulta,
            resumen: consulta.resumen_consulta,
            signos_vitales: {
                temperatura_c: consulta.temperatura_c,
                frecuencia_cardiaca: consulta.frecuencia_cardiaca,
                saturacion_o2: consulta.saturacion_o2,
                ta_sistolica: consulta.ta_sistolica,
                ta_diastolica: consulta.ta_diastolica
            }
        },
        detalle_evento: detalleRespuestas
    };
}

module.exports = { generarPaqueteSivigila };