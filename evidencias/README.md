# Evidencias — Fase 5 (proyecto de grado)

Artefactos **sintéticos** y salidas de prueba para que el tutor reproduzca lo declarado en el Anexo A del Documento Maestro.

**Plan de trabajo:** ver [`../PLAN-TRABAJO-FASE5.md`](../PLAN-TRABAJO-FASE5.md).

| Carpeta | Contenido esperado |
|---------|-------------------|
| `casos/CASO-210-001/` | Bundle FHIR, JSON SIVIGILA simulado, request/response del conector |
| `pruebas-r3-ips/` | Respuestas HTTP (403/200) aislamiento entre IPS |
| `logs/` | Logs de intercambio o `intercambios.jsonl` (sin datos reales) |
| `mapeo-terminologia-dengue-210.json` | Tabla SNOMED CT / LOINC para código INS 210 |

No subir datos personales reales ni secretos.

## Generar evidencias (con BD y migración 080)

```bash
node scripts/ejecutar-caso-piloto-dengue-fhir.js
node scripts/prueba-aislamiento-ips.js   # requiere API en http://127.0.0.1:3002
```