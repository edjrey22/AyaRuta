import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, font, space, type } from '../theme/tokens';

const STEPS = [colors.heat0, colors.heat1, colors.heat2, colors.heat3, colors.heat4];

export function CongestionLegend() {
  return (
    <View style={s.wrap} accessibilityLabel="Escala de congestión, de fluido a saturación crítica">
      <Text style={s.end}>Fluido</Text>
      <View style={s.ramp}>{STEPS.map((c) => <View key={c} style={[s.step, { backgroundColor: c }]} />)}</View>
      <Text style={s.end}>Crítico</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: space.m, paddingVertical: space.s },
  ramp: { flexDirection: 'row', marginHorizontal: space.s },
  step: { width: 18, height: 10 },
  end: { fontFamily: font.regular, fontSize: type.caption, color: colors.ink },
});
