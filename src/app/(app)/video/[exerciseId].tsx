import { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { extractVideoId, getExercise, searchYoutube, setExerciseVideo } from '@/lib/api';
import { Body, Button, Display, ErrorBox, Field, IconButton, Label, Loading, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { openVideo } from '@/components/ExerciseCard';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import type { YoutubeVideo } from '@/lib/types';

export default function ChooseVideo() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const ex = useQuery({ queryKey: ['exercise', exerciseId], queryFn: () => getExercise(exerciseId) });
  const [query, setQuery] = useState<string | null>(null);
  const term = query ?? ex.data?.name ?? '';
  const [submitted, setSubmitted] = useState<string | null>(null);
  const search = useQuery({
    queryKey: ['yt', submitted ?? ex.data?.name],
    queryFn: () => searchYoutube(submitted ?? ex.data!.name),
    enabled: !!ex.data,
    staleTime: Infinity,
  });
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  async function choose(v: { videoId: string; title: string } | null) {
    try {
      await setExerciseVideo(exerciseId, v, true);
      await qc.invalidateQueries();
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  }

  function useLink() {
    const id = extractVideoId(link);
    if (!id) return setLinkError('No reconozco ese enlace de YouTube.');
    choose({ videoId: id, title: 'Video elegido por enlace' });
  }

  if (ex.isLoading) return <Loading />;

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Video de técnica</Label>
        <IconButton icon="x" label="Cerrar" onPress={() => router.back()} />
      </Row>
      <Display size={32}>{ex.data?.name}</Display>

      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field label="Buscar" value={term} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => setSubmitted(term.trim())} />
        </View>
        <IconButton icon="search" label="Buscar videos" variant="accent" size={52} onPress={() => setSubmitted(term.trim())} />
      </Row>

      {search.isLoading ? <Loading /> : null}
      {search.error ? <ErrorBox error={search.error} onRetry={search.refetch} /> : null}
      {search.data?.map((v: YoutubeVideo) => {
        const current = v.videoId === ex.data?.youtube_video_id;
        return (
          <PressableScale key={v.videoId} accessibilityRole="button" accessibilityLabel={`Elegir ${v.title}`} onPress={() => choose(v)}
            style={{ flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.lg, backgroundColor: colors.block,
              borderWidth: 2, borderColor: current ? colors.ink : 'transparent' }}>
            <Image source={{ uri: v.thumbnail }} style={{ width: 128, height: 72, borderRadius: 12, backgroundColor: colors.blockStrong }} accessibilityIgnoresInvertColors />
            <View style={{ flex: 1, gap: 4 }}>
              <Body size={14} weight="semibold" numberOfLines={2}>{v.title}</Body>
              <Body size={13} color={colors.muted} numberOfLines={1}>{v.channel}</Body>
              <Row>
                {current ? <><Icon name="check" color={colors.ink} size={16} /><Body size={13} weight="bold">Actual</Body></> : null}
                <View style={{ flex: 1 }} />
                <IconButton icon="play" label={`Ver ${v.title}`} size={36} onPress={() => openVideo(v.videoId)} />
              </Row>
            </View>
          </PressableScale>
        );
      })}

      <View style={{ gap: 10, marginTop: 8 }}>
        <Field label="O pegá un enlace de YouTube" value={link} onChangeText={(t) => { setLink(t); setLinkError(null); }} autoCapitalize="none" placeholder="https://youtu.be/…" error={linkError} />
        <Button title="Usar este enlace" variant="ink" size="md" onPress={useLink} />
        {ex.data?.youtube_video_id ? <Button title="Quitar video" variant="danger" size="md" onPress={() => choose(null)} /> : null}
      </View>
    </Screen>
  );
}
