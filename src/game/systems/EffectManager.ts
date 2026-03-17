export interface EffectEvent {
  type: string;
  payload?: Record<string, unknown>;
}

/**
 * Lightweight effect queue:
 * - gameplay systems push effect events
 * - scene layer drains and renders them without coupling system code to Phaser objects
 */
export class EffectManager {
  private readonly queue: EffectEvent[] = [];

  public push(effect: EffectEvent): void {
    this.queue.push(effect);
  }

  public drain(): EffectEvent[] {
    const snapshot = [...this.queue];
    this.queue.length = 0;
    return snapshot;
  }
}
