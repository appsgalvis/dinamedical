/**
 * Smoke test mínimo interoperabilidad (sin HTTP).
 *   node scripts/smoke-interoperabilidad.js [consulta_id]
 */
const { generarBundleDengue } = require('../interoperabilidad/generarBundleDengue');
const { validarPayload } = require('../interoperabilidad/receptorSimulado');

(async () => {
    const id = process.argv[2] ? parseInt(process.argv[2], 10) : null;
    const { obtenerConexion } = require('../configuracion/baseDatos');
    let consultaId = id;
    if (!consultaId) {
        const pool = await obtenerConexion();
        const r = await pool.request().query(`SELECT TOP 1 id FROM consultas WHERE codigo_evento IN ('210','220','580') ORDER BY id`);
        consultaId = r.recordset[0]?.id;
    }
    if (!consultaId) throw new Error('Sin consulta dengue');

    const out = await generarBundleDengue(consultaId);
    const vBundle = validarPayload(out.bundle);
    const vSiv = validarPayload(out.paqueteSivigila);
    if (!vBundle.ok || !vSiv.ok) {
        console.error({ vBundle, vSiv });
        process.exit(1);
    }
    const tipos = out.bundle.entry.map(e => e.resource.resourceType);
    const req = ['Patient', 'Encounter', 'Condition'];
    const ok = req.every(t => tipos.includes(t));
    console.log('✓ smoke OK consulta', consultaId, 'recursos:', tipos.join(', '));
    process.exit(ok ? 0 : 1);
})().catch(e => {
    console.error(e.message);
    process.exit(1);
});