import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts } from '@/lib/theme';
import { weekStart } from '@/lib/stats';
import { localDay } from '@/lib/api';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const ROWS = ['L', '', 'M', '', 'V', '', 'D'];

/** Calendario de las últimas semanas: cada cuadrado es un día, relleno si entrenaste. */
export function Heatmap({ days, weeks = 17, now = new Date() }: { days: string[]; weeks?: number; now?: Date }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const trained = new Set(days);
  const left = 16, top = 16;
  const gap = 3;
  const cell = width ? Math.min(18, (width - left - gap * (weeks - 1)) / weeks) : 0;
  const first = weekStart(now);
  first.setDate(first.getDate() - (weeks - 1) * 7);
  const today = localDay(now);
  const count = days.filter((d) => d >= localDay(first)).length;

  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const date = new Date(first);
    date.setDate(first.getDate() + w * 7 + d);
    return date;
  }));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible
      accessibilityLabel={`Calendario: entrenaste ${count} días en las últimas ${weeks} semanas`}>
      {width > 0 ? (
        <Svg width={width} height={top + 7 * (cell + gap)}>
          {ROWS.map((r, i) => (r ? (
            <SvgText key={i} x={0} y={top + i * (cell + gap) + cell * 0.75} fontSize={10} fontFamily={fonts.medium} fill={colors.muted}>{r}</SvgText>
          ) : null))}
          {cols.map((col, w) => {
            const x = left + w * (cell + gap);
            const month = col[0].getDate() <= 7 ? MONTHS[col[0].getMonth()] : null;
            return (
              <G key={w}>
                {month ? <SvgText x={x} y={10} fontSize={10} fontFamily={fonts.medium} fill={colors.muted}>{month}</SvgText> : null}
                {col.map((date, d) => {
                  const key = localDay(date);
                  if (key > today) return null;
                  const on = trained.has(key);
                  return (
                    <Rect key={d} x={x} y={top + d * (cell + gap)} width={cell} height={cell} rx={3}
                      fill={on ? colors.data : colors.bg} stroke={key === today ? colors.ink : 'none'} strokeWidth={key === today ? 1.5 : 0} />
                  );
                })}
              </G>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}
