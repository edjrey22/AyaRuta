import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Alert } from '../api/types';
import { colors, font, space, type } from '../theme/tokens';
import { CATEGORY_LABEL, severityLabel } from '../utils/congestion';

export function AlertCard({ alert }: { alert: Alert }) {
  const pending = alert.status === 'pendiente';
  return (
    <View testID={`alert-${alert.id}`} style={s.card}>
      <View style={[s.bar, { backgroundColor: alert.severity >= 1 ? colors.heat4 : colors.heat2 }]} />
      <View style={s.body}>
        <Text style={s.title}>{CATEGORY_LABEL[alert.category]}{alert.location_text ? ` en ${alert.location_text}` : ''}</Text>
        <Text style={s.text} numberOfLines={2}>{alert.raw_text}</Text>
        <Text style={[s.meta, pending && s.pending]}>
          {pending ? 'En revisión por el centro de control' : severityLabel(alert.severity)}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: colors.surface, marginBottom: 1 },
  bar: { width: 5 },
  body: { flex: 1, paddingVertical: space.m, paddingHorizontal: space.l },
  title: { fontFamily: font.bold, fontSize: type.body, color: colors.ink },
  text: { fontFamily: font.regular, fontSize: type.body - 1, color: colors.inkSoft, marginVertical: space.xs, lineHeight: 21 },
  meta: { fontFamily: font.bold, fontSize: type.caption, color: colors.danger },
  pending: { color: colors.warn },
});
