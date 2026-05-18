import { state } from './state.js';
import { C, NODE_R } from './constants.js';
import { toScreen, getEdgeNodes, edgeKey, heuristic } from './graph.js';

export function drawBackground() {
  const { ctx, W, H } = state;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
}

export function drawStars() {
  const { ctx, stars, W, H, camera, time } = state;
  stars.forEach(s => {
    const parallax = 1 - s.layer * 0.3;
    const sx = ((s.x * W - camera.x * parallax * 0.08) % W + W) % W;
    const sy = ((s.y * H - camera.y * parallax * 0.08) % H + H) % H;
    const tw = Math.sin(time * s.speed * 10 + s.twinkle) * 0.3 + 0.7;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * tw, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200,210,230,${s.alpha * tw * 0.7})`;
    ctx.fill();
  });
}

export function drawEdges() {
  const { ctx, edges, anims, camera } = state;
  edges.forEach(e => {
    const { nA, nB } = getEdgeNodes(e);
    const sA = toScreen(nA.worldX, nA.worldY);
    const sB = toScreen(nB.worldX, nB.worldY);

    const mx = (sA.x + sB.x) / 2;
    const my = (sA.y + sB.y) / 2;
    const dx = sB.x - sA.x, dy = sB.y - sA.y;
    const perp = Math.atan2(dy, dx) + Math.PI / 2;
    const curv = Math.sqrt(dx * dx + dy * dy) * 0.15;
    const cpX = mx + Math.cos(perp) * curv;
    const cpY = my + Math.sin(perp) * curv;

    const warp = anims.edgeWarp[edgeKey(e.a, e.b)];
    if (warp) warp.t += 0.04;

    let strokeColor, lineW, alpha, dash, dashOffset;
    switch (e.state) {
      case 'dormant':
        strokeColor = C.gold; alpha = 0.22; lineW = 1.2; dash = []; dashOffset = 0; break;
      case 'active':
        strokeColor = C.cyanB; alpha = 0.8; lineW = 2.5;
        dash = [8, 6]; dashOffset = -(warp ? warp.t * 60 : 0); break;
      case 'relaxed':
        strokeColor = C.electric; alpha = 0.35; lineW = 1.5; dash = []; dashOffset = 0; break;
      case 'path':
        strokeColor = C.gold; alpha = 1; lineW = 4; dash = []; dashOffset = 0; break;
      default:
        strokeColor = C.gold; alpha = 0.18; lineW = 1; dash = []; dashOffset = 0;
    }

    ctx.save();
    ctx.shadowBlur  = e.state === 'path' ? 18 : e.state === 'active' ? 12 : 0;
    ctx.shadowColor = strokeColor;

    const passes = e.state === 'dormant' ? 1 : 2;
    for (let pass = 0; pass < passes; pass++) {
      ctx.globalAlpha   = pass === 1 ? alpha * 0.35 : alpha;
      ctx.strokeStyle   = strokeColor;
      ctx.lineWidth     = pass === 1 ? lineW * 3 : lineW;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = dashOffset;
      ctx.beginPath();
      ctx.moveTo(sA.x, sA.y);
      ctx.quadraticCurveTo(cpX, cpY, sB.x, sB.y);
      ctx.stroke();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);

    // Floating weight label
    ctx.save();
    ctx.globalAlpha = e.state === 'active' ? 0.95 : 0.55;
    ctx.font = `bold ${Math.round(10 * camera.zoom)}px 'Exo 2'`;
    ctx.fillStyle = e.state === 'path' ? C.gold : C.cyanB;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (e.state === 'path' || e.state === 'active') {
      ctx.shadowBlur = 6;
      ctx.shadowColor = ctx.fillStyle;
    }
    ctx.fillText(e.w, cpX, cpY - 6);
    ctx.restore();
  });
}

export function drawNodes() {
  const { nodes, camera } = state;
  const r = NODE_R * camera.zoom;
  nodes.forEach(n => {
    const s = toScreen(n.worldX, n.worldY);
    drawNode(n, s.x, s.y, r);
  });
}

function drawNode(n, sx, sy, r) {
  const { ctx, sourceId, targetId, anims, time, algo, camera } = state;
  const isSource = n.id === sourceId;
  const isTarget = n.id === targetId;
  const ring = anims.nodeRings[n.id];

  // Resolve color for current state
  let coreColor, glowColor, glowStrength;
  if (n.state === 'path' || (isTarget && algo.phase === 'done')) {
    coreColor = C.gold;    glowColor = C.gold;    glowStrength = 20;
  } else if (isSource) {
    coreColor = C.copper;  glowColor = C.copper;  glowStrength = 14;
  } else if (n.state === 'exploring') {
    coreColor = C.cyanB;   glowColor = C.cyan;    glowStrength = 22;
  } else if (n.state === 'settled' || n.state === 'start') {
    coreColor = C.electric; glowColor = C.electric; glowStrength = 10;
  } else {
    const f = Math.sin(time * 3.5 + n.flickerT) * 0.3 + 0.7;
    coreColor = `rgba(100,30,30,${f})`;
    glowColor = C.crimson; glowStrength = 4;
  }

  // Expanding radar ring
  if (ring) {
    ring.r    += 1.2;
    ring.alpha -= 0.025;
    if (ring.alpha <= 0) {
      delete anims.nodeRings[n.id];
    } else {
      ctx.save();
      ctx.globalAlpha = ring.alpha * 0.5;
      ctx.strokeStyle = C.cyanB;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, ring.r * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Target: pulsing beacon rings
  if (isTarget) {
    for (let i = 0; i < 3; i++) {
      const offset = (time * 0.8 + i * 0.6) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - offset) * 0.4;
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, r * (1 + offset * 1.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Source: breathing pulse
  if (isSource) {
    const pulse = Math.sin(time * 2) * 0.4 + 0.6;
    ctx.save();
    ctx.globalAlpha = pulse * 0.3;
    ctx.strokeStyle = C.copper;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Outer glow (blurred layer)
  ctx.save();
  ctx.shadowBlur = glowStrength;
  ctx.shadowColor = glowColor;
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wireframe sphere — circle + two tilted ellipses
  ctx.save();
  ctx.shadowBlur = glowStrength * 0.7;
  ctx.shadowColor = glowColor;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.35, Math.PI / 4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Animated orbital rings
  const orbitColor = n.state === 'path' ? C.gold : n.state === 'settled' ? C.electric : C.cyan;
  ctx.save();
  ctx.strokeStyle = orbitColor;
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = n.state === 'unvisited' ? 0.15 : 0.5;
  ctx.shadowBlur = 5;
  ctx.shadowColor = orbitColor;

  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -time * 8;
  ctx.beginPath();
  ctx.ellipse(sx, sy, r * 1.45, r * 0.45, n.orbitOffset + time * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([3, 5]);
  ctx.lineDashOffset = time * 6;
  ctx.beginPath();
  ctx.ellipse(sx, sy, r * 1.65, r * 0.32, n.orbitOffset - time * 0.3 + Math.PI / 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();

  // Core dot
  ctx.save();
  ctx.fillStyle = coreColor;
  ctx.shadowBlur = 8;
  ctx.shadowColor = glowColor;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Planet label
  ctx.save();
  const fontSize = Math.max(9, Math.round(11 * camera.zoom));
  ctx.font = `600 ${fontSize}px 'Exo 2'`;
  ctx.fillStyle  = n.state === 'path' ? C.gold : n.state === 'settled' ? C.electric : C.white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowBlur = 6;
  ctx.shadowColor = glowColor;
  ctx.globalAlpha = n.state === 'unvisited' ? 0.5 : 0.9;
  ctx.fillText(n.name.toUpperCase(), sx, sy + r + 5);
  ctx.restore();

  // Icons
  if (isSource) {
    ctx.save();
    ctx.font = `${Math.round(r * 0.7)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.copper; ctx.shadowBlur = 8; ctx.shadowColor = C.copper;
    ctx.fillText('⊛', sx, sy);
    ctx.restore();
  }
  if (isTarget) {
    ctx.save();
    ctx.font = `${Math.round(r * 0.7)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.gold; ctx.shadowBlur = 10; ctx.shadowColor = C.gold;
    ctx.fillText('◎', sx, sy);
    ctx.restore();
  }
}

export function drawStreaks() {
  const { ctx, anims } = state;
  anims.streaks = anims.streaks.filter(s => s.t < 1.2);
  anims.streaks.forEach(s => {
    s.t += 0.07;
    const t   = Math.min(s.t, 1);
    const sA  = toScreen(s.x1, s.y1);
    const sB  = toScreen(s.x2, s.y2);
    const ex  = sA.x + (sB.x - sA.x) * t;
    const ey  = sA.y + (sB.y - sA.y) * t;
    const fade = s.t > 0.7 ? (s.t - 0.7) / 0.5 : 0;

    ctx.save();
    const grad = ctx.createLinearGradient(sA.x, sA.y, ex, ey);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(0.3, s.col);
    grad.addColorStop(1, '#ffffff');
    ctx.globalAlpha = (1 - fade) * 0.9;
    ctx.strokeStyle = grad;
    ctx.lineWidth = s.col === C.gold ? 3 : 2;
    ctx.shadowBlur = 12;
    ctx.shadowColor = s.col;
    ctx.beginPath();
    ctx.moveTo(sA.x, sA.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  });
}

export function drawParticles() {
  const { ctx, anims, camera } = state;
  anims.particles = anims.particles.filter(p => p.alpha > 0.02);
  anims.particles.forEach(p => {
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.96; p.vy *= 0.96;
    p.alpha *= 0.94;
    const s = toScreen(p.x, p.y);
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.col;
    ctx.shadowBlur = 6;
    ctx.shadowColor = p.col;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

export function drawBloom() {
  const { ctx, anims, camera } = state;
  if (!anims.bloom) return;
  const b = anims.bloom;
  b.t += 0.025;
  const alpha = Math.max(0, 1 - b.t * 0.5);
  if (alpha <= 0) { anims.bloom = null; return; }

  const s = toScreen(b.x, b.y);
  const r = (NODE_R + b.t * 60) * camera.zoom;

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.globalAlpha = alpha * (1 - i * 0.2) * 0.4;
    ctx.strokeStyle = i % 2 === 0 ? C.gold : C.copper;
    ctx.lineWidth = 2 - i * 0.3;
    ctx.shadowBlur = 15;
    ctx.shadowColor = C.gold;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * (0.6 + i * 0.3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = alpha * 0.25;
  const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 0.8);
  grad.addColorStop(0, C.gold);
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScanLine() {
  const { ctx, algo, H } = state;
  if (algo.phase !== 'scanning' || algo.scanLine < 0) return;
  const x = algo.scanLine;

  ctx.save();
  const grad = ctx.createLinearGradient(x - 80, 0, x + 30, 0);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(0.6, 'rgba(74,155,155,0.08)');
  grad.addColorStop(0.9, 'rgba(125,216,216,0.35)');
  grad.addColorStop(1,   'rgba(125,216,216,0.7)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 80, 0, 110, H);

  ctx.strokeStyle = 'rgba(125,216,216,0.9)';
  ctx.lineWidth = 1.5;
  ctx.shadowBlur = 20;
  ctx.shadowColor = C.cyanB;
  ctx.beginPath();
  ctx.moveTo(x + 30, 0);
  ctx.lineTo(x + 30, H);
  ctx.stroke();
  ctx.restore();
}

export function drawChromaticAberration() {
  const { ctx, W, H } = state;
  ctx.save();
  const gL = ctx.createLinearGradient(0, 0, 60, 0);
  gL.addColorStop(0, 'rgba(120,0,0,0.04)');
  gL.addColorStop(1, 'transparent');
  ctx.fillStyle = gL;
  ctx.fillRect(0, 0, 60, H);

  const gR = ctx.createLinearGradient(W, 0, W - 60, 0);
  gR.addColorStop(0, 'rgba(0,0,100,0.04)');
  gR.addColorStop(1, 'transparent');
  ctx.fillStyle = gR;
  ctx.fillRect(W - 60, 0, 60, H);
  ctx.restore();
}

// Dashed line from the currently-exploring node to the target, showing A*'s heuristic pull
export function drawHeuristicLine() {
  const { ctx, algo, nodes, targetId, algoType, time } = state;
  if (algoType !== 'astar') return;
  if (algo.exploring === null || targetId === null) return;
  if (algo.phase !== 'running' && algo.phase !== 'stepping') return;
  if (algo.exploring === targetId) return;

  const from = toScreen(nodes[algo.exploring].worldX, nodes[algo.exploring].worldY);
  const to   = toScreen(nodes[targetId].worldX,       nodes[targetId].worldY);

  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#aa55ff';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = -time * 12;
  ctx.shadowBlur = 10;
  ctx.shadowColor = '#aa55ff';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // "h = X" label at midpoint
  const h = Math.round(heuristic(nodes[algo.exploring], nodes[targetId]));
  ctx.font = `bold 9px 'Exo 2'`;
  ctx.fillStyle = '#cc88ff';
  ctx.globalAlpha = 0.75;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 4;
  ctx.fillText(`h = ${h}`, (from.x + to.x) / 2, (from.y + to.y) / 2 - 9);
  ctx.restore();
}

export function drawMinimap() {
  const { mmCtx, nodes, edges, sourceId, targetId } = state;
  if (!mmCtx) return;
  const mW = 180, mH = 120;
  mmCtx.clearRect(0, 0, mW, mH);
  mmCtx.fillStyle = 'rgba(10,10,15,0.9)';
  mmCtx.fillRect(0, 0, mW, mH);

  const scaleX = mW * 0.78, scaleY = mH * 0.75;
  const offX   = mW * 0.11, offY   = mH * 0.12;

  edges.forEach(e => {
    const nA = nodes[e.a], nB = nodes[e.b];
    mmCtx.beginPath();
    mmCtx.moveTo(nA.x * scaleX + offX, nA.y * scaleY + offY);
    mmCtx.lineTo(nB.x * scaleX + offX, nB.y * scaleY + offY);
    mmCtx.strokeStyle = e.state === 'path' ? C.gold :
                        e.state === 'active' ? C.cyanB : 'rgba(196,149,106,0.3)';
    mmCtx.lineWidth = e.state === 'path' ? 2 : 0.8;
    mmCtx.stroke();
  });

  nodes.forEach(n => {
    mmCtx.beginPath();
    mmCtx.arc(n.x * scaleX + offX, n.y * scaleY + offY, 3, 0, Math.PI * 2);
    mmCtx.fillStyle = n.id === sourceId ? C.copper :
                      n.id === targetId ? C.gold :
                      n.state === 'path' ? C.gold :
                      n.state === 'settled' ? C.electric :
                      n.state === 'exploring' ? C.cyanB : 'rgba(80,20,20,0.8)';
    mmCtx.fill();
  });
}
