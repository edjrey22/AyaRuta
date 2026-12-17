import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { AnimatedLogo } from '../components/AnimatedLogo';
import { Button, TextField } from '../components/ui';
import { colors, font, space, type } from '../theme/tokens';

export function LoginScreen({ onRegister }: { onRegister: () => void }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.includes('@') || password.length < 8) {
      setError('Escribe tu correo y una contraseña de al menos 8 caracteres.');
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      await signIn(email, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
      <View style={s.brand}>
        <AnimatedLogo width={220} />
        <Text style={s.tag}>Llega antes por Huamanga, esquivando el tráfico del centro.</Text>
      </View>
      <TextField testID="login-email" label="Correo" value={email} onChangeText={setEmail}
        autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <TextField testID="login-password" label="Contraseña" value={password} onChangeText={setPassword}
        secureTextEntry autoComplete="password" error={error} />
      <Button testID="login-submit" label="Iniciar sesión" onPress={submit} loading={loading} />
      <Button testID="go-register" label="Crear una cuenta" variant="ghost" onPress={onRegister} style={s.second} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.mist, padding: space.xl, justifyContent: 'center' },
  brand: { marginBottom: space.xxl },
  tag: { fontFamily: font.regular, fontSize: type.lead, color: colors.ink, marginTop: space.s, lineHeight: 27 },
  second: { marginTop: space.m },
});
