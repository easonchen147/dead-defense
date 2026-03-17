import type { PathPoint } from '@/game/config/levels';
import { getHealthColorByRatio } from '@/game/config/visualTheme';

let enemySequence = 0;

export interface EnemyOptions {
  maxHp: number;
  speedPxPerSecond: number;
  rewardGold: number;
  path: PathPoint[];
  isBoss?: boolean;
}

export class Enemy {
  public readonly id: string;
  public readonly spawnOrder: number;
  public readonly maxHp: number;
  public hp: number;
  public readonly speedPxPerSecond: number;
  public readonly rewardGold: number;
  public readonly isBoss: boolean;
  public x: number;
  public y: number;
  public reachedEnd = false;
  public isDead = false;
  public pathProgress = 0;

  private readonly path: PathPoint[];
  private readonly segmentLengths: number[] = [];
  private readonly totalPathLength: number;

  constructor(options: EnemyOptions) {
    this.spawnOrder = enemySequence += 1;
    this.id = `enemy-${this.spawnOrder}`;
    this.maxHp = options.maxHp;
    this.hp = options.maxHp;
    this.speedPxPerSecond = options.speedPxPerSecond;
    this.rewardGold = options.rewardGold;
    this.path = options.path;
    this.isBoss = options.isBoss ?? false;
    this.totalPathLength = this.buildSegmentLengths();
    this.x = options.path[0]?.x ?? 0;
    this.y = options.path[0]?.y ?? 0;
    this.syncPositionFromProgress();
  }

  public update(deltaSeconds: number): void {
    if (this.isDead || this.reachedEnd) {
      return;
    }

    this.setPathProgress(this.pathProgress + this.speedPxPerSecond * deltaSeconds);
  }

  public takeDamage(amount: number): void {
    if (this.isDead || this.reachedEnd) {
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.isDead = true;
    }
  }

  public healthRatio(): number {
    return this.maxHp <= 0 ? 0 : this.hp / this.maxHp;
  }

  public healthColor(): string {
    return getHealthColorByRatio(this.healthRatio());
  }

  public setPathProgress(nextProgress: number): void {
    const clampedProgress = Math.max(0, Math.min(nextProgress, this.totalPathLength));
    this.pathProgress = clampedProgress;
    this.syncPositionFromProgress();
    this.reachedEnd = this.hasReachedExitObstacle();
  }

  public getCollisionRadius(): number {
    return this.isBoss ? 30 : 18;
  }

  private hasReachedExitObstacle(): boolean {
    if (this.totalPathLength <= 0 || this.path.length < 2) {
      return this.totalPathLength > 0 && this.pathProgress >= this.totalPathLength;
    }

    const lastPoint = this.path[this.path.length - 1];
    const previousPoint = this.path[this.path.length - 2];
    if (!lastPoint || !previousPoint) {
      return this.pathProgress >= this.totalPathLength;
    }

    const directionX = lastPoint.x - previousPoint.x;
    const directionY = lastPoint.y - previousPoint.y;
    const directionLength = Math.hypot(directionX, directionY) || 1;
    const remainingX = lastPoint.x - this.x;
    const remainingY = lastPoint.y - this.y;
    const remainingAlongPath = (remainingX * directionX + remainingY * directionY) / directionLength;

    return remainingAlongPath <= this.getCollisionRadius();
  }

  private buildSegmentLengths(): number {
    let total = 0;

    for (let index = 0; index < this.path.length - 1; index += 1) {
      const current = this.path[index];
      const next = this.path[index + 1];
      if (!current || !next) {
        continue;
      }

      const length = Math.hypot(next.x - current.x, next.y - current.y);
      this.segmentLengths.push(length);
      total += length;
    }

    return total;
  }

  private syncPositionFromProgress(): void {
    if (this.path.length === 0) {
      this.x = 0;
      this.y = 0;
      return;
    }

    if (this.path.length === 1 || this.totalPathLength <= 0) {
      this.x = this.path[0]?.x ?? 0;
      this.y = this.path[0]?.y ?? 0;
      return;
    }

    let remainingDistance = this.pathProgress;

    for (let index = 0; index < this.segmentLengths.length; index += 1) {
      const segmentLength = this.segmentLengths[index] ?? 0;
      const current = this.path[index];
      const next = this.path[index + 1];

      if (!current || !next) {
        continue;
      }

      if (segmentLength <= 0) {
        continue;
      }

      if (remainingDistance <= segmentLength) {
        const ratio = remainingDistance / segmentLength;
        this.x = current.x + (next.x - current.x) * ratio;
        this.y = current.y + (next.y - current.y) * ratio;
        return;
      }

      remainingDistance -= segmentLength;
    }

    const lastPoint = this.path[this.path.length - 1];
    this.x = lastPoint?.x ?? this.x;
    this.y = lastPoint?.y ?? this.y;
  }
}


