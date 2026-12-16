import { graphForAcquired, type GraphRelation, type KnowledgeGraph } from './model';

export type Discovery = { other: string; via?: string; edges: GraphRelation[] };

function neighbors(edges: GraphRelation[], id: string) {
  const result = new Map<string, GraphRelation>();
  for (const edge of edges) {
    if (edge.sourceId === id) result.set(edge.targetId, edge);
    if (edge.targetId === id) result.set(edge.sourceId, edge);
  }
  return result;
}

// One explanation per acquired topic, preferring a direct connection.
// Keep the original edge orientation so the sheet can show the source's wording.
export function discoveries(graph: KnowledgeGraph, previous: string[], id: string): Discovery[] {
  if (!previous.length || previous.includes(id) || graph.nodes[id]?.kind !== 'knowledge') return [];
  const { edges } = graphForAcquired(graph, [...previous, id]);
  const current = neighbors(edges, id);
  const result: Discovery[] = [];
  for (const other of new Set(previous)) {
    if (graph.nodes[other]?.kind !== 'knowledge' && !graph.nodes[other]?.archived) continue;
    const direct = current.get(other);
    if (direct) {
      result.push({ other, edges: [direct] });
      continue;
    }
    const earlier = neighbors(edges, other);
    for (const [via, first] of current) {
      const second = earlier.get(via);
      if (second && graph.nodes[via]?.kind === 'concept') {
        result.push({ other, via, edges: [first, second] });
        break;
      }
    }
  }
  return result;
}

export function drawPool(graph: KnowledgeGraph, opened: string[], remaining: string[]) {
  if (opened.length === 0 || opened.length >= 3) return remaining;
  if (opened.length === 2 && discoveries(graph, [opened[0]], opened[1]).length) return remaining;
  const connected = remaining.filter(id => discoveries(graph, opened, id).length);
  if (connected.length) return connected;

  // Even an isolated first draw can be followed by a connected pair.
  if (opened.length === 1) {
    const pairs = remaining.filter(id => remaining.some(other => discoveries(graph, [id], other).length));
    if (pairs.length) return pairs;
  }
  return remaining;
}
