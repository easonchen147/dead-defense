import { TOWER_DEFINITIONS, getUpgradeCost, type TowerKind } from '@/game/config/towers';
import { Tower } from '@/game/entities/Tower';
import { GameState } from '@/game/core/GameState';

export type BuildFailureReason =
  | 'INSUFFICIENT_GOLD'
  | 'INVALID_CELL'
  | 'PATH_BLOCKED'
  | 'OCCUPIED'
  | 'NOT_FOUND'
  | 'MAX_LEVEL';

export interface BuildResult {
  ok: boolean;
  reason?: BuildFailureReason;
  tower?: Tower;
}

export interface UpgradeResult {
  ok: boolean;
  reason?: BuildFailureReason;
}

export class BuildSystem {
  private readonly occupiedCells = new Map<string, Tower>();
  private selectedTowerId: string | null = null;

  constructor(
    private readonly gridCols: number,
    private readonly gridRows: number,
    private readonly cellSize: number,
    private readonly pathCells: Set<string>
  ) {}

  public screenToGrid(x: number, y: number): { gridX: number; gridY: number } {
    return {
      gridX: Math.floor(x / this.cellSize),
      gridY: Math.floor(y / this.cellSize)
    };
  }

  public gridToScreenCenter(gridX: number, gridY: number): { x: number; y: number } {
    return {
      x: gridX * this.cellSize + this.cellSize / 2,
      y: gridY * this.cellSize + this.cellSize / 2
    };
  }

  public canBuild(gridX: number, gridY: number): BuildResult {
    if (gridX < 0 || gridX >= this.gridCols || gridY < 0 || gridY >= this.gridRows) {
      return { ok: false, reason: 'INVALID_CELL' };
    }

    const key = this.cellKey(gridX, gridY);
    if (this.pathCells.has(key)) {
      return { ok: false, reason: 'PATH_BLOCKED' };
    }

    if (this.occupiedCells.has(key)) {
      return { ok: false, reason: 'OCCUPIED' };
    }

    return { ok: true };
  }

  public buildTower(kind: TowerKind, gridX: number, gridY: number, gameState: GameState): BuildResult {
    const canBuildResult = this.canBuild(gridX, gridY);
    if (!canBuildResult.ok) {
      return canBuildResult;
    }

    const cost = TOWER_DEFINITIONS[kind].buildCost;
    if (!gameState.trySpendGold(cost)) {
      return { ok: false, reason: 'INSUFFICIENT_GOLD' };
    }

    const { x, y } = this.gridToScreenCenter(gridX, gridY);
    const tower = new Tower(kind, gridX, gridY, x, y);
    this.occupiedCells.set(this.cellKey(gridX, gridY), tower);
    this.selectedTowerId = tower.id;
    return { ok: true, tower };
  }

  public selectTower(towerId: string | null): void {
    this.selectedTowerId = towerId;
  }

  public getSelectedTower(towers: Tower[]): Tower | null {
    if (!this.selectedTowerId) {
      return null;
    }
    return towers.find((tower) => tower.id === this.selectedTowerId) ?? null;
  }

  public upgradeSelectedTower(towers: Tower[], gameState: GameState): UpgradeResult {
    const tower = this.getSelectedTower(towers);
    if (!tower) {
      return { ok: false, reason: 'NOT_FOUND' };
    }

    const definition = TOWER_DEFINITIONS[tower.kind];
    if (tower.level >= definition.maxLevel) {
      return { ok: false, reason: 'MAX_LEVEL' };
    }

    const upgradeCost = getUpgradeCost(tower.kind, tower.level);
    if (upgradeCost === null) {
      return { ok: false, reason: 'MAX_LEVEL' };
    }

    if (!gameState.trySpendGold(upgradeCost)) {
      return { ok: false, reason: 'INSUFFICIENT_GOLD' };
    }

    tower.tryUpgrade(definition.maxLevel);
    return { ok: true };
  }

  public resetForNewLevel(): void {
    this.occupiedCells.clear();
    this.selectedTowerId = null;
  }

  private cellKey(gridX: number, gridY: number): string {
    return `${gridX},${gridY}`;
  }
}

