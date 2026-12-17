import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Fab, Ramp, Stat, T } from '../components/ui';
import { ALERT_KINDS } from '../domain/alerts';
import { clock, dec, distance, minutes } from '../domain/format';
import { PLAZA_MAYOR, searchPlaces, type Place } from '../domain/places';
import type { Alert, LngLat } from '../domain/types';
import { useAyaRuta, type Horizon, type Options } from '../hooks/useAyaRuta';
import { Map3D, type Map3DHandle } from '../map/Map3D';
import { networkSegments, segmentLevels, type MapEvent } from '../map/payloads';
import { color, font, radius, shadow, size } from '../theme/tokens';

const HORIZONS: { v: Horizon; label: string }[] = [
  { v: 0, label: 'Ahora' },
  { v: 15, label: 'En 15 min' },
  { v: 30, label: 'En 30 min' },
  { v: 60, label: 'En 1 h' },
];

type Layers = { traffic: boolean; signals: boolean; alerts: boolean };

export default function MapScreen(props: { options?: Options }) {
  const insets = useSafeAreaInsets();
  const a = useAyaRuta(props.options);
  const map = useRef<Map3DHandle>(null);
  // Contador de cargas del mapa: si el WebView se recarga, se vuelven a enviar todas las capas.
  const [ready, setReady] = useState(0);
  const [mapError, setMapError] = useState<string | null>(null);
  const [is3D, setIs3D] = useState(true);
  const [bearing, setBearing] = useState(-18);
  const [layers, setLayers] = useState<Layers>({ traffic: true, signals: true, alerts: true });
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [reporting, setReporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(true);
  const lastPress = useRef<LngLat | null>(null);

  const net = useMemo(() => networkSegments(a.graph), [a.graph]);

  // Red y semáforos: una vez por extracto de OSM.
  useEffect(() => {
    if (!ready) return;
    map.current?.send({ type: 'setNetwork', segments: net.segments });
    map.current?.send({ type: 'setSignals', points: a.snap.signals });
  }, [ready, net, a.snap]);

  // Estado del tráfico: cada vez que cambian la hora, la lluvia o los avisos.
  // El análisis espacial (H3 y Gi*) es interno: no se dibuja, solo alimenta el resumen de la hoja inferior.
  useEffect(() => {
    if (!ready) return;
    map.current?.send({ type: 'setLevels', levels: segmentLevels(net.members, a.states, net.segments.map((x) => x.m)) });
  }, [ready, net, a.states]);

  useEffect(() => {
    if (ready) map.current?.send({ type: 'setAlerts', alerts: a.alerts.map((x) => ({ at: x.at, title: x.title })) });
  }, [ready, a.alerts]);

  useEffect(() => {
    if (!ready) return;
    map.current?.send({ type: 'setPins', origin: a.origin.at, dest: a.dest?.at ?? null });
    map.current?.send({
      type: 'setRoutes',
      usual:
        a.routes && a.routes.usual.timeS - a.routes.dynamic.timeS >= 30 && a.routes.usual.edges.join() !== a.routes.dynamic.edges.join()
          ? a.routes.usual.coords
          : null,
      dynamic: a.routes?.dynamic.coords ?? null,
      fit: true,
      bottom: 360,
    });
  }, [ready, a.routes, a.origin, a.dest]);

  useEffect(() => {
    if (ready) map.current?.send({ type: 'setLayers', ...layers });
  }, [ready, layers]);

  const onEvent = useCallback(
    (e: MapEvent) => {
      if (e.type === 'ready') {
        setReady((n) => n + 1);
        setMapError(null);
      } else if (e.type === 'error') setMapError(e.msg);
      else if (e.type === 'camera') setBearing(e.bearing);
      else if (e.type === 'press') {
        lastPress.current = e.lngLat;
        a.dropPin(e.lngLat);
        setSheetOpen(true);
        Haptics.selectionAsync().catch(() => undefined);
      }
    },
    [a],
  );

  const locate = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        a.applyMyLocation(null);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p: LngLat = [pos.coords.longitude, pos.coords.latitude];
      const inside = a.applyMyLocation(p);
      map.current?.send({ type: 'flyTo', center: inside ? p : PLAZA_MAYOR.at, zoom: 16 });
    } catch {
      a.applyMyLocation(null);
    }
  };

  const toggle3D = () => {
    const on = !is3D;
    setIs3D(on);
    map.current?.send({ type: 'set3D', on });
  };

  const choose = (p: Place) => {
    a.setDest(p);
    setSearching(false);
    setQuery('');
    setSheetOpen(true);
  };

  const results = useMemo(() => searchPlaces(a.places, query), [a.places, query]);
  const hasRoute = !!(a.dest && a.routes);

  return (
    <View style={st.root}>
      <Map3D ref={map} center={PLAZA_MAYOR.at} onEvent={onEvent} />

      {/* Barra de búsqueda y capas */}
      <View style={[st.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable testID="buscar" style={st.search} onPress={() => setSearching(true)} accessibilityRole="search">
          <Image source={require('../../assets/logo.png')} style={st.logo} accessibilityLabel="AyaRuta" />
          <T s={size.sm} c={a.dest ? color.ink : color.inkMuted} lines={1} style={{ flex: 1 }}>
            {a.dest ? a.dest.name : '¿A dónde vas?'}
          </T>
          {a.dest ? (
            <Pressable testID="limpiar-destino" hitSlop={12} onPress={() => a.setDest(null)} accessibilityLabel="Quitar destino">
              <MaterialIcons name="close" size={22} color={color.inkMuted} />
            </Pressable>
          ) : (
            <MaterialIcons name="search" size={22} color={color.inkMuted} />
          )}
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
          <Chip testID="capa-trafico" label="Tráfico" icon="directions-car" active={layers.traffic} onPress={() => setLayers((l) => ({ ...l, traffic: !l.traffic }))} />
          <Chip testID="capa-semaforos" label="Semáforos" icon="traffic" active={layers.signals} onPress={() => setLayers((l) => ({ ...l, signals: !l.signals }))} />
          <Chip testID="capa-avisos" label="Avisos" icon="campaign" active={layers.alerts} onPress={() => setLayers((l) => ({ ...l, alerts: !l.alerts }))} />
        </ScrollView>
        <View style={st.rightFabs} pointerEvents="box-none">
          <Fab testID="brujula" label="Orientar al norte" onPress={() => map.current?.send({ type: 'resetNorth' })}>
            <MaterialIcons name="navigation" size={22} color={color.heat[3]} style={{ transform: [{ rotate: `${-bearing}deg` }] }} />
          </Fab>
          <Fab testID="vista-3d" label={is3D ? 'Cambiar a vista 2D' : 'Cambiar a vista 3D'} onPress={toggle3D}>
            <T bold s={15}>{is3D ? '2D' : '3D'}</T>
          </Fab>
        </View>
      </View>

      {mapError ? (
        <View style={[st.banner, { top: insets.top + 120 }]}>
          <MaterialIcons name="wifi-off" size={18} color={color.surface} />
          <T s={size.xs} c={color.surface} style={{ flex: 1 }}>{mapError}. Conéctate a internet para ver el mapa base.</T>
        </View>
      ) : null}
      {a.notice ? (
        <Pressable onPress={a.clearNotice} style={[st.banner, st.bannerInfo, { top: insets.top + (mapError ? 176 : 120) }]}>
          <MaterialIcons name="info-outline" size={18} color={color.ink} />
          <T s={size.xs} style={{ flex: 1 }}>{a.notice}</T>
          <MaterialIcons name="close" size={16} color={color.inkMuted} />
        </Pressable>
      ) : null}

      {/* Hoja inferior */}
      <View style={[st.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={st.sheetFabs} pointerEvents="box-none">
          <Fab testID="reportar" label="Reportar un aviso" icon="campaign" onPress={() => setReporting(true)} />
          <Fab testID="mi-ubicacion" label="Usar mi ubicación" icon="my-location" onPress={locate} />
        </View>
        <Pressable onPress={() => setSheetOpen((o) => !o)} style={st.handleArea} accessibilityLabel={sheetOpen ? 'Contraer panel' : 'Expandir panel'}>
          <View style={st.handle} />
        </Pressable>

        {hasRoute ? (
          <RouteSheet a={a} open={sheetOpen} />
        ) : (
          <ExploreSheet a={a} open={sheetOpen} />
        )}

        {sheetOpen ? (
          <View style={st.horizons}>
            <T s={size.xs} bold c={color.inkMuted}>Salir</T>
            {HORIZONS.map((h) => (
              <Chip key={h.v} testID={`horizonte-${h.v}`} label={h.label} active={a.horizon === h.v} onPress={() => a.setHorizon(h.v)} />
            ))}
          </View>
        ) : null}
      </View>

      {searching ? (
        <View style={[st.overlay, { paddingTop: insets.top + 8 }]}>
          <View style={[st.search, { marginHorizontal: 16 }]}>
            <Pressable testID="cerrar-busqueda" hitSlop={12} onPress={() => setSearching(false)} accessibilityLabel="Volver">
              <MaterialIcons name="arrow-back" size={24} color={color.ink} />
            </Pressable>
            <TextInput
              testID="campo-busqueda"
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Busca un lugar o una calle"
              placeholderTextColor={color.inkMuted}
              style={st.input}
              returnKeyType="search"
              onSubmitEditing={() => results[0] && choose(results[0])}
            />
          </View>
          <FlatList
            data={results}
            keyExtractor={(p) => p.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 8 }}
            ListEmptyComponent={<T c={color.inkMuted} style={{ padding: 24 }}>No encontramos ese lugar. Prueba con otra calle o toca el mapa para marcar el destino.</T>}
            renderItem={({ item }) => (
              <Pressable testID={`lugar-${item.id}`} onPress={() => choose(item)} style={({ pressed }) => [st.result, pressed && { backgroundColor: color.mist }]}>
                <View style={st.resultIcon}>
                  <MaterialIcons name={item.kind === 'calle' ? 'add-road' : item.kind === 'terminal' ? 'directions-bus' : item.kind === 'salud' ? 'local-hospital' : item.kind === 'colegio' || item.kind === 'universidad' ? 'school' : 'place'} size={20} color={color.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold lines={1}>{item.name}</T>
                  <T s={size.xs} c={color.inkMuted}>{item.detail}</T>
                </View>
              </Pressable>
            )}
          />
        </View>
      ) : null}

      {reporting ? (
        <ReportSheet
          at={lastPress.current ?? a.dest?.at ?? a.origin.at}
          onClose={() => setReporting(false)}
          onPublish={(text, at, kind) => {
            const r = a.reportAlert(text, at, kind);
            if (r) setReporting(false);
            return r;
          }}
          bottom={insets.bottom}
        />
      ) : null}
    </View>
  );
}

type A = ReturnType<typeof useAyaRuta>;

function trafficWord(share: number): { word: string; c: string } {
  if (share < 0.05) return { word: 'Fluido', c: color.traffic[0] };
  if (share < 0.15) return { word: 'Moderado', c: color.traffic[2] };
  return { word: 'Intenso', c: color.traffic[4] };
}

function ExploreSheet({ a, open }: { a: A; open: boolean }) {
  // Proporción de vías principales con X ≥ 0,85 (tráfico intenso).
  const share = useMemo(() => {
    let tot = 0;
    let hi = 0;
    a.graph.edges.forEach((e, i) => {
      if (e.cls !== 'primary' && e.cls !== 'secondary' && e.cls !== 'tertiary') return;
      tot += e.lengthM;
      if (a.states[i].vc >= 0.85) hi += e.lengthM;
    });
    return tot ? hi / tot : 0;
  }, [a.graph, a.states]);
  const tw = trafficWord(share);
  return (
    <View style={{ gap: 12 }}>
      <View style={st.row}>
        <T s={size.lg} bold style={{ flex: 1 }}>Ayacucho, {clock(a.hour)}</T>
        <T s={size.xs} c={color.inkMuted}>{a.horizon ? 'pronóstico' : 'ahora'}</T>
      </View>
      {open ? (
        <>
          <View style={st.row}>
            <View style={{ flex: 1.4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tw.c }} />
                <T s={size.md} bold>{tw.word}</T>
              </View>
              <T s={size.xs} c={color.inkMuted}>tráfico en avenidas</T>
            </View>
            <Stat value={String(a.alerts.length)} label="avisos activos" />
            <Stat value={a.rainMm >= 0.1 ? `${dec(a.rainMm)} mm` : 'Sin lluvia'} label="clima ahora" />
          </View>
          <Ramp colors={color.traffic} left="Fluido" right="Detenido" />
          <T s={size.xs} c={color.inkMuted}>Busca un lugar o toca el mapa para ver la ruta más rápida.</T>
        </>
      ) : null}
    </View>
  );
}

/** Frase única y sencilla que explica por qué conviene la ruta. */
export function routeReason(usualS: number, dynS: number, avoidedTitle: string | null): { icon: 'campaign' | 'bolt' | 'check-circle'; text: string } {
  if (avoidedTitle) return { icon: 'campaign', text: `Evitas: ${avoidedTitle}` };
  const saved = Math.round((usualS - dynS) / 60);
  if (saved >= 1) return { icon: 'bolt', text: `Ahorras ${saved} min frente al camino de siempre` };
  return { icon: 'check-circle', text: 'Es el camino más rápido ahora' };
}

function RouteSheet({ a, open }: { a: A; open: boolean }) {
  const r = a.routes!;
  const d = r.dynamic;
  const near = (x: Alert, coords: LngLat[]) => coords.some((p) => Math.abs(p[0] - x.at[0]) < 0.0006 && Math.abs(p[1] - x.at[1]) < 0.0006);
  const avoided = a.alerts.find((x) => near(x, r.usual.coords) && !near(x, d.coords)) ?? null;
  const reason = routeReason(r.usual.timeS, d.timeS, avoided?.title ?? null);
  const time = minutes(d.timeS);
  return (
    <View style={{ gap: 10 }}>
      <View style={[st.row, { alignItems: 'flex-end' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, flex: 1 }}>
          <T s={size.xl} bold style={{ lineHeight: size.xl + 2 }}>{time.replace(' min', '')}</T>
          <T s={size.md} bold style={{ marginBottom: 4 }}>{time.includes('min') ? 'min' : ''}</T>
        </View>
        <T c={color.inkMuted} style={{ marginBottom: 6 }}>Llegas {clock(a.hour + d.timeS / 3600)} · {distance(d.lengthM)}</T>
      </View>
      <View style={[st.row, { gap: 8 }]}>
        <MaterialIcons name={reason.icon} size={20} color={color.ok} />
        <T bold c={color.ok} style={{ flex: 1 }}>{reason.text}</T>
      </View>
      {open ? (
        <>
          <T s={size.xs} c={color.inkMuted} lines={1}>Hacia {a.dest!.name}</T>
          <Button testID="nueva-ruta" kind="secondary" label="Cambiar destino" icon="search" onPress={() => a.setDest(null)} />
        </>
      ) : null}
    </View>
  );
}

function ReportSheet({ at, onClose, onPublish, bottom }: {
  at: LngLat; onClose: () => void; onPublish: (t: string, at: LngLat, k?: Alert['kind']) => Alert | null; bottom: number;
}) {
  const [kind, setKind] = useState<Alert['kind'] | undefined>();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.modalWrap}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={[st.modal, { paddingBottom: bottom + 16 }]}>
        <T s={size.lg} bold>Reportar un aviso</T>
        <View style={st.wrap}>
          {ALERT_KINDS.map((k) => (
            <Chip key={k.kind} testID={`tipo-${k.kind}`} label={k.label} active={kind === k.kind} onPress={() => setKind(k.kind)} />
          ))}
        </View>
        <TextInput
          testID="texto-aviso"
          multiline
          value={text}
          onChangeText={(t) => { setText(t); setError(null); }}
          placeholder="Ej.: Pasacalle por el Jr. 28 de Julio hasta las 7 pm"
          placeholderTextColor={color.inkMuted}
          style={st.area}
        />
        <T s={size.xs} c={color.inkMuted}>Se ubicará en {dec(at[1], 5)}, {dec(at[0], 5)} (último punto tocado o tu destino).</T>
        {error ? <T s={size.xs} bold c={color.heat[3]}>{error}</T> : null}
        <Button testID="publicar-aviso" label="Publicar aviso" onPress={() => {
          const r = onPublish(text, at, kind);
          if (!r) setError('Elige el tipo de aviso o describe qué pasa (cierre, marcha, obra, pasacalle o accidente).');
        }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F2F1EE' },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  search: { height: 52, borderRadius: radius.pill, backgroundColor: color.surface, marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, ...shadow },
  logo: { width: 30, height: 30 },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  rightFabs: { alignItems: 'flex-end', paddingRight: 16, gap: 12 },
  banner: { position: 'absolute', left: 16, right: 80, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: color.ink, borderRadius: 12, padding: 10 },
  bannerInfo: { backgroundColor: color.surface, ...shadow },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 20, ...shadow, shadowOffset: { width: 0, height: -2 } },
  sheetFabs: { position: 'absolute', right: 16, top: -124, gap: 12 },
  handleArea: { alignItems: 'center', paddingVertical: 10 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: color.line },
  horizons: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: color.surface },
  input: { flex: 1, fontFamily: font.regular, fontSize: size.sm, color: color.ink, height: 48 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, minHeight: 60 },
  resultIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.mist, alignItems: 'center', justifyContent: 'center' },
  modalWrap: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: 'rgba(20,33,61,0.35)' },
  modal: { backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: 20, gap: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  area: { minHeight: 90, borderWidth: 1, borderColor: color.line, borderRadius: 12, padding: 12, fontFamily: font.regular, fontSize: size.sm, color: color.ink, textAlignVertical: 'top' },
});
