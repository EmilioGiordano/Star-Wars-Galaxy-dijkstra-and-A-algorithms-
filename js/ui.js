import { state } from './state.js';

const logQueue = [];
let isTyping = false;
const MAX_LOG_ENTRIES = 150;

// ─── Log ─────────────────────────────────────────────────────────
export function addLog(text, type = 'normal') {
  logQueue.push({ text, type });
  if (!isTyping) typeNext();
}

function typeNext() {
  if (!logQueue.length) { isTyping = false; return; }
  isTyping = true;
  const { text, type } = logQueue.shift();
  const container = document.getElementById('log-container');

  // Cap DOM entries
  const entries = container.querySelectorAll('.log-entry');
  if (entries.length > MAX_LOG_ENTRIES) entries[0].remove();

  const oldCursor = container.querySelector('.cursor');
  if (oldCursor) oldCursor.remove();

  const entry = document.createElement('div');
  const cls = { success: 'success', error: 'error', warn: 'warn', dim: 'dim' }[type] ?? '';
  entry.className = `log-entry${cls ? ' ' + cls : ''}`;
  container.appendChild(entry);

  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  container.appendChild(cursor);

  // Sync with algorithm speed: skip typing animation when there's a backlog
  // or when the algorithm is auto-running so the log stays in step with the UI.
  const instant = logQueue.length > 0 || state.algo.autoRunning;

  if (instant) {
    entry.textContent = text;
    container.scrollTop = container.scrollHeight;
    setTimeout(typeNext, 0);
    return;
  }

  // Typing animation only for the last queued message (idle / step mode)
  let i = 0;
  const interval = setInterval(() => {
    entry.textContent = text.slice(0, i++);
    container.scrollTop = container.scrollHeight;
    if (i > text.length) {
      clearInterval(interval);
      setTimeout(typeNext, 60);
    }
  }, 18);
}

// ─── HUD ─────────────────────────────────────────────────────────
export function updateHUD() {
  const { algo, nodes, targetId } = state;
  const ring = document.getElementById('progress-ring');
  if (!ring) return;

  const circumf = 138.2;
  ring.style.strokeDashoffset = circumf - (algo.explored / nodes.length) * circumf;
  document.getElementById('hud-explored').textContent = algo.explored;

  const dist = (targetId !== null && algo.dist[targetId] !== undefined && algo.dist[targetId] !== Infinity)
    ? algo.dist[targetId] : '—';
  document.getElementById('hud-distance').textContent = dist;
  document.getElementById('hud-edges').textContent = algo.edgesScanned;
}

// ─── Status badge ────────────────────────────────────────────────
export function setStatus(cls, text) {
  const el = document.getElementById('status-badge');
  if (!el) return;
  el.className = cls;
  el.textContent = text;
}

// ─── Algorithm toggle label ───────────────────────────────────────
export function updateAlgoToggle() {
  const btn = document.getElementById('btn-algo-toggle');
  if (!btn) return;
  const isDijkstra = state.algoType === 'dijkstra';
  btn.textContent  = isDijkstra ? 'DIJKSTRA' : 'A★';
  btn.dataset.algo = state.algoType;
}

// ─── Comparison panel ─────────────────────────────────────────────
export function updateComparePanel() {
  const panel = document.getElementById('compare-panel');
  if (!panel) return;
  const { dijkstra: d, astar: a } = state.lastStats;

  if (!d && !a) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');

  const set = (id, val, win) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = val ?? '—';
    el.classList.toggle('winner', !!win);
  };

  const dWinsNodes = d && a && d.explored    <= a.explored;
  const aWinsNodes = d && a && a.explored    <  d.explored;
  const dWinsEdges = d && a && d.edgesScanned <= a.edgesScanned;
  const aWinsEdges = d && a && a.edgesScanned <  d.edgesScanned;

  set('cp-nodes-d', d?.explored,     dWinsNodes);
  set('cp-nodes-a', a?.explored,     aWinsNodes);
  set('cp-edges-d', d?.edgesScanned, dWinsEdges);
  set('cp-edges-a', a?.edgesScanned, aWinsEdges);
  set('cp-cost-d',  d?.dist,         false);
  set('cp-cost-a',  a?.dist,         false);

  const verdict = document.getElementById('cp-verdict');
  if (!verdict) return;
  if (d && a) {
    const saved = d.explored - a.explored;
    verdict.textContent = saved > 0
      ? `A★ SETTLED ${saved} FEWER NODE${saved > 1 ? 'S' : ''} — SAME OPTIMAL COST`
      : saved < 0
      ? `DIJKSTRA SETTLED ${-saved} FEWER NODE${-saved > 1 ? 'S' : ''}`
      : 'IDENTICAL EXPLORATION — PATHS MATCH';
    verdict.className = 'cp-verdict ready';
  } else {
    verdict.textContent = `RUN ${d ? 'A★' : 'DIJKSTRA'} TO COMPARE`;
    verdict.className = 'cp-verdict pending';
  }
}
