import { Enemy } from '@/game/entities/Enemy';

const LANE_PADDING_PX = 6;

export function resolveEnemyLaneSpacing(enemies: Enemy[]): void {
  const activeEnemies = enemies
    .filter((enemy) => !enemy.isDead && !enemy.reachedEnd)
    .sort((left, right) => right.pathProgress - left.pathProgress || left.spawnOrder - right.spawnOrder);

  for (let index = 1; index < activeEnemies.length; index += 1) {
    const leadEnemy = activeEnemies[index - 1];
    const trailingEnemy = activeEnemies[index];
    const minimumGap = leadEnemy.getCollisionRadius() + trailingEnemy.getCollisionRadius() + LANE_PADDING_PX;
    const maximumProgress = leadEnemy.pathProgress - minimumGap;

    if (trailingEnemy.pathProgress > maximumProgress) {
      trailingEnemy.setPathProgress(maximumProgress);
    }
  }
}
