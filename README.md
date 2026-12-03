# Dinamedical - Software IPS

Sistema para Institución Prestadora de Salud. API + Frontend en contenedor separado.

**Plan de cierre Fase 5 (UNAD):** [PLAN-TRABAJO-FASE5.md](./PLAN-TRABAJO-FASE5.md) · Evidencias de prueba: [evidencias/](./evidencias/).

## Propósito y problema que aborda

En el marco del proyecto de grado **«Sistema unificado de historia clínica interoperable con estandarización de variables epidemiológicas»**, se identifica que en Colombia coexisten múltiples sistemas clínicos no estandarizados: eso dificulta la **trazabilidad del paciente** entre IPS y hace que la notificación a **SIVIGILA** dependa a menudo de **transcripciones manuales**, con retrasos y riesgo de inconsistencia en el dato epidemiológico.

**Dinamedical** es un **prototipo académico** en entorno **simulado de laboratorio**, orientado a demostrar integración consulta → notificación (meta de evaluación documentada **TRL 5**; componentes centrales en consolidación según matriz del proyecto). Ofrece, en un mismo flújo de atención:

- Registro clínico por consulta (citas, historia, signos vitales) bajo un modelo **multi-IPS** con roles y permisos.
- **Captura en el punto de atención** de la ficha de datos básicos y de los **formularios de notificación SIVIGILA** asociados al evento seleccionado.
- **Carga dinámica** de los detalles del evento desde metadatos en base de datos. **Piloto de cierre (demostración): evento dengue** (códigos 210/220/580); el mecanismo admite más fichas en desarrollo local, no incluidas en este repositorio público.
- API REST y capa de persistencia preparada para **consolidar y exportar** información hacia estructuras compatibles con los flujos de vigilancia (evaluación documentada en la Fase 4 del proyecto).

No sustituye SIVIGILA nacional ni un despliegue productivo en todas las IPS del país; demuestra en laboratorio cómo reducir intermediarios y duplicidad de digitación al integrar historia clínica y notificación epidemiológica en una sola herramienta.

## Contexto académico (prototipo)

Este software forma parte del **prototipo** del entregable **Fase 4 — Componente práctico (práctica simulada)** del **proyecto de grado** (curso 202016907), programa **Ingeniería de Sistemas**, **UNAD** (ECBTI).

| Rol | Nombre |
|-----|--------|
| Investigador principal | Cristian Johan Galvis Bernal |
| Coinvestigador | Santiago Andrés Riaño Mogollón |

El aviso también aparece en el frontend (pantalla de inicio de sesión y esquina de la aplicación) para dejar claro el carácter académico del sistema.

## Arquitectura

```text
Navegador (SPA estática)
    │
    ▼
nginx (solucion-digital.com) ──► dinamedical:3002
    │                              ├── /api/*  Express + JWT + permisos por rol
    │                              └── /       archivos en front/
    ▼
MSSQL (base dinamedical, contenedor compartido mssql_web-api)
```

- **Capa de presentación:** SPA sin framework (`front/index.html`, `app.js`, `atencion.js`, `fichas-sivigila.js`), tema configurable y vistas por módulo (personas, citas, consultas, historias, fichas SIVIGILA).
- **Capa de API:** Node.js + Express (`servidor.js`), rutas por dominio en `rutas/`, autenticación JWT y middleware `requierePermiso` en `middleware/auth.js`.
- **Capa de datos:** Azure SQL Edge / MSSQL, pool en `configuracion/baseDatos.js`, esquema versionado con scripts numerados en `migraciones/`.
- **Multi-IPS:** cada usuario pertenece a una IPS (`ips`); los roles del sistema (`roles`, `permisos`, `rol_permiso`) limitan qué módulos y acciones ve cada perfil (administrador, médico, facturador, etc.).
- **Despliegue:** imagen Docker del servicio `dinamedical` en el compose del stack; tráfico público vía `https://dinamedical.solucion-digital.com` (proxy SSL en nginx).

## Organización de la base de datos

Las migraciones se aplican en orden (`migraciones/001-…` hasta `043-…`). Agrupadas por dominio:

