import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { analyzeProgress, type Insight } from '@/lib/api';
import { Body, Button, Card, Label, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { shortDate } from '@/lib/text';

const KIND: Record<Insight['kind'], { emoji: string; label: string }> = {
  good: { emoji: '✅', label: 'Va bien' },
  stall: { emoji: '⏸️', label: 'Estancado' },
  imbalance: { emoji: '⚖️', label: 'Desbalance' },
  deload: { emoji: '🛌', label: 'Descarga' },
  tip: { emoji: '💡', label: 'Consejo' },
};

/** La IA mira tus datos y marca estancamientos, desbalances y cuándo conviene descargar. */
export function AiInsights() {
  const { colors } = useTheme();
  // Se pide solo cuando tocás el botón; el último análisis queda guardado.
  const q = useQuery({ queryKey: ['ai-insights'], queryFn: analyzeProgress, enabled: false, staleTime: Infinity, retry: 0 });
  const a = q.data;
  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Análisis con IA</Label>
        {a ? <Body size={12} color={colors.muted}>{shortDate(a.at)}</Body> : null}
      </Row>
      {a ? (
        <>
          <Body weight="semibold">{a.headline}</Body>
          {a.insights.map((i, k) => (
            <View key={k} style={{ backgroundColor: colors.bg, borderRadius: radius.lg, padding: 12, gap: 4 }}>
              <Body size={12} weight="bold" color={i.kind === 'good' ? colors.data : i.kind === 'tip' ? colors.muted : colors.accent}>
                {KIND[i.kind]?.emoji} {KIND[i.kind]?.label.toUpperCase()}
              </Body>
              <Body weight="semibold">{i.title}</Body>
              <Body size={14} color={colors.muted}>{i.text}</Body>
            </View>
          ))}
        </>
      ) : (
        <Body size={14} color={colors.muted}>Revisa tus últimas semanas y te dice qué ejercicios están estancados, si hay desbalances entre músculos y si conviene una semana de descarga.</Body>
      )}
      {q.error ? <Body size={14} color={colors.danger}>{q.error instanceof Error ? q.error.message : String(q.error)}</Body> : null}
      <Button title={a ? 'Analizar de nuevo' : 'Analizar mi progreso'} icon="sparkle" variant={a ? 'soft' : 'ink'} size="md"
        loading={q.isFetching} onPress={() => { void q.refetch(); }} />
    </Card>
  );
}
