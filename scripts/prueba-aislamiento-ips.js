/**
 * Prueba R3: médico IPS Sur no debe leer consulta de otra IPS vía API.
 * Requiere API en marcha (PUERTO o API_BASE).
 *   node scripts/prueba-aislamiento-ips.js
 */
const fs = require('fs');
const path = require('path');
const { obtenerConexion } = require('../configuracion/baseDatos');

const API_BASE = process.env.API_BASE || `http://127.0.0.1:${process.env.PUERTO || 3002}`;
const DIR_SALIDA = path.join(__dirname, '..', 'evidencias', 'pruebas-r3-ips');

const MEDICO_SUR = { email: 'medico.sur@dinamedical.com', clave: 'MedicoSur123!' };

async function login(email, clave) {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, clave })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`Login ${email}: ${body.error || res.status}`);
    return body.token;
}

async function getConsulta(token, id) {
    const res = await fetch(`${API_BASE}/api/consultas/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
}

(async () => {
    fs.mkdirSync(DIR_SALIDA, { recursive: true });
    const pool = await obtenerConexion();

    const uSur = await pool.request()
        .input('e', MEDICO_SUR.email)
        .query('SELECT ips_id FROM usuarios WHERE LOWER(email)=@e AND activo=1');
    const ipsSurId = uSur.recordset[0]?.ips_id;
    if (!ipsSurId) {
        throw new Error('Ejecute primero: node scripts/semilla-prueba-dos-ips.js');
    }

    const cruce = await pool.request()
        .input('ipsSur', ipsSurId)
        .query(`
            SELECT TOP 1 c.id AS consulta_id, c.ips_id, i.nombre AS ips_nombre
            FROM consultas c
            INNER JOIN ips i ON i.id = c.ips_id
            WHERE c.ips_id <> @ipsSur
            ORDER BY c.id
        `);
    const objetivo = cruce.recordset[0];
    if (!objetivo) {
        throw new Error('No hay consulta en otra IPS; cree datos en IPS norte (sion) o ejecute semillas.');
    }

    const tokenSur = await login(MEDICO_SUR.email, MEDICO_SUR.clave);
    const resultado = await getConsulta(tokenSur, objetivo.consulta_id);

    const cumple = resultado.status === 403 || resultado.status === 404;
    const informe = {
        ejecutado_en: new Date().toISOString(),
        api_base: API_BASE,
        escenario: 'Usuario IPS Sur intenta GET /api/consultas/:id de consulta en otra IPS',
        ips_usuario_sur: ipsSurId,
        consulta_objetivo: objetivo,
        usuario: MEDICO_SUR.email,
        resultado_http: resultado.status,
        cuerpo: resultado.body,
        criterio_aceptacion: 'HTTP 403 o 404',
        cumple
    };

    const archivo = path.join(DIR_SALIDA, `prueba-r3-consulta-${objetivo.consulta_id}.json`);
    fs.writeFileSync(archivo, JSON.stringify(informe, null, 2), 'utf8');
    console.log(JSON.stringify(informe, null, 2));
    console.log(cumple ? '✓ R3 cumple (acceso denegado)' : '✗ R3 falló: se esperaba 403/404');
    process.exit(cumple ? 0 : 1);
})().catch(err => {
    console.error(err.message || err);
    process.exit(1);
});