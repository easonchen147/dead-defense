export type TowerKind = 'machineGun' | 'flame';

export interface TowerLevelStats {
  damage: number;
  cooldownSeconds: number;
  rangePx: number;
}

export interface TowerDefinition {
  kind: TowerKind;
  label: string;
  buildCost: number;
  maxLevel: number;
  upgradeCosts: number[];
  levels: TowerLevelStats[];
}

export const TOWER_DEFINITIONS: Record<TowerKind, TowerDefinition> = {
  machineGun: {
    kind: 'machineGun',
    label: 'Gatling Tower',
    buildCost: 100,
    maxLevel: 2,
    upgradeCosts: [150],
    levels: [
      {
        damage: 15,
        cooldownSeconds: 0.5,
        rangePx: 128
      },
      {
        damage: 25,
        cooldownSeconds: 0.4,
        rangePx: 136
      }
    ]
  },
  flame: {
    kind: 'flame',
    label: 'Flame Tower',
    buildCost: 100,
    maxLevel: 2,
    upgradeCosts: [170],
    levels: [
      {
        damage: 14,
        cooldownSeconds: 1,
        rangePx: 136
      },
      {
        damage: 20,
        cooldownSeconds: 1,
        rangePx: 152
      }
    ]
  }
};

export function getTowerStats(kind: TowerKind, level: number): TowerLevelStats {
  const definition = TOWER_DEFINITIONS[kind];
  const safeLevel = Math.max(1, Math.min(level, definition.maxLevel));
  return definition.levels[safeLevel - 1];
}

export function getUpgradeCost(kind: TowerKind, currentLevel: number): number | null {
  const definition = TOWER_DEFINITIONS[kind];
  if (currentLevel >= definition.maxLevel) {
    return null;
  }

  return definition.upgradeCosts[currentLevel - 1] ?? null;
}
