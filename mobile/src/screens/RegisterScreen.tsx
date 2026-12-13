import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, TextField } from '../components/ui';
import { colors, font, space, type } from '../theme/tokens';

export function RegisterScreen({ onBack }: { onBack: () => void }) {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (name.trim().length < 2) return setError('Escribe tu nombre.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Ese correo no parece válido.');
    if (password.length < 8) return setError('La contraseña necesita al menos 8 caracteres.');
    setLoading(true);
    setError(undefined);
    try {
      await signUp(name, email, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Crea tu cuenta</Text>
      <Text style={s.body}>Guarda tus destinos frecuentes y reporta cierres para otros conductores.</Text>
      <TextField testID="reg-name" label="Nombre" value={name} onChangeText={setName} autoComplete="name" />
      <TextField testID="reg-email" label="Correo" value={email} onChangeText={setEmail}
        autoCapitalize="none" keyboardType="email-address" />
      <TextField testID="reg-password" label="Contraseña" value={password} onChangeText={setPassword}
        secureTextEntry error={error} />
      <Button testID="reg-submit" label="Crear cuenta" onPress={submit} loading={loading} />
      <Button label="Ya tengo cuenta" variant="ghost" onPress={onBack} style={{ marginTop: space.m }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, backgroundColor: colors.mist, padding: space.xl, justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: type.title, color: colors.ink },
  body: { fontFamily: font.regular, fontSize: type.body, color: colors.inkSoft, marginVertical: space.l, lineHeight: 23 },
});
