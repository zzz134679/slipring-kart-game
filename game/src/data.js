// SLIPRING KART — data: the three tracks, the eight racers, the items.
// A track is a recipe of road pieces [enter, hold, leave, curve, hill]
// plus a palette; road.js bakes it into segments. Original names and art.

export const RACERS = [
  { name: 'YOU',   body: '#ffcf3f', suit: '#1d6fe0', helmet: '#ff5a3c', skin: '#ffd9b3' },
  { name: 'MOMO',  body: '#ff5a8a', suit: '#7b2ff7', helmet: '#ffffff', skin: '#ffd9b3' },
  { name: 'PIP',   body: '#2fd67a', suit: '#0b7a55', helmet: '#123a8f', skin: '#c98d5f' },
  { name: 'NOVA',  body: '#38b6ff', suit: '#102a6e', helmet: '#ffe45e', skin: '#ffd9b3' },
  { name: 'BRAM',  body: '#ff7a1a', suit: '#5c2e0e', helmet: '#22262e', skin: '#a96b3f' },
  { name: 'YUKI',  body: '#b8c7ff', suit: '#e8f2ff', helmet: '#ff8fb3', skin: '#ffe3c9' },
  { name: 'ZED',   body: '#8a5cff', suit: '#241047', helmet: '#2fd67a', skin: '#c98d5f' },
  { name: 'COCO',  body: '#ff4040', suit: '#fff3d6', helmet: '#0b7a55', skin: '#8a5a34' },
];

// Items read at a glance: shape + label + colour, before they ever hit.
export const ITEMS = {
  boost:  { label: 'BOOST',  cn: '涡轮加速', color: '#ff8a1e' },
  shield: { label: 'SHIELD', cn: '风环护盾', color: '#38b6ff' },
  ink:    { label: 'INK',    cn: '墨水弹',   color: '#a58cff' },
  star:   { label: 'STAR',   cn: '无敌星',   color: '#ffd93b' },
  magnet: { label: 'MAGNET', cn: '风环磁吸', color: '#ff5a8a' },
};

export const TRACKS = [
  {
    id: 'sky-isle',
    name: 'SKY ISLE GP',
    cn: '天空岛大奖赛',
    laps: 3,
    // [enter, hold, leave, curve, hill]
    pieces: [
      [25, 25, 25, 0, 0], [30, 30, 30, 1.2, 12], [30, 30, 30, -2.0, 24],
      [25, 25, 25, 0, -18], [35, 35, 35, 3.0, 30], [25, 25, 25, -1.4, 0],
      [30, 30, 30, 0, 42], [30, 30, 30, -3.4, -30], [25, 25, 25, 1.6, 0],
      [35, 35, 35, 2.4, 18], [25, 25, 25, 0, -24], [30, 30, 30, -2.2, 12],
    ],
    palette: {
      skyTop: '#2f7fe0', skyMid: '#79c7f2', skyLow: '#d8f3ff',
      sun: '#fff3b0', far: '#7fb2e8', near: '#4e8fd6',
      groundA: '#57c46a', groundB: '#4db45f',
      roadA: '#5a6274', roadB: '#525a6c', rumbleA: '#ffffff', rumbleB: '#e63b3b',
      lane: '#f7f9ff', fog: '#cfeaff',
    },
    scenery: 'islands',
  },
  {
    id: 'neon-port',
    name: 'NEON PORT NIGHT',
    cn: '霓虹夜港',
    laps: 3,
    pieces: [
      [25, 25, 25, 0, 0], [30, 30, 30, -2.6, 8], [25, 25, 25, 2.2, 0],
      [35, 35, 35, 0, 20], [30, 30, 30, 3.8, -14], [25, 25, 25, -1.8, 0],
      [30, 30, 30, -3.2, 26], [25, 25, 25, 0, -20], [35, 35, 35, 2.8, 10],
      [25, 25, 25, -2.4, 0], [30, 30, 30, 1.8, 16], [25, 25, 25, 0, -12],
    ],
    palette: {
      skyTop: '#12082e', skyMid: '#3b1d6e', skyLow: '#b83a7a',
      sun: '#ffe9f4', far: '#2a1650', near: '#1c0f3d',
      groundA: '#1d2b4d', groundB: '#182544',
      roadA: '#2c3350', roadB: '#272e47', rumbleA: '#22e6ff', rumbleB: '#ff3d9a',
      lane: '#bffcff', fog: '#4a2a72',
    },
    scenery: 'port',
  },
  {
    id: 'snow-peak',
    name: 'SNOW PEAK RUN',
    cn: '雪山疾风道',
    laps: 3,
    pieces: [
      [25, 25, 25, 0, 10], [35, 35, 35, 2.8, 34], [25, 25, 25, -2.0, 0],
      [30, 30, 30, 0, -36], [35, 35, 35, -4.0, 22], [25, 25, 25, 1.8, 0],
      [30, 30, 30, 3.4, -18], [25, 25, 25, 0, 28], [35, 35, 35, -2.8, -10],
      [25, 25, 25, 2.0, 14], [30, 30, 30, 0, -22], [25, 25, 25, -1.6, 0],
    ],
    palette: {
      skyTop: '#7fb8e8', skyMid: '#c4e4f7', skyLow: '#ffffff',
      sun: '#ffffff', far: '#a9cbe8', near: '#7ba7cf',
      groundA: '#eef6fd', groundB: '#e2eef9',
      roadA: '#6b7d94', roadB: '#62738a', rumbleA: '#ffffff', rumbleB: '#2f7fe0',
      lane: '#ffffff', fog: '#e8f4fc',
    },
    scenery: 'snow',
  },
];
