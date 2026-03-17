export interface PathPoint {
  x: number;
  y: number;
}

export interface WaveEnemyConfig {
  count: number;
  hp: number;
  speedPxPerSecond: number;
  rewardGold: number;
  spawnIntervalSeconds: number;
  isBossWave: boolean;
  bossHp?: number;
  bossSpeedPxPerSecond?: number;
  bossRewardGold?: number;
  bossCompanionCount?: number;
  bossCompanionHp?: number;
}

export type GameDifficulty = 'easy' | 'hard';

export interface GridSize {
  cols: number;
  rows: number;
  cellSize: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  initialLife: number;
  initialGold: number;
  grid: GridSize;
  pathPoints: PathPoint[];
  pathCells: Array<[number, number]>;
  waves: WaveEnemyConfig[];
}

interface LevelWaveTuning {
  normalWaveCount: number;
  count: number;
  hpBonus: number;
  speedPxPerSecond: number;
  rewardGold: number;
  spawnIntervalSeconds: number;
  bossHp: number;
  bossSpeedPxPerSecond: number;
  bossRewardGold: number;
  bossCompanionCount: number;
  bossCompanionHp: number;
}

function interpolate(start: number, end: number, progress: number): number {
  return start + (end - start) * progress;
}

function resolveWaveProgress(waveIndex: number, totalWaves: number): number {
  if (totalWaves <= 1) {
    return 1;
  }

  return waveIndex / (totalWaves - 1);
}

function roundToHundredths(value: number): number {
  return Number(value.toFixed(2));
}

function scaleHardWave(wave: WaveEnemyConfig, waveIndex: number, totalWaves: number): WaveEnemyConfig {
  const progress = resolveWaveProgress(waveIndex, totalWaves);
  const countMultiplier = interpolate(1.35, 1.55, progress);
  const hpMultiplier = interpolate(1.35, 1.55, progress);
  const speedMultiplier = interpolate(1.04, 1.12, progress);
  const spawnIntervalMultiplier = Math.max(0.72, interpolate(0.95, 0.82, progress) - (wave.isBossWave ? 0.03 : 0));
  const bossHpMultiplier = interpolate(1.7, 1.9, progress);
  const bossSpeedMultiplier = interpolate(1.08, 1.18, progress);
  const bossCompanionCountMultiplier = interpolate(1.35, 1.6, progress);
  const bossCompanionHpMultiplier = interpolate(1.35, 1.6, progress);

  return {
    ...wave,
    count: Math.max(wave.count + 2 + Math.round(progress), Math.ceil(wave.count * countMultiplier)),
    hp: Math.ceil(wave.hp * hpMultiplier),
    speedPxPerSecond: Math.ceil(wave.speedPxPerSecond * speedMultiplier),
    spawnIntervalSeconds: roundToHundredths(Math.max(0.5, wave.spawnIntervalSeconds * spawnIntervalMultiplier)),
    bossHp: wave.bossHp ? Math.ceil(wave.bossHp * bossHpMultiplier) : wave.bossHp,
    bossSpeedPxPerSecond: wave.bossSpeedPxPerSecond
      ? Math.ceil(wave.bossSpeedPxPerSecond * bossSpeedMultiplier)
      : wave.bossSpeedPxPerSecond,
    bossCompanionCount: wave.bossCompanionCount
      ? Math.max(wave.bossCompanionCount + 1 + Math.round(progress), Math.ceil(wave.bossCompanionCount * bossCompanionCountMultiplier))
      : wave.bossCompanionCount,
    bossCompanionHp: wave.bossCompanionHp ? Math.ceil(wave.bossCompanionHp * bossCompanionHpMultiplier) : wave.bossCompanionHp
  };
}

export function applyDifficultyToWaves(waves: WaveEnemyConfig[], difficulty: GameDifficulty): WaveEnemyConfig[] {
  return waves.map((wave, waveIndex) => {
    const clonedWave: WaveEnemyConfig = { ...wave };

    if (difficulty === 'easy') {
      return clonedWave;
    }

    return scaleHardWave(clonedWave, waveIndex, waves.length);
  });
}

function buildWave(waveNumber: number, overrides: Partial<WaveEnemyConfig> = {}): WaveEnemyConfig {
  return {
    count: 5,
    hp: 30 + waveNumber * 10,
    speedPxPerSecond: 60,
    rewardGold: 20,
    spawnIntervalSeconds: 1,
    isBossWave: false,
    ...overrides
  };
}

