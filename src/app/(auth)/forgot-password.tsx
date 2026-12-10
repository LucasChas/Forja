import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Body, Button, Display, Field, IconButton, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import { authErrorMessage } from '@/lib/authErrors';

/**
 * Recuperación con código de 6 dígitos (OTP) en lugar de enlace: funciona igual en Expo Go,
 * sin configurar enlaces profundos. Requiere que la plantilla "Reset password" de Supabase
 * incluya {{ .Token }} (ver README).
 */
export default function ForgotPassword() {
  const { colors } = useTheme();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    setError(null);
    if (!email.trim()) return setError('Ingresá tu email.');
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    setStep('code');
  }

  async function reset() {
    setError(null);
    if (code.trim().length < 6) return setError('Ingresá el código que te llegó por email.');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    setLoading(true);
    const { error: otpError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (otpError) { setLoading(false); return setError(authErrorMessage(otpError)); }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    // verifyOtp ya inició sesión: el layout raíz lleva a la app.
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => (step === 'code' ? setStep('email') : router.back())} />
        <Display size={40}>Recuperar contraseña</Display>
        {step === 'email' ? (
          <>
            <Body color={colors.muted}>Te enviamos un código de 6 dígitos para crear una contraseña nueva.</Body>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" error={error} onSubmitEditing={sendCode} />
            <Button title="Enviar código" onPress={sendCode} loading={loading} />
          </>
        ) : (
          <>
            <Body color={colors.muted}>Revisá <Body weight="bold">{email}</Body> e ingresá el código.</Body>
            <Field label="Código" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} />
            <Field label="Contraseña nueva" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" error={error} onSubmitEditing={reset} />
            <Button title="Cambiar contraseña" onPress={reset} loading={loading} />
            <Button title="Reenviar código" variant="ghost" size="md" onPress={sendCode} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
