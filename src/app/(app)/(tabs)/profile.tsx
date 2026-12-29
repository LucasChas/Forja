import { useCallback, useState, type ReactNode } from 'react';
import { Alert, LayoutAnimation, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { EnvBadge } from '@/components/EnvBadge';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { deleteAccount } from '@/lib/social';
import { PRIVACY_URL } from '@/lib/env';
import { WATCHES, useWatchSettings } from '@/lib/watch';
import { AI_CONSENT_TEXT, ensureAiConsent, setAiConsent, useAiConsent } from '@/lib/aiConsent';
import * as Haptics from 'expo-haptics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getProfile, getProfileStats, updateProfile } from '@/lib/api';
import { setUnit, useUnit, type Unit } from '@/lib/units';
import { supabase } from '@/lib/supabase';
import { authErrorMessage } from '@/lib/authErrors';
import { fonts, palettes, radius, space, type Colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme, type ThemePreference } from '@/providers/ThemeProvider';
import { Icon, LogoMark, type IconName } from '@/components/Icon';
import { Body, Button, Display, Field, Label, PressableScale, Screen } from '@/components/ui';

type OpenPanel = 'name' | 'email' | 'password' | 'unit' | 'delete' | null;

function animate() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

function initials(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email[0] ?? '?').toUpperCase();
}

function memberSince(iso?: string) {
  if (!iso) return null;
  const s = new Date(iso).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return `En FORJA desde ${s}`;
}

/** 0 a 4 según largo y variedad de caracteres. */
function passwordScore(p: string) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  else if (/\d|[^A-Za-z0-9]/.test(p) && s > 0) s += 0.5;
  return Math.min(4, Math.floor(s));
}

