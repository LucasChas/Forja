import { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { uploadAndParse } from '@/lib/api';
import { setDraftFromAi } from '@/lib/draftStore';
import { Body, Button, Card, Display, IconButton, Label, PressableScale, Row, Screen } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

type Picked = { uri: string; name: string; mimeType: string };

export default function ImportScreen() {
  const { colors } = useTheme();
  const [file, setFile] = useState<Picked | null>(null);
  const [status, setStatus] = useState<null | string>(null);
  const [error, setError] = useState<string | null>(null);

  async function pickPdf() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true });
    if (r.canceled) return;
    const a = r.assets[0];
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? (a.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg') });
  }

  async function pickImage(fromCamera: boolean) {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permiso necesario', fromCamera ? 'Habilitá la cámara en los ajustes del teléfono.' : 'Habilitá el acceso a fotos en los ajustes del teléfono.');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled) return;
    const a = r.assets[0];
    setFile({ uri: a.uri, name: a.fileName ?? 'foto.jpg', mimeType: a.mimeType ?? 'image/jpeg' });
  }

  async function process() {
    if (!file) return;
    setError(null);
    setStatus('Leyendo tu plan con IA… puede tardar hasta un minuto.');
    try {
      const { jobId, result } = await uploadAndParse(file);
      setDraftFromAi(jobId, result);
      setStatus(null);
      router.replace('/import/review');
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const sources: { icon: IconName; title: string; text: string; onPress: () => void }[] = [
    { icon: 'file', title: 'Archivo PDF o imagen', text: 'Desde Archivos, Drive o descargas', onPress: pickPdf },
    { icon: 'upload', title: 'Galería', text: 'Una captura o foto que ya tenés', onPress: () => pickImage(false) },
    { icon: 'camera', title: 'Sacar foto', text: 'Fotografiá la hoja impresa', onPress: () => pickImage(true) },
  ];

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Importar plan</Display>
      <Body color={colors.muted}>Leemos el plan del entrenador y lo convertimos en bloques y ejercicios. Antes de guardar vas a poder revisarlo y corregirlo.</Body>

      {sources.map((s) => (
        <PressableScale key={s.title} accessibilityRole="button" accessibilityLabel={s.title} onPress={s.onPress} disabled={!!status}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.xl, backgroundColor: colors.block }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={s.icon} color={colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Body weight="bold">{s.title}</Body>
            <Body size={14} color={colors.muted}>{s.text}</Body>
          </View>
        </PressableScale>
      ))}

      {file ? (
        <Card>
          <Label>Seleccionado</Label>
          <Row>
            {file.mimeType.startsWith('image/') ? (
              <Image source={{ uri: file.uri }} style={{ width: 64, height: 84, borderRadius: 12 }} accessibilityIgnoresInvertColors />
            ) : (
              <View style={{ width: 64, height: 84, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Body weight="bold" color={colors.accent}>PDF</Body>
              </View>
            )}
            <Body weight="semibold" style={{ flex: 1 }} numberOfLines={2}>{file.name}</Body>
          </Row>
        </Card>
      ) : null}

      {error ? <Card style={{ borderWidth: 1, borderColor: colors.danger }}><Body color={colors.danger}>{error}</Body></Card> : null}
      {status ? <Body weight="semibold" color={colors.data}>{status}</Body> : null}
      <Button title="Leer con IA" icon="sparkle" onPress={process} disabled={!file} loading={!!status} />
      <Button title="Prefiero cargarla a mano" variant="ghost" size="md" onPress={() => router.replace('/routine/new')} />
    </Screen>
  );
}
