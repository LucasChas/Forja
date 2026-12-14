import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Body, Button, Display, Field, Screen } from '@/components/ui';
import { LogoMark } from '@/components/Icon';
import { EnvBadge } from '@/components/EnvBadge';
import { useTheme } from '@/providers/ThemeProvider';
import { authErrorMessage } from '@/lib/authErrors';

export default function SignIn() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) return setError('Completá email y contraseña.');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error?.code === 'email_not_confirmed') {
      // Cuenta creada pero sin confirmar: mandamos un código nuevo y vamos a ingresarlo.
      await supabase.auth.resend({ type: 'signup', email: email.trim() });
      setLoading(false);
      return router.push({ pathname: '/sign-up', params: { confirm: email.trim() } });
    }
    setLoading(false);
    if (error) setError(authErrorMessage(error));
    // Si sale bien, el layout raíz cambia solo a la app (Stack.Protected).
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ paddingTop: 48, gap: 20 }}>
        <View style={{ gap: 16 }}>
          <EnvBadge />
          <LogoMark size={64} bg={colors.ink} fg={colors.bg} />
          <Display size={48}>Forja</Display>
          <Body color={colors.muted} size={16}>Tu rutina, digitalizada. Tu progreso, a la vista.</Body>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" error={error} onSubmitEditing={submit} />
        <Button title="Entrar" onPress={submit} loading={loading} />
        <Button title="Olvidé mi contraseña" variant="ghost" size="md" onPress={() => router.push('/forgot-password')} />
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <Button title="Crear cuenta" variant="soft" onPress={() => router.push('/sign-up')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