export default function Profile() {
  const { session } = useAuth();
  const { colors, preference, setPreference } = useTheme();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['profile'], queryFn: getProfile });
  const stats = useQuery({ queryKey: ['profile-stats'], queryFn: getProfileStats });

  // Al volver a la pestaña, los contadores se actualizan (por ejemplo, después de entrenar).
  const refetchStats = stats.refetch;
  useFocusEffect(useCallback(() => { refetchStats(); }, [refetchStats]));

  const email = session?.user.email ?? '';
  const savedName = profile.data?.display_name ?? '';
  const [open, setOpen] = useState<OpenPanel>(null);
  const unit = useUnit();

  function changeUnit(u: Unit) {
    if (u === unit) return;
    Haptics.selectionAsync().catch(() => {});
    setUnit(u);
    updateProfile({ weight_unit: u }).then(() => qc.invalidateQueries({ queryKey: ['profile'] })).catch(() => {});
  }

  function toggle(p: OpenPanel) {
    animate();
    Haptics.selectionAsync().catch(() => {});
    setOpen((cur) => (cur === p ? null : p));
  }

  function theme(p: ThemePreference) {
    if (p === preference) return;
    Haptics.selectionAsync().catch(() => {});
    setPreference(p);
    updateProfile({ theme_preference: p }).catch(() => {});
  }

  function signOut() {
    Alert.alert('Cerrar sesión', '¿Querés salir de tu cuenta en este teléfono?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => { supabase.auth.signOut(); } },
    ]);
  }

  const statItems = [
    { label: 'Sesiones', value: stats.data?.workouts },
    { label: 'Rutinas', value: stats.data?.routines },
    { label: 'Ejercicios', value: stats.data?.exercises },
  ];

  return (
    <Screen inTabs>
      <Display size={40}>Perfil</Display>

      {/* Cabecera ---------------------------------------------------------------- */}
      <View style={{ backgroundColor: colors.block, borderRadius: radius.xl, padding: space.xl - 4, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}
            accessibilityElementsHidden importantForAccessibility="no">
            <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.onAccent, letterSpacing: 1 }}>{initials(savedName, email)}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Display size={26} numberOfLines={1}>{savedName || 'Atleta'}</Display>
            <Body size={14} color={colors.muted} numberOfLines={1}>{email}</Body>
            {memberSince(session?.user.created_at) ? (
              <Body size={13} color={colors.muted}>{memberSince(session?.user.created_at)}</Body>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {statItems.map((s) => (
            <View key={s.label} style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center', gap: 2 }}
              accessible accessibilityLabel={`${s.label}: ${s.value ?? 'cargando'}`}>
              <Display size={26} color={colors.data}>{s.value ?? '–'}</Display>
              <Body size={12} weight="medium" color={colors.muted} numberOfLines={1}>{s.label}</Body>
            </View>
          ))}
        </View>
      </View>

      {/* Cuenta ------------------------------------------------------------------ */}
      <Section title="Cuenta">
        <Row icon="user" title="Nombre" value={savedName || 'Agregá tu nombre'} action={open === 'name' ? 'Cerrar' : 'Editar'}
          expanded={open === 'name'} onPress={() => toggle('name')} />
        {open === 'name' ? (
          <NameEditor key={savedName} initial={savedName} onDone={async () => {
            await qc.invalidateQueries({ queryKey: ['profile'] });
            animate(); setOpen(null);
          }} onCancel={() => toggle('name')} />
        ) : null}
        <Divider />
        <Row icon="mail" title="Email" value={session?.user.new_email ? `${email} → ${session.user.new_email}` : email}
          badge={session?.user.new_email ? 'Cambio pendiente' : session?.user.email_confirmed_at ? 'Verificado' : undefined}
          action={open === 'email' ? 'Cerrar' : 'Cambiar'} expanded={open === 'email'} onPress={() => toggle('email')} />
        {open === 'email' ? (
          <EmailEditor email={email} pending={session?.user.new_email ?? null} onCancel={() => toggle('email')} />
        ) : null}
        <Divider />
        <Row icon="lock" title="Contraseña" value="••••••••" action={open === 'password' ? 'Cerrar' : 'Cambiar'}
          expanded={open === 'password'} onPress={() => toggle('password')} />
        {open === 'password' ? (
          <PasswordEditor email={email} onDone={() => { animate(); setOpen(null); }} onCancel={() => toggle('password')} />
        ) : null}
      </Section>

      {/* Apariencia -------------------------------------------------------------- */}
      <Section title="Apariencia" padded>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <ThemeTile label="Automático" icon="phone" mode="system" selected={preference === 'system'} onPress={() => theme('system')} />
          <ThemeTile label="Claro" icon="sun" mode="light" selected={preference === 'light'} onPress={() => theme('light')} />
          <ThemeTile label="Oscuro" icon="moon" mode="dark" selected={preference === 'dark'} onPress={() => theme('dark')} />
        </View>
        <Body size={13} color={colors.muted}>
          {preference === 'system' ? 'Sigue el modo claro u oscuro de tu teléfono.' : preference === 'light' ? 'Siempre en modo claro.' : 'Siempre en modo oscuro.'}
        </Body>
      </Section>

      {/* Unidades -------------------------------------------------------------------- */}
      <Section title="Unidad de peso" padded>
        <View style={{ flexDirection: 'row', gap: space.sm }} accessibilityRole="radiogroup">
          {(['kg', 'lb'] as const).map((u) => {
            const on = unit === u;
            return (
              <PressableScale key={u} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={u === 'kg' ? 'Kilos' : 'Libras'}
                onPress={() => changeUnit(u)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: radius.lg, backgroundColor: on ? colors.ink : colors.bg }}>
                <Body weight="bold" size={17} color={on ? colors.bg : colors.ink}>{u === 'kg' ? 'Kilos (kg)' : 'Libras (lb)'}</Body>
              </PressableScale>
            );
          })}
        </View>
        <Body size={13} color={colors.muted}>
          Cambia cómo ves y anotás los pesos, la barra y los discos. Lo que ya registraste se convierte solo.
        </Body>
      </Section>

      {/* Más ---------------------------------------------------------------------- */}
      <Section title="Más">
        <WatchRow />
        <Divider />
        <Row icon="user" title="Entrenador y alumnos" value="Compartí tu progreso o seguí a tus alumnos" onPress={() => router.push('/coach')} />
        <Divider />
        <Row icon="list" title="Biblioteca de ejercicios" onPress={() => router.push('/library')} />
        <Divider />
        <Row icon="chart" title="Cuerpo: peso, medidas y fotos" onPress={() => router.push('/body')} />
        <Divider />
        <AiConsentRow />
        <Divider />
        <Row icon="shield" title="Política de privacidad" onPress={() => { void WebBrowser.openBrowserAsync(PRIVACY_URL); }} />
      </Section>

      {/* Sesión ------------------------------------------------------------------ */}
      <Section>
        <Row icon="logout" title="Cerrar sesión" danger onPress={signOut} />
        <Divider />
        <Row icon="trash" title="Eliminar cuenta" danger action={open === 'delete' ? 'Cerrar' : undefined}
          expanded={open === 'delete'} onPress={() => toggle('delete')} />
        {open === 'delete' ? <DeleteAccount onCancel={() => toggle('delete')} /> : null}
      </Section>

      <View style={{ alignItems: 'center', gap: space.sm, paddingTop: space.sm }}>
        <LogoMark size={44} bg={colors.ink} fg={colors.bg} />
        <Body size={12} color={colors.muted}>FORJA · versión {Constants.expoConfig?.version ?? '1.0.0'}</Body>
        <EnvBadge center />
      </View>
    </Screen>
  );
}

