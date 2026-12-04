import type { LevelDef } from './types';

// Grand Doom 64 architectural scale: wide 5.0m corridors & towering 5.2m halls!
export const CELL_SIZE = 5.0;
export const WALL_HEIGHT = 5.2;

/**
 * Campaign of 3 massive, multi-wing handcrafted Freedoom-cohesive levels (33x35 to 35x37).
 * Every combat encounter is designed around classic tactical Doom positioning:
 * - Zombies hold pillar cover & doorway crossfire lanes
 * - Imps (Sergio Gatica) control flank angles, alcoves & elevated sightlines
 * - Pinkies (Millahueco) ambush around blind corners & rush when ranged units pin the player
 * - Cacodemons deny open vaults & multi-pillar arenas from mid-air
 * - Explosive barrels sit at tactical chokepoints to reward spatial awareness
 */
export const LEVELS: LevelDef[] = [
  // =========================================================================
  // LEVEL 1: ESTACIÓN PURGATORIO (33x35 — Massive Quarantine Complex)
  // =========================================================================
  {
    id: 1,
    name: 'Estación Purgatorio',
    subtitle: 'Sector 01 · Corredores de Cuarentena',
    ambientColor: 0x1e201b,
    hemiSky: 0x6b7466,
    hemiGround: 0x2e2016,
    fogColor: 0x0f120e,
    fogDensity: 0.015,
    wallTheme: 'industrial',
    startYaw: 0,
    grid: [
      //012345678901234567890123456789012  (width = 33)
      '################X################', // 0
      '#GGGGGGGGGGGG.......GGGGGGGGGGGG#', // 1
      '#G..V.....P...........P.....V..G#', // 2
      '#G.............................G#', // 3
      '#G...P.......P.....P.......P...G#', // 4
      '#G.............................G#', // 5
      '#G..C.....P...........P.....C..G#', // 6
      '#GGGGGGGGGGGGGG...GGGGGGGGGGGGGG#', // 7
      '################R################', // 8
      '#VVV.....#.............#.....CCC#', // 9
      '#........#...P.....P...#........#', // 10
      '#...P....D.............D....P...#', // 11
      '#........#.............#........#', // 12
      '#........#......C......#........#', // 13
      '#...C....#.............#....V...#', // 14
      '#........#...P.....P...#........#', // 15
      '####D#####.............#####D####', // 16
      '#........#.............#........#', // 17
      '#...P....#......V......#....P...#', // 18
      '#........#.............#........#', // 19
      '#...V....D.............D....C...#', // 20
      '#........#...P.....P...#........#', // 21
      '#........#.............#........#', // 22
      '####S#####.............#####S####', // 23
      '#........#.............#........#', // 24
      '#...V....#...P.....P...#....V...#', // 25
      '#........#.............#........#', // 26
      '##########.............##########', // 27
      '##########.............##########', // 28
      '########....P.......P....########', // 29
      '########.................########', // 30
      '########........@........########', // 31
      '########.................########', // 32
      '#################################', // 33
      '#################################', // 34
    ],
    lights: [
      // South quarantine dock & main spine
      { gx: 16, gz: 31, color: 0xe6a85c, intensity: 17, distance: 34 },
      { gx: 16, gz: 25, color: 0xdc2626, intensity: 16, distance: 36, flicker: true },
      { gx: 16, gz: 19, color: 0xd4a259, intensity: 16, distance: 36 },
      { gx: 16, gz: 12, color: 0xea580c, intensity: 17, distance: 38, flicker: true },
      // West Barracks & Armory (South + North + Secret)
      { gx: 5, gz: 20, color: 0xd97706, intensity: 15, distance: 32 },
      { gx: 4, gz: 12, color: 0xb91c1c, intensity: 16, distance: 34 },
      { gx: 5, gz: 25, color: 0xca8a04, intensity: 13, distance: 26 },
      // East Bio-Reactor Wing (South + North + Secret)
      { gx: 27, gz: 20, color: 0x65a30d, intensity: 16, distance: 34 },
      { gx: 28, gz: 12, color: 0x84cc16, intensity: 16, distance: 34, flicker: true },
      { gx: 27, gz: 25, color: 0xd97706, intensity: 13, distance: 26 },
      // North Containment Vault behind Red Door
      { gx: 16, gz: 4, color: 0xdc2626, intensity: 21, distance: 46, flicker: true },
      { gx: 7, gz: 4, color: 0xca8a04, intensity: 16, distance: 36 },
      { gx: 25, gz: 4, color: 0xca8a04, intensity: 16, distance: 36 },
    ],
    enemies: [
      // 1. Entry Dock skirmish: twin pillar riflemen + center overwatch imp
      { type: 'zombie', gx: 11, gz: 28 },
      { type: 'zombie', gx: 21, gz: 28 },
      { type: 'imp', gx: 16, gz: 26 },

      // 2. Lower Central Spine: crossfire zombies behind pillars + Millahueco corner flanker
      { type: 'zombie', gx: 12, gz: 22 },
      { type: 'zombie', gx: 20, gz: 22 },
      { type: 'pinky', gx: 16, gz: 23 },
      { type: 'imp', gx: 11, gz: 19 },
      { type: 'imp', gx: 21, gz: 19 },

      // 3. Upper Central Spine: heavy choke behind central alcove 'C' + Cacodemon overwatch
      { type: 'pinky', gx: 12, gz: 15 },
      { type: 'pinky', gx: 20, gz: 15 },
      { type: 'zombie', gx: 11, gz: 11 },
      { type: 'zombie', gx: 21, gz: 11 },
      { type: 'imp', gx: 16, gz: 10 },
      { type: 'cacodemon', gx: 16, gz: 14 },

      // 4. West Wing South (Armory Entrance): doorway ambush + backline riflemen
      { type: 'pinky', gx: 7, gz: 19 },
      { type: 'zombie', gx: 2, gz: 18 },
      { type: 'zombie', gx: 2, gz: 21 },
      { type: 'imp', gx: 6, gz: 22 },

      // 5. West Wing North (Barracks Security): flanking loop + Cacodemon guard
      { type: 'zombie', gx: 2, gz: 10 },
      { type: 'imp', gx: 6, gz: 10 },
      { type: 'imp', gx: 2, gz: 14 },
      { type: 'pinky', gx: 7, gz: 13 },
      { type: 'cacodemon', gx: 5, gz: 12 },

      // 6. East Wing South (Reactor Intake): bio-trench crossfire + rusher behind pillar
      { type: 'zombie', gx: 25, gz: 19 },
      { type: 'pinky', gx: 30, gz: 19 },
      { type: 'imp', gx: 30, gz: 22 },
      { type: 'imp', gx: 25, gz: 22 },
      { type: 'zombie', gx: 27, gz: 17 },

      // 7. East Wing North (Red Key Bio-Core): layered defense around key vault
      { type: 'zombie', gx: 30, gz: 10 },
      { type: 'imp', gx: 25, gz: 10 },
      { type: 'imp', gx: 30, gz: 14 },
      { type: 'pinky', gx: 25, gz: 13 },
      { type: 'cacodemon', gx: 27, gz: 11 },

      // 8. North Containment Vault (behind Red Door): grand multi-pillar slaughter arena
      { type: 'zombie', gx: 11, gz: 6 },
      { type: 'zombie', gx: 21, gz: 6 },
      { type: 'pinky', gx: 12, gz: 3 },
      { type: 'pinky', gx: 20, gz: 3 },
      { type: 'imp', gx: 4, gz: 3 },
      { type: 'imp', gx: 28, gz: 3 },
      { type: 'imp', gx: 16, gz: 2 },
      { type: 'cacodemon', gx: 9, gz: 2 },
      { type: 'cacodemon', gx: 23, gz: 2 },
    ],
    keyAmbushes: {
      red: [
        { type: 'pinky', gx: 25, gz: 12 },
        { type: 'pinky', gx: 28, gz: 15 },
        { type: 'imp', gx: 24, gz: 10 },
        { type: 'cacodemon', gx: 26, gz: 14 },
      ],
    },
    pickups: [
      // Central spine tactical resupply + initial weapon pad
      { type: 'weapon_random', gx: 16, gz: 24 },
      { type: 'shells', gx: 12, gz: 24 },
      { type: 'stimpack', gx: 20, gz: 17 },
      // West Wing (Armor + Weapon + Ammo)
      { type: 'armor', gx: 2, gz: 19 },
      { type: 'weapon_random', gx: 5, gz: 10 },
      { type: 'shells', gx: 2, gz: 12 },
      // West Secret Vault behind 'S' at (4,23)
      { type: 'soulsphere', gx: 2, gz: 26 },
      { type: 'megaArmor', gx: 7, gz: 26 },
      { type: 'weapon_random', gx: 5, gz: 25 },
      // East Wing (Medkit + Red Key)
      { type: 'medkit', gx: 25, gz: 21 },
      { type: 'shells', gx: 30, gz: 17 },
      { type: 'key_red', gx: 30, gz: 11 },
      // East Secret Stash behind 'S' at (28,23)
      { type: 'weapon_random', gx: 26, gz: 25 },
      { type: 'cells', gx: 30, gz: 26 },
      { type: 'medkit', gx: 25, gz: 26 },
      // North Vault scarce survival pickup
      { type: 'stimpack', gx: 7, gz: 5 },
      { type: 'shells', gx: 25, gz: 5 },
    ],
    props: [
      // Tactical explosive barrel traps at combat chokepoints!
      { type: 'barrel', gx: 13, gz: 27 },
      { type: 'barrel', gx: 19, gz: 27 },
      { type: 'barrel', gx: 14, gz: 16 },
      { type: 'barrel', gx: 18, gz: 16 },
      { type: 'barrel', gx: 6, gz: 20 },
      { type: 'barrel', gx: 6, gz: 12 },
      { type: 'barrel', gx: 26, gz: 20 },
      { type: 'barrel', gx: 27, gz: 12 },
      { type: 'barrel', gx: 11, gz: 5 },
      { type: 'barrel', gx: 21, gz: 5 },
      // Gothic industrial torches framing grand halls
      { type: 'torch_violet', gx: 11, gz: 31 },
      { type: 'torch_violet', gx: 21, gz: 31 },
      { type: 'torch_red', gx: 12, gz: 9 },
      { type: 'torch_red', gx: 20, gz: 9 },
      { type: 'torch_red', gx: 13, gz: 1 },
      { type: 'torch_red', gx: 19, gz: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 2: FUNDICIÓN CARMESÍ (35x37 — Colossal Smelting & Plasma Complex)
  // =========================================================================
  {
    id: 2,
    name: 'Fundición Carmesí',
    subtitle: 'Sector 02 · Reactores de Plasma',
    ambientColor: 0x261712,
    hemiSky: 0x855a44,
    hemiGround: 0x451a0f,
    fogColor: 0x150c09,
    fogDensity: 0.014,
    wallTheme: 'foundry',
    startYaw: 0,
    grid: [
      //01234567890123456789012345678901234  (width = 35)
      '#################X#################', // 0
      '#GGGGGGGGGGGG.........GGGGGGGGGGGG#', // 1
      '#G..C.....P.............P.....C..G#', // 2
      '#G...............................G#', // 3
      '#G...P.......P.......P.......P...G#', // 4
      '#G...............................G#', // 5
      '#G..V.....P.............P.....V..G#', // 6
      '#GGGGGGGGGGGGGGG...GGGGGGGGGGGGGGG#', // 7
      '#################Y#################', // 8
      '#VVV.....#...............#.....CCC#', // 9
      '#........#...P.......P...#........#', // 10
      '#...P....D...............B....P...#', // 11
      '#........#...............#........#', // 12
      '#........#.......C.......#........#', // 13
      '#...C....#...............#....V...#', // 14
      '#........#...P.......P...#........#', // 15
      '####D#####...............#####D####', // 16
      '#........#...............#........#', // 17
      '#...P....#.......C.......#....P...#', // 18
      '#........#...............#........#', // 19
      '#...C....D...............D....V...#', // 20
      '#........#...P.......P...#........#', // 21
      '#........#...............#........#', // 22
      '#...P....#...............#....P...#', // 23
      '#........#...P.......P...#........#', // 24
      '####S#####...............#####S####', // 25
      '#........#...............#........#', // 26
      '#...V....#...............#....C...#', // 27
      '#........#...............#........#', // 28
      '#################D#################', // 29
      '#########.................#########', // 30
      '#########....P.......P....#########', // 31
      '#########.................#########', // 32
      '#########........@........#########', // 33
      '#########.................#########', // 34
      '###################################', // 35
      '###################################', // 36
    ],
    lights: [
      // South Entry Dock & Main Furnace Spine
      { gx: 17, gz: 33, color: 0xf59e0b, intensity: 17, distance: 36 },
      { gx: 17, gz: 26, color: 0xea580c, intensity: 18, distance: 38 },
      { gx: 17, gz: 19, color: 0xdc2626, intensity: 19, distance: 40, flicker: true },
      { gx: 17, gz: 11, color: 0xea580c, intensity: 19, distance: 40 },
      // West Coolant Complex (Blue Key Wing)
      { gx: 4, gz: 21, color: 0x38bdf8, intensity: 16, distance: 34 },
      { gx: 4, gz: 12, color: 0x0284c7, intensity: 17, distance: 36 },
      { gx: 5, gz: 27, color: 0x38bdf8, intensity: 13, distance: 26 },
      // East Slag Refinery & Plasma Lab (Yellow Key Wing)
      { gx: 30, gz: 21, color: 0xea580c, intensity: 16, distance: 34 },
      { gx: 30, gz: 12, color: 0x84cc16, intensity: 17, distance: 36, flicker: true },
      { gx: 29, gz: 27, color: 0xd97706, intensity: 13, distance: 26 },
      // North Crucible Slaughter Arena
      { gx: 17, gz: 4, color: 0xea580c, intensity: 22, distance: 48, flicker: true },
      { gx: 7, gz: 4, color: 0xb91c1c, intensity: 16, distance: 38 },
      { gx: 27, gz: 4, color: 0xb91c1c, intensity: 16, distance: 38 },
    ],
    enemies: [
      // 1. Entry Courtyard: immediate perimeter guards
      { type: 'zombie', gx: 12, gz: 30 },
      { type: 'zombie', gx: 22, gz: 30 },
      { type: 'imp', gx: 17, gz: 30 },

      // 2. Southern Furnace Nave: doorway welcoming committee + pillar crossfire
      { type: 'pinky', gx: 17, gz: 26 },
      { type: 'zombie', gx: 11, gz: 26 },
      { type: 'zombie', gx: 23, gz: 26 },
      { type: 'imp', gx: 11, gz: 22 },
      { type: 'imp', gx: 23, gz: 22 },

      // 3. Mid Reactor Pit: Millahueco pack + Cacodemon overwatch + flanking imps
      { type: 'pinky', gx: 13, gz: 19 },
      { type: 'pinky', gx: 21, gz: 19 },
      { type: 'cacodemon', gx: 17, gz: 20 },
      { type: 'zombie', gx: 11, gz: 17 },
      { type: 'zombie', gx: 23, gz: 17 },

      // 4. Northern Furnace Bridge (guarding Yellow Door & Blue Door): elite squad
      { type: 'imp', gx: 12, gz: 13 },
      { type: 'imp', gx: 22, gz: 13 },
      { type: 'pinky', gx: 17, gz: 10 },
      { type: 'cacodemon', gx: 12, gz: 10 },
      { type: 'cacodemon', gx: 22, gz: 10 },

      // 5. West Wing South (Coolant Intake): tight blind-corner rush + crossfire
      { type: 'pinky', gx: 7, gz: 19 },
      { type: 'zombie', gx: 2, gz: 19 },
      { type: 'imp', gx: 2, gz: 22 },
      { type: 'pinky', gx: 6, gz: 23 },
      { type: 'zombie', gx: 2, gz: 24 },

      // 6. West Wing North (Blue Key Cryo Vault): multi-angle guard + Cacodemon
      { type: 'cacodemon', gx: 5, gz: 11 },
      { type: 'imp', gx: 2, gz: 10 },
      { type: 'imp', gx: 7, gz: 10 },
      { type: 'pinky', gx: 2, gz: 13 },
      { type: 'zombie', gx: 7, gz: 14 },

      // 7. East Wing South (Slag Processing): heavy close-quarters pressure
      { type: 'pinky', gx: 27, gz: 19 },
      { type: 'pinky', gx: 32, gz: 21 },
      { type: 'zombie', gx: 32, gz: 17 },
      { type: 'imp', gx: 27, gz: 23 },
      { type: 'imp', gx: 32, gz: 24 },
      { type: 'cacodemon', gx: 29, gz: 22 },

      // 8. East Wing North (Plasma Reactor — behind Blue Door 'B' -> Yellow Key!)
      { type: 'cacodemon', gx: 29, gz: 12 },
      { type: 'cacodemon', gx: 32, gz: 10 },
      { type: 'pinky', gx: 27, gz: 13 },
      { type: 'pinky', gx: 32, gz: 14 },
      { type: 'imp', gx: 27, gz: 10 },
      { type: 'zombie', gx: 28, gz: 15 },

      // 9. North Crucible Slaughterhouse (behind Yellow Door 'Y'): relentless multi-lane arena
      { type: 'cacodemon', gx: 8, gz: 3 },
      { type: 'cacodemon', gx: 26, gz: 3 },
      { type: 'cacodemon', gx: 17, gz: 2 },
      { type: 'pinky', gx: 13, gz: 5 },
      { type: 'pinky', gx: 21, gz: 5 },
      { type: 'pinky', gx: 6, gz: 4 },
      { type: 'pinky', gx: 28, gz: 4 },
      { type: 'imp', gx: 3, gz: 3 },
      { type: 'imp', gx: 31, gz: 3 },
      { type: 'imp', gx: 11, gz: 2 },
      { type: 'imp', gx: 23, gz: 2 },
      { type: 'zombie', gx: 17, gz: 6 },
    ],
    keyAmbushes: {
      blue: [
        { type: 'pinky', gx: 6, gz: 13 },
        { type: 'pinky', gx: 2, gz: 15 },
        { type: 'imp', gx: 7, gz: 11 },
        { type: 'cacodemon', gx: 5, gz: 14 },
      ],
      yellow: [
        { type: 'cacodemon', gx: 28, gz: 11 },
        { type: 'pinky', gx: 32, gz: 13 },
        { type: 'pinky', gx: 27, gz: 14 },
        { type: 'imp', gx: 28, gz: 10 },
      ],
    },
    pickups: [
      // Entry & Central Furnace tactical pads
      { type: 'armor', gx: 11, gz: 33 },
      { type: 'weapon_random', gx: 17, gz: 25 },
      { type: 'shells', gx: 12, gz: 25 },
      { type: 'stimpack', gx: 22, gz: 16 },
      // West Coolant Wing (Blue Key + Medkit)
      { type: 'medkit', gx: 7, gz: 22 },
      { type: 'shells', gx: 2, gz: 17 },
      { type: 'key_blue', gx: 2, gz: 10 },
      // West Secret Vault behind 'S' at (4,25)
      { type: 'megaArmor', gx: 2, gz: 27 },
      { type: 'rockets', gx: 7, gz: 27 },
      // East Wing South (Ammo + Weapon)
      { type: 'weapon_random', gx: 32, gz: 22 },
      { type: 'cells', gx: 27, gz: 18 },
      // East Wing North (Plasma Reactor + Yellow Key)
      { type: 'weapon_random', gx: 28, gz: 10 },
      { type: 'cells', gx: 32, gz: 15 },
      { type: 'key_yellow', gx: 32, gz: 11 },
      // East Secret Armory behind 'S' at (30,25)
      { type: 'weapon_random', gx: 29, gz: 27 },
      { type: 'soulsphere', gx: 32, gz: 27 },
      { type: 'rockets', gx: 27, gz: 27 },
      // North Crucible minimal combat resupply
      { type: 'medkit', gx: 6, gz: 6 },
      { type: 'cells', gx: 28, gz: 6 },
    ],
    props: [
      // Chokepoint explosive barrels
      { type: 'barrel', gx: 14, gz: 27 },
      { type: 'barrel', gx: 20, gz: 27 },
      { type: 'barrel', gx: 14, gz: 16 },
      { type: 'barrel', gx: 20, gz: 16 },
      { type: 'barrel', gx: 6, gz: 20 },
      { type: 'barrel', gx: 5, gz: 13 },
      { type: 'barrel', gx: 28, gz: 20 },
      { type: 'barrel', gx: 29, gz: 13 },
      { type: 'barrel', gx: 12, gz: 5 },
      { type: 'barrel', gx: 22, gz: 5 },
      // Foundry torches
      { type: 'torch_red', gx: 12, gz: 33 },
      { type: 'torch_red', gx: 22, gz: 33 },
      { type: 'torch_violet', gx: 12, gz: 9 },
      { type: 'torch_violet', gx: 22, gz: 9 },
      { type: 'torch_red', gx: 13, gz: 1 },
      { type: 'torch_red', gx: 21, gz: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 3: SANCTUM DEL ABISMO (35x37 — Colossal Cyber-Archon Citadel)
  // =========================================================================
  {
    id: 3,
    name: 'Sanctum del Abismo',
    subtitle: 'Sector 03 · Trono del Ciber-Arconte',
    ambientColor: 0x261210,
    hemiSky: 0x7d4c42,
    hemiGround: 0x3b1010,
    fogColor: 0x130808,
    fogDensity: 0.012,
    wallTheme: 'sanctum',
    startYaw: 0,
    grid: [
      //01234567890123456789012345678901234  (width = 35)
      '#################X#################', // 0
      '#GGGGGGGGGGGG.........GGGGGGGGGGGG#', // 1
      '#G..V.....P.............P.....V..G#', // 2
      '#G...............................G#', // 3
      '#G....P.......P.....P.......P....G#', // 4
      '#C...............................C#', // 5
      '#C...............................C#', // 6
      '#G....P.......P.....P.......P....G#', // 7
      '#G...............................G#', // 8
      '#G..C.....P.............P.....C..G#', // 9
      '#G...............................G#', // 10
      '#GGGGGGGGGGGGGGG...GGGGGGGGGGGGGGG#', // 11
      '#################R#################', // 12
      '#CCC.....#...............#.....VVV#', // 13
      '#........#...P.......P...#........#', // 14
      '#...P....D...............D....P...#', // 15
      '#........#...............#........#', // 16
      '#........#.......C.......#........#', // 17
      '#...V....#...............#....C...#', // 18
      '#........#...P.......P...#........#', // 19
      '####D#####...............#####D####', // 20
      '#........#...............#........#', // 21
      '#...P....#.......V.......#....P...#', // 22
      '#........#...............#........#', // 23
      '#...C....D...............D....V...#', // 24
      '#........#...P.......P...#........#', // 25
      '####S#####...............#####S####', // 26
      '#........#...............#........#', // 27
      '#...V....#...............#....V...#', // 28
      '#........#...P.......P...#........#', // 29
      '##########...............##########', // 30
      '##########....P.....P....##########', // 31
      '##########.......@.......##########', // 32
      '##########...............##########', // 33
      '###################################', // 34
      '###################################', // 35
      '###################################', // 36
    ],
    lights: [
      // South Ossuary & Grand Nave
      { gx: 17, gz: 32, color: 0xd97706, intensity: 17, distance: 38 },
      { gx: 17, gz: 26, color: 0xb91c1c, intensity: 18, distance: 38 },
      { gx: 17, gz: 19, color: 0xea580c, intensity: 18, distance: 40, flicker: true },
      { gx: 17, gz: 14, color: 0xdc2626, intensity: 17, distance: 38 },
      // West Crypt & Armory
      { gx: 5, gz: 22, color: 0xdc2626, intensity: 16, distance: 34 },
      { gx: 4, gz: 16, color: 0xea580c, intensity: 16, distance: 34 },
      { gx: 5, gz: 28, color: 0xf59e0b, intensity: 13, distance: 26 },
      // East Blood Cloister (Red Key)
      { gx: 29, gz: 22, color: 0x65a30d, intensity: 16, distance: 34 },
      { gx: 30, gz: 16, color: 0xdc2626, intensity: 17, distance: 36, flicker: true },
      { gx: 29, gz: 28, color: 0xf59e0b, intensity: 13, distance: 26 },
      // Colossal Boss Sanctum Colosseum
      { gx: 17, gz: 6, color: 0xdc2626, intensity: 24, distance: 56, flicker: true },
      { gx: 7, gz: 6, color: 0xea580c, intensity: 18, distance: 42 },
      { gx: 27, gz: 6, color: 0xea580c, intensity: 18, distance: 42 },
      { gx: 17, gz: 2, color: 0xef4444, intensity: 17, distance: 38 },
    ],
    enemies: [
      // 1. Entry Nave Vanguard: ambush from pillar flanks
      { type: 'zombie', gx: 17, gz: 28 },
      { type: 'imp', gx: 12, gz: 27 },
      { type: 'imp', gx: 22, gz: 27 },
      { type: 'pinky', gx: 14, gz: 24 },
      { type: 'pinky', gx: 20, gz: 24 },

      // 2. Mid Nave Procession: layered Cacodemon air-control + melee pincer
      { type: 'cacodemon', gx: 17, gz: 21 },
      { type: 'imp', gx: 11, gz: 20 },
      { type: 'imp', gx: 23, gz: 20 },
      { type: 'pinky', gx: 12, gz: 17 },
      { type: 'pinky', gx: 22, gz: 17 },

      // 3. Upper Nave Altar Gate (before Red Door): heavy sentinel wall
      { type: 'cacodemon', gx: 12, gz: 13 },
      { type: 'cacodemon', gx: 22, gz: 13 },
      { type: 'imp', gx: 17, gz: 14 },
      { type: 'zombie', gx: 11, gz: 15 },
      { type: 'zombie', gx: 23, gz: 15 },

      // 4. West Crypt South (Flanking Hall)
      { type: 'pinky', gx: 7, gz: 23 },
      { type: 'imp', gx: 2, gz: 22 },
      { type: 'zombie', gx: 2, gz: 25 },
      { type: 'pinky', gx: 6, gz: 21 },

      // 5. West Crypt North (War Reliquary — Rocket Launcher nest)
      { type: 'cacodemon', gx: 4, gz: 16 },
      { type: 'pinky', gx: 7, gz: 14 },
      { type: 'pinky', gx: 2, gz: 17 },
      { type: 'imp', gx: 2, gz: 14 },
      { type: 'imp', gx: 7, gz: 18 },
      { type: 'zombie', gx: 5, gz: 19 },

      // 6. East Cloister South (Corrupted Approach)
      { type: 'pinky', gx: 27, gz: 23 },
      { type: 'pinky', gx: 32, gz: 22 },
      { type: 'imp', gx: 32, gz: 25 },
      { type: 'cacodemon', gx: 29, gz: 21 },

      // 7. East Cloister North (Red Key Ossuary)
      { type: 'cacodemon', gx: 29, gz: 16 },
      { type: 'cacodemon', gx: 32, gz: 14 },
      { type: 'pinky', gx: 27, gz: 14 },
      { type: 'pinky', gx: 32, gz: 18 },
      { type: 'imp', gx: 27, gz: 18 },
      { type: 'zombie', gx: 29, gz: 19 },

      // 8. COLOSSAL BOSS SANCTUM (behind Red Door 'R'):
      // The Cyber-Archon reigns at center-north while flank squads pressure cover pillars!
      { type: 'boss', gx: 17, gz: 5 },
      // Front pillar vanguard
      { type: 'pinky', gx: 12, gz: 9 },
      { type: 'pinky', gx: 22, gz: 9 },
      // West & East perimeter sniper imps (prevent hiding behind edge walls)
      { type: 'imp', gx: 3, gz: 8 },
      { type: 'imp', gx: 31, gz: 8 },
      { type: 'imp', gx: 3, gz: 3 },
      { type: 'imp', gx: 31, gz: 3 },
      // Mid-arena aerial Cacodemon wingmen
      { type: 'cacodemon', gx: 7, gz: 5 },
      { type: 'cacodemon', gx: 27, gz: 5 },
      { type: 'cacodemon', gx: 17, gz: 2 },
      // Close-quarters shrine rushers & altar guards
      { type: 'pinky', gx: 8, gz: 3 },
      { type: 'pinky', gx: 26, gz: 3 },
      { type: 'imp', gx: 13, gz: 2 },
      { type: 'imp', gx: 21, gz: 2 },
    ],
    keyAmbushes: {
      red: [
        { type: 'cacodemon', gx: 28, gz: 15 },
        { type: 'pinky', gx: 32, gz: 16 },
        { type: 'pinky', gx: 27, gz: 17 },
        { type: 'imp', gx: 28, gz: 14 },
      ],
    },
    pickups: [
      // Starting supply + central nave weapon pad
      { type: 'shells', gx: 12, gz: 32 },
      { type: 'armor', gx: 22, gz: 32 },
      { type: 'weapon_random', gx: 17, gz: 26 },
      { type: 'medkit', gx: 17, gz: 18 },
      // West Crypt (Weapon + Rockets)
      { type: 'weapon_random', gx: 4, gz: 14 },
      { type: 'rockets', gx: 2, gz: 19 },
      { type: 'shells', gx: 7, gz: 24 },
      // West Secret Crypt behind 'S' at (4,26)
      { type: 'weapon_random', gx: 5, gz: 28 },
      { type: 'megaArmor', gx: 2, gz: 29 },
      { type: 'soulsphere', gx: 7, gz: 29 },
      // East Cloister (Red Key + Plasma Cells)
      { type: 'key_red', gx: 32, gz: 15 },
      { type: 'cells', gx: 27, gz: 14 },
      { type: 'medkit', gx: 32, gz: 21 },
      // East Secret Reliquary behind 'S' at (30,26)
      { type: 'rockets', gx: 28, gz: 28 },
      { type: 'cells', gx: 32, gz: 28 },
      { type: 'megaArmor', gx: 30, gz: 29 },
      // Boss Colosseum tactical perimeter resupplies (reward bold flanking!)
      { type: 'rockets', gx: 4, gz: 10 },
      { type: 'cells', gx: 30, gz: 10 },
      { type: 'medkit', gx: 3, gz: 3 },
      { type: 'armor', gx: 31, gz: 3 },
      { type: 'rockets', gx: 17, gz: 9 },
    ],
    props: [
      // Tactical explosive barrels
      { type: 'barrel', gx: 14, gz: 26 },
      { type: 'barrel', gx: 20, gz: 26 },
      { type: 'barrel', gx: 14, gz: 16 },
      { type: 'barrel', gx: 20, gz: 16 },
      { type: 'barrel', gx: 6, gz: 16 },
      { type: 'barrel', gx: 28, gz: 16 },
      { type: 'barrel', gx: 10, gz: 7 },
      { type: 'barrel', gx: 24, gz: 7 },
      { type: 'barrel', gx: 10, gz: 4 },
      { type: 'barrel', gx: 24, gz: 4 },
      // Cathedral braziers framing the procession & Cyber-Archon throne
      { type: 'torch_violet', gx: 12, gz: 33 },
      { type: 'torch_violet', gx: 22, gz: 33 },
      { type: 'torch_red', gx: 12, gz: 13 },
      { type: 'torch_red', gx: 22, gz: 13 },
      { type: 'torch_red', gx: 13, gz: 1 },
      { type: 'torch_red', gx: 21, gz: 1 },
      { type: 'torch_violet', gx: 2, gz: 6 },
      { type: 'torch_violet', gx: 32, gz: 6 },
    ],
  },
];
