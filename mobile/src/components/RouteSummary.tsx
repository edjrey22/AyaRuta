import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Route } from '../api/types';
import { colors, font, space, type } from '../theme/tokens';
import { clockAfter, formatDistance, formatDuration, savingText } from '../utils/format';

/** Hoja inferior con la ETA: el número grande es lo único que el conductor necesita leer. */
export function RouteSummary({ route, now }: { route: Route; now?: Date }) {
  const c = route.comparison;
  const minutes = Math.max(1, Math.round(route.eta_s / 60));
  return (
    <View testID="route-summary" accessible accessibilityLabel={`Llegas en ${minutes} minutos`}>
      <View style={s.row}>
        <Text style={s.eta}>{minutes}</Text>
        <Text style={s.unit}>min</Text>
        <View style={s.spacer} />
        <View style={s.right}>
          <Text style={s.meta}>Llegas {clockAfter(route.eta_s, now)}</Text>
          <Text style={s.meta}>{formatDistance(route.distance_m)}</Text>
        </View>
      </View>
      {c && (
        <Text testID="route-saving" style={[s.saving, c.saving_pct <= 0 && s.neutral]}>
          {savingText(c.static_eta_s, c.dynamic_eta_s)}
        </Text>
      )}
      <View style={s.facts}>
        <Fact label="Demora por tráfico" value={formatDuration(route.delay_s)} />
        <Fact label="Tramos saturados" value={`${Math.round(route.saturated_pct)} %`} />
        <Fact label="Avisos evitados" value={String(route.alerts_avoided)} />
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.fact}>
      <Text style={s.factValue}>{value}</Text>
      <Text style={s.factLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  eta: { fontFamily: font.bold, fontSize: type.display * 1.6, color: colors.ink, lineHeight: type.display * 1.7 },
  unit: { fontFamily: font.bold, fontSize: type.lead, color: colors.ink, marginLeft: space.xs, marginBottom: space.m },
  spacer: { flex: 1 },
  right: { alignItems: 'flex-end', marginBottom: space.m },
  meta: { fontFamily: font.regular, fontSize: type.body, color: colors.inkSoft },
  saving: { fontFamily: font.bold, fontSize: type.body, color: colors.ok, marginBottom: space.l },
  neutral: { color: colors.inkSoft },
  facts: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.m },
  fact: { flex: 1 },
  factValue: { fontFamily: font.bold, fontSize: type.lead, color: colors.ink },
  factLabel: { fontFamily: font.regular, fontSize: type.caption, color: colors.inkSoft },
});