| Dominio | Tablas / objetos principales | Migraciones (referencia) |
|--------|------------------------------|---------------------------|
| Seguridad y tenancy | `ips`, `usuarios`, `roles`, `permisos`, `rol_permiso`, `usuario_rol` | 001, 016, 021–023 |
| Personas y ubicación | `personas`, `ubicaciones`, `telefonos`, vistas de apoyo | 003, 005–013, 019–020 |
| Catálogos editables | `listas` (opciones de formularios: documento, sexo, campos de eventos, etc.) | 004, 006 |
| Atención clínica | `citas`, `consultas`, `historias_clinicas`, signos vitales | 015, 024 |
| Vigilancia en salud pública | `tipo_evento`, `ficha_datos_basicos`, `detalle_eventos`, `detalle_eventos_respuestas` | 017, 025, 026; catálogo publicado: **027 (dengue)** |

Convenciones relevantes:

- **`personas`** centraliza datos demográficos; pacientes y funcionarios se distinguen por relación con la IPS y el contexto de uso.
- **`listas`** alimenta selects y multiselects; muchas opciones de fichas SIVIGILA referencian `lista_ref` en lugar de valores fijos en código.
- **`ficha_datos_basicos`** guarda la notificación estándar (una fila por `consulta_id`, columnas por campo de la ficha impresa).
- Los scripts en `scripts/` (p. ej. `sincronizar-tipo-evento-desde-sivigila.js`) cargan o actualizan catálogos desde fuentes externas después de crear las tablas.

## Cargue dinámico de eventos en salud pública (SIVIGILA)

El sistema no codifica cada ficha en el frontend de forma rígida. El flujo es **metadatos en base de datos + formulario generado en tiempo de ejecución**:

1. **Catálogo de eventos** (`tipo_evento`): códigos y nombres de eventos de notificación (p. ej. dengue `210`, cólera `200`, hepatitis B `340`). Se sincroniza con herramientas en `scripts/`.
2. **Datos básicos** (`ficha_datos_basicos`): al atender una consulta, se persisten los campos comunes de la notificación (identificación del caso, UPGD, fechas, clasificación inicial, etc.).
3. **Definición del evento** (`detalle_eventos`): por cada `evento_codigo`, filas que describen preguntas (sección, etiqueta, `tipo` de control, obligatoriedad, visibilidad condicional `show_if` / `padre_ref`, enlace a `listas`).
4. **Respuestas** (`detalle_eventos_respuestas`): valores por `consulta_id` y `ref` de pregunta (multiselect como JSON).

**API (ejemplos):**

- `GET /api/detalles-eventos/def/:evento` — estructura del formulario + opciones resueltas desde `listas`.
- `GET/POST /api/detalles-eventos/respuestas` — lectura y guardado por consulta.

**Frontend:**

- En **Consultas / atención** (`atencion.js`), al elegir el tipo de evento se llama `cargarDetallesEvento(codigo)`, que pinta el panel lateral con preguntas dinámicas y persiste con POST.
- En **Fichas SIVIGILA** (`fichas-sivigila.js`), la grilla lista fichas de datos básicos y el modal combina la ficha con los detalles del evento cargados por la misma API.

**Ampliar un evento nuevo:** añadir migración `migraciones/0XX-detalles-<evento>-<codigo>.sql` (desarrollo local). En **GitHub** se publica solo el esquema dinámico (`026`) y el catálogo **dengue** (`027`), alineado al flujo piloto que se evidencia con datos sintéticos.

## Demostración y acceso

