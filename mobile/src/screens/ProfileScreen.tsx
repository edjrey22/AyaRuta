import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useStats } from '../api/hooks';
import { useApi, useAuth } from '../auth/AuthContext';
import { Button } from '../components/ui';
import { colors, font, space, type } from '../theme/tokens';
import { formatDuration } from '../utils/format';

export function ProfileScreen() {
  const { signOut } = useAuth();
  const api = useApi();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me() });
  const stats = useStats();
  const st = stats.data;
  return (
    <ScrollView style={s.wrap} contentContainerStyle={s.content}>
      <Text style={s.name}>{me.data?.full_name ?? ' '}</Text>
      <Text style={s.mail}>{me.data?.email}</Text>
      <Text style={s.section}>Cómo te mueves con AyaRuta</Text>
      <View style={s.grid}>
        <Stat value={st ? String(st.trips) : '–'} label="rutas calculadas" />
        <Stat value={st ? formatDuration(st.mean_eta_s) : '–'} label="duración media" />
        <Stat value={st ? st.mean_tti.toFixed(2).replace('.', ',') : '–'} label="índice de tiempo de viaje (1 = sin tráfico)" />
        <Stat value={st ? `${Math.round(st.mean_saturated_pct)} %` : '–'} label="del recorrido por calles saturadas" />
      </View>
      <Button testID="logout" label="Cerrar sesión" variant="ghost" onPress={signOut} style={{ marginTop: space.xxl }} />
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.mist },
  content: { padding: space.xl, paddingTop: space.xxl * 1.5 },
  name: { fontFamily: font.bold, fontSize: type.title, color: colors.ink },
  mail: { fontFamily: font.regular, fontSize: type.body, color: colors.inkSoft, marginBottom: space.xl },
  section: { fontFamily: font.bold, fontSize: type.body, color: colors.inkSoft, marginBottom: space.m },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.s },
  stat: { width: '50%', padding: space.s, marginBottom: space.l },
  statValue: { fontFamily: font.bold, fontSize: type.title, color: colors.route },
  statLabel: { fontFamily: font.regular, fontSize: type.caption, color: colors.ink, lineHeight: 18 },
});
