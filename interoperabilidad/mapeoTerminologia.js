const path = require('path');
const fs = require('fs');

const RUTA_MAPEO = path.join(__dirname, '..', 'evidencias', 'mapeo-terminologia-dengue-210.json');

let cache = null;

function obtenerMapeo() {
    if (!cache) {
        cache = JSON.parse(fs.readFileSync(RUTA_MAPEO, 'utf8'));
    }
    return cache;
}

/**
 * @param {string} grupo - ej. 'clasificacion_final', 'prueba_lab', 'signos_vitales'
 * @param {string|number} valor - clave interna del formulario
 */
function resolverCodigo(grupo, valor) {
    const mapeo = obtenerMapeo();
    const bloque = mapeo[grupo];
    if (!bloque) return null;
    const clave = String(valor);
    return bloque[clave] || null;
}

function resolverClasificacionDengue(valor) {
    return resolverCodigo('clasificacion_final', valor);
}

module.exports = { obtenerMapeo, resolverCodigo, resolverClasificacionDengue, RUTA_MAPEO };