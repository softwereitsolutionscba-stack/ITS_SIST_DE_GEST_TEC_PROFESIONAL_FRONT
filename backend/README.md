# Backend — IT Solutions - Softwere · Sistema de Gestión Técnica 2.0

API REST propia con **base de datos SQL (SQLite)**, sin servicios externos.

## Puesta en marcha

```bash
cd backend
npm install
npm start
```

- API: `http://localhost:3001`
- Health check: `http://localhost:3001/api/health`
- Base de datos: `backend/datos/sistema.sqlite` (se crea automáticamente desde `schema.sql`)
- Reiniciar la base de datos desde cero: `npm run reset`

## Credencial inicial

- Usuario: `admin`
- Contraseña: `admin123`

`POST /api/login` valida contra la tabla `usuarios` (hash SHA-256 con sal local).

## Recursos REST

| Ruta | Descripción |
|---|---|
| `/api/health` | Estado del servicio y ruta de la base de datos |
| `/api/login` | Autenticación de usuarios |
| `/api/catalogo` | Catálogo jerárquico Tipo → Marca → Modelo |
| `/api/configuraciones/:clave` | Lectura/escritura de configuraciones (clave/valor JSON) |
| `/api/usuarios` | Usuarios, roles y permisos |
| `/api/clientes_empresas` | Clientes y empresas |
| `/api/tecnicos` | Técnicos internos |
| `/api/tercerizados` | Servicios tercerizados |
| `/api/ordenes_trabajo` | Órdenes de trabajo con todos los importes asentados |
| `/api/ordenes_historial` | Historial de movimientos de órdenes |
| `/api/presupuestos` | Presupuestos independientes |
| `/api/remitos_compraventa` | Remitos de compra-venta |
| `/api/notas_credito` | Notas de crédito |
| `/api/avisos_reportes` | Avisos y reportes |
| `/api/notificaciones` | Notificaciones persistentes |
| `/api/horas_desarrollo` | Registro de horas de desarrollo |
| `/api/catalogo_tipos_equipo` | Tipos de equipo |
| `/api/catalogo_marcas` | Marcas por tipo de equipo |
| `/api/catalogo_modelos` | Modelos por tipo y marca |

Todos los recursos aceptan `GET` (listado y `/:id`), `POST`, `PUT /:id` y `DELETE /:id`.
Los nombres de campos se convierten automáticamente entre `camelCase` (frontend Angular) y `snake_case` (SQL), y los campos JSON se parsean al responder.

## Esquema SQL

`schema.sql` define todas las tablas, claves foráneas, restricciones únicas e índices de consulta. La base de datos se inicializa al arrancar y conserva los datos en `backend/datos/sistema.sqlite`.
