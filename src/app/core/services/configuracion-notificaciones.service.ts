import { Injectable } from '@angular/core';

export type CanalNotificacion = 'Interno' | 'WhatsApp' | 'Email' | 'Llamada';

export interface ReglaNotificacion {
  habilitada: boolean;
  canal: CanalNotificacion;
  mensaje: string;
  /** Días o cantidad de ordenes según el tipo de aviso. */
  parametro?: number;
}

export interface ConfiguracionNotificaciones {
  avisoCliente: ReglaNotificacion;
  envioPresupuesto: ReglaNotificacion;
  equipoListo: ReglaNotificacion;
  recordatorioRetiro: ReglaNotificacion;
  presupuestoVencido: ReglaNotificacion;
  ordenUrgente: ReglaNotificacion;
}

export type ClaveReglaNotificacion = keyof ConfiguracionNotificaciones;

const CANALES: CanalNotificacion[] = ['Interno', 'WhatsApp', 'Email', 'Llamada'];

/** Textos profesionales fijos: los datos de la orden se insertan solos. */
export const MENSAJES_PROFESIONALES: Record<ClaveReglaNotificacion, string> = {
  avisoCliente:
    'Estimado/a {cliente}: nos comunicamos desde IT Solutions Softwere para informarle novedades sobre su equipo {equipo}, orden N.º {nro}.',
  envioPresupuesto:
    'Estimado/a {cliente}: le enviamos el presupuesto N.º {nro} correspondiente a su equipo {equipo}. Quedamos a la espera de su aprobación.',
  equipoListo:
    'Estimado/a {cliente}: su equipo {equipo}, orden N.º {nro}, está listo para retirar en IT Solutions Softwere.',
  recordatorioRetiro:
    'Estimado/a {cliente}: su equipo {equipo}, orden N.º {nro}, lleva {dias} días listo para retirar. Le solicitamos acercarse a nuestro centro de atención.',
  presupuestoVencido:
    'Estimado/a {cliente}: el presupuesto N.º {nro} de su equipo {equipo} venció tras {dias} días. Contáctenos para actualizar la cotización.',
  ordenUrgente:
    'Atención: la orden N.º {nro} del cliente {cliente}, equipo {equipo}, está marcada como urgente.'
};

const CONFIG_BASE: ConfiguracionNotificaciones = {
  avisoCliente: {
    habilitada: true,
    canal: 'WhatsApp',
    mensaje: MENSAJES_PROFESIONALES.avisoCliente
  },
  envioPresupuesto: {
    habilitada: true,
    canal: 'WhatsApp',
    mensaje: MENSAJES_PROFESIONALES.envioPresupuesto
  },
  equipoListo: {
    habilitada: true,
    canal: 'WhatsApp',
    mensaje: MENSAJES_PROFESIONALES.equipoListo
  },
  recordatorioRetiro: {
    habilitada: true,
    canal: 'Interno',
    parametro: 30,
    mensaje: MENSAJES_PROFESIONALES.recordatorioRetiro
  },
  presupuestoVencido: {
    habilitada: true,
    canal: 'Interno',
    parametro: 30,
    mensaje: MENSAJES_PROFESIONALES.presupuestoVencido
  },
  ordenUrgente: {
    habilitada: false,
    canal: 'Interno',
    parametro: 1,
    mensaje: MENSAJES_PROFESIONALES.ordenUrgente
  }
};

@Injectable({ providedIn: 'root' })
export class ConfiguracionNotificacionesService {
  private readonly storageKey = 'st_config_notificaciones';

  get(): ConfiguracionNotificaciones {
    const datos = this.leer();
    const resultado = {} as ConfiguracionNotificaciones;

    (Object.keys(CONFIG_BASE) as ClaveReglaNotificacion[]).forEach(clave => {
      const regla = datos?.[clave];
      const base = CONFIG_BASE[clave];
      resultado[clave] = {
        habilitada: typeof regla?.habilitada === 'boolean' ? regla.habilitada : base.habilitada,
        canal: CANALES.includes(regla?.canal as CanalNotificacion)
          ? regla!.canal
          : base.canal,
        mensaje: typeof regla?.mensaje === 'string' && regla.mensaje.trim()
          ? regla.mensaje
          : base.mensaje,
        parametro: this.sanitizarParametro(regla?.parametro, base.parametro)
      };
    });

    return resultado;
  }

  guardar(config: ConfiguracionNotificaciones): ConfiguracionNotificaciones {
    const normalizado = {} as ConfiguracionNotificaciones;
    (Object.keys(CONFIG_BASE) as ClaveReglaNotificacion[]).forEach(clave => {
      const regla = config?.[clave];
      const base = CONFIG_BASE[clave];
      normalizado[clave] = {
        habilitada: !!regla?.habilitada,
        canal: CANALES.includes(regla?.canal as CanalNotificacion) ? regla.canal : base.canal,
        mensaje: String(regla?.mensaje ?? '').trim() || base.mensaje,
        parametro: this.sanitizarParametro(regla?.parametro, base.parametro)
      };
    });

    localStorage.setItem(this.storageKey, JSON.stringify(normalizado));
    return normalizado;
  }

  restablecer(): ConfiguracionNotificaciones {
    localStorage.removeItem(this.storageKey);
    return this.get();
  }

  private leer(): Partial<ConfiguracionNotificaciones> | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const datos = raw ? JSON.parse(raw) : null;
      return datos && typeof datos === 'object' ? datos : null;
    } catch {
      return null;
    }
  }

  private sanitizarParametro(valor: unknown, porDefecto?: number): number | undefined {
    if (porDefecto == null) return undefined;
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : porDefecto;
  }
}
