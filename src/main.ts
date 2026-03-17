import Phaser from 'phaser';
import { BootScene } from '@/game/scenes/BootScene';
import { GameScene } from '@/game/scenes/GameScene';
import { UIScene } from '@/game/scenes/UIScene';

const GAME_WIDTH = 1280;
const GAME_HEIGHT = 800;

const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  disableContextMenu: true,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: 'app',
  backgroundColor: '#140708',
  scene: [BootScene, GameScene, UIScene],
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
};

new Phaser.Game(gameConfig);

