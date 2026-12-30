import React, { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, Dimensions, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type ScrollViewInstance, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius, space } from '@/lib/theme';
import { Icon, type IconName } from './Icon';

// Pantalla --------------------------------------------------------------------------
export function Screen({
  children, scroll = true, edges = ['top'], contentStyle, inTabs = false,
}: { children: ReactNode; scroll?: boolean; edges?: Edge[]; contentStyle?: StyleProp<ViewStyle>; inTabs?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Fuera de las pestañas, el contenido deja libre la zona de los botones del sistema (gestos o botones táctiles).
  const bottomSafe = inTabs || edges.includes('bottom') ? 0 : insets.bottom;
  const { keyboard, scrollRef, onScroll, keepVisible } = useKeyboardAware();
  // Con el teclado abierto se agrega su alto abajo, así se puede desplazar hasta el último campo.
  const inner = [{ padding: space.xl - 4, gap: space.lg, paddingBottom: 48 + (keyboard ? keyboard : bottomSafe) }, contentStyle];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView ref={scrollRef} contentContainerStyle={inner} keyboardShouldPersistTaps="handled"
          onScroll={onScroll} scrollEventThrottle={32} onContentSizeChange={keepVisible}>{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/**
 * El teclado no tiene que tapar lo que escribís. En Android (pantalla de borde a borde) la
 * ventana no se achica sola: se mide el teclado, se deja ese espacio abajo y se desplaza
 * hasta el campo enfocado. Se repite cuando un campo de varias líneas crece al escribir.
 */
function useKeyboardAware() {
  const [keyboard, setKeyboard] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const top = useRef(0); // borde superior del teclado, en coordenadas de la ventana

  const keepVisible = () => {
    if (!top.current) return;
    const input = TextInput.State.currentlyFocusedInput() as unknown as
      { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null;
    input?.measureInWindow?.((_x, y, _w, h) => {
      const margin = 24;
      const bottom = y + h + margin;
      // Si el campo es más alto que el espacio libre, se muestra su parte de abajo (donde se escribe).
      if (bottom > top.current) scrollRef.current?.scrollTo({ y: offset.current + bottom - top.current, animated: true });
    });
  };

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const h = e.endCoordinates.height;
      top.current = e.endCoordinates.screenY || Dimensions.get('window').height - h;
      setKeyboard(h);
      // Esperar a que se aplique el espacio extra antes de desplazar.
      setTimeout(keepVisible, Platform.OS === 'ios' ? 280 : 60);
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      top.current = 0;
      setKeyboard(0);
    });
    return () => { show.remove(); hide.remove(); };
  }, []);

  return {
    keyboard, scrollRef, keepVisible,
    onScroll: (e: { nativeEvent: { contentOffset: { y: number } } }) => { offset.current = e.nativeEvent.contentOffset.y; },
  };
}

// Texto -----------------------------------------------------------------------------
type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; color?: string; numberOfLines?: number };

/** Títulos en Anton, en mayúsculas. */
export function Display({ children, size = 32, style, color, numberOfLines }: TextProps & { size?: number }) {
  const { colors } = useTheme();
  return (
    <Text accessibilityRole="header" numberOfLines={numberOfLines}
      style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.12, color: color ?? colors.ink, textTransform: 'uppercase', letterSpacing: 0.3 }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, style, color, numberOfLines, weight = 'regular', size = 15 }:
  TextProps & { weight?: 'regular' | 'medium' | 'semibold' | 'bold'; size?: number }) {
  const { colors } = useTheme();
  const family = { regular: fonts.body, medium: fonts.medium, semibold: fonts.semibold, bold: fonts.bold }[weight];
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: family, fontSize: size, lineHeight: size * 1.4, color: color ?? colors.ink }, style]}>
      {children}
    </Text>
  );
}

export function Label({ children, color, style }: TextProps) {
  const { colors } = useTheme();
  return (
    <Text style={[{ fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: color ?? colors.muted }, style]}>
      {children}
    </Text>
  );
}

const OUTER_KEYS = new Set([
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'position', 'top', 'bottom', 'left', 'right', 'zIndex',
]);

function splitLayout(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

// Presionable con leve compresión (micro-interacción de la propuesta) ----------------
export function PressableScale({ style, onPressIn, onPressOut, haptic, ...props }:
  PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean }) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 8 }).start();
  // El tamaño y la posición (flex, ancho, márgenes) van en el Pressable para que funcionen dentro de filas.
  const { outer, inner } = splitLayout(style);
  return (
    <Pressable
      style={outer}
      {...props}
      onPressIn={(e) => { to(0.97); if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPressIn?.(e); }}
      onPressOut={(e) => { to(1); onPressOut?.(e); }}>
      <Animated.View style={[inner, { transform: [{ scale }] }]}>{props.children as ReactNode}</Animated.View>
    </Pressable>
  );
}

// Botones -----------------------------------------------------------------------------
type ButtonVariant = 'primary' | 'ink' | 'soft' | 'ghost' | 'danger';

