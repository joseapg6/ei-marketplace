import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import type { ComponentType, Ref } from 'react';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

// react-native-webview 14 class typings don't match React 19's JSX types yet.
const WebViewView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;
import { BackHeader, Button, Card, s } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { C } from '@/lib/theme';

const SITE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

/**
 * Visual search: the photo is taken natively, then analysed by the same web page the site uses
 * (MobileCLIP runs inside the WebView), so app and site always return the same results.
 */
export default function ImageSearchScreen() {
  const { t, lang } = useI18n();
  const web = useRef<WebView>(null);
  const pending = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);

  const send = (dataUrl: string) => {
    const msg = JSON.stringify({ type: 'image', dataUrl });
    web.current?.injectJavaScript(`window.postMessage(${JSON.stringify(msg)}, '*'); true;`);
  };

  const pick = async (fromCamera: boolean) => {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert(t.imageSearch.denied);
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.7, allowsEditing: true };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = res.canceled ? null : res.assets[0];
    if (!asset?.base64) return;
    const dataUrl = `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
    setStarted(true);
    if (ready) send(dataUrl); else pending.current = dataUrl;
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { type: string; id?: string };
      if (m.type === 'ready') {
        setReady(true);
        if (pending.current) { send(pending.current); pending.current = null; }
      } else if (m.type === 'product' && m.id) {
        router.push({ pathname: '/produto/[id]', params: { id: m.id } });
      }
    } catch { /* ignore */ }
  };

  return (
    <View style={s.screen}>
      <BackHeader />
      <View style={{ padding: 10, gap: 10 }}>
        <Card>
          <Text style={s.h1}>{t.imageSearch.title}</Text>
          <Text style={{ color: C.muted }}>{t.imageSearch.intro}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button title={t.imageSearch.camera} onPress={() => pick(true)} /></View>
            <View style={{ flex: 1 }}><Button title={t.imageSearch.gallery} variant="soft" onPress={() => pick(false)} /></View>
          </View>
        </Card>
      </View>
      <WebViewView
        ref={web}
        source={{ uri: `${SITE}/${lang}/busca/imagem?app=1` }}
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: C.bg, opacity: started ? 1 : 0.01 }}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}
