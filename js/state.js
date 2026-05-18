export const state = {
  canvas:   null,
  ctx:      null,
  mmCanvas: null,
  mmCtx:    null,
  W: 0,
  H: 0,
  time: 0,

  camera: { x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tz: 1 },
  isDragging: false,
  dragStart: { x: 0, y: 0 },
  camStart:  { x: 0, y: 0 },

  stars: [],
  nodes: [],
  edges: [],
  sourceId: null,
  targetId: null,

  algoType: 'dijkstra',   // 'dijkstra' | 'astar'
  lastStats: { dijkstra: null, astar: null },

  algo: {
    phase: 'idle',   // idle | scanning | running | stepping | drawing | done | nopath
    dist: [],
    prev: [],
    settled: new Set(),
    heap: [],
    exploring: null,
    path: [],
    pathDrawn: 0,
    pathAnimT: 0,
    scanLine: -1,
    explored: 0,
    edgesScanned: 0,
    autoRunning: false,
    autoTimer: null,
  },

  anims: {
    nodeRings: {},
    edgeWarp:  {},
    streaks:   [],
    bloom:     null,
    particles: [],
  },
};
