const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const cache = new Map();
function load(file) {
  const filename = path.resolve(file);
  if (cache.has(filename)) return cache.get(filename).exports;
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} }; cache.set(filename, module);
  new Function('require', 'module', 'exports', source)((id) => load(path.resolve(path.dirname(filename), id + '.ts')), module, module.exports);
  return module.exports;
}
const { demoGraph, demoOrder, demoView } = load('src/knowledge/demo.ts');
const { graphForAcquired, graphCounts, neighborhood } = load('src/knowledge/model.ts');
const { fitCamera, WORLD_CENTER, WORLD_SIZE } = load('src/graph/camera.ts');
const { baseGraph } = load('src/knowledge/base.ts');
const { visibleLabels } = load('src/graph/labels.ts');

test('screen label collisions preserve priority, account for measured large text, and cull offscreen labels', () => {
  const box = (id, x, y, width = 80, height = 24) => ({ id, x, y, width, height });
  assert.deepEqual(visibleLabels([box('selected', 30, 30), box('neighbor', 50, 40), box('other', 200, 30), box('offscreen', 500, 30)], 390, 844), { selected: true, other: true });
  assert.deepEqual(visibleLabels([box('large-text', 30, 30, 180, 90), box('below', 30, 100), box('clear', 30, 130)], 390, 844), { 'large-text': true, clear: true });
  assert.deepEqual(visibleLabels([box('partly-visible', -20, -10), box('outside', -200, 30)], 390, 844), { 'partly-visible': true });
});

test('normal Map joins acquired photography knowledge without exposing unopened knowledge', () => {
  const first = graphForAcquired(baseGraph, ['ethnography']);
  assert.ok(first.ids.includes('photography'),'retired topic is now available as a peripheral concept');
  assert.ok(!first.ids.includes('surrealism'));
  assert.ok(!first.edges.some(edge => edge.sourceId === 'surrealism'));
  const second = graphForAcquired(baseGraph, ['ethnography', 'surrealism', 'photography']);
  assert.equal(second.ids.filter(id => id === 'photography').length, 1);
  for (const id of ['ethnography', 'surrealism']) {
    const edge = second.edges.find(edge => edge.sourceId === id && edge.targetId === 'photography');
    assert.ok(edge && edge.evidence.length && edge.explanation);
  }
  assert.deepEqual(baseGraph.positions.photography, { x: 0, y: 40 });
  assert.equal(new Set(Object.values(baseGraph.positions).map(p => `${p.x},${p.y}`)).size, Object.keys(baseGraph.positions).length);
});

