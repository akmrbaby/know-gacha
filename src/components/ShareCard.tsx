import { useRef, useState } from 'react';
import { Platform, Share, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { useI18n } from '../i18n/I18nProvider';
import { cards } from '../knowledge/cards';
import type { KnowledgeNode } from '../knowledge/model';
import { shareLines } from '../knowledge/shareLines';
import { Action } from './ui';
import { NativeText } from './native-ui/NativeText';

function exportPNG(svg: Svg) {
  return new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Image timeout')), 10000);
    svg.toDataURL(data => {
      clearTimeout(timeout);
      if (!data) reject(new Error('No image'));
      else resolve('data:image/png;base64,' + data);
    }, { width: 1080, height: 1350 });
  });
}

export function ShareCard({ node }: { node: KnowledgeNode }) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const svg = useRef<Svg>(null);
  const width = Math.min(useWindowDimensions().width - 64, 344);
  const art = cards[node.id];
  const name = t(node.name), category = t(node.category), question = t(node.summary);
  const nativeText = Platform.OS === 'android';
  async function send() {
    if (busy || !svg.current) return;
    setBusy(true);
    setFailed(false);
    try {
      if (nativeText) {
        await Share.share({ message: [name, category, question, 'KnowGacha'].join('\n') });
        return;
      }
      const url = await exportPNG(svg.current);
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'KnowGacha-' + node.id + '.png';
        link.click();
      } else {
        await Share.share({ url });
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return <Action secondary title="共有カードを見る" onPress={() => setVisible(true)} />;
  const titles = shareLines(name, 10);
  const categories = shareLines(category, 20);
  const body = shareLines(question, 15);
  const titleStep = Math.min(40, 93 / titles.length, 380 / Math.max(...titles.map(line => line.length)));
  const bodyStep = Math.min(27, 135 / body.length);
  return <View style={{ gap: 10 }}>
    <View style={{ alignSelf: 'center', borderRadius: 16, overflow: 'hidden' }} accessible accessibilityLabel={[category, name, question].join(' ')}>
      <Svg ref={svg} width={width} height={width * 1.25} viewBox="0 0 360 450">
        <Rect width={360} height={450} fill="#F1F7F3" />
        <Path d="M0 105 L65 72 L180 95 L300 52 L360 78" stroke="#B9D0C7" strokeWidth={1.6} fill="none" />
        <Circle cx={65} cy={72} r={5} fill={node.color} />
        <Circle cx={300} cy={52} r={5} fill="#C64B34" />
        <Circle cx={180} cy={95} r={49} fill={node.color} />
        {art ? <G transform="translate(146 61) scale(1.4167)">
          <Path d={art.path} stroke="white" fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </G> : <Text x={180} y={108} fontSize={38} textAnchor="middle" fill="white">{node.mark}</Text>}
        {categories.map((line,i) => <Text key={'c'+i} x={180} y={160+i*16} fontSize={14} textAnchor="middle" fill="#536763">{line}</Text>)}
        {titles.map((line,i) => <Text key={'t'+i} x={180} y={235+(i-(titles.length-1)/2)*titleStep} fontSize={titleStep*0.8} fontWeight="bold" textAnchor="middle" fill="#153D3A">{line}</Text>)}
        {body.map((line,i) => <Text key={'q'+i} x={180} y={335+(i-(body.length-1)/2)*bodyStep} fontSize={bodyStep*0.74} textAnchor="middle" fill="#153D3A">{line}</Text>)}
        <Text x={180} y={430} fontSize={18} fontWeight="bold" textAnchor="middle" fill="#C64B34">KnowGacha</Text>
      </Svg>
    </View>
    {failed && <NativeText accessibilityRole="alert">共有できませんでした。もう一度お試しください。</NativeText>}
    <Action title={Platform.OS === 'web' ? '画像を保存' : nativeText ? '文章を共有' : '画像を共有・保存'} loading={busy} onPress={() => { void send(); }} />
    <Action secondary title="プレビューを閉じる" disabled={busy} onPress={() => { setVisible(false); setFailed(false); }} />
  </View>;
}