function buildLevelWaves(tuning: LevelWaveTuning): WaveEnemyConfig[] {
  const waves: WaveEnemyConfig[] = [];

  for (let wave = 1; wave <= tuning.normalWaveCount; wave += 1) {
    waves.push(
      buildWave(wave, {
        count: tuning.count,
        hp: 30 + wave * 10 + tuning.hpBonus,
        speedPxPerSecond: tuning.speedPxPerSecond,
        rewardGold: tuning.rewardGold,
        spawnIntervalSeconds: tuning.spawnIntervalSeconds
      })
    );
  }

  waves.push({
    ...buildWave(tuning.normalWaveCount + 1, {
      count: tuning.count,
      hp: 30 + (tuning.normalWaveCount + 1) * 10 + tuning.hpBonus,
      speedPxPerSecond: tuning.speedPxPerSecond,
      rewardGold: tuning.rewardGold,
      spawnIntervalSeconds: tuning.spawnIntervalSeconds
    }),
    isBossWave: true,
    bossHp: tuning.bossHp,
    bossSpeedPxPerSecond: tuning.bossSpeedPxPerSecond,
    bossRewardGold: tuning.bossRewardGold,
    bossCompanionCount: tuning.bossCompanionCount,
    bossCompanionHp: tuning.bossCompanionHp
  });

  return waves;
}

function buildPathPointsFromCells(pathCells: Array<[number, number]>, cellSize: number): PathPoint[] {
  const centers = pathCells.map(([gridX, gridY]) => ({
    x: gridX * cellSize + cellSize / 2,
    y: gridY * cellSize + cellSize / 2
  }));

  if (centers.length === 0) {
    return [];
  }

  if (centers.length === 1) {
    return [centers[0]];
  }

  const first = centers[0];
  const second = centers[1];
  const firstDirX = first.x - second.x;
  const firstDirY = first.y - second.y;
  const firstLen = Math.hypot(firstDirX, firstDirY) || 1;

  const last = centers[centers.length - 1];
  const beforeLast = centers[centers.length - 2];
  const lastDirX = last.x - beforeLast.x;
  const lastDirY = last.y - beforeLast.y;
  const lastLen = Math.hypot(lastDirX, lastDirY) || 1;

  const startPoint = {
    x: first.x + (firstDirX / firstLen) * (cellSize / 2),
    y: first.y + (firstDirY / firstLen) * (cellSize / 2)
  };

  const endPoint = {
    x: last.x + (lastDirX / lastLen) * (cellSize / 2),
    y: last.y + (lastDirY / lastLen) * (cellSize / 2)
  };

  return [startPoint, ...centers, endPoint];
}

function createLevelConfig(id: number, name: string, pathCells: Array<[number, number]>, waves: WaveEnemyConfig[]): LevelConfig {
  return {
    id,
    name,
    initialLife: 10,
    initialGold: 200,
    grid: MAP_GRID,
    pathPoints: buildPathPointsFromCells(pathCells, MAP_GRID.cellSize),
    pathCells,
    waves
  };
}

const LEVEL_ONE_PATH_CELLS: Array<[number, number]> = [
  [0, 4],
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 4],
  [5, 4],
  [5, 3],
  [5, 2],
  [6, 2],
  [7, 2],
  [8, 2],
  [9, 2],
  [10, 2],
  [10, 3],
  [10, 4],
  [10, 5],
  [10, 6],
  [11, 6],
  [12, 6],
  [13, 6]
];

const LEVEL_TWO_PATH_CELLS: Array<[number, number]> = [
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 2],
  [3, 3],
  [3, 4],
  [3, 5],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 6],
  [7, 6],
  [7, 5],
  [7, 4],
  [7, 3],
  [8, 3],
  [9, 3],
  [10, 3],
  [11, 3],
  [11, 4],
  [11, 5],
  [11, 6],
  [11, 7],
  [12, 7],
  [13, 7]
];

const LEVEL_THREE_PATH_CELLS: Array<[number, number]> = [
  [0, 1], [1, 1], [2, 1], [3, 1], [4, 1],
  [4, 2], [4, 3], [5, 3], [6, 3], [7, 3],
  [7, 4], [7, 5], [8, 5], [9, 5], [10, 5],
  [10, 4], [10, 3], [11, 3], [12, 3], [13, 3]
];

const LEVEL_FOUR_PATH_CELLS: Array<[number, number]> = [
  [0, 7], [1, 7], [2, 7], [2, 6], [2, 5],
  [3, 5], [4, 5], [5, 5], [5, 4], [5, 3],
  [6, 3], [7, 3], [8, 3], [8, 4], [8, 5],
  [9, 5], [10, 5], [11, 5], [11, 4], [11, 3], [12, 3], [13, 3]
];

