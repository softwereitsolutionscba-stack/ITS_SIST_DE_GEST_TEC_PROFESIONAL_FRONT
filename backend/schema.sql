-- =====================================================================
-- IT Solutions - Softwere · Sistema de Gestión Técnica 2.0
-- Base de datos SQL (SQLite) · Esquema completo
-- =====================================================================

PRAGMA foreign_keys = ON;

-- 1. Usuarios y permisos
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  contrasena_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'Administrador',
  email TEXT,
  telefono TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  permisos TEXT NOT NULL DEFAULT '[]',
  fecha_creacion TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Clientes y empresas
CREATE TABLE IF NOT EXISTS clientes_empresas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL DEFAULT 'cliente',          -- cliente | empresa
  nombre TEXT NOT NULL,
  nombres TEXT,
  apellido TEXT,
  razon_social TEXT,
  contacto TEXT,
  cuit TEXT,
  dni TEXT,
  email TEXT,
  telefono TEXT,
  domicilio TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  fecha_creacion TEXT NOT NULL DEFAULT (datetime('now')),
  historial_equipos TEXT NOT NULL DEFAULT '[]'
);

-- 3. Técnicos y tercerizados
CREATE TABLE IF NOT EXISTS tecnicos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  especialidad TEXT,
  telefono TEXT,
  email TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  puede_recibir_equipos INTEGER NOT NULL DEFAULT 0,
  tipo TEXT NOT NULL DEFAULT 'interno'
);

CREATE TABLE IF NOT EXISTS tercerizados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  razon_social TEXT,
  cuit TEXT,
  telefono TEXT,
  email TEXT,
  domicilio TEXT,
  activo INTEGER NOT NULL DEFAULT 1
);

-- 4. Órdenes de trabajo
CREATE TABLE IF NOT EXISTS ordenes_trabajo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nro INTEGER NOT NULL UNIQUE,
  cliente_id INTEGER REFERENCES clientes_empresas(id),
  tecnico_id INTEGER REFERENCES tecnicos(id),
  estado TEXT NOT NULL DEFAULT 'Ingresada',
  prioridad TEXT NOT NULL DEFAULT 'Normal',
  urgente INTEGER NOT NULL DEFAULT 0,
  fecha TEXT NOT NULL,
  nombre TEXT NOT NULL,
  apellido TEXT,
  telefono TEXT,
  dni TEXT,
  domicilio TEXT,
  tipo_equipo TEXT NOT NULL,
  marca TEXT,
  modelo TEXT,
  accesorios_habilitados INTEGER NOT NULL DEFAULT 0,
  accesorios TEXT,
  deja_sim INTEGER NOT NULL DEFAULT 0,
  deja_microsd INTEGER NOT NULL DEFAULT 0,
  sin_deja_sim_sd INTEGER NOT NULL DEFAULT 0,
  falla TEXT,
  observaciones TEXT,
  sin_observaciones_ingreso INTEGER NOT NULL DEFAULT 0,
  fecha_entrega TEXT,
  tipo_bloqueo TEXT,
  tiene_contrasena INTEGER NOT NULL DEFAULT 0,
  pin TEXT,
  -- Importes y cálculos asentados
  monto_inicial_reparacion REAL NOT NULL DEFAULT 0,
  costo_estimado REAL NOT NULL DEFAULT 0,
  costo_final REAL,
  sena REAL,
  costo_total_calculado REAL NOT NULL DEFAULT 0,
  presupuesto_descontado REAL NOT NULL DEFAULT 0,
  saldo_pagar REAL NOT NULL DEFAULT 0,
  monto_total REAL NOT NULL DEFAULT 0,
  solo_presupuesto INTEGER NOT NULL DEFAULT 1,
  sin_costo_presupuesto INTEGER NOT NULL DEFAULT 0,
  politica_presupuesto TEXT NOT NULL DEFAULT 'noCobrar',
  presupuesto_habilitado INTEGER NOT NULL DEFAULT 0,
  presupuesto_general INTEGER NOT NULL DEFAULT 0,
  dias_presupuesto INTEGER,
  cobrar_costo_minimo INTEGER NOT NULL DEFAULT 1,
  costo_minimo_reparacion REAL NOT NULL DEFAULT 0,
  precio_base REAL NOT NULL DEFAULT 0,
  recargo_urgencia_tipo TEXT DEFAULT 'porcentaje',
  recargo_urgencia_valor REAL NOT NULL DEFAULT 0,
  recargo_urgencia REAL NOT NULL DEFAULT 0,
  total_final REAL NOT NULL DEFAULT 0,
  -- Entrega y cierre
  fecha_retiro TEXT,
  retira_cliente INTEGER,
  retirado_nombre TEXT,
  retirado_apellido TEXT,
  retirado_dni TEXT,
  retirado_telefono TEXT,
  retirado_relacion TEXT,
  garantia TEXT,
  observaciones_finales TEXT,
  descripcion_presupuesto TEXT,
  motivo_cierre TEXT,
  cotizacion_actualizada_en TEXT,
  cotizacion_observaciones TEXT,
  recibio_por TEXT,
  reparado_por TEXT,
  entregado_por TEXT,
  datos_tercerizado TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ordenes_historial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orden_id INTEGER NOT NULL REFERENCES ordenes_trabajo(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL,
  usuario TEXT,
  de_estado TEXT,
  a_estado TEXT NOT NULL
);

