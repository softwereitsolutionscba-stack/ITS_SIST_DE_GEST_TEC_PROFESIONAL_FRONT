# Preparación para Firebase / Firestore (sin activar)

Este documento describe la migración futura del módulo **AVISOS – REPORTES – MESA DE AYUDA**.  
**Estado actual: Firebase NO está configurado ni desplegado.** No hay `firebase.json`, `.firebaserc`, `@angular/fire` ni credenciales en el proyecto. La persistencia sigue siendo `localStorage`, igual que el resto del sistema.

## 1. Principios

- Los formularios y el seguimiento no deben cambiar al migrar: solo se reemplaza el repositorio de `AvisosReportesService`.
- El historial es inmutable: se agrega, nunca se sobrescribe.
- Las notificaciones se guardan como datos, no se calculan solo en memoria; sobreviven al cierre de sesión.
- El envío por WhatsApp sigue deshabilitado. Cualquier integración futura se hace desde un servidor, nunca con credenciales en el navegador.
- No se ejecuta `firebase deploy` sin: ID de proyecto, URL/alias confirmados, login interactivo y autorización explícita del usuario.

## 2. Colecciones previstas

| Colección | Documento | Campos principales |
|---|---|---|
| `comunicaciones` | `comunicacionId` | `numero` (`AVI-000001` / `REP-000001`), `tipo` (`Aviso`/`Reporte`), `titulo`, `descripcion`, `autorUid`, `autorNombre`, `areaOrigenId`, `destinatarios[]`, `areaDestinoId`, `responsableId`, `prioridad`, `fechaLimite`, `adjuntos[]`, `estado`, `createdAt`, `updatedAt`, `fechaLectura`, `fechaConfirmacion`, `fechaFinalizacion`, `solucion`, `observacionesInternas[]` |
| `historialComunicaciones` | `intervencionId` | `comunicacionId`, `fecha`, `usuarioUid`, `usuarioNombre`, `accion`, `detalle`, `estadoAnterior`, `estadoNuevo`, `responsableAnterior`, `responsableNuevo` |
| `notificaciones` | `comunicacionId + uid` | `comunicacionId`, `tipo`, `titulo`, `detalle`, `autorNombre`, `destinatarioUid`, `destinatarioNombre`, `estado`, `prioridad`, `leida`, `createdAt`, `fechaLectura`, `ruta` |
| `areas` | `areaId` | `nombre`, `responsableId`, `responsableNombre`, `activo`, `createdAt` |
| `responsables` | `responsableId` | `nombre`, `origen`, `referenciaId`, `areaId` |
| `actualizaciones` | `actualizacionId` | `numero` (`ACT-000001`), `sistema`, `clienteInstalacion`, `modulo`, `descripcionProblema`, `solucionImplementada`, `fechaIntervencion`, `versionAnterior`, `versionNueva`, `commitGit`, `responsable`, `observacionesTecnicas`, `tipo`, `estado`, `notificados[]`, `createdAt` |
| `configuracionModulo` | `configId` | `whatsapp.habilitado: false`, `proveedor`, `endpoint`, `credencialEnServidor`, `estado` |

## 3. Índices sugeridos

- `comunicaciones`: `destinatarios.uid` (array-contains) + `createdAt` descendente.
- `comunicaciones`: `autorUid` + `createdAt` descendente.
- `comunicaciones`: `tipo` + `estado` + `createdAt` descendente (filtros del panel).
- `historialComunicaciones`: `comunicacionId` + `fecha` ascendente.
- `notificaciones`: `destinatarioUid` + `leida` + `createdAt` descendente.
- `actualizaciones`: `estado` + `createdAt` descendente.

## 4. Reglas borrador (no aplicadas)

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function autenticado() {
      return request.auth != null;
    }
    function esAdmin() {
      return autenticado() && request.auth.token.admin == true;
    }
    function esAutor(o) {
      return autenticado() && o.data.autorUid == request.auth.uid;
    }
    function esDestinatario(o) {
      return autenticado() && request.auth.uid in o.data.destinatariosUid;
    }

    match /comunicaciones/{id} {
      allow read: if esAdmin() || esAutor(resource) || esDestinatario(resource);
      allow create: if autenticado()
        && request.resource.data.autorUid == request.auth.uid
        && request.resource.data.historial.size() == 1;
      allow update, delete: if false; // El seguimiento se hace por Cloud Functions.
    }

    match /historialComunicaciones/{id} {
      allow read: if esAdmin()
        || esAutor(get(/databases/$(database)/documents/comunicaciones/$(request.resource.data.comunicacionId)))
        || request.auth.uid in get(/databases/$(database)/documents/comunicaciones/$(request.resource.data.comunicacionId)).data.destinatariosUid;
      allow create, update, delete: if false; // Solo backend de confianza.
    }

    match /notificaciones/{id} {
      allow read, update: if autenticado() && resource.data.destinatarioUid == request.auth.uid;
      allow create, delete: if false; // Las genera el backend al crear/reasignar.
    }

    match /areas/{id} {
      allow read: if autenticado();
      allow write: if esAdmin();
    }

    match /responsables/{id} {
      allow read: if autenticado();
      allow write: if esAdmin();
    }

    match /actualizaciones/{id} {
      allow read: if autenticado();
      allow write: if esAdmin();
    }

    match /configuracionModulo/{id} {
      allow read: if autenticado();
      allow write: if esAdmin();
      // El tema oscuro es preferencia local; no debe guardar credenciales.
    }
  }
}
```

> Ajustar `esAdmin()` al mecanismo real de claims/roles que se elija. La sesión actual es local (`soporte_rol`) y **no** constituye seguridad de servidor.

## 5. Cloud Functions previstas

1. `crearComunicacion`: asigna `numero` con transacción, escribe comunicación + primer evento de historial + notificaciones a destinatarios resolvitiendo usuario, técnico, área o administrador.
2. `registrarIntervencion`: agrega historial y actualiza estado/responsable/solución; nunca modifica eventos anteriores.
3. `reasignar`: agrega destinatario, registra responsable anterior/nuevo y crea notificación para el nuevo destinatario sin duplicados.
4. `publicarActualizacion`: marca publicada y genera notificación a usuarios activos; no realiza despliegues.
5. `notificacionLeida/Pendiente`: actualiza solo `leida` y `fechaLectura`, conservando el registro.

## 6. Mapa de migración desde `localStorage`

| Clave actual | Destino |
|---|---|
| `st_avisos_reportes_avisos`, `st_avisos_reportes_reportes` | `comunicaciones` |
| `st_avisos_reportes_notificaciones` | `notificaciones` |
| `st_avisos_reportes_areas` | `areas` |
| `st_avisos_reportes_responsables` | `responsables` |
| `st_avisos_reportes_actualizaciones` | `actualizaciones` |
| `st_avisos_reportes_config` | `configuracionModulo` (sin credenciales) |
| `comunicacion.historial[]` | `historialComunicaciones` |

La migración debe ejecutarse una sola vez, con validación de números únicos y sin borrar los datos originales hasta verificar la lectura desde Firestore.

## 7. Check-list antes de cualquier despliegue

- [ ] ID de proyecto Firebase personal confirmado por el usuario.
- [ ] URL actual y alias/proyecto activo confirmados.
- [ ] Login interactivo con la cuenta Google del usuario.
- [ ] Reglas y roles revisados con datos de prueba.
- [ ] Migración validada y copia de seguridad conservada.
- [ ] Autorización final explícita para ejecutar `firebase deploy`.