const LEVEL_FIVE_PATH_CELLS: Array<[number, number]> = [
  [0, 2], [1, 2], [2, 2], [3, 2], [3, 3],
  [3, 4], [4, 4], [5, 4], [6, 4], [6, 3],
  [6, 2], [7, 2], [8, 2], [9, 2], [9, 3],
  [9, 4], [10, 4], [11, 4], [12, 4], [13, 4]
];

const LEVEL_SIX_PATH_CELLS: Array<[number, number]> = [
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6],
  [4, 5], [4, 4], [5, 4], [6, 4], [7, 4],
  [8, 4], [8, 5], [8, 6], [9, 6], [10, 6],
  [11, 6], [11, 5], [11, 4], [12, 4], [13, 4]
];

const LEVEL_SEVEN_PATH_CELLS: Array<[number, number]> = [
  [0, 4], [1, 4], [2, 4], [2, 3], [2, 2],
  [3, 2], [4, 2], [5, 2], [5, 3], [5, 4],
  [6, 4], [7, 4], [8, 4], [8, 5], [8, 6],
  [9, 6], [10, 6], [10, 5], [10, 4], [11, 4], [12, 4], [13, 4]
];

const MAP_GRID: GridSize = {
  cols: 14,
  rows: 9,
  cellSize: 88
};

export const LEVELS: LevelConfig[] = [
  createLevelConfig(
    1,
    'Wasteland Outpost',
    LEVEL_ONE_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 7,
      count: 5,
      hpBonus: 0,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 1,
      bossHp: 770,
      bossSpeedPxPerSecond: 45,
      bossRewardGold: 120,
      bossCompanionCount: 4,
      bossCompanionHp: 110
    })
  ),
  createLevelConfig(
    2,
    'Final Defense Line',
    LEVEL_TWO_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 9,
      count: 5,
      hpBonus: 0,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 1,
      bossHp: 1040,
      bossSpeedPxPerSecond: 42,
      bossRewardGold: 160,
      bossCompanionCount: 5,
      bossCompanionHp: 130
    })
  ),
  createLevelConfig(
    3,
    'Dust Ridge Switchback',
    LEVEL_THREE_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 10,
      count: 6,
      hpBonus: 24,
      speedPxPerSecond: 62,
      rewardGold: 24,
      spawnIntervalSeconds: 0.96,
      bossHp: 1280,
      bossSpeedPxPerSecond: 44,
      bossRewardGold: 190,
      bossCompanionCount: 5,
      bossCompanionHp: 150
    })
  ),
  createLevelConfig(
    4,
    'Ashen Funnel',
    LEVEL_FOUR_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 11,
      count: 6,
      hpBonus: 42,
      speedPxPerSecond: 64,
      rewardGold: 26,
      spawnIntervalSeconds: 0.94,
      bossHp: 1520,
      bossSpeedPxPerSecond: 45,
      bossRewardGold: 220,
      bossCompanionCount: 6,
      bossCompanionHp: 170
    })
  ),
  createLevelConfig(
    5,
    'Molten Chokepoint',
    LEVEL_FIVE_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 12,
      count: 7,
      hpBonus: 60,
      speedPxPerSecond: 65,
      rewardGold: 28,
      spawnIntervalSeconds: 0.92,
      bossHp: 1780,
      bossSpeedPxPerSecond: 46,
      bossRewardGold: 250,
      bossCompanionCount: 6,
      bossCompanionHp: 190
    })
  ),
  createLevelConfig(
    6,
    'Iron Basin',
    LEVEL_SIX_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 13,
      count: 7,
      hpBonus: 82,
      speedPxPerSecond: 67,
      rewardGold: 30,
      spawnIntervalSeconds: 0.9,
      bossHp: 2050,
      bossSpeedPxPerSecond: 47,
      bossRewardGold: 280,
      bossCompanionCount: 7,
      bossCompanionHp: 210
    })
  ),
  createLevelConfig(
    7,
    'Crimson Killbox',
    LEVEL_SEVEN_PATH_CELLS,
    buildLevelWaves({
      normalWaveCount: 14,
      count: 8,
      hpBonus: 108,
      speedPxPerSecond: 68,
      rewardGold: 32,
      spawnIntervalSeconds: 0.88,
      bossHp: 2360,
      bossSpeedPxPerSecond: 48,
      bossRewardGold: 320,
      bossCompanionCount: 8,
      bossCompanionHp: 235
    })
  )
];
