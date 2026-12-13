import type { LatLon } from '../api/types';

/** Lugares de referencia de la subred de demostración (centro histórico de Ayacucho). */
export interface Place extends LatLon { id: string; name: string; hint: string }

export const PLACES: Place[] = [
  { id: 'plaza', name: 'Plaza de Armas', hint: 'Centro histórico', lat: -13.16314, lon: -74.22436 },
  { id: 'caceres', name: 'Av. Mariscal Cáceres', hint: 'Esquina con Av. Independencia', lat: -13.16014, lon: -74.22742 },
  { id: 'castilla', name: 'Av. Ramón Castilla', hint: 'Esquina con Av. Cusco', lat: -13.16614, lon: -74.2213 },
  { id: 'mercado', name: 'Mercado Andrés F. Vivanco', hint: 'Jr. 28 de Julio', lat: -13.16514, lon: -74.22436 },
  { id: 'arenales', name: 'Av. Arenales', hint: 'Esquina con Jr. Libertad', lat: -13.16114, lon: -74.22232 },
  { id: 'independencia', name: 'Av. Independencia', hint: 'Esquina con Jr. Asamblea', lat: -13.16314, lon: -74.22742 },
];

export const AYACUCHO_REGION = {
  latitude: -13.16314, longitude: -74.22436, latitudeDelta: 0.012, longitudeDelta: 0.012,
};
