import { state } from './state.js';
import { hitNode, hitEdge, startAlgo, algoStep, drawPath, startScan } from './graph.js';
import { addLog, setStatus, updateHUD, updateAlgoToggle, updateComparePanel } from './ui.js';

// ─── Canvas events ────────────────────────────────────────────────
export function bindEvents() {
  const { canvas } = state;
  canvas.addEventListener('mousedown',    onMouseDown);
  canvas.addEventListener('mousemove',    onMouseMove);
  canvas.addEventListener('mouseup',      onMouseUp);
  canvas.addEventListener('wheel',        onWheel, { passive: false });
  canvas.addEventListener('contextmenu',  onRightClick);
}

function onMouseDown(e) {
  if (e.button !== 0) return;
  state.isDragging = false;
  state.dragStart  = { x: e.clientX, y: e.clientY };
  state.camStart   = { x: state.camera.x, y: state.camera.y };
  state.canvas.style.cursor = 'grabbing';
}

function onMouseMove(e) {
  if (e.buttons === 1) {
    const dx = e.clientX - state.dragStart.x;
    const dy = e.clientY - state.dragStart.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) state.isDragging = true;
    if (state.isDragging) {
      state.camera.x  = state.camStart.x - dx / state.camera.zoom;
      state.camera.y  = state.camStart.y - dy / state.camera.zoom;
      state.camera.tx = state.camera.x;
      state.camera.ty = state.camera.y;
    }
  }

  const n  = hitNode(e.clientX, e.clientY);
  const tt = document.getElementById('tooltip');
  if (n) {
    const d = state.algo.dist[n.id];
    tt.textContent = `${n.name}  ·  Dist: ${d !== undefined && d !== Infinity ? d + ' LY' : '—'}`;
    tt.style.display = 'block';
    tt.style.left    = (e.clientX + 14) + 'px';
    tt.style.top     = (e.clientY - 10) + 'px';
    state.canvas.style.cursor = state.isDragging ? 'grabbing' : 'pointer';
  } else {
    tt.style.display = 'none';
    state.canvas.style.cursor = state.isDragging ? 'grabbing' : 'crosshair';
  }
}

function onMouseUp(e) {
  state.canvas.style.cursor = 'crosshair';
  if (!state.isDragging && e.button === 0) handleNodeClick(e.clientX, e.clientY);
  state.isDragging = false;
}

function handleNodeClick(sx, sy) {
  const n = hitNode(sx, sy);
  if (!n) return;

  if (state.sourceId === null) {
    state.sourceId = n.id;
    addLog(`> ORIGIN SET: ${n.name.toUpperCase()}`, 'warn');
    setStatus('idle', 'SET DESTINATION');
  } else if (state.targetId === null && n.id !== state.sourceId) {
    state.targetId = n.id;
    // New pair — clear both stats so comparison panel resets
    state.lastStats.dijkstra = null;
    state.lastStats.astar    = null;
    updateComparePanel();
    addLog(`> DESTINATION SET: ${n.name.toUpperCase()}`, 'warn');
    startScan();
  } else {
    // Re-select: full reset, clear stats
    resetAll(false);
    state.sourceId = n.id;
    addLog(`> ORIGIN SET: ${n.name.toUpperCase()}`, 'warn');
    setStatus('idle', 'SET DESTINATION');
  }
}

function onWheel(e) {
  e.preventDefault();
  state.camera.tz = Math.max(0.3, Math.min(3, state.camera.tz * (e.deltaY > 0 ? 0.9 : 1.1)));
}

function onRightClick(e) {
  e.preventDefault();
  const edge = hitEdge(e.clientX, e.clientY);
  if (!edge) return;
  edge.w += 10;
  addLog(
    `> IMPERIAL BLOCKADE: ${state.nodes[edge.a].name}↔${state.nodes[edge.b].name} COST +10 (now ${edge.w})`,
    'warn'
  );
  if (state.sourceId !== null && state.targetId !== null) {
    addLog('> RECALCULATING ROUTE...', 'warn');
    startAlgo();
    if (state.algo.autoRunning) scheduleAuto();
  }
}