-- 5. Presupuestos independientes
CREATE TABLE IF NOT EXISTS presupuestos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nro INTEGER NOT NULL UNIQUE,
  orden_id INTEGER REFERENCES ordenes_trabajo(id),
  cliente_id INTEGER REFERENCES clientes_empresas(id),
  tipo TEXT,
  estado TEXT NOT NULL DEFAULT 'Pendiente',
  estado_ensamblaje TEXT,
  fecha TEXT NOT NULL,
  nombre TEXT,
  apellido TEXT,
  email TEXT,
  telefono TEXT,
  domicilio TEXT,
  detalle_general TEXT,
  detalle_otro TEXT,
  presupuesto_general INTEGER NOT NULL DEFAULT 0,
  consumidor_final INTEGER NOT NULL DEFAULT 0,
  costo REAL NOT NULL DEFAULT 0,
  sin_costo INTEGER NOT NULL DEFAULT 0,
  vigencia_dias INTEGER,
  fecha_entrega TEXT,
  politica_aceptacion TEXT,
  items TEXT NOT NULL DEFAULT '[]',
  historial TEXT NOT NULL DEFAULT '[]',
  orden_reparacion_id INTEGER,
  orden_reparacion_nro INTEGER,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. Remitos de compra-venta y notas de crédito
CREATE TABLE IF NOT EXISTS remitos_compraventa (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nro INTEGER NOT NULL UNIQUE,
  fecha TEXT NOT NULL,
  operacion TEXT NOT NULL DEFAULT 'venta',
  cliente_id INTEGER REFERENCES clientes_empresas(id),
  orden_id INTEGER REFERENCES ordenes_trabajo(id),
  datos_comprador TEXT NOT NULL DEFAULT '{}',
  datos_vendedor TEXT NOT NULL DEFAULT '{}',
  tipo_equipo TEXT,
  marca TEXT,
  modelo TEXT,
  serie_imei TEXT,
  monto REAL,
  detalle TEXT,
  politica TEXT,
  emitido_por_nombre TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notas_credito (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nro INTEGER NOT NULL UNIQUE,
  fecha TEXT NOT NULL,
  cliente_id INTEGER REFERENCES clientes_empresas(id),
  orden_id INTEGER REFERENCES ordenes_trabajo(id),
  nombre TEXT,
  telefono TEXT,
  detalle TEXT,
  monto REAL,
  validez_hasta TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. Avisos, reportes y notificaciones
CREATE TABLE IF NOT EXISTS avisos_reportes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nro TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL,
  titulo TEXT,
  detalle TEXT,
  prioridad TEXT,
  estado TEXT NOT NULL DEFAULT 'Pendiente',
  area_origen_nombre TEXT,
  area_destino_nombre TEXT,
  autor TEXT,
  fecha_hora TEXT NOT NULL,
  modulo TEXT,
  historial TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS notificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aviso_id INTEGER REFERENCES avisos_reportes(id) ON DELETE SET NULL,
  usuario TEXT,
  tipo TEXT,
  titulo TEXT,
  mensaje TEXT,
  leida INTEGER NOT NULL DEFAULT 0,
  fecha TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 8. Registro de horas de desarrollo
CREATE TABLE IF NOT EXISTS horas_desarrollo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proyecto TEXT,
  fecha TEXT NOT NULL,
  hora_inicio TEXT,
  hora_fin TEXT,
  duracion_minutos INTEGER,
  modulo TEXT,
  actividad TEXT,
  descripcion TEXT,
  observaciones TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 9. Configuraciones generales (clave/valor JSON)
CREATE TABLE IF NOT EXISTS configuraciones (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL DEFAULT '{}',
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 10. Catálogo jerárquico Tipo → Marca → Modelo
CREATE TABLE IF NOT EXISTS catalogo_tipos_equipo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS catalogo_marcas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_equipo TEXT NOT NULL,
  marca TEXT NOT NULL,
  UNIQUE(tipo_equipo, marca)
);

CREATE TABLE IF NOT EXISTS catalogo_modelos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_equipo TEXT NOT NULL,
  marca TEXT NOT NULL,
  modelo TEXT NOT NULL,
  UNIQUE(tipo_equipo, marca, modelo)
);

-- Índices de consulta habitual
CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON ordenes_trabajo(estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_cliente ON ordenes_trabajo(cliente_id);
CREATE INDEX IF NOT EXISTS idx_ordenes_fecha ON ordenes_trabajo(fecha);
CREATE INDEX IF NOT EXISTS idx_ordenes_historial_orden ON ordenes_historial(orden_id);
CREATE INDEX IF NOT EXISTS idx_presupuestos_orden ON presupuestos(orden_id);
CREATE INDEX IF NOT EXISTS idx_catalogo_marcas_tipo ON catalogo_marcas(tipo_equipo);
CREATE INDEX IF NOT EXISTS idx_catalogo_modelos_tipo_marca ON catalogo_modelos(tipo_equipo, marca);
