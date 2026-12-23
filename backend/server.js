const express = require('express');
const cors = require('cors');
const { inicializarBase, hashContrasena, DB_PATH } = require('./db');

async function main() {
  const db = await inicializarBase();
  const app = express();
  const PUERTO = process.env.PORT || 3001;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  /** Tablas expuestas por la API REST. */
  const TABLAS = new Set([
    'usuarios', 'clientes_empresas', 'tecnicos', 'tercerizados',
    'ordenes_trabajo', 'ordenes_historial', 'presupuestos',
    'remitos_compraventa', 'notas_credito', 'avisos_reportes',
    'notificaciones', 'horas_desarrollo', 'configuraciones',
    'catalogo_tipos_equipo', 'catalogo_marcas', 'catalogo_modelos'
  ]);

  /** Columnas cuyo contenido se guarda como JSON y se devuelve parseado. */
  const COLUMNAS_JSON = new Set([
    'permisos', 'historial_equipos', 'datos_tercerizado',
    'items', 'historial', 'datos_comprador', 'datos_vendedor'
  ]);

  const aSnake = t => String(t).replace(/([A-Z])/g, '_$1').toLowerCase();
  const aCamel = t => String(t).replace(/_([a-z])/g, (_, l) => l.toUpperCase());
  const columnasDe = tabla => db.all(`PRAGMA table_info(${tabla})`).map(c => c.name);

  function normalizarEntrada(tabla, cuerpo) {
    const columnas = new Set(columnasDe(tabla));
    const salida = {};
    for (const [clave, valor] of Object.entries(cuerpo || {})) {
      const col = aSnake(clave);
      if (!columnas.has(col) || col === 'id') continue;
      if (COLUMNAS_JSON.has(col) && valor !== null && typeof valor !== 'string') {
        salida[col] = JSON.stringify(valor);
      } else if (typeof valor === 'boolean') {
        salida[col] = valor ? 1 : 0;
      } else {
        salida[col] = valor;
      }
    }
    return salida;
  }

  function normalizarSalida(fila) {
    if (!fila) return fila;
    const salida = {};
    for (const [clave, valor] of Object.entries(fila)) {
      const camel = aCamel(clave);
      if (COLUMNAS_JSON.has(clave) && typeof valor === 'string') {
        try { salida[camel] = JSON.parse(valor); } catch { salida[camel] = valor; }
      } else if (typeof valor === 'number' && (
        clave.endsWith('_habilitados') || clave === 'activo' || clave === 'urgente' ||
        clave === 'leida' || clave.startsWith('deja_') || clave.startsWith('sin_') ||
        clave.startsWith('cobrar_') || clave.startsWith('solo_') ||
        clave.startsWith('presupuesto_') || clave.startsWith('consumidor_') ||
        clave === 'tiene_contrasena' || clave === 'retira_cliente' ||
        clave === 'puede_recibir_equipos'
      )) {
        salida[camel] = Boolean(valor);
      } else {
        salida[camel] = valor;
      }
    }
    return salida;
  }

  // ── Salud y metadatos ──────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, sistema: 'IT Solutions - Softwere', baseDeDatos: DB_PATH, tablas: [...TABLAS] });
  });

  // ── Autenticación ─────────────────────────────────────────
  app.post('/api/login', (req, res) => {
    const nombre = String(req.body?.nombre ?? '').trim();
    const contrasena = String(req.body?.contrasena ?? '');
    const fila = db.get('SELECT * FROM usuarios WHERE lower(nombre) = lower(?) AND activo = 1', [nombre]);
    if (!fila || fila.contrasena_hash !== hashContrasena(contrasena)) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    }
    const { contrasena_hash, ...usuario } = fila;
    return res.json({ ok: true, usuario: normalizarSalida(usuario) });
  });

  // ── Catálogo jerárquico Tipo → Marca → Modelo ─────────────
  app.get('/api/catalogo', (_req, res) => {
    const tipos = db.all('SELECT nombre FROM catalogo_tipos_equipo ORDER BY nombre').map(r => r.nombre);
    const marcas = db.all('SELECT tipo_equipo, marca FROM catalogo_marcas ORDER BY marca');
    const modelos = db.all('SELECT tipo_equipo, marca, modelo FROM catalogo_modelos ORDER BY modelo');
    res.json({ tipos, marcas, modelos });
  });

  // ── Configuración por clave ───────────────────────────────
  app.get('/api/configuraciones/:clave', (req, res) => {
    const fila = db.get('SELECT * FROM configuraciones WHERE clave = ?', [req.params.clave]);
    if (!fila) return res.status(404).json({ error: 'Configuración no encontrada.' });
    let valor;
    try { valor = JSON.parse(fila.valor); } catch { valor = fila.valor; }
    return res.json({ clave: fila.clave, valor, actualizadoEn: fila.actualizado_en });
  });

  app.put('/api/configuraciones/:clave', (req, res) => {
    const valor = req.body?.valor ?? req.body ?? {};
    db.run(
      `INSERT INTO configuraciones (clave, valor, actualizado_en)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = datetime('now')`,
      [req.params.clave, JSON.stringify(valor)]
    );
    return res.json({ ok: true, clave: req.params.clave, valor });
  });

  // ── CRUD genérico ─────────────────────────────────────────
  app.get('/api/:tabla', (req, res) => {
    const { tabla } = req.params;
    if (!TABLAS.has(tabla)) return res.status(404).json({ error: 'Recurso no encontrado.' });
    return res.json(db.all(`SELECT * FROM ${tabla} ORDER BY id DESC`).map(normalizarSalida));
  });

  app.get('/api/:tabla/:id', (req, res) => {
    const { tabla, id } = req.params;
    if (!TABLAS.has(tabla)) return res.status(404).json({ error: 'Recurso no encontrado.' });
    const where = columnasDe(tabla).includes('nro') ? 'WHERE id = ? OR nro = ?' : 'WHERE id = ?';
    const params = where.includes('OR') ? [id, id] : [id];
    const fila = db.get(`SELECT * FROM ${tabla} ${where}`, params);
    if (!fila) return res.status(404).json({ error: 'Registro no encontrado.' });
    return res.json(normalizarSalida(fila));
  });

  app.post('/api/:tabla', (req, res) => {
    const { tabla } = req.params;
    if (!TABLAS.has(tabla)) return res.status(404).json({ error: 'Recurso no encontrado.' });
    const datos = normalizarEntrada(tabla, req.body);
    if (tabla === 'usuarios' && datos.contrasena && !datos.contrasena_hash) {
      datos.contrasena_hash = hashContrasena(datos.contrasena);
      delete datos.contrasena;
    }
    const claves = Object.keys(datos);
    if (!claves.length) return res.status(400).json({ error: 'No hay campos válidos para guardar.' });
    const placeholders = claves.map(() => '?').join(', ');
    const info = db.run(
      `INSERT INTO ${tabla} (${claves.join(', ')}) VALUES (${placeholders})`,
      claves.map(c => datos[c])
    );
    return res.status(201).json(normalizarSalida(db.get(`SELECT * FROM ${tabla} WHERE id = ?`, [info.lastInsertRowid])));
  });

  app.put('/api/:tabla/:id', (req, res) => {
    const { tabla, id } = req.params;
    if (!TABLAS.has(tabla)) return res.status(404).json({ error: 'Recurso no encontrado.' });
    const datos = normalizarEntrada(tabla, req.body);
    if (tabla === 'usuarios' && datos.contrasena) {
      datos.contrasena_hash = hashContrasena(datos.contrasena);
      delete datos.contrasena;
    }
    const claves = Object.keys(datos);
    if (!claves.length) return res.status(400).json({ error: 'No hay campos válidos para actualizar.' });
    if (tabla === 'ordenes_trabajo' || tabla === 'presupuestos') {
      datos.actualizado_en = new Date().toISOString();
    }
    const asignaciones = claves.map(c => `${c} = ?`);
    const info = db.run(
      `UPDATE ${tabla} SET ${asignaciones.join(', ')} WHERE id = ?`,
      [...claves.map(c => datos[c]), id]
    );
    if (!info.changes) return res.status(404).json({ error: 'Registro no encontrado.' });
    return res.json(normalizarSalida(db.get(`SELECT * FROM ${tabla} WHERE id = ?`, [id])));
  });

  app.delete('/api/:tabla/:id', (req, res) => {
    const { tabla, id } = req.params;
    if (!TABLAS.has(tabla)) return res.status(404).json({ error: 'Recurso no encontrado.' });
    const info = db.run(`DELETE FROM ${tabla} WHERE id = ?`, [id]);
    if (!info.changes) return res.status(404).json({ error: 'Registro no encontrado.' });
    return res.json({ ok: true });
  });

  app.listen(PUERTO, () => {
    console.log(`Backend IT Solutions activo en http://localhost:${PUERTO}`);
    console.log(`Base de datos SQL: ${DB_PATH}`);
    console.log(`Health check: http://localhost:${PUERTO}/api/health`);
  });
}

main().catch(err => {
  console.error('Error al iniciar el backend:', err);
  process.exit(1);
});
