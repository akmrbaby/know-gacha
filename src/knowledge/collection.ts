import { keywords } from '../data/keywords';
import type { Opening } from '../state/progress';
import { baseGraph } from './base';
import { cards } from './cards';
import { discoveries } from './discoveries';

export function collection(ids: string[]) {
  const owned = new Set(ids);
  const topics = keywords.filter(word => owned.has(word.id))
    .sort((a, b) => cards[a.id].number - cards[b.id].number);
  const categories = [...new Set(topics.map(word => word.category))].map(name => ({
    name,
    count: topics.filter(word => word.category === name).length,
    total: keywords.filter(word => word.category === name).length,
  }));
  const current = topics.map(word => word.id);
  const pairs = current.reduce((total, id, i) =>
    total + discoveries(baseGraph, current.slice(0, i), id).length, 0);
  return { topics, categories, pairs };
}

export function milestone(count: number) {
  return count === 5 || count === 10 || count === keywords.length;
}

export function revisit(openings: Opening[], date: string, remaining: number) {
  if (remaining) return;
  const past = openings.filter(item => item.date < date);
  if (!past.length) return;
  // Calendar day index, independent of local time and daylight saving.
  return past[Math.floor(Date.parse(date) / 86400000) % past.length].keywordId;
}
