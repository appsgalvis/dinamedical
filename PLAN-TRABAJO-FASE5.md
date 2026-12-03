# Plan de trabajo — Fase 5 (entrega UNAD)

**Proyecto:** DinaMedical — Historia clínica interoperable + SIVIGILA (simulado)  
**Grupo:** 202016907_114  
**Integrantes:** Cristian Johan Galvis Bernal (PI) · Santiago Andrés Riaño Mogollón  
**Fecha límite AVA:** domingo **6 dic 2025, 23:55**  
**Repositorio:** https://github.com/appsgalvis/dinamedical  
**Documento maestro:** `Fase_5_Sustentacion_del_Proyecto.docx` (carpeta FASE 5 en OneDrive)

Este plan vive en el código para que **cada commit cierre ítems verificables** por el tutor (misma lógica que la retroalimentación de Fase 4).

---

## Criterios de “hecho”

Un requerimiento (R1–R12) solo pasa a **cumplido** en el Anexo A del maestro cuando existen **las tres cosas**:

1. Código en `main` (ruta API o script nombrado).
2. Carpeta `evidencias/` con JSON, logs o capturas reproducibles.
3. Fila actualizada en la matriz del documento (commit/hash o ruta citada).

---

## Orden de ejecución (no saltar pasos)

```text
Fase 0 — Preparación (medio día)
    → Fase 1 — Interoperabilidad FHIR dengue (R4, R5, R6, R7)  ★ crítico
    → Fase 2 — Aislamiento entre IPS (R3)
    → Fase 3 — Despliegue y README (R10)
    → Fase 4 — Evidencias, push, alinear maestro + IEEE + video F5
```

| Fase | Meta | Responsable sugerido |
|------|------|----------------------|
| 0 | Ramas limpias, `.env.example`, carpeta `evidencias/` | Cristian |
| 1 | Generador FHIR + receptor simulado + 1 caso piloto documentado | Cristian |
| 2 | Dos IPS + script de prueba R3 | Cristian + Santiago (redacción) |
| 3 | README y reproducibilidad sin secretos embebidos | Cristian |
| 4 | Documento, IEEE, video, PDF único | Santiago (+ PI revisión técnica) |

---

## Fase 0 — Preparación

- [x] **0.1** Crear estructura `evidencias/` (ver árbol al final de este archivo).
- [x] **0.2** Añadir `.env.example` (sin secretos reales).
- [x] **0.3** Confirmar que `dotenv` y `configuracion/baseDatos.js` leen las mismas variables documentadas.
- [ ] **0.4** Commit inicial del plan: `docs: plan de trabajo Fase 5 y carpeta evidencias`.

**Entregable:** tutor puede clonar y ver dónde irán las pruebas.

---

## Fase 1 — Interoperabilidad (R4, R5, R6, R7)

### 1.1 Mapeo terminológico (R5)

- [x] Archivo `evidencias/mapeo-terminologia-dengue-210.json` con correspondencias campo interno → SNOMED CT / LOINC (códigos ya citados en el maestro o validados).
- [x] Módulo `interoperabilidad/mapeoTerminologia.js` que exponga `resolverCodigo(campo, valor)`.

### 1.2 Generador HL7 FHIR R4 (R4)

- [x] `interoperabilidad/generarBundleDengue.js`:
  - Entrada: `consulta_id` (evento **210**).
  - Salida: `Bundle` type `collection` con `Patient`, `Encounter`, `Condition`, `Observation`.
  - Referencias `fullUrl` / `reference` coherentes entre recursos.
- [x] Rutas `rutas/interoperabilidad.js`:
  - `GET /api/interoperabilidad/fhir/consulta/:consultaId` — requiere JWT + permiso lectura consultas.
  - Opcional: `GET /api/interoperabilidad/sivigila/consulta/:consultaId` — JSON compatible notificación (simulado).
- [x] Registrar rutas en `servidor.js`.
- [x] Prueba manual: consulta **210** id **19** → `evidencias/casos/CASO-210-001/` y `CASO-210-019/` (2025-12-03, contenedor Docker).

### 1.3 Conector simulado (R6)

