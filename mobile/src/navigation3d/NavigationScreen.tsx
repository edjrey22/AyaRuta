import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Route } from '../api/types';
import { useApi } from '../auth/AuthContext';
import { NAV_SIMULATION, NAV_SIMULATION_SPEED } from '../config';
import { font, radius, space, touch, type } from '../theme/tokens';
import { clockAfter, formatDistance } from '../utils/format';
import { ManeuverCard } from './components/ManeuverCard';
import { NavNotice } from './components/NavNotice';
import { TripBar } from './components/TripBar';
import { bearing } from './domain/geo';
import { duration, followCamera } from './domain/motion';
import { nextThemeMode, resolvePalette, type ThemeMode, themeModeLabel } from './domain/theme';
import { Map3D, type Map3DHandle } from './map/Map3D';
import { paletteCommand } from './map/messages';
import { useTripNavigation } from './useTripNavigation';
import { VehicleIcon } from '../vehicles/VehicleIcon';
import { DEFAULT_VEHICLE, type VehicleId, vehicleById, vehicleEta } from '../vehicles/vehicles';

export interface NavigationScreenProps {
  route: Route;
  onExit: () => void;
  simulate?: boolean;
  simulationSpeed?: number;
  now?: () => Date;
  initialTheme?: ThemeMode;
  /** Vehículo elegido en el mapa (spec 011): mini imagen sobre la flecha y ETA propia. */
  vehicle?: VehicleId;
}

/** Altura reservada a la hoja inferior para encuadrar la ruta completa por encima. */
const PREVIEW_SHEET = 260;

