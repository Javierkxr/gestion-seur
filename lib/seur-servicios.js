// Servicios SEUR disponibles en la app.
// serviceCode/productCode son los códigos de la API de SEUR (Frío 9/18 y SEUR 24 1/2 verificados con envíos reales).
export const SEUR_SERVICIOS = {
  frio: {
    nombre: 'SEUR Frío',
    serviceCode: 9,
    productCode: 18,
    etiqueta: 'S-13/FRIO',
  },
  seur24: {
    nombre: 'SEUR 24',
    serviceCode: 1,
    productCode: 2,
    etiqueta: 'S-24',
  },
}

export const SERVICIO_POR_DEFECTO = 'frio'

export function getServicio(clave) {
  return SEUR_SERVICIOS[clave] || SEUR_SERVICIOS[SERVICIO_POR_DEFECTO]
}