- [x] `POST /api/interoperabilidad/receptor` — acepta Bundle o paquete SIVIGILA simulado; responde `{ id, estado, recibidoEn }`.
- [x] `POST /api/interoperabilidad/fhir/consulta/:consultaId/enviar` — genera bundle y lo envía al receptor (mismo proceso o interno).
- [x] Persistencia mínima: migración `080-intercambios-simulados.sql` **o** append a `evidencias/logs/intercambios.jsonl` (elegir una; preferible tabla para trazabilidad).
- [x] Guardar en `evidencias/casos/CASO-210-001/`:
  - `request-envio.json`
  - `response-receptor.json`

### 1.4 Caso piloto y lote (R7)

- [x] `scripts/ejecutar-caso-piloto-dengue-fhir.js` — documentado en README; exit code 0 si OK.
- [ ] Si hay tiempo: `scripts/ejecutar-lote-fhir-dengue.js` (N casos reales; **no inflar N en el doc** sin ejecución).
- [x] Script de smoke: `scripts/smoke-interoperabilidad.js` para el tutor.

**Commit sugerido:** `feat(interoperabilidad): FHIR R4 dengue 210, mapeo y receptor simulado`

**Criterio tutor Fase 4:** generador + mapeo + conector **visibles en el repo**, no solo en el Word.

---

## Fase 2 — Acceso entre IPS (R3)

El filtro `ips_id` ya existe en `consultas.js` y `personas.js`; falta **demostración con dos instituciones**.

- [x] **2.1** Migración o script SQL: segunda IPS (ej. `IPS Salud Sur Simulada`, código `sur`).
- [x] **2.2** Extender `scripts/semilla-usuarios-demo.js` **o** nuevo `scripts/semilla-prueba-dos-ips.js`:
  - Usuario médico IPS A (`medico@dinamedical.com` → `sion`).
  - Usuario médico IPS B (`medico.sur@dinamedical.com` → `sur`).
  - Al menos 1 consulta/paciente por IPS.
- [x] **2.3** `scripts/prueba-aislamiento-ips.js` (o `evidencias/pruebas-r3-ips.md` + curl):
  - Login IPS A → `GET` consulta de IPS B → esperar **403** o lista vacía según endpoint.
  - Intentar `PUT`/`POST` cruzado → **403**.
- [x] **2.4** Volcar salidas en `evidencias/pruebas-r3-ips/` (2025-12-03: `prueba-r3-consulta-1.json`, HTTP 403).

**Commit sugerido:** `test(seguridad): semilla dos IPS y pruebas de aislamiento R3`

---

## Fase 3 — Configuración y despliegue (R10)

- [x] **3.1** `.env.example` completo (ver plantilla abajo).
- [x] **3.2** README — nueva sección **«Reproducir en laboratorio»**:
  - Prerrequisitos.
  - Variables de entorno.
  - Orden de migraciones (enlace a `migraciones/`).
  - Semillas (usuarios, caso dengue).
  - `node scripts/ejecutar-caso-piloto-dengue-fhir.js`.
  - `node scripts/prueba-aislamiento-ips.js`.
  - Docker: comando real del stack (`docker compose up -d --build dinamedical` + dependencia MSSQL).
- [x] **3.3** Mover credenciales demo a subsección «Solo demostración académica»; despliegue local usa `.env`.
- [x] **3.4** Si el compose vive fuera del repo, documentar ruta del monorepo/stack sin secretos.

**Commit sugerido:** `docs(despliegue): README, .env.example y guía de pruebas Fase 5`

---

## Fase 4 — Cierre (fuera del repo, enlazado aquí)

| Tarea | Archivo / acción |
|-------|------------------|
| Matriz R1–R12 | `Fase_5...docx` Anexo A — hash commit por fila |
| H.1.1–H.1.3 | Pasado verbal solo con evidencia; números = `evidencias/` |
| Figura 1 | API interoperabilidad como **implementada** |
| Anexo C | IDs reales (`consulta_id`, `CASO-210-001`) |
| Anexo E | Artículo IEEE (3–6 pág.) + enlace |
| Video F5 | ≤10 min, **ambos en cámara todo el tiempo**; demo FHIR + envío |
| PDF único | Maestro + enlaces (demo, GitHub, videos, IEEE) |
| GitHub | Push `main`; invitar tutor lectura |

