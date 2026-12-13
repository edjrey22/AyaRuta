import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, radius, shadow, size, touch } from '../theme/tokens';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

export function T({ children, s = size.sm, bold, c = color.ink, style, lines }: {
  children: ReactNode; s?: number; bold?: boolean; c?: string; style?: object; lines?: number;
}) {
  return (
    <Text numberOfLines={lines} style={[{ fontFamily: bold ? font.bold : font.regular, fontSize: s, color: c, lineHeight: Math.round(s * 1.3) }, style]}>
      {children}
    </Text>
  );
}

export function Chip({ label, icon, active, onPress, testID }: {
  label: string; icon?: IconName; active?: boolean; onPress: () => void; testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!active }}
      style={({ pressed }) => [st.chip, active && st.chipOn, pressed && { opacity: 0.85 }]}
    >
      {icon ? <MaterialIcons name={icon} size={18} color={active ? color.surface : color.ink} /> : null}
      <T s={14} bold c={active ? color.surface : color.ink}>{label}</T>
    </Pressable>
  );
}

export function Fab({ icon, label, onPress, testID, children, style }: {
  icon?: IconName; label: string; onPress: () => void; testID?: string; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityRole="button"
      style={({ pressed }) => [st.fab, pressed && { backgroundColor: color.mist }, style]}>
      {children ?? <MaterialIcons name={icon!} size={24} color={color.ink} />}
    </Pressable>
  );
}

export function Button({ label, kind = 'primary', onPress, icon, testID, flex }: {
  label: string; kind?: 'primary' | 'secondary'; onPress: () => void; icon?: IconName; testID?: string; flex?: boolean;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [st.btn, primary ? st.btnP : st.btnS, flex && { flex: 1 }, pressed && { opacity: 0.88 }]}>
      {icon ? <MaterialIcons name={icon} size={20} color={primary ? color.surface : color.route} /> : null}
      <T bold c={primary ? color.surface : color.route}>{label}</T>
    </Pressable>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T s={size.md} bold>{value}</T>
      <T s={size.xs} c={color.inkMuted}>{label}</T>
    </View>
  );
}

/** Rampa de color con extremos rotulados (la identidad nunca depende solo del color). */
export function Ramp({ colors, left, right }: { colors: string[]; left: string; right: string }) {
  return (
    <View style={st.ramp}>
      <T s={size.xs} c={color.inkMuted}>{left}</T>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {colors.map((c) => <View key={c} style={{ width: 22, height: 8, borderRadius: 4, backgroundColor: c }} />)}
      </View>
      <T s={size.xs} c={color.inkMuted}>{right}</T>
    </View>
  );
}

const st = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: color.surface, ...shadow, shadowOpacity: 0.12, elevation: 3 },
  chipOn: { backgroundColor: color.ink },
  fab: { width: touch, height: touch, borderRadius: touch / 2, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  btn: { height: touch, borderRadius: radius.pill, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnP: { backgroundColor: color.route },
  btnS: { backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.route },
  ramp: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
