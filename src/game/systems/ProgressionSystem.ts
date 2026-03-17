import { Enemy } from '@/game/entities/Enemy';
import { GameState } from '@/game/core/GameState';
import { EffectManager } from '@/game/systems/EffectManager';
import type { LevelConfig, WaveEnemyConfig } from '@/game/config/levels';

export interface LevelProgressResult {
  advancedToNextLevel: boolean;
  reachedVictory: boolean;
  nextLevelIndex?: number;
  nextLevelInitialGold?: number;
}

export class ProgressionSystem {
  public handleEnemyReachedEnd(enemy: Enemy, gameState: GameState, effectManager: EffectManager): void {
    if (!enemy.reachedEnd || enemy.isDead) {
      return;
    }

    // End-point settlement should happen before kill reward settlement in same frame.
    enemy.isDead = true;
    gameState.applyDamageToLife(1);
    effectManager.push({ type: 'base-hit', payload: { enemyId: enemy.id } });
  }

  public handleEnemyKilled(enemy: Enemy, gameState: GameState, effectManager: EffectManager): void {
    if (!enemy.isDead || enemy.reachedEnd) {
      return;
    }

    effectManager.push({
      type: 'enemy-pop',
      payload: { enemyId: enemy.id, x: enemy.x, y: enemy.y, isBoss: enemy.isBoss }
    });
    gameState.addGold(enemy.rewardGold);
    gameState.incrementKills();
    effectManager.push({
      type: 'coin-fly',
      payload: { enemyId: enemy.id, reward: enemy.rewardGold, x: enemy.x, y: enemy.y }
    });
  }

  public getWaveClearBonus(nextWave: WaveEnemyConfig | null): number {
    if (!nextWave) {
      return 0;
    }

    return nextWave.isBossWave ? 20 : 12;
  }

  public resolveLevelProgress(
    gameState: GameState,
    allWavesStarted: boolean,
    isSpawning: boolean,
    aliveEnemies: number,
    levels: LevelConfig[]
  ): LevelProgressResult {
    if (gameState.snapshot().isGameOver) {
      return { advancedToNextLevel: false, reachedVictory: false };
    }

    if (!allWavesStarted || isSpawning || aliveEnemies > 0) {
      return { advancedToNextLevel: false, reachedVictory: false };
    }

    const currentLevelIndex = gameState.getCurrentLevelIndex();
    if (currentLevelIndex >= levels.length - 1) {
      gameState.markVictory();
      return { advancedToNextLevel: false, reachedVictory: true };
    }

    const nextLevelIndex = currentLevelIndex + 1;
    const nextLevel = levels[nextLevelIndex];
    if (!nextLevel) {
      return { advancedToNextLevel: false, reachedVictory: false };
    }

    return {
      advancedToNextLevel: true,
      reachedVictory: false,
      nextLevelIndex,
      nextLevelInitialGold: nextLevel.initialGold
    };
  }
}
