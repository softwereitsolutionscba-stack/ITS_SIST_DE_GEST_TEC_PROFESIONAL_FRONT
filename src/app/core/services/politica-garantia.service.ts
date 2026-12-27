import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Política de garantía única; solo se edita desde Configuración. */
@Injectable({ providedIn: 'root' })
export class PoliticaGarantiaService {
  constructor(private readonly almacen: Almacen) {}

  getPolitica(): string {
    const guardada = this.almacen.configuracion<string>('politica-garantia');
    return guardada && guardada.trim().length > 0 ? guardada : DEFAULT_POLITICA_GARANTIA;
  }

  setPolitica(politica: string): Promise<void> {
    return this.almacen.guardarConfiguracion('politica-garantia', politica ?? '');
  }

  restablecer(): Promise<void> {
    return this.setPolitica(DEFAULT_POLITICA_GARANTIA);
  }
}

export const DEFAULT_POLITICA_GARANTIA =
  `Se brinda garantía por <strong>30 días en equipos informáticos</strong> y <strong>15 días en dispositivos móviles</strong>, ` +
  `la misma se encuentra sujeta a su verificación. ` +
  `<strong>SOLO SE RESPETAN GARANTÍAS SOBRE CAMBIOS DE TOUCH Y MÓDULOS SÓLO SI LOS MISMOS CUENTAN CON SU FILM ORIGINAL</strong>, ` +
  `CASO CONTRARIO EL MISMO CARECE DE GARANTÍA, COMO ASÍ NO SE BRINDAN GARANTÍAS SOBRE REMANUFACTURAS; ` +
  `ésta garantía no ampara defectos originados por el acarreo o mal uso de los mismos, ` +
  `no nos responsabilizamos por el software instalado en sus equipos. ` +
  `La presente garantía queda sin efecto si se efectúan reparaciones sobre los mismos por terceros no autorizados. ` +
  `SI EL MISMO ES INGRESADO PARA BRINDARLE ALGÚN TIPO DE REPARACIÓN Y ESTE CUENTA CON DAÑOS VISIBLES O EL FALTANTE DE PIEZAS / COMPONENTES, ` +
  `LA EMPRESA NO BRINDA NINGÚN TIPO DE GARANTÍA NI RESPONSABILIDAD. ` +
  `En caso de notar algún desperfecto sobre su reparación, debe dirigirse nuevamente a nuestro centro de atención, ` +
  `caso contrario su garantía quedará sin efecto. ` +
  `Se deja establecido que no se brinda ningún tipo de garantía sobre equipos que hayan tenido contacto con líquidos, ` +
  `trabajos de software, tarjeta SIM/memoria SD, posible pérdida de Información y Red Móvil si no cuenta con su IMEI Original. ` +
  `Se aclara también que no se recibe ningún tipo de accesorio relacionado a su equipo a reparar al momento que el mismo ingrese a nuestro laboratorio. ` +
  `TODO TIPO DE ACCESORIO EXTRA CORRE POR CUENTA DEL CLIENTE SIN EXCEPCIÓN. ` +
  `<strong>INFORMACIÓN IMPORTANTE: NO SE BRINDA NINGÚN TIPO DE SOPORTE TÉCNICO, ASESORAMIENTO NI REPARACIÓN DE MANERA GRATUITA.</strong> ` +
  `Todo presupuesto tiene vigencia por 7 días. ` +
  `PASADOS LOS 30 DÍAS DE SER REPARADO SU DISPOSITIVO, SI EL MISMO NO ES RETIRADO, SU COTIZACIÓN SERÁ ACTUALIZADA. ` +
  `Pasados 90 días el equipo será considerado abandono por parte del cliente sin derecho a reclamo ni devolución ` +
  `bajo los términos del Art. 1947 del Código Civil y Comercial. ` +
  `El cliente declara que el equipo es de su propiedad. Será necesario este comprobante para el retiro del equipo.`;
