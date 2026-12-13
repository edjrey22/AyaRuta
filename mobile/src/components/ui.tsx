import React from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { colors, font, radius, space, touch, type } from '../theme/tokens';

export function Button({ label, onPress, variant = 'primary', loading, disabled, testID, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost'; loading?: boolean;
  disabled?: boolean; testID?: string; style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [s.btn, primary ? s.btnPrimary : s.btnGhost,
        (disabled || loading) && s.btnDisabled, pressed && s.btnPressed, style]}
    >
      {loading ? <ActivityIndicator color={primary ? colors.surface : colors.route} />
        : <Text style={[s.btnText, !primary && s.btnTextGhost]}>{label}</Text>}
    </Pressable>
  );
}

export function TextField({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label} placeholderTextColor={colors.inkSoft}
        style={[s.input, !!error && s.inputError]} {...props}
      />
      {!!error && <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text>}
    </View>
  );
}

export function Chip({ label, selected, onPress, testID }: {
  label: string; selected?: boolean; onPress: () => void; testID?: string;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[s.chip, selected && s.chipOn]}>
      <Text style={[s.chipText, selected && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyBody}>{body}</Text>
      {action}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: touch, borderRadius: radius.m, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  btnPrimary: { backgroundColor: colors.route },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.route },
  btnDisabled: { opacity: 0.5 },
  btnPressed: { transform: [{ scale: 0.98 }] },
  btnText: { color: colors.surface, fontFamily: font.bold, fontSize: type.body },
  btnTextGhost: { color: colors.route },
  field: { marginBottom: space.l },
  label: { fontFamily: font.bold, fontSize: type.caption, color: colors.inkSoft, marginBottom: space.xs },
  input: {
    minHeight: touch, borderRadius: radius.s, borderWidth: 1.5, borderColor: colors.line,
    backgroundColor: colors.surface, paddingHorizontal: space.m, fontFamily: font.regular,
    fontSize: type.body, color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontFamily: font.regular, fontSize: type.caption, marginTop: space.xs },
  chip: {
    minHeight: 40, paddingHorizontal: space.l, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line,
    justifyContent: 'center', marginRight: space.s, marginBottom: space.s, backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: font.regular, fontSize: type.body - 1, color: colors.ink },
  chipTextOn: { color: colors.surface },
  empty: { padding: space.xxl, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: font.bold, fontSize: type.lead, color: colors.ink, marginBottom: space.s },
  emptyBody: { fontFamily: font.regular, fontSize: type.body, color: colors.inkSoft, marginBottom: space.l, lineHeight: 23 },
});
