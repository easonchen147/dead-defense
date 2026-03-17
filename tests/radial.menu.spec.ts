import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

vi.mock('phaser', () => ({
  default: {
    Geom: {
      Circle: class Circle {
        constructor(..._args: unknown[]) {}
        static Contains() {
          return true;
        }
      }
    },
    Math: {
      Clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
    }
  }
}));

import { RadialMenu } from '@/game/ui/RadialMenu';

function createDisplayObject() {
  const object = {
    visible: true,
    alpha: 1,
    scaleX: 1,
    scaleY: 1,
    input: {} as { cursor?: string },
    setOrigin: vi.fn(function (this: any) {
      return this;
    }),
    setInteractive: vi.fn(function (this: any) {
      return this;
    }),
    setDepth: vi.fn(function (this: any) {
      return this;
    }),
    setVisible: vi.fn(function (this: any, value: boolean) {
      this.visible = value;
      return this;
    }),
    setStrokeStyle: vi.fn(function (this: any) {
      return this;
    }),
    setFillStyle: vi.fn(function (this: any) {
      return this;
    }),
    setAlpha: vi.fn(function (this: any, value: number) {
      this.alpha = value;
      return this;
    }),
    setScale: vi.fn(function (this: any, value: number) {
      this.scaleX = value;
      this.scaleY = value;
      return this;
    }),
    setText: vi.fn(function (this: any) {
      return this;
    }),
    on: vi.fn(function (this: any) {
      return this;
    }),
    destroy: vi.fn()
  };

  return object;
}

function createSceneStub() {
  const text = vi.fn(() => createDisplayObject());
  const add = {
    rectangle: vi.fn(() => createDisplayObject()),
    circle: vi.fn(() => createDisplayObject()),
    text,
    container: vi.fn((_x: number, _y: number, children: unknown[] = []) => {
      const container = createDisplayObject() as ReturnType<typeof createDisplayObject> & {
        list: unknown[];
        add: ReturnType<typeof vi.fn>;
      };

      container.list = [...children];
      container.add = vi.fn(function (this: typeof container, child: unknown) {
        if (Array.isArray(child)) {
          this.list.push(...child);
        } else {
          this.list.push(child);
        }
        return this;
      });

      return container;
    })
  };

  const tweens = {
    add: vi.fn(() => ({ stop: vi.fn() })),
    killTweensOf: vi.fn(),
    stagger: vi.fn(() => 0)
  };

  return {
    add,
    tweens,
    scale: { width: 1280, height: 720 },
    sys: { game: { device: { input: { touch: false } } } }
  } as unknown as Phaser.Scene & { add: typeof add };
}

describe('RadialMenu', () => {
  it('notifies the UI context when hide is triggered directly', () => {
    const onHide = vi.fn();
    const menu = new RadialMenu(createSceneStub(), onHide);

    (menu as any).reduceMotion = true;
    (menu as any).container.visible = true;
    (menu as any).isOpen = true;

    menu.hide();

    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('renders tag detail and hotkey text for the richer tactical cards', () => {
    const scene = createSceneStub();
    const menu = new RadialMenu(scene, vi.fn());

    menu.show(640, 360, [
      {
        key: 'buildMachine',
        label: 'GATLING',
        detail: '100G // Lane Pressure',
        hotkey: '[1]',
        enabled: true,
        onSelect: vi.fn()
      }
    ]);

    const renderedTexts = scene.add.text.mock.calls.map((call) => (call as unknown[])[2]);

    expect(scene.add.text).toHaveBeenCalledTimes(5);
    expect(renderedTexts).toContain('BUILD');
  });
});

