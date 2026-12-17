import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { font, radius, space, type } from '../../theme/tokens';
import { formatDistance } from '../../utils/format';
import { type Maneuver, type ManeuverKind, maneuverText, thenText } from '../domain/maneuvers';
import type { MapPalette } from '../domain/theme';

const ARROW: Record<ManeuverKind, string> = {
  right: '↱', left: '↰', 'slight-right': '↗', 'slight-left': '↖', arrive: '◉',
};

/** Próxima maniobra: distancia grande, giro y calle. Es lo primero que lee el conductor. */
export function ManeuverCard({ next, toNext, then, palette, swapMs }: {
  next: Maneuver; toNext: number; then: Maneuver | null; palette: MapPalette; swapMs: number;
}) {
  const enter = useRef(new Animated.Value(1)).current;
  const key = `${next.kind}-${Math.round(next.at)}`;
  useEffect(() => {
    if (swapMs <= 0) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: swapMs, useNativeDriver: true }).start();
  }, [key, swapMs, enter]);

  const label = `${maneuverText(next)}${next.kind === 'arrive' ? '' : ` hacia ${next.street}`}, en ${formatDistance(toNext)}`;
  return (
    <View>
      <Animated.View
        testID="maneuver-card" accessible accessibilityRole="header" accessibilityLabel={label}
        accessibilityLiveRegion="polite"
        style={[s.card, { backgroundColor: palette.accent, opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}>
        <Text style={s.arrow}>{ARROW[next.kind]}</Text>
        <View style={s.body}>
          <Text testID="maneuver-distance" style={s.dist}>{formatDistance(toNext)}</Text>
          <Text testID="maneuver-text" style={s.text} numberOfLines={2}>
            {maneuverText(next)}{next.kind === 'arrive' ? '' : ` hacia ${next.street}`}
          </Text>
        </View>
      </Animated.View>
      {then && (
        <View testID="maneuver-then" style={[s.then, { backgroundColor: palette.accent }]}>
          <Text style={s.thenText}>{thenText(then)}</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', borderRadius: radius.m + 6, padding: space.l,
    shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  arrow: { fontSize: 44, color: '#FFFFFF', width: 56, textAlign: 'center', marginRight: space.m },
  body: { flex: 1 },
  dist: { fontFamily: font.bold, fontSize: type.title + 5, color: '#FFFFFF' },
  text: { fontFamily: font.regular, fontSize: type.lead - 2, color: '#FFFFFF', marginTop: 2 },
  then: {
    alignSelf: 'flex-start', marginLeft: space.l, paddingHorizontal: space.m, paddingVertical: space.xs + 2,
    borderBottomLeftRadius: radius.m, borderBottomRightRadius: radius.m, opacity: 0.92,
  },
  thenText: { fontFamily: font.bold, fontSize: type.caption + 1, color: '#FFFFFF' },
});
