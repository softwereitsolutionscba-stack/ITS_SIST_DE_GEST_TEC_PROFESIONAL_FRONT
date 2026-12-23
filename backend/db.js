const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const initSqlJs = require('sql.js');

const DATOS_DIR = path.join(__dirname, 'datos');
const DB_PATH = path.join(DATOS_DIR, 'sistema.sqlite');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

function hashContrasena(valor) {
  return crypto.createHash('sha256').update('its-salt-2026:' + String(valor)).digest('hex');
}

async function inicializarBase() {
  if (!fs.existsSync(DATOS_DIR)) fs.mkdirSync(DATOS_DIR, { recursive: true });
  if (process.argv.includes('--reset') && fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

  const SQL = await initSqlJs();
  const buffer = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : undefined;
  const sqlite = new SQL.Database(buffer);
  sqlite.run('PRAGMA foreign_keys = ON;');
  sqlite.run(fs.readFileSync(SCHEMA_PATH, 'utf8'));

  const persistir = () => {
    fs.writeFileSync(DB_PATH, Buffer.from(sqlite.export()));
  };

  const api = {
    get ruta() { return DB_PATH; },
    run(sql, params = []) {
      sqlite.run(sql, params);
      persistir();
      return { changes: sqlite.getRowsModified(), lastInsertRowid: this.lastId() };
    },
    lastId() {
      const r = this.get('SELECT last_insert_rowid() AS id');
      return r ? r.id : null;
    },
    get(sql, params = []) {
      const stmt = sqlite.prepare(sql);
      try {
        stmt.bind(params);
        if (!stmt.step()) return undefined;
        const cols = stmt.getColumnNames();
        const vals = stmt.get();
        const fila = {};
        cols.forEach((c, i) => { fila[c] = vals[i]; });
        return fila;
      } finally {
        stmt.free();
      }
    },
    all(sql, params = []) {
      const stmt = sqlite.prepare(sql);
      try {
        stmt.bind(params);
        const cols = stmt.getColumnNames();
        const filas = [];
        while (stmt.step()) {
          const vals = stmt.get();
          const fila = {};
          cols.forEach((c, i) => { fila[c] = vals[i]; });
          filas.push(fila);
        }
        return filas;
      } finally {
        stmt.free();
      }
    }
  };

  // Usuario administrador por defecto (admin / admin123)
  if (!api.get('SELECT id FROM usuarios WHERE nombre = ?', ['admin'])) {
    api.run(
      `INSERT INTO usuarios (nombre, contrasena_hash, rol, activo, permisos)
       VALUES (?, ?, 'Administrador', 1, '["*"]')`,
      ['admin', hashContrasena('admin123')]
    );
  }

  // Configuración inicial de la empresa (se edita desde Configuración)
  if (!api.get('SELECT clave FROM configuraciones WHERE clave = ?', ['empresa'])) {
    api.run('INSERT INTO configuraciones (clave, valor) VALUES (?, ?)', [
      'empresa',
      JSON.stringify({
        razonSocial: 'IT Solutions - Softwere',
        cuit: '',
        contacto: '',
        telefono: '351-7889788',
        email: '',
        domicilio: ''
      })
    ]);
  }

  persistir();
  return api;
}

module.exports = { inicializarBase, hashContrasena, DB_PATH };
