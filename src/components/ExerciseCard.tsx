import { Linking, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Body, Card, Display, IconButton, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { formatReps } from '@/lib/reps';
import type { BlockExercise } from '@/lib/types';
import type { ReactNode } from 'react';

/** Abre el video en la app de YouTube si está instalada; si no, en el navegador integrado. */
export async function openVideo(videoId: string) {
  const app = `youtube://watch?v=${videoId}`;
  const web = `https://www.youtube.com/watch?v=${videoId}`;
  try {
    if (await Linking.canOpenURL(app)) return Linking.openURL(app);
  } catch {}
  return WebBrowser.openBrowserAsync(web);
}

export function ExerciseCard({ item, index, right, footer, tag }: { item: BlockExercise; index?: number; right?: ReactNode; footer?: ReactNode; tag?: string | null }) {
  const { colors } = useTheme();
  const video = item.exercise.youtube_video_id;
  return (
    <Card>
      <Row style={{ alignItems: 'flex-start', gap: 12 }}>
        {index != null ? (
          <Display size={28} color={colors.muted} style={{ width: 30 }}>{String(index + 1).padStart(2, '0')}</Display>
        ) : null}
        <View style={{ flex: 1, gap: 2 }}>
          {tag ? (
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 2 }}>
              <Body size={11} weight="bold" color="#FFFFFF">SUPERSERIE {tag}</Body>
            </View>
          ) : null}
          <Display size={19}>{item.exercise.name}</Display>
          <Body size={14} color={colors.muted}>{item.reps.length} series · {item.scheme || formatReps(item.reps)}</Body>
        </View>
        {video ? <IconButton icon="play" label={`Ver video de ${item.exercise.name}`} variant="accent" onPress={() => openVideo(video)} /> : null}
        {right}
      </Row>
      {item.notes ? (
        <Card inset style={{ padding: 12 }}>
          <Body size={14}>{item.notes}</Body>
        </Card>
      ) : null}
      {footer}
    </Card>
  );
}
