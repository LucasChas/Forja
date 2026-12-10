import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useState } from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts } from '@/lib/theme';

type Point = { date: string; value: number; highlight?: boolean };

function niceTick(v: number) {
  if (v >= 100) return String(Math.round(v));
  return String(Math.round(v * 10) / 10).replace('.', ',');
}

/** Línea de una métrica por sesión. Los puntos con highlight (récords) van en rojo. */
export function ProgressChart({ points, height = 200, label }: { points: Point[]; height?: number; label: string }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const pad = { l: 40, r: 12, t: 16, b: 24 };
  const values = points.map((p) => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || Math.max(1, max * 0.1);
  const lo = Math.max(0, min - span * 0.2), hi = max + span * 0.2;
  const w = width - pad.l - pad.r, h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => pad.t + h - ((v - lo) / (hi - lo)) * h;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} accessible accessibilityLabel={label}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line key={t} x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
          ))}
          {ticks.map((t) => (
            <SvgText key={`l${t}`} x={pad.l - 6} y={y(t) + 4} fontSize={11} fontFamily={fonts.medium} fill={colors.muted} textAnchor="end">
              {niceTick(t)}
            </SvgText>
          ))}
          <Path d={d} stroke={colors.data} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => {
            const last = i === points.length - 1;
            const stroke = p.highlight ? colors.accent : colors.data;
            return <Circle key={i} cx={x(i)} cy={y(p.value)} r={last ? 6 : 4} fill={last ? stroke : colors.bg} stroke={stroke} strokeWidth={2} />;
          })}
          {[0, points.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
            <SvgText key={`d${i}`} x={x(i)} y={height - 6} fontSize={11} fontFamily={fonts.medium} fill={colors.muted}
              textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : 'end'}>
              {new Date(points[i].date).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** Barras por semana; las que cumplieron el objetivo van en el color de datos. */
export function WeeklyBars({ values, met, labels, height = 120, label }: {
  values: number[]; met: boolean[]; labels: string[]; height?: number; label: string;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const top = 8, bottom = 20;
  const max = Math.max(1, ...values);
  const slot = width / Math.max(1, values.length);
  const barW = Math.min(28, slot * 0.6);
  const h = height - top - bottom;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} accessible accessibilityLabel={label}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={top + h} y2={top + h} stroke={colors.border} strokeWidth={1} />
          {values.map((v, i) => {
            const bh = v > 0 ? Math.max(4, (v / max) * h) : 0;
            const cx = slot * i + slot / 2;
            const current = i === values.length - 1;
            return (
              <Rect key={i} x={cx - barW / 2} y={top + h - bh} width={barW} height={bh} rx={Math.min(8, barW / 2)}
                fill={met[i] ? colors.data : colors.blockStrong} opacity={current && !met[i] ? 0.6 : 1} />
            );
          })}
          {labels.map((l, i) => (
            <SvgText key={i} x={slot * i + slot / 2} y={height - 4} fontSize={10} fontFamily={fonts.medium}
              fill={i === labels.length - 1 ? colors.ink : colors.muted} textAnchor="middle">
              {l}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** Mini línea de tendencia para las filas de la lista. */
export function Sparkline({ values, width = 64, height = 28 }: { values: number[]; width?: number; height?: number }) {
  const { colors } = useTheme();
  if (values.length < 2) return <View style={{ width, height }} />;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => 2 + (i / (values.length - 1)) * (width - 4);
  const y = (v: number) => 3 + (1 - (v - min) / span) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <Svg width={width} height={height} accessibilityElementsHidden importantForAccessibility="no">
      <Path d={d} stroke={colors.data} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x(values.length - 1)} cy={y(values.at(-1)!)} r={3} fill={colors.data} />
    </Svg>
  );
}
