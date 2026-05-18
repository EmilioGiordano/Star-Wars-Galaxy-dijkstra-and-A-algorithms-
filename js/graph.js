import { state } from './state.js';
import { C, NODE_R, NODES_DEF, EDGES_DEF } from './constants.js';
import { addLog, setStatus, updateHUD, updateComparePanel } from './ui.js';

// Admissible heuristic scale — below the minimum (weight / dist) ratio across all edges (~38)
const HEURISTIC_SCALE = 30;
export function heuristic(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy) * HEURISTIC_SCALE;
}

// ─── Coordinate helpers ───────────────────────────────────────────
export function worldX(nx) { return nx * state.W * 0.78 + state.W * 0.11; }
export function worldY(ny) { return ny * state.H * 0.75 + state.H * 0.12; }

export function toScreen(wx, wy) {
  return {
    x: (wx - state.camera.x) * state.camera.zoom + state.W / 2,
    y: (wy - state.camera.y) * state.camera.zoom + state.H / 2,
  };
}

export function fromScreen(sx, sy) {
  return {
    x: (sx - state.W / 2) / state.camera.zoom + state.camera.x,
    y: (sy - state.H / 2) / state.camera.zoom + state.camera.y,
  };
}

export function getEdgeNodes(e) {
  return { nA: state.nodes[e.a], nB: state.nodes[e.b] };
}

export function edgeKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }

function adjList() {
  const adj = Array.from({ length: state.nodes.length }, () => []);
  state.edges.forEach(e => {
    adj[e.a].push({ to: e.b, w: e.w, edge: e });
    adj[e.b].push({ to: e.a, w: e.w, edge: e });
  });
  return adj;
}

// ─── Hit detection ────────────────────────────────────────────────
export function hitNode(sx, sy) {
  const w = fromScreen(sx, sy);
  let best = null, bestD = Infinity;
  state.nodes.forEach(n => {
    const dx = n.worldX - w.x, dy = n.worldY - w.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < NODE_R / state.camera.zoom * 1.8 && d < bestD) { best = n; bestD = d; }
  });
  return best;
}

export function hitEdge(sx, sy) {
  const w = fromScreen(sx, sy);
  let best = null, bestD = Infinity;
  state.edges.forEach(e => {
    const { nA, nB } = getEdgeNodes(e);
    const mx = (nA.worldX + nB.worldX) / 2;
    const my = (nA.worldY + nB.worldY) / 2;
    const dx = mx - w.x, dy = my - w.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 40 / state.camera.zoom && d < bestD) { best = e; bestD = d; }
  });
  return best;
}

// ─── Graph init ───────────────────────────────────────────────────
export function buildGraph() {
  state.nodes = NODES_DEF.map(n => ({
    ...n,
    state: 'unvisited',
    worldX: 0,
    worldY: 0,
    orbitOffset: Math.random() * Math.PI * 2,
    flickerT:    Math.random() * Math.PI * 2,
  }));
  state.edges = EDGES_DEF.map((e, i) => ({
    ...e,
    id: i,
    baseW: e.w,
    state: 'dormant',
  }));
}

// ─── Min-heap ─────────────────────────────────────────────────────
function heapPush(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p].d <= heap[i].d) break;
    [heap[p], heap[i]] = [heap[i], heap[p]];
    i = p;
  }
}

function heapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    while (true) {
      const l = 2 * i + 1, r = 2 * i + 2;
      let s = i;
      if (l < heap.length && heap[l].d < heap[s].d) s = l;
      if (r < heap.length && heap[r].d < heap[s].d) s = r;
      if (s === i) break;
      [heap[i], heap[s]] = [heap[s], heap[i]];
      i = s;
    }
  }
  return top;
}

// ─── Dijkstra / A* ────────────────────────────────────────────────
export function startAlgo() {
  const { sourceId, targetId, nodes, edges, algo, anims, algoType } = state;
  if (sourceId === null || targetId === null) return;

  algo.dist = new Array(nodes.length).fill(Infinity);
  algo.prev = new Array(nodes.length).fill(-1);
  algo.settled = new Set();
  algo.heap = [];
  algo.exploring = null;
  algo.path = [];
  algo.pathDrawn = 0;
  algo.explored = 0;
  algo.edgesScanned = 0;

  nodes.forEach(n => (n.state = 'unvisited'));
  edges.forEach(e => (e.state = 'dormant'));
  Object.keys(anims.nodeRings).forEach(k => delete anims.nodeRings[k]);
  Object.keys(anims.edgeWarp).forEach(k => delete anims.edgeWarp[k]);
  anims.streaks = [];
  anims.bloom = null;

  algo.dist[sourceId] = 0;
  // A* uses f = g + h as heap priority; Dijkstra uses g only (h = 0)
  const initPriority = algoType === 'astar'
    ? heuristic(nodes[sourceId], nodes[targetId])
    : 0;
  heapPush(algo.heap, { id: sourceId, d: initPriority });
  algo.phase = 'running';
  setStatus('calc', 'CALCULATING...');
  updateHUD();
}