test('all fixture sizes are nested, have valid unique identities and deterministic coordinates', () => {
  assert.equal(new Set(demoOrder).size, 500);
  assert.equal(new Set(demoGraph.relations.map((edge) => edge.id)).size, demoGraph.relations.length);
  let previous = [];
  for (const count of [5, 6, 7, 8, 9, 10, 50, 100, 500]) {
    const view = demoView(count), counts = graphCounts(demoGraph, view);
    assert.equal(counts.acquired, count);
    assert.equal(counts.concepts, view.ids.length - count);
    assert.equal(counts.relations, view.edges.length);
    assert.ok(previous.every((id) => view.ids.includes(id)));
    previous = view.ids;
    for (const id of view.ids) {
      const node = demoGraph.nodes[id], p = demoGraph.positions[id];
      assert.ok(node && Number.isFinite(p.x) && Number.isFinite(p.y));
      assert.ok(Math.abs(p.x) < WORLD_CENTER && Math.abs(p.y) < WORLD_SIZE - WORLD_CENTER);
      if (node.provenance === 'sourced') assert.ok(node.evidence.length > 0);
      else assert.match(node.summary, /架空/);
    }
    for (const edge of view.edges) {
      assert.ok(view.ids.includes(edge.sourceId) && view.ids.includes(edge.targetId));
      assert.notEqual(edge.sourceId, edge.targetId);
      assert.ok(edge.type && edge.explanation && edge.label);
      if (edge.provenance === 'sourced') assert.ok(edge.evidence.length > 0);
      else assert.match(edge.explanation, /事実関係を表しません/);
    }
    // All node centers fit on a small portrait screen and landscape screen.
    for (const [width, height] of [[320, 480], [700, 320]]) {
      const camera = fitCamera(view.ids, width, height, demoGraph);
      for (const id of view.ids) {
        const p = demoGraph.positions[id];
        assert.ok(p.x * camera.scale + camera.x >= 0 && p.x * camera.scale + camera.x <= width);
        assert.ok(p.y * camera.scale + camera.y >= 0 && p.y * camera.scale + camera.y <= height);
      }
    }
  }
});
test('shared peripheral concepts bridge disciplines without duplicated nodes', () => {
  const ten = demoView(10);
  assert.equal(ten.ids.filter(id=>id==='photography').length,1);
  for(const id of ['ethnography','surrealism'])assert.ok(ten.edges.some(e=>e.sourceId===id&&e.targetId==='photography'));
  assert.equal(ten.ids.filter(id=>id==='perception-action').length,1);
  assert.ok(ten.edges.filter(e=>e.targetId==='perception-action').length>=3);
});
test('visibility never exposes unacquired knowledge relationships or links between two unacquired concepts', () => {
  assert.deepEqual(graphForAcquired(demoGraph, ['unknown']), { ids: [], edges: [] });
  for (let count = 5; count <= 10; count++) {
    const acquired = new Set(demoOrder.slice(0, count));
    const view = demoView(count);
    for (const id of view.ids) if (demoGraph.nodes[id].kind === 'knowledge') assert.ok(acquired.has(id));
    for (const edge of view.edges) {
      const a = demoGraph.nodes[edge.sourceId], b = demoGraph.nodes[edge.targetId];
      assert.ok(acquired.has(a.id) || acquired.has(b.id));
      if (a.kind === 'knowledge') assert.ok(acquired.has(a.id));
      if (b.kind === 'knowledge') assert.ok(acquired.has(b.id));
    }
  }
  const isolated = { ...demoGraph, relations: [] };
  assert.deepEqual(graphForAcquired(isolated, ['ccd']).ids, ['ccd']);
});
test('neighborhood is restricted to the currently disclosed graph, including edge selection', () => {
  const view = demoView(6);
  for (const selected of ['light', view.edges[0].id]) {
    const nearby = neighborhood(view, selected);
    assert.ok(nearby.ids.length < view.ids.length);
    assert.ok(nearby.ids.every((id) => view.ids.includes(id)));
    assert.ok(nearby.edges.every((edge) => view.edges.includes(edge)));
  }
});
test('demo transitions are independent of the persisted acquisition ledger', () => {
  const { emptyProgress, openForDate, restoreProgress } = load('src/state/progress.ts');
  const state = openForDate(emptyProgress(9,'2026-11-07'), '2026-11-07', () => 0);
  const saved = JSON.stringify(state);
  Object.freeze(state.openings); Object.freeze(state);
  for (const count of [5, 6, 7, 8, 9, 10, 50, 100, 500, 5]) demoView(count);
  assert.equal(JSON.stringify(state), saved);
  assert.deepEqual(restoreProgress(saved), state);
  assert.equal(demoOrder.slice(0, 10).filter((id) => demoGraph.nodes[id].provenance === 'sourced').length, 10);
  assert.equal(demoOrder.filter((id) => demoGraph.nodes[id].provenance === 'fixture').length, 500 - keywords.length);
  for (const count of [0, 4, 501, 5.5, NaN]) assert.throws(() => demoView(count));
});

const { discoveries, drawPool } = load('src/knowledge/discoveries.ts');
const { keywords } = load('src/data/keywords.ts');
const { cards } = load('src/knowledge/cards.ts');
const topicIds = keywords.map(word => word.id);

test('all draws have distinct permanent card numbers and illustrations', () => {
  assert.equal(cards.emergence.number, 18);
  assert.equal(new Set(topicIds.map(id => cards[id].number)).size, topicIds.length);
  assert.equal(new Set(topicIds.map(id => cards[id].path)).size, topicIds.length);
});

