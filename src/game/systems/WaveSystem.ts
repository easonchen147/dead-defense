import type { WaveEnemyConfig } from '@/game/config/levels';

export interface StartWaveResult {
  ok: boolean;
  reason?: 'WAVE_NOT_READY' | 'ALL_WAVES_COMPLETED' | 'INVALID_WAVE_CONFIG';
  wave?: WaveEnemyConfig;
  waveNumber?: number;
}

export class WaveSystem {
  private nextWaveIndex = 0;

  constructor(private readonly waves: WaveEnemyConfig[]) {}

  public canStartNextWave(isSpawning: boolean, aliveEnemies: number): boolean {
    if (this.nextWaveIndex >= this.waves.length) {
      return false;
    }

    if (this.nextWaveIndex === 0) {
      return true;
    }

    return !isSpawning && aliveEnemies === 0;
  }

  public peekNextWave(): WaveEnemyConfig | null {
    return this.waves[this.nextWaveIndex] ?? null;
  }

  public startNextWave(isSpawning: boolean, aliveEnemies: number): StartWaveResult {
    if (this.nextWaveIndex >= this.waves.length) {
      return { ok: false, reason: 'ALL_WAVES_COMPLETED' };
    }

    if (!this.canStartNextWave(isSpawning, aliveEnemies)) {
      return { ok: false, reason: 'WAVE_NOT_READY' };
    }

    const wave = this.waves[this.nextWaveIndex];
    if (!wave || this.isInvalidBossWave(wave)) {
      return { ok: false, reason: 'INVALID_WAVE_CONFIG' };
    }

    this.nextWaveIndex += 1;
    return {
      ok: true,
      wave,
      waveNumber: this.nextWaveIndex
    };
  }

  public getStartedWaveCount(): number {
    return this.nextWaveIndex;
  }

  public isAllWavesStarted(): boolean {
    return this.nextWaveIndex >= this.waves.length;
  }

  private isInvalidBossWave(wave: WaveEnemyConfig): boolean {
    return (
      wave.isBossWave &&
      (!wave.bossHp || !wave.bossSpeedPxPerSecond || wave.bossHp <= 0 || wave.bossSpeedPxPerSecond <= 0)
    );
  }
}
