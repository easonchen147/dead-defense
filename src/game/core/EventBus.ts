import Phaser from 'phaser';
import { EVENTS } from '@/game/core/events';

export const EVENT_BUS = new Phaser.Events.EventEmitter();

export { EVENTS };
