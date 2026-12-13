// La URL de la API se inyecta por entorno (EXPO_PUBLIC_API_URL) en cada perfil de EAS Build.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.ayaruta.pe';
export const REQUEST_TIMEOUT_MS = 10_000;
export const HEATMAP_REFRESH_MS = 60_000; // coincide con el TTL de caché del servidor