// Piezas -------------------------------------------------------------------------------

function WatchRow() {
  const prefs = useWatchSettings();
  const watch = WATCHES.find((w) => w.key === prefs.watch);
  return <Row icon="watch" title="Reloj" value={watch ? `${watch.label} · avisos del descanso` : 'Conectá tu reloj para los avisos del descanso'} onPress={() => router.push('/watch')} />;
}

function AiConsentRow() {
  const on = useAiConsent();
  return (
    <Row icon="sparkle" title="Funciones con IA" value={on ? 'Permitidas · usan Google Gemini' : 'Desactivadas'}
      action={on ? 'Desactivar' : 'Activar'}
      onPress={() => {
        if (!on) { ensureAiConsent().catch(() => {}); return; }
        Alert.alert('Desactivar funciones con IA', `${AI_CONSENT_TEXT}\n\nSi las desactivás, no se envía nada a la IA hasta que vuelvas a permitirlo.`, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Desactivar', style: 'destructive', onPress: () => setAiConsent(false) },
        ]);
      }} />
  );
}

function Section({ title, children, padded }: { title?: string; children: ReactNode; padded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      {title ? <Label style={{ paddingHorizontal: 4 }}>{title}</Label> : null}
      <View style={{ backgroundColor: colors.block, borderRadius: radius.xl, overflow: 'hidden', padding: padded ? space.lg : 0, gap: padded ? space.md : 0 }}>
        {children}
      </View>
    </View>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 68, opacity: 0.7 }} />;
}

function Row({ icon, title, value, action, badge, danger, expanded, onPress }: {
  icon: IconName; title: string; value?: string; action?: string; badge?: string; danger?: boolean; expanded?: boolean; onPress?: () => void;
}) {
  const { colors } = useTheme();
  const tint = danger ? colors.danger : colors.ink;
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.md }}>
      <View style={{ width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={tint} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Body weight="semibold" color={tint}>{title}</Body>
        {value ? <Body size={14} color={colors.muted} numberOfLines={1}>{value}</Body> : null}
      </View>
      {badge ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Icon name="shield" size={14} color={colors.data} />
          <Body size={12} weight="semibold" color={colors.data}>{badge}</Body>
        </View>
      ) : null}
      {action ? (
        <View style={{ backgroundColor: expanded ? colors.ink : colors.bg, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 }}>
          <Body size={13} weight="bold" color={expanded ? colors.bg : colors.ink}>{action}</Body>
        </View>
      ) : null}
    </View>
  );
  if (!onPress) return <View accessible accessibilityLabel={`${title}: ${value ?? ''}`}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={action ? `${action} ${title.toLowerCase()}` : title}
      accessibilityState={{ expanded }} android_ripple={{ color: colors.blockStrong }}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.blockStrong : 'transparent' })}>
      {content}
    </Pressable>
  );
}

/** Dentro de las tarjetas, los campos van sobre el color de fondo para que se distingan. */
function usePanelField() {
  const { colors } = useTheme();
  return { backgroundColor: colors.bg };
}

function Panel({ children }: { children: ReactNode }) {
  return <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}>{children}</View>;
}

