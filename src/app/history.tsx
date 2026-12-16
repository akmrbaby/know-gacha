import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { NativeText } from '../components/native-ui/NativeText';
import { NavigationRow } from '../components/native-ui/NavigationRow';
import { TopicArt } from '../components/KnowledgeCard';
import { Action, Page } from '../components/ui';
import { findKeyword, keywords } from '../data/keywords';
import { useI18n } from '../i18n/I18nProvider';
import { translate } from '../i18n/translate';
import { baseGraph } from '../knowledge/base';
import { cards } from '../knowledge/cards';
import { collection } from '../knowledge/collection';
import { useProgress } from '../state/ProgressProvider';
import { spacing, useThemeColors } from '../theme';

function Filter({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: selected ? colors.accent : colors.surface }}>
    <NativeText variant="caption" style={{ color: selected ? colors.onAccent : colors.text, fontWeight: '600' }}>{title}</NativeText>
  </Pressable>;
}

export default function History() {
  const { progress, date, ready, error, retry } = useProgress();
  const { t } = useI18n();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [gallery, setGallery] = useState(view === 'collection');
  const [favorites, setFavorites] = useState(false);
  const [category, setCategory] = useState('');
  const { topics, categories, pairs } = useMemo(() =>
    collection(progress.openings.map(item => item.keywordId)), [progress.openings]);
  const search = query.trim().toLowerCase();
  function matches(id: string) {
    if (favorites && !progress.favorites?.includes(id)) return false;
    const word = findKeyword(id)!;
    if (gallery && category && word.category !== category) return false;
    return [word.name, word.category, translate(word.name, 'en'), translate(word.category, 'en')]
      .some(text => text.toLowerCase().includes(search));
  }
  const items = [...progress.openings].reverse().filter(item => matches(item.keywordId));
  const visible = topics.filter(word => matches(word.id));
  const open = (id: string) => router.push({ pathname: '/word/[id]', params: { id } });
  if (!ready) return <Page><NativeText>{error ?? '記録を読み込んでいます…'}</NativeText>{error && <Action title="読み込みを再試行" onPress={retry} />}</Page>;
  if (!progress.openings.length) return <Page><NativeText>まだ開封した知識はありません。</NativeText><Action title="今日の知識をひらく" onPress={() => router.replace('/')} /></Page>;
  return <Page>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      <Filter title="履歴" selected={!gallery} onPress={() => setGallery(false)} />
      <Filter title="図鑑" selected={gallery} onPress={() => setGallery(true)} />
      <Filter title="お気に入り" selected={favorites} onPress={() => setFavorites(!favorites)} />
    </View>
    {gallery && <View style={{ gap: spacing.sm }}>
      <NativeText variant="title">{`${topics.length} / ${keywords.length}語`}</NativeText>
      <NativeText variant="caption">{`${categories.length}分野・つながった組 ${pairs}件`}</NativeText>
      <ScrollView horizontal contentContainerStyle={{ gap: spacing.sm }}>
        <Filter title="全分野" selected={!category} onPress={() => setCategory('')} />
        {categories.map(group => <Filter key={group.name} title={group.name + '  ' + group.count + '/' + group.total}
          selected={category === group.name} onPress={() => setCategory(group.name)} />)}
      </ScrollView>
    </View>}
    <TextInput accessibilityLabel={t('知識を検索')} placeholder={t('語や分野で検索')} placeholderTextColor={colors.secondaryText}
      value={query} onChangeText={setQuery} autoCorrect={false} clearButtonMode="while-editing"
      style={{ color: colors.text, borderColor: colors.separator, borderWidth: 1, borderRadius: 14, padding: 14, minHeight: 48 }} />
    {!(gallery ? visible : items).length ? <>
      <NativeText>{favorites && !progress.favorites?.length ? '記事からお気に入りに追加できます。' : '一致する知識がありません。'}</NativeText>
      <Action title="絞り込みを解除" secondary onPress={() => { setQuery(''); setCategory(''); setFavorites(false); }} />
    </> : gallery ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {visible.map(word => <Pressable testID={'collection-' + word.id} key={word.id} accessibilityRole="button" onPress={() => open(word.id)}
        style={{ width: '48%', padding: 14, gap: 6, backgroundColor: colors.surface, borderRadius: 18 }}>
        <TopicArt node={baseGraph.nodes[word.id]} size={48} />
        <NativeText variant="caption">No.{String(cards[word.id].number).padStart(3, '0')}{progress.favorites?.includes(word.id) ? '  ★' : ''}</NativeText>
        <NativeText variant="label">{word.name}</NativeText>
      </Pressable>)}
    </View> : items.map((item, i) => {
      const word = findKeyword(item.keywordId)!;
      return <View key={item.keywordId} style={{ gap: spacing.sm }}>
        {(i === 0 || items[i-1].date !== item.date) && <NativeText variant="caption">{item.date === date ? '今日' : item.date}</NativeText>}
        <NavigationRow title={word.name} description={word.category} onPress={() => open(word.id)} />
        <NativeText numberOfLines={2} variant="caption">{word.introduction}</NativeText>
      </View>;
    })}
  </Page>;
}
