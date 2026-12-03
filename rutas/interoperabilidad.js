const express = require('express');
const { requiereAuth, requierePermiso } = require('../middleware/auth');
const { generarBundleDengue } = require('../interoperabilidad/generarBundleDengue');
const { procesarRecepcion, validarPayload } = require('../interoperabilidad/receptorSimulado');
const { validarAccesoConsulta } = require('../interoperabilidad/validarAccesoConsulta');

const router = express.Router();

function manejarError(error, res) {
    if (error.codigo === 'EVENTO_NO_SOPORTADO') return res.status(422).json({ error: error.message });
    if (error.codigo === 'NO_ENCONTRADO' || error.status === 404) return res.status(404).json({ error: error.message });
    if (error.status === 403) return res.status(403).json({ error: error.message });
    if (error.codigo === 'PAYLOAD_INVALIDO') return res.status(400).json({ error: error.message, validacion: error.validacion });
    res.status(500).json({ error: error.message });
}

router.get('/fhir/consulta/:consultaId(\\d+)', requiereAuth, requierePermiso('consultas.ver'), async (req, res) => {
    try {
        const consultaId = parseInt(req.params.consultaId, 10);
        await validarAccesoConsulta(req, consultaId);
        const resultado = await generarBundleDengue(consultaId);
        res.json({
            identificadorCaso: resultado.identificadorCaso,
            consultaId: resultado.consultaId,
            bundle: resultado.bundle,
            terminologia: resultado.terminologia,
            paqueteSivigila: resultado.paqueteSivigila
        });
    } catch (error) {
        manejarError(error, res);
    }
});

router.get('/sivigila/consulta/:consultaId(\\d+)', requiereAuth, requierePermiso('consultas.ver'), async (req, res) => {
    try {
        const consultaId = parseInt(req.params.consultaId, 10);
        await validarAccesoConsulta(req, consultaId);
        const resultado = await generarBundleDengue(consultaId);
        res.json(resultado.paqueteSivigila);
    } catch (error) {
        manejarError(error, res);
    }
});

router.post('/fhir/consulta/:consultaId(\\d+)/enviar', requiereAuth, requierePermiso('consultas.ver'), async (req, res) => {
    try {
        const consultaId = parseInt(req.params.consultaId, 10);
        await validarAccesoConsulta(req, consultaId);
        const resultado = await generarBundleDengue(consultaId);
        const receptores = [];

        const rFhir = await procesarRecepcion(resultado.bundle, {
            consultaId,
            usuarioId: req.usuario.id
        });
        receptores.push({ canal: 'fhir_bundle', respuesta: rFhir });

        const rSiv = await procesarRecepcion(resultado.paqueteSivigila, {
            consultaId,
            usuarioId: req.usuario.id
        });
        receptores.push({ canal: 'sivigila_simulado', respuesta: rSiv });

        res.json({
            identificadorCaso: resultado.identificadorCaso,
            consultaId,
            intercambios: receptores
        });
    } catch (error) {
        manejarError(error, res);
    }
});

router.post('/receptor', requiereAuth, requierePermiso('consultas.ver'), async (req, res) => {
    try {
        const payload = req.body;
        const previo = validarPayload(payload);
        if (!previo.ok) {
            return res.status(400).json({ error: previo.error, validacion: previo });
        }
        const consultaId = payload.meta?.consulta_clinica?.consulta_id
            || parseInt(req.query.consulta_id, 10)
            || null;
        const respuesta = await procesarRecepcion(payload, {
            consultaId: Number.isFinite(consultaId) ? consultaId : null,
            usuarioId: req.usuario.id
        });
        res.status(201).json(respuesta);
    } catch (error) {
        manejarError(error, res);
    }
});

module.exports = router;