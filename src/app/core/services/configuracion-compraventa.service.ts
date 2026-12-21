import { Injectable } from '@angular/core';
import { APP_EMPRESA, APP_TELEFONO_CONTACTO } from '../../core/version';

/** Datos de la empresa que se cargan automáticamente en remitos y notas de crédito. */
export interface DatosEmpresaCompraventa {
  razonSocial: string;
  cuit: string;
  contacto: string;
  telefono: string;
  email: string;
  domicilio: string;
}

/** Política y datos de empresa aplicados a los remitos de compra-venta de equipos. */
export interface ConfiguracionCompraventa {
  politica: string;
  empresa: DatosEmpresaCompraventa;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionCompraventaService {
  private readonly storageKey = 'st_config_compraventa';

  readonly politicaPorDefecto =
    'La compra-venta de equipos se rige por las condiciones acordadas al momento de la emisión del remito. ' +
    'La verificación del equipo y de sus accesorios debe realizarse antes de la entrega. ' +
    'IT Solutions - Softwere no se responsabiliza por el uso posterior ni por daños derivados del manejo del equipo.';

  readonly empresaPorDefecto: DatosEmpresaCompraventa = {
    razonSocial: APP_EMPRESA,
    cuit: '',
    contacto: '',
    telefono: APP_TELEFONO_CONTACTO,
    email: '',
    domicilio: ''
  };

  get(): ConfiguracionCompraventa {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      const politica = typeof parsed?.politica === 'string' ? parsed.politica.trim() : '';
      return {
        politica: politica || this.politicaPorDefecto,
        empresa: this.normalizarEmpresa(parsed?.empresa)
      };
    } catch {
      return { politica: this.politicaPorDefecto, empresa: { ...this.empresaPorDefecto } };
    }
  }

  guardar(politica: string, empresa?: DatosEmpresaCompraventa): ConfiguracionCompraventa {
    const config: ConfiguracionCompraventa = {
      politica: String(politica ?? '').trim() || this.politicaPorDefecto,
      empresa: empresa ? this.normalizarEmpresa(empresa) : this.get().empresa
    };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(config));
    } catch { /* almacenamiento no disponible */ }
    return config;
  }

  private normalizarEmpresa(valor: any): DatosEmpresaCompraventa {
    const texto = (v: any) => String(v ?? '').trim();
    return {
      razonSocial: texto(valor?.razonSocial) || this.empresaPorDefecto.razonSocial,
      cuit: texto(valor?.cuit),
      contacto: texto(valor?.contacto),
      telefono: texto(valor?.telefono) || this.empresaPorDefecto.telefono,
      email: texto(valor?.email),
      domicilio: texto(valor?.domicilio)
    };
  }
}
