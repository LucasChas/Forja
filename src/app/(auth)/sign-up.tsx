import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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
  // Si viene desde "Iniciar sesión" con una cuenta sin confirmar, arranca en el paso del código.
  const params = useLocalSearchParams<{ confirm?: string }>();
  const [sentTo, setSentTo] = useState<string | null>(params.confirm ?? null);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<string | null>(params.confirm ? 'Tu cuenta todavía no está confirmada: te enviamos un código nuevo.' : null);
  const [exists, setExists] = useState(false);

  async function verify() {
    setError(null);
    if (code.trim().length < 6) return setError('Ingresá el código que te llegó por email.');
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email: sentTo!, token: code.trim(), type: 'email' });
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    // Con la sesión iniciada, el layout raíz lleva a la app.
  }

  async function resend() {
    setError(null);
    setInfo(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: sentTo! });
    if (error) return setError(authErrorMessage(error));
    setInfo('Te enviamos un código nuevo.');
  }

  async function submit() {
    setError(null);
    setExists(false);
    if (!email.trim()) return setError('Ingresá tu email.');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password, options: { data: { display_name: name.trim() || undefined } },
    });
    setLoading(false);
    if (error) {
      if (error.code === 'user_already_exists') setExists(true);
      return setError(authErrorMessage(error));
    }
    // Con confirmación por email activa, Supabase no devuelve error si el email ya está
    // registrado y confirmado (para no revelar cuentas): manda un usuario sin identidades.
    if (data.user && data.user.identities?.length === 0) {
      setExists(true);
      return setError('Ya existe una cuenta con este email. Iniciá sesión o recuperá tu contraseña.');
    }
    if (data.session) return; // sin confirmación: ya entró
    // Si la cuenta existía sin confirmar, Supabase reenvía el código a ese usuario.
    const created = data.user?.created_at ? Date.parse(data.user.created_at) : Date.now();
    if (Date.now() - created > 60_000) setInfo('Este email ya estaba registrado pero sin confirmar: te reenviamos el código.');
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Screen contentStyle={{ paddingTop: 48 }}>
          <Display size={36}>Activá tu cuenta</Display>
          <Card>
            <Body>Te enviamos un código de 6 dígitos a <Body weight="bold">{sentTo}</Body>.</Body>
            <Body color={colors.muted} size={14}>Si no lo ves, revisá la carpeta de spam.</Body>
          </Card>
          <Field label="Código" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code"
            textContentType="oneTimeCode" maxLength={10} error={error} hint={info ?? undefined} onSubmitEditing={verify} />
          <Button title="Confirmar cuenta" onPress={verify} loading={loading} />
          <Button title="Reenviar código" variant="ghost" size="md" onPress={resend} />
          <Button title="Ya confirmé desde el mail: iniciar sesión" variant="soft" size="md" onPress={() => router.replace('/sign-in')} />
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
        <Display size={40}>Crear cuenta</Display>
        <Field label="Nombre" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field label="Email" value={email} onChangeText={(t) => { setEmail(t); setExists(false); }} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="Mínimo 8 caracteres." />
        <Field label="Repetir contraseña" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" error={error} onSubmitEditing={submit} />
        <Button title="Crear cuenta" onPress={submit} loading={loading} />
        {exists && (
          <>
            <Button title="Iniciar sesión" variant="soft" size="md" onPress={() => router.replace('/sign-in')} />
            <Button title="Olvidé mi contraseña" variant="ghost" size="md" onPress={() => router.replace('/forgot-password')} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
