import type { TowerKind } from '@/game/config/towers';
import { getTowerStats } from '@/game/config/towers';

let towerSequence = 0;

export class Tower {
  public readonly id: string;
  public readonly kind: TowerKind;
  public readonly gridX: number;
  public readonly gridY: number;
  public readonly x: number;
  public readonly y: number;
  public level = 1;
  public cooldownRemaining = 0;

  constructor(kind: TowerKind, gridX: number, gridY: number, x: number, y: number) {
    this.id = `tower-${towerSequence += 1}`;
    this.kind = kind;
    this.gridX = gridX;
    this.gridY = gridY;
    this.x = x;
    this.y = y;
  }

  public updateCooldown(deltaSeconds: number): void {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaSeconds);
  }

  public canShoot(): boolean {
    return this.cooldownRemaining <= 0;
  }

  public markShotFired(): void {
    const stats = getTowerStats(this.kind, this.level);
    this.cooldownRemaining = stats.cooldownSeconds;
  }

  public getDamage(): number {
    return getTowerStats(this.kind, this.level).damage;
  }

  public getRange(): number {
    return getTowerStats(this.kind, this.level).rangePx;
  }

  public tryUpgrade(maxLevel: number): boolean {
    if (this.level >= maxLevel) {
      return false;
    }

    this.level += 1;
    return true;
  }
}

