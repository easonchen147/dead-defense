export interface GameStateSnapshot {
  life: number;
  gold: number;
  currentWave: number;
  totalKills: number;
  currentLevelIndex: number;
  isGameOver: boolean;
  isVictory: boolean;
  selectedTowerType: 'machineGun' | 'flame';
}

export interface LevelTransitionResult {
  advanced: boolean;
  reachedFinalVictory: boolean;
}

export class GameState {
  private state: GameStateSnapshot;

  constructor(initialLife: number, initialGold: number) {
    this.state = {
      life: initialLife,
      gold: initialGold,
      currentWave: 1,
      totalKills: 0,
      currentLevelIndex: 0,
      isGameOver: false,
      isVictory: false,
      selectedTowerType: 'machineGun'
    };
  }

  public snapshot(): GameStateSnapshot {
    return { ...this.state };
  }

  public applyDamageToLife(amount: number): void {
    this.state.life = Math.max(0, this.state.life - amount);
    if (this.state.life <= 0) {
      this.state.isGameOver = true;
    }
  }

  public addGold(amount: number): void {
    this.state.gold += amount;
  }

  public trySpendGold(amount: number): boolean {
    if (this.state.gold < amount) {
      return false;
    }

    this.state.gold -= amount;
    return true;
  }

  public incrementKills(): void {
    this.state.totalKills += 1;
  }

  public setCurrentWave(waveNumber: number): void {
    this.state.currentWave = waveNumber;
  }

  public setSelectedTowerType(towerType: 'machineGun' | 'flame'): void {
    this.state.selectedTowerType = towerType;
  }

  public getSelectedTowerType(): 'machineGun' | 'flame' {
    return this.state.selectedTowerType;
  }

  public markVictory(): void {
    this.state.isVictory = true;
  }

  /**
   * On level transition, reset only gold and wave index.
   * Life is intentionally preserved to keep sustained pressure.
   */
  public advanceToLevel(nextLevelIndex: number, resetGold: number): LevelTransitionResult {
    if (this.state.isGameOver) {
      return { advanced: false, reachedFinalVictory: false };
    }

    this.state.currentLevelIndex = nextLevelIndex;
    this.state.currentWave = 1;
    this.state.gold = resetGold;

    return { advanced: true, reachedFinalVictory: false };
  }

  public getCurrentLevelIndex(): number {
    return this.state.currentLevelIndex;
  }

  public isGameStopped(): boolean {
    return this.state.isGameOver || this.state.isVictory;
  }
}