function NameEditor({ initial, onDone, onCancel }: { initial: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const fieldStyle = usePanelField();
  const [name, setName] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true); setError(null);
    try {
      await updateProfile({ display_name: name.trim() || null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setSaving(false);
  }

  return (
    <Panel>
      <Field label="Cómo querés que te llamemos" value={name} onChangeText={setName} autoComplete="name" textContentType="name"
        autoFocus maxLength={40} returnKeyType="done" onSubmitEditing={save} error={error} style={fieldStyle} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Cancelar" variant="ghost" size="md" onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Guardar" variant="ink" size="md" onPress={save} loading={saving} disabled={name.trim() === initial.trim()} style={{ flex: 1 }} />
      </View>
    </Panel>
  );
}

function EmailEditor({ email, pending, onCancel }: { email: string; pending: string | null; onCancel: () => void }) {
  const { colors } = useTheme();
  const fieldStyle = usePanelField();
  const [next, setNext] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function save() {
    const target = next.trim().toLowerCase();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return setError('Escribí un email válido.');
    if (target === email.toLowerCase()) return setError('Es el mismo email que ya usás.');
    if (!password) return setError('Ingresá tu contraseña para confirmar que sos vos.');
    setSaving(true);
    // Se confirma la contraseña antes de pedir el cambio.
    const check = await supabase.auth.signInWithPassword({ email, password });
    if (check.error) {
      setSaving(false);
      return setError(check.error.code === 'invalid_credentials' ? 'La contraseña no es correcta.' : authErrorMessage(check.error));
    }
    const { error: e } = await supabase.auth.updateUser({ email: target });
    setSaving(false);
    if (e) return setError(e.code === 'email_exists' ? 'Ese email ya está usado por otra cuenta.' : authErrorMessage(e));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSentTo(target);
  }

  if (sentTo) {
    return (
      <Panel>
        <Body weight="semibold">Revisá tu correo</Body>
        <Body size={14} color={colors.muted}>
          Te mandamos un mail a {sentTo}. Si también te llega uno a {email}, tocá el botón en los dos: el cambio se completa cuando confirmás ambos.
          Hasta entonces seguís entrando con {email}.
        </Body>
        <Button title="Listo" variant="ink" size="md" onPress={onCancel} />
      </Panel>
    );
  }

  return (
    <Panel>
      {pending ? <Body size={14} color={colors.muted}>Hay un cambio a {pending} esperando confirmación por mail. Podés pedir otro.</Body> : null}
      <Field label="Email nuevo" value={next} onChangeText={setNext} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
        textContentType="emailAddress" autoFocus style={fieldStyle} />
      <Field label="Tu contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password"
        error={error} onSubmitEditing={save} style={fieldStyle} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Cancelar" variant="ghost" size="md" onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Cambiar email" variant="ink" size="md" onPress={save} loading={saving} style={{ flex: 1 }} />
      </View>
    </Panel>
  );
}

function PasswordEditor({ email, onDone, onCancel }: { email: string; onDone: () => void; onCancel: () => void }) {
  const { colors } = useTheme();
  const fieldStyle = usePanelField();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const score = passwordScore(next);
  const strength = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'][score];
  const strengthColor = score <= 1 ? colors.danger : score === 2 ? colors.muted : colors.data;
  const mismatch = confirm.length > 0 && confirm !== next;

  async function save() {
    setError(null);
    if (!current) return setError('Ingresá tu contraseña actual.');
    if (next.length < 8) return setError('La nueva contraseña necesita al menos 8 caracteres.');
    if (next !== confirm) return setError('Las contraseñas nuevas no coinciden.');
    setSaving(true);
    // Confirmamos que quien cambia la contraseña conoce la actual.
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) {
      setSaving(false);
      return setError(check.error.code === 'invalid_credentials' ? 'La contraseña actual no es correcta.' : authErrorMessage(check.error));
    }
    const { error: e } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (e) return setError(authErrorMessage(e));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Alert.alert('Contraseña actualizada', 'La próxima vez que inicies sesión usá la nueva.');
    onDone();
  }

  return (
    <Panel>
      <Field label="Contraseña actual" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" textContentType="password" autoFocus style={fieldStyle} />
      <View style={{ gap: 8 }}>
        <Field label="Contraseña nueva" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" textContentType="newPassword" style={fieldStyle} />
        {next ? (
          <View style={{ gap: 6 }} accessible accessibilityLabel={`Seguridad de la contraseña: ${strength}`}>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {[1, 2, 3, 4].map((i) => (
                <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= Math.max(score, 1) ? strengthColor : colors.blockStrong }} />
              ))}
            </View>
            <Body size={12} weight="semibold" color={strengthColor}>{strength}</Body>
          </View>
        ) : (
          <Body size={13} color={colors.muted}>Mínimo 8 caracteres. Mejor si combinás mayúsculas, números y símbolos.</Body>
        )}
      </View>
      <Field label="Repetir contraseña nueva" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password"
        error={mismatch ? 'No coincide con la nueva.' : error} onSubmitEditing={save} style={fieldStyle} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Cancelar" variant="ghost" size="md" onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Actualizar" variant="primary" size="md" onPress={save} loading={saving} style={{ flex: 1 }} />
      </View>
    </Panel>
  );
}