| Recurso | Enlace |
|---------|--------|
| Aplicación (entorno simulado) | [https://dinamedical.solucion-digital.com](https://dinamedical.solucion-digital.com) |
| Código | Este repositorio (público) |
| Especificación fichas | Formularios INS / SIVIGILA 2026 (referencia documental del proyecto de grado) |

Repositorio visible para revisión del tutor y pares; los catálogos de eventos distintos de dengue se mantienen en el entorno de desarrollo del equipo y no se versionan aquí.

## Estructura del repositorio

- **API**: `dinamedical/` - Express + MSSQL (puerto 3002)
- **Frontend**: `dinamedical/front/` - Página estática (carpeta interna)
- **Migraciones**: `migraciones/`
- **Scripts SQL / datos**: `scripts/`
- **Fichas y referencias**: `fichas/`, `protocolos/`
- **Contenedor**: `dinamedical-web-api`
- **Base de datos**: `dinamedical` en MSSQL (contenedor compartido mssql_web-api)

## Subdominio

`https://dinamedical.solucion-digital.com`

## Crear base de datos en MSSQL

1. Base inicial (configuracion):
```powershell
.\scripts\ejecutar-dinamedical-sql.ps1
```

2. Migración 001 (usuarios, roles, permisos, IPS) + admin inicial:
```powershell
.\scripts\ejecutar-migracion-001-dinamedical.ps1
```

3. Migración 003 (personas - entidad centralizada para datos de usuario):
```powershell
.\scripts\ejecutar-migracion-003-dinamedical.ps1
```

4. Migración 004 (listas - opciones de formularios: tipo documento, sexo, etc.):
```powershell
.\scripts\ejecutar-migracion-004-dinamedical.ps1
```

5. Migración 005 (ubicaciones, vista personas - tipo paciente/funcionario):
```powershell
.\scripts\ejecutar-migracion-005-dinamedical.ps1
```

6. Migración 006 (eliminar tablas obsoletas: tipo_documento, sexo - ahora se usa listas):
```powershell
.\scripts\ejecutar-migracion-006-dinamedical.ps1
```

## Reproducir en laboratorio (Fase 5)

1. Copiar variables: `cp .env.example .env` (Windows: copiar manualmente) y ajustar credenciales MSSQL y `JWT_SECRETO`.
2. Aplicar migraciones en orden (`migraciones/`), incluyendo **080** (`intercambios_simulados`) y **081** (IPS Sur demo).
3. Arrancar API: `node servidor.js` o `docker compose up -d --build dinamedical` (stack en el monorepo `docker-ssl/n8n-evolution-api` con servicio `dinamedical-web-api` y MSSQL compartido).
4. Semillas opcionales:
   - `node scripts/semilla-usuarios-demo.js`
   - `node scripts/semilla-prueba-dos-ips.js` (prueba **R3** dos IPS)
5. Pruebas automatizadas:
   - `node scripts/smoke-interoperabilidad.js`
   - `node scripts/ejecutar-caso-piloto-dengue-fhir.js` → escribe en `evidencias/casos/CASO-210-001/`
   - Con API en marcha: `node scripts/prueba-aislamiento-ips.js`

### API de interoperabilidad (JWT)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/interoperabilidad/fhir/consulta/:id` | Bundle FHIR R4 (dengue 210/220/580) + paquete SIVIGILA simulado |
| GET | `/api/interoperabilidad/sivigila/consulta/:id` | Solo paquete SIVIGILA simulado |
| POST | `/api/interoperabilidad/fhir/consulta/:id/enviar` | Genera y registra intercambio en `intercambios_simulados` |
| POST | `/api/interoperabilidad/receptor` | Receptor simulado (valida Bundle o paquete SIVIGILA) |

Mapeo terminológico: `evidencias/mapeo-terminologia-dengue-210.json`.

Plan y matriz del proyecto: [PLAN-TRABAJO-FASE5.md](./PLAN-TRABAJO-FASE5.md).

## Solo demostración académica (entorno público)

Credenciales de ejemplo en la demo en línea — **no** usar en despliegue propio sin cambiar claves:

- **Email**: admin@dinamedical.com
- **Clave**: Admin123!
- **Rol**: Administrador Dinamedical

En instalación local, crear usuarios vía migraciones/semillas y `.env`.

## Demo visual estática (respaldo)

Si la URL pública no está disponible, existe una copia **solo frontend** con datos en JSON:

`demo-visual-estatica/index.html` — ver `demo-visual-estatica/README.md`.

## Levantar

```bash
docker compose up -d --build dinamedical
```

## Certificado SSL para el subdominio

Si usas Let's Encrypt con certificado wildcard `*.solucion-digital.com`, ya está cubierto. Si no, agrega el subdominio al certbot:

```bash
certbot certonly --expand -d solucion-digital.com -d dinamedical.solucion-digital.com ...
```
