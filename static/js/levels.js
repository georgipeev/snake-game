/**
 * Level definitions for Snake Quest 2.5D (Levels 1-5 + Level 6 Boss).
 * All worlds are larger than the viewport and scroll with the player snake.
 */
window.GAME_LEVELS = [
  // LEVEL 1: 1 Human, 1 winding river with 2 bridges
  {
    id: 1,
    title: "Level 1: Sunlit Crossing",
    subtitle: "Reach the glowing portal! Use the bridges to cross the river.",
    isBoss: false,
    worldWidth: 2200,
    worldHeight: 1500,
    spawn: { x: 240, y: 760, angle: 0 },
    portal: { x: 1940, y: 720, radius: 46 },
    rivers: [
      {
        halfWidth: 52,
        points: [
          { x: 1080, y: -60 },
          { x: 1020, y: 360 },
          { x: 1150, y: 760 },
          { x: 1040, y: 1160 },
          { x: 1110, y: 1560 },
        ],
      },
    ],
    bridges: [
      { x: 960, y: 390, w: 220, h: 92, orientation: "h" },
      { x: 980, y: 1080, w: 220, h: 92, orientation: "h" },
    ],
    boulders: [
      { x: 540, y: 460, r: 40, seed: 1 },
      { x: 640, y: 980, r: 46, seed: 2 },
      { x: 820, y: 690, r: 34, seed: 3 },
      { x: 1410, y: 420, r: 44, seed: 4 },
      { x: 1520, y: 1030, r: 50, seed: 5 },
      { x: 1730, y: 540, r: 36, seed: 6 },
      { x: 1720, y: 940, r: 38, seed: 7 },
    ],
    buildings: [
      { x: 460, y: 640, w: 140, h: 95, roofHeight: 46, wallColor: "#dfd3b8", roofColor: "#b4533c", kind: "cottage" },
      { x: 1380, y: 680, w: 150, h: 105, roofHeight: 52, wallColor: "#d6cab1", roofColor: "#8c3f2f", kind: "barn" },
      { x: 690, y: 240, w: 120, h: 90, roofHeight: 44, wallColor: "#e3dccb", roofColor: "#476c8a", kind: "cottage" },
    ],
    enemies: [
      { x: 1580, y: 730, speed: 132 },
    ],
  },

  // LEVEL 2: 2 Humans, 1 river + 2 bridges, denser village obstacles
  {
    id: 2,
    title: "Level 2: Riverstead Village",
    subtitle: "2 Hunters are on your trail! Lash your tail [Space] to trip them.",
    isBoss: false,
    worldWidth: 2400,
    worldHeight: 1650,
    spawn: { x: 240, y: 1360, angle: -0.45 },
    portal: { x: 2140, y: 280, radius: 46 },
    rivers: [
      {
        halfWidth: 54,
        points: [
          { x: 1240, y: -60 },
          { x: 1330, y: 420 },
          { x: 1170, y: 840 },
          { x: 1290, y: 1250 },
          { x: 1210, y: 1710 },
        ],
      },
    ],
    bridges: [
      { x: 1190, y: 430, w: 250, h: 92, orientation: "h" },
      { x: 1120, y: 1200, w: 230, h: 92, orientation: "h" },
    ],
    boulders: [
      { x: 450, y: 980, r: 44, seed: 11 },
      { x: 760, y: 1180, r: 38, seed: 12 },
      { x: 890, y: 610, r: 48, seed: 13 },
      { x: 520, y: 430, r: 36, seed: 14 },
      { x: 1580, y: 880, r: 46, seed: 15 },
      { x: 1810, y: 520, r: 42, seed: 16 },
      { x: 1960, y: 1140, r: 52, seed: 17 },
      { x: 1640, y: 310, r: 35, seed: 18 },
    ],
    buildings: [
      { x: 580, y: 740, w: 160, h: 105, roofHeight: 50, wallColor: "#e1d7c0", roofColor: "#a84632", kind: "barn" },
      { x: 880, y: 270, w: 125, h: 95, roofHeight: 46, wallColor: "#d9d0bd", roofColor: "#486a85", kind: "cottage" },
      { x: 1560, y: 580, w: 135, h: 95, roofHeight: 48, wallColor: "#e4dbc9", roofColor: "#9e4e35", kind: "cottage" },
      { x: 1860, y: 770, w: 120, h: 115, roofHeight: 62, wallColor: "#cbc4b5", roofColor: "#5b556e", kind: "tower" },
    ],
    enemies: [
      { x: 960, y: 820, speed: 138 },
      { x: 1880, y: 430, speed: 142 },
    ],
  },

  // LEVEL 3: 3 Humans, 2 intersecting/parallel rivers with 3 bridges
  {
    id: 3,
    title: "Level 3: Twin Forks",
    subtitle: "3 Hunters! Navigate across both rivers to reach the portal.",
    isBoss: false,
    worldWidth: 2500,
    worldHeight: 1750,
    spawn: { x: 230, y: 310, angle: 0.35 },
    portal: { x: 2240, y: 1420, radius: 46 },
    rivers: [
      {
        halfWidth: 52,
        points: [
          { x: 850, y: -60 },
          { x: 920, y: 450 },
          { x: 810, y: 920 },
          { x: 930, y: 1380 },
          { x: 870, y: 1810 },
        ],
      },
      {
        halfWidth: 52,
        points: [
          { x: 1680, y: -60 },
          { x: 1600, y: 440 },
          { x: 1730, y: 900 },
          { x: 1610, y: 1340 },
          { x: 1690, y: 1810 },
        ],
      },
    ],
    bridges: [
      { x: 760, y: 460, w: 230, h: 92, orientation: "h" },
      { x: 750, y: 1280, w: 230, h: 92, orientation: "h" },
      { x: 1600, y: 840, w: 260, h: 92, orientation: "h" },
      { x: 1540, y: 1410, w: 240, h: 92, orientation: "h" },
    ],
    boulders: [
      { x: 520, y: 640, r: 44, seed: 21 },
      { x: 460, y: 1120, r: 48, seed: 22 },
      { x: 1160, y: 340, r: 40, seed: 23 },
      { x: 1320, y: 790, r: 52, seed: 24 },
      { x: 1190, y: 1360, r: 42, seed: 25 },
      { x: 1960, y: 520, r: 45, seed: 26 },
      { x: 1990, y: 1080, r: 48, seed: 27 },
      { x: 2120, y: 780, r: 36, seed: 28 },
    ],
    buildings: [
      { x: 440, y: 310, w: 145, h: 95, roofHeight: 46, wallColor: "#e2d8c3", roofColor: "#a84b36", kind: "cottage" },
      { x: 1190, y: 510, w: 155, h: 105, roofHeight: 54, wallColor: "#d9ceb6", roofColor: "#4b6f8a", kind: "barn" },
      { x: 1220, y: 1020, w: 130, h: 95, roofHeight: 48, wallColor: "#e5decb", roofColor: "#9c4733", kind: "cottage" },
      { x: 1940, y: 740, w: 125, h: 115, roofHeight: 64, wallColor: "#c8c0b2", roofColor: "#59546b", kind: "tower" },
      { x: 1920, y: 1320, w: 140, h: 95, roofHeight: 48, wallColor: "#ded5c0", roofColor: "#a84b36", kind: "cottage" },
    ],
    enemies: [
      { x: 640, y: 900, speed: 140 },
      { x: 1310, y: 670, speed: 144 },
      { x: 2040, y: 920, speed: 147 },
    ],
  },

  // LEVEL 4: 4 Humans, vertical + horizontal cross rivers!
  {
    id: 4,
    title: "Level 4: Crosswater Citadel",
    subtitle: "4 Hunters patrol the crossroads! Weave around buildings and boulders.",
    isBoss: false,
    worldWidth: 2600,
    worldHeight: 1850,
    spawn: { x: 260, y: 1560, angle: -0.6 },
    portal: { x: 2320, y: 280, radius: 46 },
    rivers: [
      {
        halfWidth: 52,
        points: [
          { x: 1320, y: -60 },
          { x: 1260, y: 480 },
          { x: 1360, y: 930 },
          { x: 1270, y: 1400 },
          { x: 1340, y: 1910 },
        ],
      },
      {
        halfWidth: 50,
        points: [
          { x: -60, y: 910 },
          { x: 640, y: 960 },
          { x: 1320, y: 910 },
          { x: 1960, y: 860 },
          { x: 2660, y: 930 },
        ],
      },
    ],
    bridges: [
      { x: 540, y: 840, w: 94, h: 230, orientation: "v" },
      { x: 1950, y: 760, w: 94, h: 230, orientation: "v" },
      { x: 1180, y: 440, w: 230, h: 92, orientation: "h" },
      { x: 1180, y: 1380, w: 230, h: 92, orientation: "h" },
    ],
    boulders: [
      { x: 620, y: 1320, r: 48, seed: 31 },
      { x: 960, y: 1180, r: 42, seed: 32 },
      { x: 480, y: 480, r: 50, seed: 33 },
      { x: 920, y: 340, r: 40, seed: 34 },
      { x: 1660, y: 420, r: 46, seed: 35 },
      { x: 2040, y: 510, r: 42, seed: 36 },
      { x: 1680, y: 1260, r: 52, seed: 37 },
      { x: 2120, y: 1380, r: 46, seed: 38 },
      { x: 2260, y: 660, r: 38, seed: 39 },
    ],
    buildings: [
      { x: 740, y: 1420, w: 155, h: 105, roofHeight: 52, wallColor: "#ddd3bd", roofColor: "#a64a35", kind: "barn" },
      { x: 680, y: 520, w: 130, h: 115, roofHeight: 64, wallColor: "#c9c1b2", roofColor: "#54506a", kind: "tower" },
      { x: 1620, y: 620, w: 150, h: 100, roofHeight: 48, wallColor: "#e4dbc9", roofColor: "#486b86", kind: "cottage" },
      { x: 1840, y: 1140, w: 160, h: 105, roofHeight: 54, wallColor: "#dcd1b9", roofColor: "#9c4733", kind: "barn" },
      { x: 2050, y: 290, w: 130, h: 95, roofHeight: 46, wallColor: "#e2d9c5", roofColor: "#a64a35", kind: "cottage" },
    ],
    enemies: [
      { x: 860, y: 1260, speed: 142 },
      { x: 840, y: 440, speed: 146 },
      { x: 1780, y: 480, speed: 148 },
      { x: 1820, y: 1380, speed: 150 },
    ],
  },

  // LEVEL 5: 5 Humans, winding S-curve river + fortified valley before the boss!
  {
    id: 5,
    title: "Level 5: Gauntlet of Five",
    subtitle: "5 Hunters guard the final portal to the Boss's stronghold!",
    isBoss: false,
    worldWidth: 2700,
    worldHeight: 1900,
    spawn: { x: 250, y: 950, angle: 0 },
    portal: { x: 2430, y: 950, radius: 48 },
    rivers: [
      {
        halfWidth: 54,
        points: [
          { x: 920, y: -60 },
          { x: 1030, y: 450 },
          { x: 840, y: 950 },
          { x: 1040, y: 1450 },
          { x: 900, y: 1960 },
        ],
      },
      {
        halfWidth: 54,
        points: [
          { x: 1820, y: -60 },
          { x: 1710, y: 470 },
          { x: 1900, y: 950 },
          { x: 1720, y: 1440 },
          { x: 1840, y: 1960 },
        ],
      },
    ],
    bridges: [
      { x: 880, y: 420, w: 240, h: 92, orientation: "h" },
      { x: 890, y: 1400, w: 240, h: 92, orientation: "h" },
      { x: 1680, y: 520, w: 240, h: 92, orientation: "h" },
      { x: 1760, y: 905, w: 240, h: 92, orientation: "h" },
      { x: 1600, y: 1380, w: 260, h: 92, orientation: "h" },
    ],
    boulders: [
      { x: 520, y: 660, r: 46, seed: 41 },
      { x: 540, y: 1240, r: 46, seed: 42 },
      { x: 1220, y: 380, r: 44, seed: 43 },
      { x: 1420, y: 740, r: 50, seed: 44 },
      { x: 1280, y: 1160, r: 46, seed: 45 },
      { x: 1480, y: 1520, r: 42, seed: 46 },
      { x: 2120, y: 560, r: 46, seed: 47 },
      { x: 2140, y: 1340, r: 48, seed: 48 },
      { x: 2290, y: 720, r: 38, seed: 49 },
      { x: 2290, y: 1180, r: 38, seed: 50 },
    ],
    buildings: [
      { x: 500, y: 340, w: 140, h: 95, roofHeight: 48, wallColor: "#dfd5bf", roofColor: "#a84a35", kind: "cottage" },
      { x: 500, y: 1460, w: 150, h: 100, roofHeight: 50, wallColor: "#d9ceb6", roofColor: "#4a6c87", kind: "barn" },
      { x: 1280, y: 600, w: 130, h: 115, roofHeight: 65, wallColor: "#c8c0b1", roofColor: "#58536a", kind: "tower" },
      { x: 1320, y: 1280, w: 150, h: 100, roofHeight: 50, wallColor: "#e2d9c5", roofColor: "#a84a35", kind: "cottage" },
      { x: 2080, y: 895, w: 130, h: 115, roofHeight: 64, wallColor: "#cbc3b4", roofColor: "#5b556e", kind: "tower" },
    ],
    enemies: [
      { x: 680, y: 520, speed: 144 },
      { x: 680, y: 1380, speed: 146 },
      { x: 1380, y: 940, speed: 150 },
      { x: 2040, y: 420, speed: 152 },
      { x: 2040, y: 1460, speed: 152 },
    ],
  },

  // LEVEL 6: BOSS LEVEL — No portal! Iron Cage with Sister Snake inside, 1 Boss who shoots nets
  {
    id: 6,
    title: "Boss Level: Rescue Your Sister!",
    subtitle: "Dodge the Boss's nets and tail-lash [Space] the Iron Cage to break it!",
    isBoss: true,
    worldWidth: 2400,
    worldHeight: 1650,
    spawn: { x: 240, y: 825, angle: 0 },
    portal: null,
    cage: {
      x: 2080,
      y: 825,
      width: 126,
      height: 104,
      maxStrength: 5,
    },
    rivers: [
      {
        halfWidth: 54,
        points: [
          { x: 1080, y: -60 },
          { x: 1150, y: 430 },
          { x: 1020, y: 830 },
          { x: 1140, y: 1240 },
          { x: 1070, y: 1710 },
        ],
      },
    ],
    bridges: [
      { x: 980, y: 380, w: 230, h: 94, orientation: "h" },
      { x: 960, y: 780, w: 230, h: 94, orientation: "h" },
      { x: 970, y: 1190, w: 230, h: 94, orientation: "h" },
    ],
    boulders: [
      { x: 560, y: 520, r: 46, seed: 61 },
      { x: 580, y: 1140, r: 48, seed: 62 },
      { x: 1420, y: 460, r: 44, seed: 63 },
      { x: 1440, y: 1180, r: 46, seed: 64 },
      { x: 1740, y: 610, r: 40, seed: 65 },
      { x: 1740, y: 1040, r: 40, seed: 66 },
    ],
    buildings: [
      { x: 520, y: 760, w: 135, h: 100, roofHeight: 50, wallColor: "#d9ceb6", roofColor: "#8c3f2f", kind: "cottage" },
      { x: 1460, y: 960, w: 125, h: 115, roofHeight: 66, wallColor: "#bfb7aa", roofColor: "#483d56", kind: "tower" },
      { x: 1860, y: 310, w: 145, h: 98, roofHeight: 48, wallColor: "#cfc6b4", roofColor: "#5e3636", kind: "barn" },
      { x: 1860, y: 1240, w: 145, h: 98, roofHeight: 48, wallColor: "#cfc6b4", roofColor: "#5e3636", kind: "barn" },
    ],
    enemies: [],
    boss: {
      x: 1780,
      y: 825,
      speed: 158,
      netCooldown: 3.1,
    },
  },
];