/** Pantalla de navegación 3D (spec 010): vista previa → guía maniobra por maniobra → llegada. */
export function NavigationScreen({
  route, onExit, simulate = NAV_SIMULATION, simulationSpeed = NAV_SIMULATION_SPEED, now = () => new Date(),
  initialTheme = 'auto', vehicle = DEFAULT_VEHICLE,
}: NavigationScreenProps) {
  const insets = useSafeAreaInsets();
  const api = useApi();
  const map = useRef<Map3DHandle>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialTheme);
  const [rerouting, setRerouting] = useState(false);
  const nav = useTripNavigation(route, { simulate, simulationSpeed, now });
  const { trip, state, view, reduceMotion } = nav;
  const palette = resolvePalette(themeMode, now());
  const firstFollow = useRef(true);
  const veh = vehicleById(vehicle);
  // Los motorizados comparten la ETA del modelo de tráfico; la bicicleta usa su propia velocidad.
  const etaS = vehicleEta(veh, route);
  const etaFactor = route.eta_s > 0 ? etaS / route.eta_s : 1;

  // Mini imagen del vehículo sobre la flecha: aparece con un pequeño salto y luego flota suave.
  useEffect(() => {
    if (mapReady) map.current?.send({ type: 'setVehicle', svg: veh.svg, label: veh.label, animate: !reduceMotion });
  }, [mapReady, veh, reduceMotion]);

  // Paleta: se envía como cambio de pintura, sin recargar el mapa.
  useEffect(() => { if (mapReady) map.current?.send(paletteCommand(palette)); }, [mapReady, palette]);

  // Ruta: se dibuja del origen al destino con la cámara inclinada (vista previa).
  useEffect(() => {
    if (!mapReady) return;
    const pts = trip.poly.pts;
    map.current?.send({
      type: 'setRoute', coords: pts, drawMs: duration('routeDraw', reduceMotion),
      fit: { pitch: 55, bearing: pts.length > 1 ? bearing(pts[0], pts[pts.length - 1]) : 0,
        bottom: PREVIEW_SHEET + insets.bottom, durationMs: duration('routeDraw', reduceMotion) },
    });
    firstFollow.current = true;
  }, [mapReady, trip, reduceMotion, insets.bottom]);

  // En marcha: el mapa interpola de forma continua la flecha, la cámara detrás y el trazo recorrido.
  // Fuera de ruta, la flecha se ubica en la posición real del GPS.
  useEffect(() => {
    if (!mapReady || state.phase !== 'navigating' || !state.position) return;
    if (state.offRouteReadings > 0) {
      map.current?.send({ type: 'setPuck', at: state.position, heading: state.heading });
      return;
    }
    const cam = followCamera(state.position, state.heading, reduceMotion, firstFollow.current);
    map.current?.send({
      type: 'follow', along: state.along, durationMs: duration('follow', reduceMotion), first: firstFollow.current,
      flyMs: duration('startNavigation', reduceMotion), camera: { pitch: cam.pitch, zoom: cam.zoom, offsetTop: cam.offsetTop },
    });
    firstFollow.current = false;
  }, [mapReady, state.phase, state.along, state.position, state.heading, state.offRouteReadings, trip, reduceMotion]);

  useEffect(() => {
    if (!mapReady || state.phase !== 'arrived') return;
    const dest = trip.poly.pts[trip.poly.pts.length - 1];
    map.current?.send({ type: 'arrive', at: dest, pulseMs: duration('arrive', reduceMotion) });
  }, [mapReady, state.phase, trip, reduceMotion]);

  const exit = useCallback(() => { nav.stop(); onExit(); }, [nav, onExit]);

  const reroute = useCallback(async () => {
    if (!state.position) return;
    setRerouting(true);
    try {
      const dest = route.path[route.path.length - 1];
      const r = await api.route({ lat: state.position[1], lon: state.position[0] }, dest, 'dynamic');
      nav.replaceRoute(r);
    } catch {
      /* el aviso sigue visible para reintentar */
    } finally {
      setRerouting(false);
    }
  }, [api, nav, route.path, state.position]);

  const center = useMemo(() => trip.poly.pts[0], []); // eslint-disable-line react-hooks/exhaustive-deps
  const saving = route.comparison && route.comparison.saving_pct > 0;

  return (
    <View style={[s.wrap, { backgroundColor: palette.background }]} testID="navigation-screen">
      <Map3D ref={map} center={center} palette={palette}
        onEvent={(e) => (e.type === 'ready' ? setMapReady(true) : setMapError(e.message))} />

      <View style={[s.top, { top: insets.top + space.m }]} pointerEvents="box-none">
        {state.phase === 'navigating' && (
          <ManeuverCard next={view.next} toNext={view.toNext} then={view.then} palette={palette}
            swapMs={duration('cardSwap', reduceMotion)} />
        )}
        {state.phase === 'preview' && (
          <View style={s.topRow}>
            <RoundButton testID="nav-close" label="✕" a11y="Volver al mapa" palette={palette} onPress={exit} />
          </View>
        )}
        {mapError && <Text testID="map-error" style={[s.mapError, { backgroundColor: palette.card, color: palette.inkSoft }]}>{mapError}</Text>}
      </View>

      <View style={[s.side, { top: insets.top + (state.phase === 'navigating' ? 150 : space.m) }]}>
        <RoundButton testID="theme-toggle" label={palette.name === 'night' ? '☾' : '☀'}
          a11y={`Tema del mapa: ${themeModeLabel[themeMode]}. Tocar para cambiar`} palette={palette}
          onPress={() => setThemeMode(nextThemeMode)} />
      </View>

      <View style={[s.bottom, { bottom: insets.bottom + space.m }]} pointerEvents="box-none">
        {state.phase === 'navigating' && view.notice && (
          <NavNotice notice={view.notice} palette={palette} onReroute={reroute} rerouting={rerouting} />
        )}
        {state.phase === 'preview' && (
          <View testID="nav-preview" style={[s.sheet, { backgroundColor: palette.card }]}>
            <View style={s.etaRow}>
              <PopIn reduceMotion={reduceMotion} testID="nav-vehicle">
                <View style={s.vehBadge} accessible accessibilityLabel={`En ${veh.label.toLowerCase()}`}>
                  <VehicleIcon id={veh.id} width={44} />
                </View>
              </PopIn>
              <Text style={[s.big, s.flex, { color: palette.ink }]} testID="nav-eta">
                {Math.max(1, Math.round(etaS / 60))} min
                <Text style={[s.meta, { color: palette.inkSoft }]}>  Llegas {clockAfter(etaS, now())}, {formatDistance(route.distance_m)}</Text>
              </Text>
            </View>
            {saving && <Text testID="nav-fastest" style={[s.tag, { color: palette.ok }]}>● Camino más rápido ahora</Text>}
            <Pressable testID="start-nav" accessibilityRole="button" accessibilityLabel="Iniciar navegación"
              onPress={nav.start} style={({ pressed }) => [s.primary, { backgroundColor: palette.accent }, pressed && { opacity: 0.85 }]}>
              <Text style={s.primaryText}>Iniciar navegación</Text>
            </Pressable>
          </View>
        )}
        {state.phase === 'navigating' && (
          <TripBar remainingS={view.remainingS * etaFactor} remainingM={view.remainingM} now={now()} palette={palette}
            actionLabel="Salir" actionTestID="nav-exit" onAction={exit} />
        )}
        {state.phase === 'arrived' && (
          <View testID="nav-arrived" style={[s.sheet, { backgroundColor: palette.card }]} accessibilityLiveRegion="polite">
            <Text style={[s.big, { color: palette.ink }]}>Llegaste</Text>
            <Text style={[s.meta, { color: palette.inkSoft, marginBottom: space.l }]}>
              {state.arrivedAt ? `A las ${clockAfter(0, state.arrivedAt)}` : ''}
            </Text>
            <Pressable testID="nav-finish" accessibilityRole="button" accessibilityLabel="Terminar"
              onPress={exit} style={[s.primary, { backgroundColor: palette.accent }]}>
              <Text style={s.primaryText}>Terminar</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

/** Entrada con rebote (escala 0,6 → 1). Instantánea con «Reducir movimiento». */
function PopIn({ children, reduceMotion, testID }: { children: React.ReactNode; reduceMotion: boolean; testID?: string }) {
  const k = useRef(new Animated.Value(reduceMotion ? 1 : 0.6)).current;
  const o = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) { k.setValue(1); o.setValue(1); return; }
    Animated.parallel([
      Animated.spring(k, { toValue: 1, friction: 5, tension: 140, delay: 250, useNativeDriver: true }),
      Animated.timing(o, { toValue: 1, duration: 200, delay: 250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [reduceMotion, k, o]);
  return <Animated.View testID={testID} style={{ opacity: o, transform: [{ scale: k }] }}>{children}</Animated.View>;
}

function RoundButton({ label, a11y, onPress, palette, testID }: {
  label: string; a11y: string; onPress: () => void; palette: ReturnType<typeof resolvePalette>; testID: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress}
      style={({ pressed }) => [s.round, { backgroundColor: palette.card }, pressed && { opacity: 0.8 }]}>
      <Text style={[s.roundText, { color: palette.ink }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1 },
  top: { position: 'absolute', left: space.l, right: space.l },
  topRow: { flexDirection: 'row' },
  side: { position: 'absolute', right: space.l },
  bottom: { position: 'absolute', left: space.l, right: space.l },
  sheet: {
    borderRadius: radius.sheet, padding: space.xl,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 10,
  },
  etaRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  vehBadge: {
    width: 56, height: 44, borderRadius: radius.m, backgroundColor: '#FFFFFF', marginRight: space.m,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(20,33,61,0.12)',
  },
  big: { fontFamily: font.bold, fontSize: type.title + 5 },
  meta: { fontFamily: font.regular, fontSize: type.body },
  tag: { fontFamily: font.bold, fontSize: type.body - 1, marginTop: space.xs },
  primary: { minHeight: touch + 4, borderRadius: (touch + 4) / 2, alignItems: 'center', justifyContent: 'center', marginTop: space.l },
  primaryText: { fontFamily: font.bold, fontSize: type.body + 1, color: '#FFFFFF' },
  round: {
    width: touch, height: touch, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 5,
  },
  roundText: { fontSize: 20, fontFamily: font.bold },
  mapError: { marginTop: space.s, padding: space.s, borderRadius: radius.s, fontFamily: font.regular, fontSize: type.caption, alignSelf: 'flex-start' },
});
