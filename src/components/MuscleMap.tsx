import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import { muscleLabel, type Muscle } from '@/lib/muscles';
import { Body, Row } from './ui';

type Data = { muscle: Muscle; week: number; avg: number }[];

/** Series semanales con las que el músculo queda "lleno" en el mapa (10–20 es lo habitual para crecer). */
const FULL = 12;

/** Figura de frente y de espalda, cada grupo pintado según las series de esta semana. */
export function MuscleMap({ data }: { data: Data }) {
  const { colors } = useTheme();
  const sets = new Map(data.map((d) => [d.muscle, d.week]));
  const paint = (m: Muscle) => {
    const n = sets.get(m) ?? 0;
    return n ? { fill: colors.data, fillOpacity: 0.3 + 0.7 * Math.min(1, n / FULL) } : { fill: colors.bg, fillOpacity: 1 };
  };
  const skin = { fill: colors.blockStrong, fillOpacity: 1 };
  const worked = data.filter((d) => d.week > 0).map((d) => `${muscleLabel(d.muscle)} ${d.week}`).join(', ');

  const figure = (side: 'front' | 'back', dx: number) => (
    <G x={dx}>
      <Circle cx={50} cy={14} r={9} {...skin} />
      <Rect x={46} y={22} width={8} height={8} {...skin} />
      <Ellipse cx={30} cy={37} rx={8} ry={7} {...paint('shoulders')} />
      <Ellipse cx={70} cy={37} rx={8} ry={7} {...paint('shoulders')} />
      {side === 'front' ? (
        <>
          <Rect x={35} y={33} width={14} height={19} rx={5} {...paint('chest')} />
          <Rect x={51} y={33} width={14} height={19} rx={5} {...paint('chest')} />
          <Ellipse cx={24} cy={57} rx={5.5} ry={12} {...paint('biceps')} />
          <Ellipse cx={76} cy={57} rx={5.5} ry={12} {...paint('biceps')} />
          <Rect x={40} y={55} width={20} height={36} rx={6} {...paint('core')} />
          <Ellipse cx={41} cy={121} rx={9} ry={24} {...paint('quads')} />
          <Ellipse cx={59} cy={121} rx={9} ry={24} {...paint('quads')} />
        </>
      ) : (
        <>
          <Rect x={35} y={32} width={30} height={40} rx={7} {...paint('back')} />
          <Ellipse cx={24} cy={57} rx={5.5} ry={12} {...paint('triceps')} />
          <Ellipse cx={76} cy={57} rx={5.5} ry={12} {...paint('triceps')} />
          <Rect x={41} y={74} width={18} height={14} rx={4} {...paint('back')} />
          <Ellipse cx={42} cy={99} rx={9} ry={10} {...paint('glutes')} />
          <Ellipse cx={58} cy={99} rx={9} ry={10} {...paint('glutes')} />
          <Ellipse cx={41} cy={128} rx={8} ry={19} {...paint('hamstrings')} />
          <Ellipse cx={59} cy={128} rx={8} ry={19} {...paint('hamstrings')} />
        </>
      )}
      <Ellipse cx={20} cy={81} rx={4.5} ry={10} {...skin} />
      <Ellipse cx={80} cy={81} rx={4.5} ry={10} {...skin} />
      <Ellipse cx={41} cy={168} rx={6} ry={16} {...paint('calves')} />
      <Ellipse cx={59} cy={168} rx={6} ry={16} {...paint('calves')} />
      <SvgText x={50} y={198} fontSize={10} fontFamily={fonts.semibold} fill={colors.muted} textAnchor="middle">
        {side === 'front' ? 'Frente' : 'Espalda'}
      </SvgText>
    </G>
  );

  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel={worked ? `Series esta semana: ${worked}` : 'Todavía no entrenaste esta semana'}>
      <Svg width="100%" height={210} viewBox="0 0 210 202" preserveAspectRatio="xMidYMid meet">
        {figure('front', 0)}
        {figure('back', 110)}
      </Svg>
    </View>
  );
}

/** Barras por grupo: series de esta semana y, en gris, el promedio de las 4 anteriores. */
export function MuscleBars({ data }: { data: Data }) {
  const { colors } = useTheme();
  const shown = data.filter((d) => d.muscle !== 'other' && d.muscle !== 'cardio' && (d.week || d.avg));
  const max = Math.max(FULL, ...shown.map((d) => Math.max(d.week, d.avg)));
  if (!shown.length) return <Body size={13} color={colors.muted}>Cuando entrenes vas a ver cuántas series hiciste por grupo.</Body>;
  return (
    <View style={{ gap: 8 }}>
      {shown.map((d) => (
        <Row key={d.muscle} style={{ gap: 10 }}>
          <Body size={13} weight="semibold" style={{ width: 82 }}>{muscleLabel(d.muscle)}</Body>
          <View style={{ flex: 1, height: 14, borderRadius: radius.pill, backgroundColor: colors.bg, overflow: 'hidden' }}>
            <View style={{ width: `${(d.week / max) * 100}%`, height: '100%', backgroundColor: colors.data, borderRadius: radius.pill }} />
            {d.avg ? <View style={{ position: 'absolute', left: `${(d.avg / max) * 100}%`, top: 0, bottom: 0, width: 2, backgroundColor: colors.ink }} /> : null}
          </View>
          <Body size={13} weight="bold" style={{ width: 26, textAlign: 'right' }}>{d.week}</Body>
        </Row>
      ))}
      <Body size={12} color={colors.muted}>Series hechas esta semana. La rayita es tu promedio de las 4 semanas anteriores.</Body>
    </View>
  );
}