export function Button({
  title, onPress, variant = 'primary', icon, loading, disabled, style, size = 'lg',
}: {
  title: string; onPress?: () => void; variant?: ButtonVariant; icon?: IconName; loading?: boolean;
  disabled?: boolean; style?: StyleProp<ViewStyle>; size?: 'md' | 'lg';
}) {
  const { colors } = useTheme();
  const bg = { primary: colors.accent, ink: colors.ink, soft: colors.block, ghost: 'transparent', danger: 'transparent' }[variant];
  const fg = { primary: colors.onAccent, ink: colors.bg, soft: colors.ink, ghost: colors.ink, danger: colors.danger }[variant];
  const off = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={off ? undefined : onPress} haptic={variant === 'primary'}
      style={[{
        height: size === 'lg' ? 54 : 44, paddingHorizontal: size === 'lg' ? 24 : 18, borderRadius: radius.pill, backgroundColor: bg,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: off ? 0.55 : 1,
        borderWidth: variant === 'danger' ? 1 : 0, borderColor: colors.danger,
      }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} size={18} /> : null}
      <Text style={{
        fontFamily: fonts.bold, fontSize: size === 'lg' ? 16 : 14, color: fg,
        textTransform: variant === 'primary' || variant === 'ink' ? 'uppercase' : 'none', letterSpacing: variant === 'primary' || variant === 'ink' ? 1 : 0,
      }}>
        {title}
      </Text>
    </PressableScale>
  );
}

export function IconButton({ icon, label, onPress, variant = 'soft', size = 44 }:
  { icon: IconName; label: string; onPress?: () => void; variant?: 'soft' | 'accent' | 'plain'; size?: number }) {
  const { colors } = useTheme();
  const bg = { soft: colors.block, accent: colors.accent, plain: 'transparent' }[variant];
  const fg = variant === 'accent' ? colors.onAccent : colors.ink;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} color={fg} size={size * 0.42} />
    </PressableScale>
  );
}

// Tarjetas ------------------------------------------------------------------------------
export function Card({ children, style, inset }: { children: ReactNode; style?: StyleProp<ViewStyle>; inset?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[{ backgroundColor: inset ? colors.bg : colors.block, borderRadius: inset ? radius.md : radius.xl, padding: space.lg, gap: space.md }, style]}>
      {children}
    </View>
  );
}

// Campos ----------------------------------------------------------------------------------
export const Field = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps & { label: string; hint?: string; error?: string | null }>(
  function Field({ label, hint, error, style, secureTextEntry, ...props }, ref) {
    const { colors } = useTheme();
    // Los campos de contraseña muestran un "ojito" para ver u ocultar lo escrito.
    const isPassword = !!secureTextEntry;
    const [visible, setVisible] = useState(false);
    return (
      <View style={{ gap: 6 }}>
        <Label>{label}</Label>
        <View style={{ justifyContent: 'center' }}>
          <TextInput
            ref={ref}
            placeholderTextColor={colors.muted}
            accessibilityLabel={label}
            autoCorrect={isPassword ? false : undefined}
            {...props}
            secureTextEntry={isPassword && !visible}
            style={[{
              minHeight: 52, borderRadius: radius.md, backgroundColor: colors.block, color: colors.ink, paddingHorizontal: 16,
              paddingRight: isPassword ? 56 : 16,
              paddingVertical: props.multiline ? 14 : 0, fontFamily: fonts.medium, fontSize: 16,
              borderWidth: 1.5, borderColor: error ? colors.danger : 'transparent', textAlignVertical: props.multiline ? 'top' : 'center',
            }, style]}
          />
          {isPassword ? (
            <Pressable
              onPress={() => { Haptics.selectionAsync().catch(() => {}); setVisible((v) => !v); }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              style={({ pressed }) => ({
                position: 'absolute', right: 6, width: 44, height: 44, borderRadius: radius.sm,
                alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
              })}>
              <Icon name={visible ? 'eyeOff' : 'eye'} size={22} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {error ? <Body size={13} color={colors.danger}>{error}</Body> : hint ? <Body size={13} color={colors.muted}>{hint}</Body> : null}
      </View>
    );
  },
);

// Pestañas tipo píldora ---------------------------------------------------------------------
export function PillTabs<T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <PressableScale key={it.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(it.key)}
            style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? colors.ink : colors.block }}>
            <Text style={{ fontFamily: on ? fonts.bold : fonts.medium, fontSize: 14, color: on ? colors.bg : colors.muted }}>{it.label}</Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

// Estados ---------------------------------------------------------------------------------
export function Loading() {
  const { colors } = useTheme();
  return <View style={styles.center}><ActivityIndicator color={colors.ink} size="large" /></View>;
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <Card style={{ borderWidth: 1, borderColor: colors.danger }}>
      <Body weight="semibold" color={colors.danger}>Algo salió mal</Body>
      <Body size={14} color={colors.muted}>{msg}</Body>
      {onRetry ? <Button title="Reintentar" variant="soft" size="md" onPress={onRetry} /> : null}
    </Card>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Card style={{ alignItems: 'flex-start', gap: space.sm, padding: space.xl }}>
      <Display size={24}>{title}</Display>
      <Body color={colors.muted}>{text}</Body>
      {action}
    </Card>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 } });