test('discoveries use visible concepts and preserve the direction of the original edges', () => {
  const [photo] = discoveries(baseGraph, ['ethnography'], 'surrealism');
  assert.equal(photo.other, 'ethnography');
  assert.equal(photo.via, 'photography');
  assert.deepEqual(photo.edges.map(e => e.id), ['surrealism-photography', 'ethnography-photography']);
  assert.deepEqual(discoveries(baseGraph, ['ethnography'], 'ethnography'), []);
  assert.deepEqual(discoveries(baseGraph, [], 'ethnography'), []);
  assert.equal(discoveries(baseGraph, ['photography'], 'ethnography')[0].other, 'photography');
  const direct = {id: 'reverse', sourceId:'ethnography', targetId:'surrealism'};
  const graph = {...baseGraph, relations:[...baseGraph.relations,direct]};
  assert.deepEqual(discoveries(graph,['ethnography','ethnography'],'surrealism'), [{other:'ethnography',edges:[direct]}]);
  const hidden = {...baseGraph, nodes:{...baseGraph.nodes, photography:{kind:'knowledge'}}};
  assert.deepEqual(discoveries(hidden, ['ethnography'], 'surrealism'), []);
});

test('all starting topics and every permitted second and third draw yield a linked pair', () => {
  const pool = opened => drawPool(baseGraph, opened, topicIds.filter(id => !opened.includes(id)));
  assert.deepEqual(pool([]), topicIds);
  for (const a of topicIds) {
    assert.ok(pool([a]).length);
    for (const b of pool([a])) {
      const pair = discoveries(baseGraph,[a],b).length;
      const third = pool([a,b]);
      assert.ok(third.length);
      if (pair) assert.equal(third.length,topicIds.length - 2);
      for (const c of third) {
        assert.ok(pair || discoveries(baseGraph,[a,b],c).length, [a,b,c].join(','));
      }
    }
  }
  assert.equal(pool(topicIds.slice(0,3)).length, topicIds.length - 3);
  const isolated = {...baseGraph,relations:[]};
  assert.deepEqual(drawPool(isolated, [topicIds[0]], topicIds.slice(1,4)), topicIds.slice(1,4));
});

test('cross-field links are visible only with both endpoints and reduce the initial 30 to seven groups', () => {
  const ids = topicIds.filter(id => cards[id].number <= 30);
  for (const [a,b] of [['user-centered-design','affordance'],['performativity','social-construction'],['bricolage','dada']]) {
    const [link] = discoveries(baseGraph, [a], b);
    assert.equal(link.other, a);
    assert.equal(link.edges[0].evidence.length, 2);
    assert.ok(!graphForAcquired(baseGraph, [a]).ids.includes(b));
    assert.ok(!graphForAcquired(baseGraph, [b]).ids.includes(a));
  }
  const view = graphForAcquired(baseGraph, ids);
  const groups = view.ids.map(id => new Set([id]));
  for (const edge of view.edges) {
    const a = groups.find(set=>set.has(edge.sourceId)), b = groups.find(set=>set.has(edge.targetId));
    if (a === b) continue;
    for (const id of b) a.add(id);
    groups.splice(groups.indexOf(b), 1);
  }
  assert.equal(groups.length,7);
});

test('collection excludes retired IDs, counts each pair once and suggests only earlier draws', () => {
  const {collection, revisit, milestone} = load('src/knowledge/collection.ts');
  const ids = ['ethnography','photography','surrealism','ccd'];
  const items = ids.map((keywordId,i)=>({keywordId,date:'2026-11-0'+(i+1)}));
  const book = collection(ids);
  assert.equal(book.topics.length,3);
  assert.equal(book.pairs,3);
  assert.equal(book.categories.reduce((n,c)=>n+c.count,0),3);
  assert.equal(revisit(items,'2026-11-01',0),undefined);
  assert.equal(revisit(items,'2026-11-02',0),'ethnography');
  assert.equal(revisit(items,'2026-11-02',1),undefined);
  assert.notEqual(revisit(items,'2026-11-04',0),'ccd');
  assert.deepEqual([4,5,9,10,topicIds.length].map(milestone),[false,true,false,true,true]);
});

test('share card line breaks retain all text in both languages', () => {
  const {shareLines} = load('src/knowledge/shareLines.ts');
  const english = JSON.parse(fs.readFileSync('src/i18n/content-en.json','utf8')).topics;
  for (const word of load('src/data/keywords.ts').allKeywords) {
    for (const content of [word, english[word.id]]) {
      for (const [field,limit] of [['name',10],['category',20],['introduction',15]]) {
        const text=content[field];
        assert.equal(shareLines(text,limit).join('').replaceAll(' ',''),text.replaceAll(' ',''));
      }
    }
  }
});
