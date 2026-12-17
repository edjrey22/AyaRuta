import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, space, touch, type } from '../theme/tokens';
import { useReduceMotion } from '../utils/useReduceMotion';
import { DRIVE_IN_FROM, vehicleDuration } from './motion';
import { VehicleIcon } from './VehicleIcon';
import { type VehicleId, VEHICLES } from './vehicles';

/** «¿En qué vas?»: elige el vehículo; el elegido entra rodando y queda resaltado. */
export function VehicleSelector({ value, onChange }: { value: VehicleId; onChange: (v: VehicleId) => void }) {
  return (
    <View>
      <Text style={s.label}>¿En qué vas?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}
        accessibilityRole="radiogroup" accessibilityLabel="Tipo de vehículo">
        {VEHICLES.map((v) => (
          <VehicleChip key={v.id} id={v.id} label={v.label} selected={v.id === value} onPress={() => onChange(v.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

function VehicleChip({ id, label, selected, onPress }: {
  id: VehicleId; label: string; selected: boolean; onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  const k = useRef(new Animated.Value(1)).current;
  const first = useRef(true);

  useEffect(() => {
    // Al montar no se anima: solo cuando la persona elige.
    if (first.current) { first.current = false; return; }
    if (!selected) return;
    const ms = vehicleDuration('driveIn', reduce);
    if (ms === 0) return;
    x.setValue(DRIVE_IN_FROM.x); k.setValue(DRIVE_IN_FROM.scale);
    Animated.parallel([
      Animated.timing(x, { toValue: 0, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(k, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start();
  }, [selected, reduce, x, k]);

  return (
    <Pressable testID={`vehicle-${id}`} onPress={onPress} accessibilityRole="radio" accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && s.pressed]}>
      <Animated.View style={{ transform: [{ translateX: x }, { scale: k }] }}>
        <VehicleIcon id={id} width={40} />
      </Animated.View>
      <Text style={[s.chipText, selected && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: font.bold, fontSize: type.body, color: colors.inkSoft, marginBottom: space.s },
  row: { paddingRight: space.l },
  chip: {
    minWidth: 76, minHeight: touch + 24, paddingHorizontal: space.s, paddingVertical: space.s, marginRight: space.s,
    borderRadius: radius.m, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  chipOn: { borderColor: colors.ink, borderWidth: 2, backgroundColor: colors.mist },
  pressed: { opacity: 0.85 },
  chipText: { fontFamily: font.regular, fontSize: type.caption, color: colors.inkSoft, marginTop: 2 },
  chipTextOn: { fontFamily: font.bold, color: colors.ink },
});