/** Miniatura de la app en cada modo, para elegir la apariencia. */
function ThemeTile({ label, icon, mode, selected, onPress }: {
  label: string; icon: IconName; mode: ThemePreference; selected: boolean; onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`Apariencia ${label}`}
      style={{ flex: 1, gap: space.sm, alignItems: 'center' }}>
      <View style={{
        width: '100%', aspectRatio: 0.78, borderRadius: radius.lg, padding: 3,
        borderWidth: 2.5, borderColor: selected ? colors.accent : 'transparent',
      }}>
        <View style={{ flex: 1, borderRadius: radius.lg - 5, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: colors.border }}>
          {mode === 'system' ? (
            <>
              <MiniApp c={palettes.light} />
              <MiniApp c={palettes.dark} />
            </>
          ) : (
            <MiniApp c={palettes[mode]} />
          )}
        </View>
        {selected ? (
          <View style={{
            position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent,
            alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.block,
          }}>
            <Icon name="check" size={13} color={colors.onAccent} strokeWidth={3} />
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name={icon} size={14} color={selected ? colors.ink : colors.muted} />
        <Body size={13} weight={selected ? 'bold' : 'medium'} color={selected ? colors.ink : colors.muted}>{label}</Body>
      </View>
    </PressableScale>
  );
}

function MiniApp({ c }: { c: Colors }) {
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: 7, gap: 5 }}>
      <View style={{ height: 7, width: '70%', borderRadius: 3, backgroundColor: c.ink }} />
      <View style={{ height: 22, borderRadius: 6, backgroundColor: c.block, padding: 4, gap: 3 }}>
        <View style={{ height: 3, width: '60%', borderRadius: 2, backgroundColor: c.muted }} />
        <View style={{ height: 3, width: '40%', borderRadius: 2, backgroundColor: c.data }} />
      </View>
      <View style={{ height: 22, borderRadius: 6, backgroundColor: c.block }} />
      <View style={{ flex: 1 }} />
      <View style={{ height: 9, borderRadius: 5, backgroundColor: c.accent }} />
    </View>
  );
}

function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  function run() {
    Alert.alert('¿Eliminar tu cuenta?', 'Se borran para siempre tus rutinas, entrenamientos, medidas y fotos. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar todo', style: 'destructive', onPress: async () => {
          setBusy(true);
          try {
            await deleteAccount(password);
          } catch (e) {
            Alert.alert('No se eliminó', e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }
  return (
    <View style={{ padding: space.lg, paddingTop: 0, gap: space.md }}>
      <Body size={14} color={colors.muted}>Se borran tu cuenta y todos tus datos: rutinas, entrenamientos, medidas, fotos y vínculos con entrenadores. Escribí tu contraseña para confirmar.</Body>
      <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" style={{ backgroundColor: colors.bg }} />
      <Button title="Eliminar mi cuenta" icon="trash" variant="ink" size="md" loading={busy} disabled={!password} onPress={run} style={{ backgroundColor: colors.danger }} />
      <Button title="Cancelar" variant="ghost" size="md" onPress={onCancel} />
    </View>
  );
}
