// spots.js — 12 fishing spots around the estuary, unlocked across the season.
// Each spot: backdrop feature, palette, depth profile, rarity bias, tide sensitivity.

export const SPOTS = [
  { name: 'Old Dock', feature: 'dock', unlockDay: 1, maxDepth: 1, rareBias: 0.8, tideLove: 0.4,
    sky: ['#7ec8e3', '#dff3f7'], water: ['#2e7fa8', '#123c57'], blurb: 'Where every ledger begins.' },
  { name: 'Reedbed', feature: 'reeds', unlockDay: 1, maxDepth: 1, rareBias: 0.9, tideLove: 0.7,
    sky: ['#8fd0c2', '#eaf7ee'], water: ['#2f8f7a', '#12473c'], blurb: 'Fry hide between the stems.' },
  { name: 'Millpond', feature: 'mill', unlockDay: 1, maxDepth: 1, rareBias: 0.85, tideLove: 0.3,
    sky: ['#a8cdea', '#f2f7e8'], water: ['#3a86a8', '#173f57'], blurb: 'Slow water, patient carp.' },
  { name: 'Mangrove Roots', feature: 'mangrove', unlockDay: 2, maxDepth: 2, rareBias: 1.1, tideLove: 1.2,
    sky: ['#6fbfae', '#e2f2df'], water: ['#22705f', '#0d3a33'], blurb: 'The tide writes in roots here.' },
  { name: 'Deep Channel', feature: 'channel', unlockDay: 3, maxDepth: 2, rareBias: 1.25, tideLove: 0.8,
    sky: ['#5f9fd0', '#d7ecf7'], water: ['#1d6396', '#0a2c47'], blurb: 'Big shadows cruise the cut.' },
  { name: 'Lantern Falls', feature: 'falls', unlockDay: 4, maxDepth: 2, rareBias: 1.2, tideLove: 0.5,
    sky: ['#93c4e8', '#f4f1dc'], water: ['#2b7fb8', '#103a5c'], blurb: 'Foam, thunder, silver backs.' },
  { name: 'Saltmarsh Bend', feature: 'marsh', unlockDay: 5, maxDepth: 1, rareBias: 1.05, tideLove: 1.4,
    sky: ['#b5d99a', '#f6f3d8'], water: ['#4a9a72', '#1d4d38'], blurb: 'Only rich when the tide is kind.' },
  { name: 'Sunken Chapel', feature: 'chapel', unlockDay: 6, maxDepth: 2, rareBias: 1.45, tideLove: 0.9,
    sky: ['#7d9fc4', '#e8e4d2'], water: ['#2a5f8a', '#0e2c44'], blurb: 'A bell still tolls under water.' },
  { name: 'Night Pier', feature: 'pier', unlockDay: 7, maxDepth: 2, rareBias: 1.35, tideLove: 1.0,
    sky: ['#2c3e63', '#7d86a8'], water: ['#1c4a73', '#081f36'], blurb: 'Lanterns draw the deep ones up.' },
  { name: 'Koi Gardens', feature: 'garden', unlockDay: 8, maxDepth: 1, rareBias: 1.5, tideLove: 0.6,
    sky: ['#f2c9d8', '#fdf3e3'], water: ['#3d9db0', '#175263'], blurb: 'Ornamental, ancient, priceless.' },
  { name: 'Storm Mouth', feature: 'storm', unlockDay: 10, maxDepth: 2, rareBias: 1.7, tideLove: 1.1,
    sky: ['#54677e', '#aebfc9'], water: ['#23597e', '#0a2438'], blurb: 'Where the river argues with the sea.' },
  { name: 'The Ninth Bell', feature: 'bell', unlockDay: 11, maxDepth: 2, rareBias: 2.0, tideLove: 1.5,
    sky: ['#3a3566', '#c9a86a'], water: ['#274b7a', '#0b1e3a'], blurb: 'Ring it with a release, and see.' },
];

export const DEPTH_NAMES = ['Shallows', 'Mid-water', 'The Deep'];
export const DEPTH_Y = [395, 500, 612]; // lure rest height per layer (canvas 1280x720)
export const SURFACE_Y = 318;           // base waterline; tide shifts it up/down