// ─── Buttons ──────────────────────────────────────────────────────
export function bindButtons() {
  // Algorithm toggle
  document.getElementById('btn-algo-toggle').addEventListener('click', () => {
    state.algoType = state.algoType === 'dijkstra' ? 'astar' : 'dijkstra';
    updateAlgoToggle();
    addLog(
      state.algoType === 'astar'
        ? '> SWITCHING TO A★ — HEURISTIC: EUCLIDEAN DISTANCE'
        : '> SWITCHING TO DIJKSTRA — UNIFORM COST SEARCH',
      'warn'
    );
    // Reset current run but keep planet selection so user can re-run immediately
    if (state.algo.phase !== 'idle' && state.algo.phase !== 'scanning') {
      resetAll(true);
    }
  });

  document.getElementById('btn-scan').addEventListener('click', () => {
    if (state.sourceId === null || state.targetId === null) {
      addLog('> ERROR: SELECT ORIGIN AND DESTINATION FIRST', 'error');
      return;
    }
    startScan();
  });

  document.getElementById('btn-step').addEventListener('click', () => {
    const { algo } = state;
    if (algo.phase === 'scanning') return;
    if (algo.phase === 'idle') {
      addLog('> ERROR: SELECT ORIGIN AND DESTINATION FIRST', 'error');
      return;
    }
    if (algo.phase !== 'running' && algo.phase !== 'stepping') startAlgo();
    algo.autoRunning = false;
    clearTimeout(algo.autoTimer);
    document.getElementById('btn-autorun').classList.remove('active');
    algo.phase = 'stepping';
    algoStep();
  });

  document.getElementById('btn-autorun').addEventListener('click', () => {
    const { algo } = state;
    if (state.sourceId === null || state.targetId === null) {
      addLog('> ERROR: SELECT ORIGIN AND DESTINATION FIRST', 'error');
      return;
    }
    if (algo.phase === 'scanning') return;

    // Re-run after completion
    if (algo.phase === 'done' || algo.phase === 'nopath') {
      resetAll(true);
      startAlgo();
      algo.autoRunning = true;
      document.getElementById('btn-autorun').classList.add('active');
      scheduleAuto();
      return;
    }

    if (algo.phase !== 'running' && algo.phase !== 'stepping') startAlgo();
    algo.autoRunning = !algo.autoRunning;
    document.getElementById('btn-autorun').classList.toggle('active', algo.autoRunning);
    if (algo.autoRunning) scheduleAuto();
    else clearTimeout(algo.autoTimer);
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    resetAll();
    addLog('> SYSTEM RESET — AWAITING NEW COORDINATES', 'dim');
    setStatus('idle', 'STANDBY');
  });
}

// ─── Auto-run scheduler ───────────────────────────────────────────
export function scheduleAuto() {
  const { algo } = state;
  if (!algo.autoRunning) return;
  const speed = +document.getElementById('speed-slider').value;
  const delay = Math.round(1000 / speed);

  algo.autoTimer = setTimeout(() => {
    if (algo.phase === 'drawing') {
      drawPath();
      scheduleAuto();
      return;
    }
    const cont = algoStep();
    if (cont) {
      scheduleAuto();
    } else if (algo.phase === 'drawing') {
      const id = setInterval(() => {
        drawPath();
        if (algo.phase !== 'drawing') clearInterval(id);
      }, 120);
    }
  }, delay);
}

// ─── Reset ────────────────────────────────────────────────────────
export function resetAll(keepSelection = false) {
  const { algo, anims } = state;

  clearTimeout(algo.autoTimer);
  Object.assign(algo, {
    phase: 'idle',
    dist: [], prev: [], settled: new Set(), heap: [],
    exploring: null, path: [], pathDrawn: 0,
    explored: 0, edgesScanned: 0,
    autoRunning: false, autoTimer: null,
  });

  document.getElementById('btn-autorun').classList.remove('active');

  state.nodes.forEach(n => (n.state = 'unvisited'));
  state.edges.forEach(e => { e.state = 'dormant'; e.w = e.baseW; });

  Object.keys(anims.nodeRings).forEach(k => delete anims.nodeRings[k]);
  Object.keys(anims.edgeWarp).forEach(k => delete anims.edgeWarp[k]);
  anims.streaks = [];
  anims.bloom = null;
  anims.particles = [];

  if (!keepSelection) {
    state.sourceId = null;
    state.targetId = null;
    state.lastStats.dijkstra = null;
    state.lastStats.astar    = null;
    updateComparePanel();
  }
  updateHUD();
  setStatus('idle', 'STANDBY');
}
