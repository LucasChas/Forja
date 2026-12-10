import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Body, Button, Card, Display, Field, IconButton, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import { authErrorMessage } from '@/lib/authErrors';

export default function SignUp() {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!email.trim()) return setError('Ingresá tu email.');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password, options: { data: { display_name: name.trim() || undefined } },
    });
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    // Si el proyecto exige confirmar el email, no hay sesión todavía.
    if (!data.session) setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <Screen contentStyle={{ paddingTop: 48 }}>
        <Display size={36}>Revisá tu email</Display>
        <Card>
          <Body>Te enviamos un enlace de confirmación a <Body weight="bold">{sentTo}</Body>.</Body>
          <Body color={colors.muted} size={14}>Cuando lo confirmes, volvé e iniciá sesión.</Body>
        </Card>
        <Button title="Ir a iniciar sesión" onPress={() => router.replace('/sign-in')} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
        <Display size={40}>Crear cuenta</Display>
        <Field label="Nombre" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="Mínimo 8 caracteres." />
        <Field label="Repetir contraseña" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" error={error} onSubmitEditing={submit} />
        <Button title="Crear cuenta" onPress={submit} loading={loading} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
