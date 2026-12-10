import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useState } from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts } from '@/lib/theme';
import type { ProgressPoint } from '@/lib/api';
import { formatKg } from '@/lib/text';

/** Línea de peso máximo por sesión. */
export function ProgressChart({ points, height = 200 }: { points: ProgressPoint[]; height?: number }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const pad = { l: 36, r: 12, t: 16, b: 24 };
  const values = points.map((p) => p.maxKg);
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const lo = Math.max(0, min - span * 0.2), hi = max + span * 0.2;
  const w = width - pad.l - pad.r, h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => pad.t + h - ((v - lo) / (hi - lo)) * h;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.maxKg)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}
      accessible accessibilityLabel={`Gráfico de peso máximo: de ${formatKg(values[0])} a ${formatKg(values.at(-1))} kilos en ${points.length} sesiones`}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line key={t} x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
          ))}
          {ticks.map((t) => (
            <SvgText key={`l${t}`} x={pad.l - 6} y={y(t) + 4} fontSize={11} fontFamily={fonts.medium} fill={colors.muted} textAnchor="end">
              {Math.round(t)}
            </SvgText>
          ))}
          <Path d={d} stroke={colors.data} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <Circle key={i} cx={x(i)} cy={y(p.maxKg)} r={i === points.length - 1 ? 6 : 4} fill={i === points.length - 1 ? colors.data : colors.bg} stroke={colors.data} strokeWidth={2} />
          ))}
          {[0, points.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
            <SvgText key={`d${i}`} x={x(i)} y={height - 6} fontSize={11} fontFamily={fonts.medium} fill={colors.muted}
              textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : 'end'}>
              {new Date(points[i].date).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
