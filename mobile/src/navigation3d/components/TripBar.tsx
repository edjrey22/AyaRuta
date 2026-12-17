import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { font, radius, space, touch, type } from '../../theme/tokens';
import { clockAfter, formatDistance } from '../../utils/format';
import type { MapPalette } from '../domain/theme';

/** Barra del viaje: minutos, hora de llegada y distancia. Nada más. */
export function TripBar({ remainingS, remainingM, now, palette, actionLabel, onAction, actionTestID }: {
  remainingS: number; remainingM: number; now: Date; palette: MapPalette;
  actionLabel: string; onAction: () => void; actionTestID: string;
}) {
  const min = Math.max(1, Math.round(remainingS / 60));
  const clock = clockAfter(remainingS, now);
  return (
    <View testID="trip-bar" style={[s.bar, { backgroundColor: palette.card }]}>
      <View style={s.info} accessible accessibilityLabel={`${min} minutos, llegas a las ${clock}, ${formatDistance(remainingM)}`}>
        <Text testID="trip-minutes" style={[s.min, { color: palette.ink }]}>{min} min</Text>
        <Text testID="trip-meta" style={[s.meta, { color: palette.inkSoft }]}>Llegas {clock}, {formatDistance(remainingM)}</Text>
      </View>
      <Pressable testID={actionTestID} accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction}
        style={({ pressed }) => [s.btn, { borderColor: palette.inkSoft }, pressed && { opacity: 0.7 }]}>
        <Text style={[s.btnText, { color: palette.ink }]}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', borderRadius: radius.m + 6, padding: space.l,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  min: { fontFamily: font.bold, fontSize: type.title + 3, marginRight: space.s },
  meta: { fontFamily: font.regular, fontSize: type.body },
  btn: { minHeight: touch, minWidth: 88, borderRadius: touch / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.l },
  btnText: { fontFamily: font.bold, fontSize: type.body + 1 },
});
