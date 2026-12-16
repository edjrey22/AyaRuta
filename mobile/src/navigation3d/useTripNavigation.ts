import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Route } from '../api/types';
import { type LngLat, pointAt } from './domain/geo';
import { initialNavState, type NavAction, navReducer, type NavState, navView, prepareTrip } from './domain/navState';

/** Velocidad de la simulación: 30 km/h. */
export const SIM_SPEED_MPS = 30 / 3.6;
export const SIM_TICK_MS = 1000;

export interface TripOptions {
  simulate: boolean;
  simulationSpeed?: number;
  now?: () => Date;
}

/** Une el dominio de navegación con el GPS (o la simulación) y con la preferencia de reducir movimiento. */
export function useTripNavigation(initialRoute: Route, opts: TripOptions) {
  const now = opts.now ?? (() => new Date());
  const [route, setRoute] = useState(initialRoute);
  const trip = useMemo(() => prepareTrip(route), [route]);
  const tripRef = useRef(trip);
  tripRef.current = trip;
  const [state, setState] = useState<NavState>(() => initialNavState(trip));
  const [reduceMotion, setReduceMotion] = useState(false);
  const stopSource = useRef<(() => void) | null>(null);

  const dispatch = useCallback((a: NavAction) => setState((s) => navReducer(tripRef.current, s, a)), []);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduceMotion(!!v)).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReduceMotion(v));
    return () => { alive = false; sub?.remove?.(); };
  }, []);

  const stop = useCallback(() => { stopSource.current?.(); stopSource.current = null; }, []);
  useEffect(() => stop, [stop]);

  const startSource = useCallback(async () => {
    stop();
    if (opts.simulate) {
      let along = 0;
      const speed = SIM_SPEED_MPS * (opts.simulationSpeed ?? 1);
      const id = setInterval(() => {
        along += speed * (SIM_TICK_MS / 1000);
        const at: LngLat = pointAt(tripRef.current.poly, along).point;
        dispatch({ type: 'position', at, now: now() });
      }, SIM_TICK_MS);
      stopSource.current = () => clearInterval(id);
      return;
    }
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 3 },
      (p) => dispatch({ type: 'position', at: [p.coords.longitude, p.coords.latitude], now: now() }),
    );
    stopSource.current = () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.simulate, opts.simulationSpeed, dispatch, stop]);

  const start = useCallback(() => { dispatch({ type: 'start' }); void startSource(); }, [dispatch, startSource]);

  // Al llegar se apaga el GPS o la simulación.
  useEffect(() => { if (state.phase === 'arrived') stop(); }, [state.phase, stop]);

  /** Reemplaza la ruta (recalculada) y sigue navegando desde el inicio de la nueva. */
  const replaceRoute = useCallback((r: Route) => {
    const t = prepareTrip(r);
    tripRef.current = t;
    setRoute(r);
    setState({ ...initialNavState(t), phase: 'navigating' });
    if (opts.simulate) void startSource();
  }, [opts.simulate, startSource]);

  const view = useMemo(() => navView(trip, state), [trip, state]);
  return { trip, state, view, start, stop, replaceRoute, reduceMotion, dispatch };
}
