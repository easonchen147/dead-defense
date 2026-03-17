import type { WaveEnemyConfig } from '@/game/config/levels';

export class SpawnSystem {
  private activeWave: WaveEnemyConfig | null = null;
  private spawnedCount = 0;
  private timerSeconds = 0;
  private spawning = false;
  private reserveQueue: Array<{ isBoss: boolean; hp: number; speed: number; reward: number }> = [];

  public startWave(wave: WaveEnemyConfig): void {
    const safeInterval =
      Number.isFinite(wave.spawnIntervalSeconds) && wave.spawnIntervalSeconds > 0
        ? wave.spawnIntervalSeconds
        : 0.05;

    if (
      wave.isBossWave &&
      (!wave.bossHp ||
        !wave.bossSpeedPxPerSecond ||
        wave.bossHp <= 0 ||
        wave.bossSpeedPxPerSecond <= 0)
    ) {
      throw new Error('INVALID_BOSS_CONFIG');
    }

    this.activeWave = {
      ...wave,
      spawnIntervalSeconds: safeInterval
    };
    this.spawnedCount = 0;
    this.timerSeconds = 0;
    this.spawning = true;
    this.reserveQueue = [];

    if (wave.isBossWave && wave.bossHp && wave.bossSpeedPxPerSecond) {
      const companions = wave.bossCompanionCount ?? 0;
      const companionHp = wave.bossCompanionHp ?? wave.hp;

      for (let i = 0; i < companions; i += 1) {
        this.reserveQueue.push({ isBoss: false, hp: companionHp, speed: wave.speedPxPerSecond, reward: wave.rewardGold });
      }

      this.reserveQueue.push({
        isBoss: true,
        hp: wave.bossHp,
        speed: wave.bossSpeedPxPerSecond,
        reward: wave.bossRewardGold ?? wave.rewardGold
      });
    }
  }

  public update(deltaSeconds: number, spawnEnemy: (isBoss: boolean, hp: number, speed: number, reward: number) => void): void {
    if (!this.spawning || !this.activeWave) {
      return;
    }

    this.timerSeconds += deltaSeconds;
    while (
      this.timerSeconds >= this.activeWave.spawnIntervalSeconds
    ) {
      this.timerSeconds -= this.activeWave.spawnIntervalSeconds;

      if (this.spawnedCount < this.activeWave.count) {
        this.spawnedCount += 1;
        spawnEnemy(false, this.activeWave.hp, this.activeWave.speedPxPerSecond, this.activeWave.rewardGold);
        continue;
      }

      const reservedSpawn = this.reserveQueue.shift();
      if (reservedSpawn) {
        spawnEnemy(reservedSpawn.isBoss, reservedSpawn.hp, reservedSpawn.speed, reservedSpawn.reward);
        continue;
      }

      this.timerSeconds = 0;
      this.spawning = false;
      break;
    }

    if (this.spawnedCount >= this.activeWave.count && this.reserveQueue.length === 0) {
      this.spawning = false;
    }
  }

  public isSpawning(): boolean {
    return this.spawning;
  }
}
