import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HEATMAP_REFRESH_MS } from '../config';
import { useApi } from '../auth/AuthContext';
import type { LatLon, RouteMode } from './types';

// Caché del cliente (react-query): evita peticiones repetidas y muestra datos al instante al volver.
export function useHeatmap() {
  const api = useApi();
  return useQuery({
    queryKey: ['heatmap'], queryFn: () => api.heatmap(),
    staleTime: HEATMAP_REFRESH_MS / 2, refetchInterval: HEATMAP_REFRESH_MS,
  });
}

export function useRoute(origin: LatLon | null, dest: LatLon | null, mode: RouteMode = 'dynamic') {
  const api = useApi();
  return useQuery({
    queryKey: ['route', origin, dest, mode],
    queryFn: () => api.route(origin!, dest!, mode),
    enabled: !!origin && !!dest, staleTime: 30_000,
  });
}

export function useAlerts() {
  const api = useApi();
  return useQuery({ queryKey: ['alerts'], queryFn: () => api.alerts(), staleTime: 20_000 });
}

export function useReportAlert() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { text: string; lat?: number; lon?: number }) => api.reportAlert(v.text, v.lat, v.lon),
    onSuccess: () => {
      // un aviso cambia el mapa y las rutas: invalidar las consultas afectadas
      qc.invalidateQueries({ queryKey: ['alerts'] });
      qc.invalidateQueries({ queryKey: ['heatmap'] });
      qc.invalidateQueries({ queryKey: ['route'] });
    },
  });
}

export function useStats() {
  const api = useApi();
  return useQuery({ queryKey: ['stats'], queryFn: () => api.stats('dynamic') });
}
