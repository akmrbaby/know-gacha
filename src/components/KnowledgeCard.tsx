import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cards } from '../knowledge/cards';
import type { KnowledgeNode } from '../knowledge/model';
import { spacing } from '../theme';
import { NativeText } from './native-ui/NativeText';

export function TopicArt({ node, size = 56 }: { node: KnowledgeNode; size?: number }) {
  const card = cards[node.id];
  return <View aria-hidden style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: node.color, alignItems: 'center', justifyContent: 'center' }}>
    {card ? <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 48 48">
      <Path d={card.path} fill="none" stroke="white" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg> : <NativeText style={{ color: 'white' }}>{node.mark}</NativeText>}
  </View>;
}

export function KnowledgeCard({ node, compact = false }: { node: KnowledgeNode; compact?: boolean }) {
  const card = cards[node.id];
  return <View testID="knowledge-card" style={{ gap: spacing.sm }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <TopicArt node={node} size={compact ? 40 : 56} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm }}>
          {card && <NativeText variant="caption" style={{ fontWeight: '700', letterSpacing: 1 }}>No.{String(card.number).padStart(3, '0')}</NativeText>}
          <NativeText variant="caption" style={{ flexShrink: 1 }}>{node.category}</NativeText>
        </View>
        <NativeText variant={compact ? 'label' : 'title'} accessibilityRole="header">{node.name}</NativeText>
      </View>
    </View>
    <NativeText style={compact ? { fontSize: 16, lineHeight: 22 } : undefined}>{node.summary}</NativeText>
  </View>;
}
