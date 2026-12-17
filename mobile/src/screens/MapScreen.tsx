import * as Location from 'expo-location';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Polygon, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeatmap, useRoute } from '../api/hooks';
import type { LatLon, Route } from '../api/types';
import { CongestionLegend } from '../components/CongestionLegend';
import { RouteSummary } from '../components/RouteSummary';
import { Button, Chip } from '../components/ui';
import { AYACUCHO_REGION, PLACES } from '../data/places';
import { colors, font, radius, space, type } from '../theme/tokens';
import { heatColor } from '../utils/congestion';
import { useVehicle } from '../vehicles/useVehicle';
import { VehicleLoader } from '../vehicles/VehicleLoader';
import { VehicleSelector } from '../vehicles/VehicleSelector';
import type { VehicleId } from '../vehicles/vehicles';

/** Pantalla principal: mapa de calor + planificación de ruta en una sola vista. */
export function MapScreen({ onStartNavigation }: {
  onStartNavigation?: (route: Route, vehicle: VehicleId) => void;
} = {}) {
  const insets = useSafeAreaInsets();
  const heat = useHeatmap();
  const [origin, setOrigin] = useState<LatLon | null>(null);
  const [dest, setDest] = useState<LatLon | null>(null);
  const [showUsual, setShowUsual] = useState(false);
  const [vehicle, setVehicle] = useVehicle();
  const dyn = useRoute(origin, dest, 'dynamic');
  const usual = useRoute(showUsual ? origin : null, showUsual ? dest : null, 'static');

  // La vista 3D es la vista por defecto de una ruta (spec 010): se abre sola al calcularla.
  // Solo una vez por par origen-destino, para que «Salir» devuelva al mapa sin reabrirla.
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!onStartNavigation || !dyn.data || !origin || !dest) return;
    const key = `${origin.lat},${origin.lon}>${dest.lat},${dest.lon}`;
    if (opened.current === key) return;
    opened.current = key;
    onStartNavigation(dyn.data, vehicle);
  }, [dyn.data, origin, dest, onStartNavigation, vehicle]);

  const polygons = useMemo(() => (heat.data?.cells ?? []).map((c) => (
    <Polygon key={c.h3} coordinates={c.boundary.map(([latitude, longitude]) => ({ latitude, longitude }))}
      fillColor={heatColor(c.class) + 'B3'} strokeColor="transparent" />
  )), [heat.data]);

  async function useMyLocation() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setOrigin({ lat: p.coords.latitude, lon: p.coords.longitude });
  }

  const toCoords = (pts?: LatLon[]) => (pts ?? []).map((p) => ({ latitude: p.lat, longitude: p.lon }));

  return (
    <View style={s.wrap}>
      <MapView testID="map" style={StyleSheet.absoluteFill} initialRegion={AYACUCHO_REGION}
        showsUserLocation toolbarEnabled={false}>
        {polygons}
        {showUsual && usual.data && (
          <Polyline coordinates={toCoords(usual.data.path)} strokeColor={colors.routeAlt} strokeWidth={5}
            lineDashPattern={[8, 8]} />
        )}
        {dyn.data && <Polyline coordinates={toCoords(dyn.data.path)} strokeColor={colors.route} strokeWidth={7} />}
      </MapView>

      <View style={[s.legend, { top: insets.top + space.m }]}><CongestionLegend /></View>

      <View style={[s.sheet, { paddingBottom: insets.bottom + space.l }]}>
        {dyn.data ? (
          <>
            <RouteSummary route={dyn.data} />
            {onStartNavigation && (
              <Button testID="start-3d" label="Volver a la vista 3D" style={s.start}
                onPress={() => onStartNavigation(dyn.data!, vehicle)} />
            )}
            <View style={s.actions}>
              <Button testID="toggle-usual" variant="ghost" style={s.flex}
                label={showUsual ? 'Ocultar ruta habitual' : 'Comparar con ruta habitual'}
                onPress={() => setShowUsual((v) => !v)} />
              <Button testID="new-route" label="Nueva ruta" style={s.flexSmall}
                onPress={() => { setDest(null); setOrigin(null); setShowUsual(false); }} />
            </View>
          </>
        ) : (
          <>
            <VehicleSelector value={vehicle} onChange={setVehicle} />
            <Text style={[s.q, s.qGap]}>{origin ? '¿A dónde vas?' : '¿Desde dónde sales?'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chips}>
              {!origin && <Chip testID="origin-gps" label="Mi ubicación" onPress={useMyLocation} />}
              {PLACES.map((p) => (
                <Chip key={p.id} testID={`${origin ? 'dest' : 'origin'}-${p.id}`} label={p.name}
                  onPress={() => (origin ? setDest(p) : setOrigin(p))} />
              ))}
            </ScrollView>
            {dyn.isFetching && (
              <VehicleLoader vehicle={vehicle} text="Calculando la ruta con el tráfico de los próximos 15 min…" />
            )}
            {dyn.error && <Text style={s.err}>{(dyn.error as Error).message}</Text>}
            {heat.error && <Text style={s.err}>No pudimos cargar el mapa de calor. Se reintentará en un minuto.</Text>}
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.mist },
  legend: { position: 'absolute', alignSelf: 'center' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: space.xl,
    shadowColor: colors.ink, shadowOpacity: 0.18, shadowRadius: 16, elevation: 12,
  },
  q: { fontFamily: font.bold, fontSize: type.title, color: colors.ink, marginBottom: space.m },
  qGap: { marginTop: space.l },
  chips: { marginBottom: space.s },
  err: { fontFamily: font.regular, fontSize: type.body, color: colors.danger, marginTop: space.s },
  actions: { flexDirection: 'row', marginTop: space.m },
  start: { marginTop: space.l },
  flex: { flex: 1, marginRight: space.s },
  flexSmall: { paddingHorizontal: space.l },
});
