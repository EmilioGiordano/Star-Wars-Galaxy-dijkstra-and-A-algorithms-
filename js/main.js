import { state } from './state.js';
import { STAR_COUNT } from './constants.js';
import { worldX, worldY, buildGraph, startAlgo, drawPath } from './graph.js';
import {
  drawBackground, drawStars, drawEdges, drawNodes,
  drawStreaks, drawParticles, drawBloom,
  drawScanLine, drawChromaticAberration, drawMinimap,
  drawHeuristicLine,
} from './renderer.js';
import { bindEvents, bindButtons, scheduleAuto } from './events.js';
import { updateAlgoToggle, updateComparePanel } from './ui.js';

function init() {
  state.canvas   = document.getElementById('canvas');
  state.ctx      = state.canvas.getContext('2d');
  state.mmCanvas = document.getElementById('minimap');
  state.mmCtx    = state.mmCanvas.getContext('2d');

  resize();
  window.addEventListener('resize', resize);

  buildStars();
  buildGraph();
  centerCamera();
  bindEvents();
  bindButtons();
  updateAlgoToggle();
  updateComparePanel();

  requestAnimationFrame(loop);
}

function resize() {
  state.W = state.canvas.width  = window.innerWidth;
  state.H = state.canvas.height = window.innerHeight;
}

function centerCamera() {
  // Compute the graph centroid in world space and snap the camera to it.
  // worldX/worldY depend on W/H, so this must run after resize().
  const cx = state.nodes.reduce((s, n) => s + worldX(n.x), 0) / state.nodes.length;
  const cy = state.nodes.reduce((s, n) => s + worldY(n.y), 0) / state.nodes.length;
  state.camera.x  = cx;
  state.camera.y  = cy;
  state.camera.tx = cx;
  state.camera.ty = cy;
}

function buildStars() {
  state.stars = Array.from({ length: STAR_COUNT }, () => ({
    x:       Math.random(),
    y:       Math.random(),
    r:       Math.random() * 1.4 + 0.2,
    alpha:   Math.random() * 0.6 + 0.15,
    twinkle: Math.random() * Math.PI * 2,
    speed:   Math.random() * 0.02 + 0.005,
    layer:   Math.random(),
  }));
}

function loop(ts) {
  state.time = ts * 0.001;

  // Smooth camera lerp
  state.camera.x    += (state.camera.tx   - state.camera.x)    * 0.06;
  state.camera.y    += (state.camera.ty   - state.camera.y)    * 0.06;
  state.camera.zoom += (state.camera.tz   - state.camera.zoom) * 0.06;

  // Update world-space positions for all nodes
  state.nodes.forEach(n => {
    n.worldX = worldX(n.x);
    n.worldY = worldY(n.y);
  });

  // Advance scan animation; kick off algorithm when scan completes
  const { algo } = state;
  if (algo.phase === 'scanning') {
    algo.scanLine += state.W * 0.015;
    if (algo.scanLine > state.W * 1.2) {
      algo.scanLine = -1;
      startAlgo();
      algo.autoRunning = true;
      document.getElementById('btn-autorun').classList.add('active');
      scheduleAuto();
    }
  }

  // Frame-driven path drawing (fallback between setTimeout ticks)
  if (algo.phase === 'drawing') drawPath();

  // ── Draw ──────────────────────────────────────────────────────
  state.ctx.clearRect(0, 0, state.W, state.H);
  drawBackground();
  drawStars();
  drawEdges();
  drawStreaks();
  drawNodes();
  drawScanLine();
  drawHeuristicLine();
  drawParticles();
  drawBloom();
  drawChromaticAberration();
  drawMinimap();

  requestAnimationFrame(loop);
}

window.addEventListener('DOMContentLoaded', init);
