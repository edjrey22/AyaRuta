import React, { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAlerts, useReportAlert } from '../api/hooks';
import { AlertCard } from '../components/AlertCard';
import { Button, Chip, EmptyState } from '../components/ui';
import { colors, font, radius, space, type } from '../theme/tokens';
import { CATEGORY_LABEL, QUICK_REPORTS } from '../utils/congestion';

/** Avisos de la comunidad: reportar en texto libre (lo interpreta la IA semántica) y ver los activos. */
export function AlertsScreen() {
  const alerts = useAlerts();
  const report = useReportAlert();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  async function submit() {
    setSent(null);
    const a = await report.mutateAsync({ text: text.trim() });
    setText('');
    setSent(a.status === 'activa'
      ? `Aviso publicado: ${CATEGORY_LABEL[a.category].toLowerCase()}${a.location_text ? ` en ${a.location_text}` : ''}. Las rutas ya lo consideran.`
      : 'Aviso recibido. El centro de control lo revisará antes de publicarlo.');
  }

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.form}>
        <Text style={s.title}>Reportar un aviso</Text>
        <View style={s.chips}>
          {QUICK_REPORTS.map((q) => (
            <Chip key={q.category} testID={`quick-${q.category}`} label={CATEGORY_LABEL[q.category]}
              onPress={() => setText(q.template)} />
          ))}
        </View>
        <TextInput testID="alert-text" value={text} onChangeText={setText} multiline
          accessibilityLabel="Describe el aviso"
          placeholder="Ej.: Pasacalle por el Jr. 28 de Julio desde las 4 pm hasta las 7 pm"
          placeholderTextColor={colors.inkSoft} style={s.input} maxLength={1000} />
        <Button testID="alert-submit" label="Publicar aviso" onPress={submit}
          loading={report.isPending} disabled={text.trim().length < 10} />
        {!!sent && <Text testID="alert-feedback" style={s.ok} accessibilityLiveRegion="polite">{sent}</Text>}
        {report.error && <Text style={s.err}>{(report.error as Error).message}</Text>}
      </View>
      <FlatList
        data={alerts.data ?? []} keyExtractor={(a) => String(a.id)}
        renderItem={({ item }) => <AlertCard alert={item} />}
        refreshing={alerts.isFetching} onRefresh={() => alerts.refetch()}
        ListHeaderComponent={<Text style={s.section}>Avisos recientes</Text>}
        ListEmptyComponent={alerts.isLoading ? undefined : (
          <EmptyState title="Sin avisos por ahora" body="Cuando alguien reporte un cierre, marcha u obra aparecerá aquí." />
        )}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.mist },
  form: { backgroundColor: colors.surface, padding: space.xl, paddingTop: space.xxl * 1.5 },
  title: { fontFamily: font.bold, fontSize: type.title, color: colors.ink, marginBottom: space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: space.s },
  input: {
    minHeight: 96, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.s, padding: space.m,
    fontFamily: font.regular, fontSize: type.body, color: colors.ink, textAlignVertical: 'top', marginBottom: space.m,
  },
  ok: { fontFamily: font.bold, fontSize: type.body, color: colors.ok, marginTop: space.m, lineHeight: 22 },
  err: { fontFamily: font.regular, fontSize: type.body, color: colors.danger, marginTop: space.m },
  section: { fontFamily: font.bold, fontSize: type.body, color: colors.inkSoft, padding: space.l, paddingBottom: space.s },
});
