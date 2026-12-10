import { useState } from 'react';
import { Alert } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getProfile, updateProfile } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme, type ThemePreference } from '@/providers/ThemeProvider';
import { Body, Button, Card, Display, Field, Label, PillTabs, Screen } from '@/components/ui';
import { authErrorMessage } from '@/lib/authErrors';

export default function Profile() {
  const { session } = useAuth();
  const { colors, preference, setPreference } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['profile'], queryFn: getProfile });
  const [editedName, setName] = useState<string | null>(null);
  const name = editedName ?? q.data?.display_name ?? '';
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);


  async function saveName() {
    setSaving(true);
    try { await updateProfile({ display_name: name.trim() || null }); await qc.invalidateQueries({ queryKey: ['profile'] }); }
    catch (e) { Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e)); }
    setSaving(false);
  }

  async function changePassword() {
    setPwError(null);
    if (newPassword.length < 8) return setPwError('Mínimo 8 caracteres.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return setPwError(authErrorMessage(error));
    setNewPassword('');
    Alert.alert('Listo', 'Tu contraseña se actualizó.');
  }

  function theme(p: ThemePreference) {
    setPreference(p);
    updateProfile({ theme_preference: p }).catch(() => {});
  }

  return (
    <Screen>
      <Display size={40}>Perfil</Display>
      <Body color={colors.muted}>{session?.user.email}</Body>

      <Card>
        <Field label="Nombre" value={name} onChangeText={setName} autoComplete="name" />
        <Button title="Guardar nombre" variant="ink" size="md" onPress={saveName} loading={saving} />
      </Card>

      <Card>
        <Label>Apariencia</Label>
        <PillTabs<ThemePreference>
          items={[{ key: 'system', label: 'Como el teléfono' }, { key: 'light', label: 'Claro' }, { key: 'dark', label: 'Oscuro' }]}
          value={preference} onChange={theme} />
      </Card>

      <Card>
        <Field label="Contraseña nueva" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoComplete="new-password" error={pwError} />
        <Button title="Cambiar contraseña" variant="soft" size="md" onPress={changePassword} />
      </Card>

      <Button title="Cerrar sesión" variant="danger" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