**Video mínimo a mostrar:** login → consulta dengue → formulario dinámico → generar FHIR → enviar al receptor → respuesta → GitHub.

---

## Registro de progreso (marcar al cerrar)

| ID | Requerimiento | Estado código | Evidencia | Doc matriz |
|----|-----------------|---------------|-----------|------------|
| R1 | Formulario dinámico | ☑ existente | pendiente capturas por catálogo | |
| R2 | JWT / roles | ☑ existente | pendiente log pruebas roles | |
| R3 | Acceso entre IPS | ☑ | ☑ | ☐ |
| R4 | FHIR R4 | ☑ | ☑ CASO-210-001 | ☐ |
| R5 | SNOMED / LOINC | ☑ | ☑ json | ☐ |
| R6 | Conector simulado | ☑ | ☑ response-receptor | ☐ |
| R7 | Casos sintéticos | ☑ | ☑ consulta 19, 16 |
| R8 | Tiempos / completitud | parcial | ☐ | ☐ |
| R9 | SUS / entrevistas | fuera repo | ☐ | ☐ |
| R10 | README / despliegue | ☑ | — | ☐ |
| R11 | TRL 5 | condicionado | — | ☐ |
| R12 | Video F5 | — | ☐ | ☐ |

Leyenda: ☑ hecho · ☐ pendiente

---

## Árbol de carpetas objetivo

```text
dinamedical/
├── PLAN-TRABAJO-FASE5.md          ← este archivo
├── .env.example
├── interoperabilidad/
│   ├── generarBundleDengue.js
│   └── mapeoTerminologia.js
├── rutas/
│   └── interoperabilidad.js
├── migraciones/
│   └── 080-intercambios-simulados.sql   (si aplica)
├── scripts/
│   ├── ejecutar-caso-piloto-dengue-fhir.js
│   ├── prueba-aislamiento-ips.js
│   ├── smoke-interoperabilidad.js
│   └── semilla-prueba-dos-ips.js          (opcional)
└── evidencias/
    ├── mapeo-terminologia-dengue-210.json
    ├── pruebas-r3-ips/
    ├── casos/
    │   └── CASO-210-001/
    │       ├── bundle-fhir.json
    │       ├── paquete-sivigila-simulado.json
    │       ├── request-envio.json
    │       └── response-receptor.json
    └── logs/
```

Añadir en `.gitignore` solo si algún log contiene datos sensibles; los casos deben ser **sintéticos**.

---

## Plantilla `.env.example`

```env
# Puerto HTTP de la API
PUERTO=3002

# Microsoft SQL Server
DB_SERVER=localhost
DB_PORT=1433
DB_USER=usuario_ejemplo
DB_PASSWORD=cambiar_en_local
DB_NAME=dinamedical
DB_ENCRYPT=true
DB_TRUST_SERVER_CERTIFICATE=true

# JWT (generar secreto largo en local; no commitear .env)
JWT_SECRETO=cambiar_por_secreto_largo_aleatorio
JWT_EXPIRACION=8h
```

---

## Commits recomendados (historial claro para el tutor)

1. `docs: plan Fase 5 y estructura evidencias`
2. `feat(interoperabilidad): FHIR dengue 210 y receptor simulado`
3. `test(seguridad): pruebas aislamiento entre dos IPS`
4. `docs: README despliegue y .env.example`
5. `chore(evidencias): caso piloto CASO-210-001 y salidas R3`

---

## Notas de alineación con el maestro

- Mientras R4–R6 estén ☐ en esta tabla, **no** afirmar en el Word «100 % FHIR» ni «100/100 envíos».
- Catálogos: en GitHub público priorizar **dengue (026/027)**; si el maestro menciona 15 eventos, aclarar «laboratorio local» vs «repositorio publicado».
- OAuth no aplica; autenticación documentada = **JWT + bcrypt + RBAC**.

---

## Contacto rápido / bloqueos

| Tema | Quién |
|------|--------|
| Código API, FHIR, despliegue | Cristian |
| Maestro, IEEE, matriz, video | Santiago |
| Revisión cruzada matriz ↔ `evidencias/` | Ambos antes del PDF |

*Última actualización del plan: 2025-12-03.*