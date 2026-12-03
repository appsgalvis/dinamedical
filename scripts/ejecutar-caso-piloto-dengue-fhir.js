/**
 * Caso piloto CASO-210-xxx: genera FHIR + SIVIGILA simulado y registra intercambio.
 * Uso: node scripts/ejecutar-caso-piloto-dengue-fhir.js [consulta_id]
 */
const fs = require('fs');
const path = require('path');
const { obtenerConexion } = require('../configuracion/baseDatos');
const { generarBundleDengue } = require('../interoperabilidad/generarBundleDengue');
const { procesarRecepcion } = require('../interoperabilidad/receptorSimulado');

const DIR_EVIDENCIAS = path.join(__dirname, '..', 'evidencias', 'casos');

async function resolverConsultaId(argId) {
    if (argId) return parseInt(argId, 10);
    const pool = await obtenerConexion();
    const r = await pool.request().query(`
        SELECT TOP 1 id FROM consultas
        WHERE codigo_evento IN ('210','220','580')
        ORDER BY id ASC
    `);
    const id = r.recordset[0]?.id;
    if (!id) throw new Error('No hay consultas dengue; ejecute semillas o datos sintéticos primero.');
    return id;
}

function escribirJson(ruta, datos) {
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, JSON.stringify(datos, null, 2), 'utf8');
    console.log('  →', ruta);
}

(async () => {
    const consultaId = await resolverConsultaId(process.argv[2]);
    const resultado = await generarBundleDengue(consultaId);
    const carpeta = path.join(DIR_EVIDENCIAS, resultado.identificadorCaso.replace(/[^a-zA-Z0-9_-]/g, '_'));
    if (resultado.identificadorCaso.startsWith('CASO-210')) {
        const piloto = path.join(DIR_EVIDENCIAS, 'CASO-210-001');
        fs.mkdirSync(piloto, { recursive: true });
        escribirJson(path.join(piloto, 'bundle-fhir.json'), resultado.bundle);
        escribirJson(path.join(piloto, 'paquete-sivigila-simulado.json'), resultado.paqueteSivigila);
    }

    escribirJson(path.join(carpeta, 'bundle-fhir.json'), resultado.bundle);
    escribirJson(path.join(carpeta, 'paquete-sivigila-simulado.json'), resultado.paqueteSivigila);
    escribirJson(path.join(carpeta, 'terminologia-aplicada.json'), resultado.terminologia);

    let respFhir;
    let respSiv;
    try {
        respFhir = await procesarRecepcion(resultado.bundle, { consultaId, usuarioId: null });
        respSiv = await procesarRecepcion(resultado.paqueteSivigila, { consultaId, usuarioId: null });
    } catch (e) {
        console.warn('⚠ Receptor DB no disponible (¿migración 080?):', e.message);
        respFhir = { estado: 'simulado_sin_db', mensaje: e.message };
        respSiv = respFhir;
    }

    const envio = {
        consultaId,
        identificadorCaso: resultado.identificadorCaso,
        bundle: { resourceType: 'Bundle', entryCount: resultado.bundle.entry?.length },
        paqueteSivigila: { meta: resultado.paqueteSivigila.meta }
    };
    const pilotoDir = path.join(DIR_EVIDENCIAS, 'CASO-210-001');
    const dest = fs.existsSync(pilotoDir) ? pilotoDir : carpeta;
    escribirJson(path.join(dest, 'request-envio.json'), envio);
    escribirJson(path.join(dest, 'response-receptor.json'), { fhir: respFhir, sivigila: respSiv });

    console.log('\n✓ Caso piloto generado:', resultado.identificadorCaso, 'consulta_id=', consultaId);
    process.exit(0);
})().catch(err => {
    console.error(err);
    process.exit(1);
});