export function algoStep() {
  const { algo, nodes, anims, sourceId, targetId, algoType } = state;
  if (algo.phase !== 'running' && algo.phase !== 'stepping') return false;
  if (!algo.heap.length) { finishNoPath(); return false; }

  const { id: u } = heapPop(algo.heap);
  if (algo.settled.has(u)) return true;

  algo.settled.add(u);
  algo.exploring = u;
  algo.explored++;
  nodes[u].state = u === sourceId ? 'start' : 'settled';
  anims.nodeRings[u] = { r: NODE_R * 1.2, alpha: 1 };

  // A* streak is violet; Dijkstra is cyan — so the two algorithms look distinct
  const streakCol = algoType === 'astar' ? '#aa55ff' : C.cyanB;

  adjList()[u].forEach(({ to: v, w, edge }) => {
    algo.edgesScanned++;
    edge.state = 'active';
    anims.edgeWarp[edgeKey(u, v)] = { t: 0 };

    // Always use stored g cost (algo.dist[u]), not the heap priority (which for A* is f = g+h)
    const nd = algo.dist[u] + w;
    if (nd < algo.dist[v]) {
      algo.dist[v] = nd;
      algo.prev[v] = u;
      anims.streaks.push({
        x1: nodes[u].worldX, y1: nodes[u].worldY,
        x2: nodes[v].worldX, y2: nodes[v].worldY,
        t: 0, col: streakCol,
      });
      addLog(`> SCANNING ${nodes[v].name.toUpperCase()}... DIST ${nd} | PREV: ${nodes[u].name.toUpperCase()}`);
      const priority = algoType === 'astar'
        ? nd + heuristic(nodes[v], nodes[targetId])
        : nd;
      heapPush(algo.heap, { id: v, d: priority });
    } else {
      edge.state = 'relaxed';
    }
  });

  updateHUD();
  if (u === targetId) { buildPath(); return false; }
  return true;
}

function buildPath() {
  const { algo, nodes, edges, sourceId, targetId } = state;
  const path = [];
  let cur = targetId;
  while (cur !== -1) { path.unshift(cur); cur = algo.prev[cur]; }
  if (path[0] !== sourceId) { finishNoPath(); return; }

  algo.path = path;
  algo.pathDrawn = 0;
  algo.phase = 'drawing';
  algo.pathAnimT = 0;
  edges.forEach(e => { if (e.state !== 'path') e.state = 'relaxed'; });
  addLog(`> ROUTE CONFIRMED — ${algo.dist[targetId]} LIGHT-YEARS`, 'success');
  addLog(`> PATH: ${path.map(i => nodes[i].name).join(' → ')}`, 'success');
  setStatus('done', 'ROUTE CONFIRMED');

  // Save stats for comparison panel
  state.lastStats[state.algoType] = {
    explored:     algo.explored,
    edgesScanned: algo.edgesScanned,
    dist:         algo.dist[targetId],
  };
  updateComparePanel();
}

function finishNoPath() {
  state.algo.phase = 'nopath';
  addLog('> ERROR: NO VIABLE ROUTE FOUND', 'error');
  setStatus('nopath', 'NO ROUTE');
}

export function drawPath() {
  const { algo, nodes, edges, anims, targetId } = state;
  if (algo.phase !== 'drawing') return;

  algo.pathAnimT += 0.04;
  if (algo.pathAnimT < 1) return;
  algo.pathAnimT = 0;

  if (algo.pathDrawn >= algo.path.length - 1) return;

  const a = algo.path[algo.pathDrawn];
  const b = algo.path[algo.pathDrawn + 1];

  edges.forEach(e => {
    if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) e.state = 'path';
  });
  nodes[b].state = 'path';
  algo.pathDrawn++;

  anims.streaks.push({
    x1: nodes[a].worldX, y1: nodes[a].worldY,
    x2: nodes[b].worldX, y2: nodes[b].worldY,
    t: 0, col: C.gold,
  });

  if (algo.pathDrawn >= algo.path.length - 1) {
    algo.phase = 'done';
    triggerBloom(nodes[targetId]);
    cameraPanToPath();
    updateHUD();
  }
}

function triggerBloom(node) {
  const { anims } = state;
  anims.bloom = { x: node.worldX, y: node.worldY, t: 0 };
  for (let i = 0; i < 30; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = Math.random() * 1.5 + 0.5;
    anims.particles.push({
      x: node.worldX, y: node.worldY,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      alpha: 1, col: Math.random() < 0.5 ? C.gold : C.copper,
    });
  }
}

export function cameraPanToPath() {
  const { algo, nodes, camera, W, H } = state;
  if (!algo.path.length) return;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  algo.path.forEach(id => {
    const n = nodes[id];
    minX = Math.min(minX, n.worldX); maxX = Math.max(maxX, n.worldX);
    minY = Math.min(minY, n.worldY); maxY = Math.max(maxY, n.worldY);
  });
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const margin = 80;
  const zx = (W - margin * 2) / ((maxX - minX) || 1);
  const zy = (H - margin * 2) / ((maxY - minY) || 1);
  camera.tx = cx;
  camera.ty = cy;
  camera.tz = Math.min(1.5, Math.max(0.5, Math.min(zx, zy)));
}

export function startScan() {
  const { algo, W } = state;
  algo.scanLine = -W;
  algo.phase = 'scanning';
  setStatus('scan', 'BD-1 SCANNING...');
  addLog('> INITIATING BD-1 SECTOR SCAN...', 'warn');
  addLog('> MAPPING HYPERSPACE LANES...', 'warn');
}
