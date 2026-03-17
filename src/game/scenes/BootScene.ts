import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public preload(): void {}

  public create(): void {
    this.scene.start('GameScene');
    this.scene.launch('UIScene');
  }
}

