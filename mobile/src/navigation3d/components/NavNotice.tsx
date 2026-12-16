import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { font, radius, space, touch, type } from '../../theme/tokens';
import type { Notice } from '../domain/navState';
import type { MapPalette } from '../domain/theme';

/** Un único aviso contextual (spec 007, regla 3). */
export function NavNotice({ notice, palette, onReroute, rerouting }: {
  notice: Notice; palette: MapPalette; onReroute: () => void; rerouting: boolean;
}) {
  return (
    <View testID={`notice-${notice.kind}`} accessibilityLiveRegion="assertive"
      style={[s.box, { backgroundColor: palette.card }]}>
      <Text style={[s.text, { color: palette.warn }]}>{notice.text}</Text>
      {notice.kind === 'off-route' && (
        <Pressable testID="reroute" accessibilityRole="button" accessibilityLabel="Recalcular la ruta"
          disabled={rerouting} onPress={onReroute} style={[s.btn, { backgroundColor: palette.accent }]}>
          <Text style={s.btnText}>{rerouting ? 'Calculando…' : 'Recalcular'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: radius.m,
    paddingHorizontal: space.m, paddingVertical: space.s, marginBottom: space.s,
    shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  text: { fontFamily: font.bold, fontSize: type.body - 1 },
  btn: { marginLeft: space.m, minHeight: touch - 8, borderRadius: 20, paddingHorizontal: space.l, justifyContent: 'center' },
  btnText: { fontFamily: font.bold, fontSize: type.body - 1, color: '#FFFFFF' },
});
