const crypto = require('crypto');
const { resolverClasificacionDengue, resolverCodigo, obtenerMapeo } = require('./mapeoTerminologia');
const { cargarContextoConsulta } = require('./cargarContextoConsulta');
const { generarPaqueteSivigila } = require('./generarPaqueteSivigila');

function uuid() {
    return crypto.randomUUID();
}

function nombreCompleto(p) {
    return [
        p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido
    ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function codigoGenero(sexoCodigo) {
    const s = String(sexoCodigo || '').toUpperCase();
    if (s === 'M' || s === '1') return 'male';
    if (s === 'F' || s === '2') return 'female';
    return 'unknown';
}

function construirBundle(contexto, identificadorCaso) {
    const { consulta, ficha, detalleRespuestas } = contexto;
    const pacienteId = uuid();
    const encuentroId = uuid();
    const condicionId = uuid();
    const observaciones = [];

    const patient = {
        resourceType: 'Patient',
        id: pacienteId,
        meta: { profile: ['http://hl7.org/fhir/StructureDefinition/Patient'] },
        identifier: [{
            system: 'urn:oid:2.16.170.1.2.2',
            value: consulta.numero_documento || `SYN-${consulta.paciente_persona_id}`
        }],
        name: [{ text: nombreCompleto(consulta), family: consulta.primer_apellido, given: [consulta.primer_nombre].filter(Boolean) }],
        gender: codigoGenero(consulta.sexo_codigo || ficha?.sexo),
        birthDate: consulta.fecha_nacimiento_paciente || ficha?.fecha_nacimiento || undefined
    };

    const encounter = {
        resourceType: 'Encounter',
        id: encuentroId,
        status: consulta.estado === 'cerrada' ? 'finished' : 'in-progress',
        class: {
            system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
            code: 'AMB',
            display: 'ambulatory'
        },
        subject: { reference: `urn:uuid:${pacienteId}` },
        period: {
            start: consulta.fecha_consulta || consulta.creado_en
        },
        identifier: [{
            system: 'urn:ietf:rfc:3986',
            value: identificadorCaso
        }]
    };

    const clsVal = detalleRespuestas.clasificacion_final || '1';
    const codigoCondicion = resolverClasificacionDengue(clsVal) || obtenerMapeo().clasificacion_final['1'];

    const condition = {
        resourceType: 'Condition',
        id: condicionId,
        clinicalStatus: {
            coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }]
        },
        verificationStatus: {
            coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'provisional' }]
        },
        category: [{
            coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-category', code: 'encounter-diagnosis' }]
        }],
        code: {
            coding: [{
                system: codigoCondicion.sistema,
                code: codigoCondicion.codigo,
                display: codigoCondicion.display
            }]
        },
        subject: { reference: `urn:uuid:${pacienteId}` },
        encounter: { reference: `urn:uuid:${encuentroId}` }
    };

    const vitales = [
        ['temperatura_c', consulta.temperatura_c],
        ['frecuencia_cardiaca', consulta.frecuencia_cardiaca],
        ['saturacion_o2', consulta.saturacion_o2]
    ];
    for (const [campo, valor] of vitales) {
        if (valor == null || valor === '') continue;
        const map = resolverCodigo('signos_vitales', campo);
        if (!map) continue;
        observaciones.push({
            resourceType: 'Observation',
            id: uuid(),
            status: 'final',
            category: [{
                coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }]
            }],
            code: { coding: [{ system: map.sistema, code: map.codigo, display: map.display }] },
            subject: { reference: `urn:uuid:${pacienteId}` },
            encounter: { reference: `urn:uuid:${encuentroId}` },
            valueQuantity: {
                value: Number(valor),
                unit: campo === 'temperatura_c' ? 'Cel' : (campo === 'saturacion_o2' ? '%' : '/min'),
                system: 'http://unitsofmeasure.org',
                code: campo === 'temperatura_c' ? 'Cel' : (campo === 'saturacion_o2' ? '%' : '/min')
            }
        });
    }

    const pruebaLab = detalleRespuestas.prueba_lab;
    if (pruebaLab != null && pruebaLab !== '') {
        const map = resolverCodigo('prueba_lab', pruebaLab);
        if (map) {
            observaciones.push({
                resourceType: 'Observation',
                id: uuid(),
                status: 'final',
                category: [{
                    coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }]
                }],
                code: { coding: [{ system: map.sistema, code: map.codigo, display: map.display }] },
                subject: { reference: `urn:uuid:${pacienteId}` },
                encounter: { reference: `urn:uuid:${encuentroId}` },
                valueCodeableConcept: { text: 'registrado_en_consulta' }
            });
        }
    }

    const entries = [
        { fullUrl: `urn:uuid:${pacienteId}`, resource: patient },
        { fullUrl: `urn:uuid:${encuentroId}`, resource: encounter },
        { fullUrl: `urn:uuid:${condicionId}`, resource: condition },
        ...observaciones.map(o => ({ fullUrl: `urn:uuid:${o.id}`, resource: o }))
    ];

    const bundle = {
        resourceType: 'Bundle',
        type: 'collection',
        timestamp: new Date().toISOString(),
        identifier: {
            system: 'https://dinamedical.solucion-digital.com/fhir/bundle',
            value: identificadorCaso
        },
        entry: entries
    };

    const paqueteSivigila = generarPaqueteSivigila(contexto, identificadorCaso);

    return {
        identificadorCaso,
        consultaId: consulta.id,
        codigoEvento: consulta.codigo_evento,
        bundle,
        paqueteSivigila,
        terminologia: {
            condicion: codigoCondicion,
            prueba_lab: pruebaLab != null ? resolverCodigo('prueba_lab', pruebaLab) : null
        }
    };
}

async function generarBundleDengue(consultaId, identificadorCaso = null) {
    const contexto = await cargarContextoConsulta(consultaId);
    if (!contexto) {
        const err = new Error('Consulta no encontrada');
        err.codigo = 'NO_ENCONTRADO';
        throw err;
    }
    const idCaso = identificadorCaso
        || `CASO-${contexto.consulta.codigo_evento}-${String(contexto.consulta.id).padStart(3, '0')}`;
    return construirBundle(contexto, idCaso);
}

module.exports = { generarBundleDengue, construirBundle };