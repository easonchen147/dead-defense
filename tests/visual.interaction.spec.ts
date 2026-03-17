import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANIM_TOKENS } from '@/game/config/animTokens';
import { EffectManager } from '@/game/systems/EffectManager';

describe('visual interaction tokens', () => {
  it('动画 Token 数量不少于 15 个', () => {
    expect(Object.keys(ANIM_TOKENS).length).toBeGreaterThanOrEqual(15);
  });

  it('覆盖 P0 关键交互动效', () => {
    const required = ['UI_PopIn', 'Btn_Error', 'Tower_Build', 'Mob_Hit', 'Coin_Fly', 'Boss_Warn'];
    for (const key of required) {
      expect(ANIM_TOKENS[key]).toBeDefined();
      expect(ANIM_TOKENS[key].durationMs).toBeGreaterThan(0);
    }
  });

  it('关键动画节奏仍保持在安全范围内', () => {
    expect(ANIM_TOKENS.Btn_Hover.durationMs).toBeGreaterThanOrEqual(120);
    expect(ANIM_TOKENS.Btn_Hover.durationMs).toBeLessThanOrEqual(300);
    expect(ANIM_TOKENS.Btn_Press.durationMs).toBeLessThanOrEqual(200);
    expect(ANIM_TOKENS.Boss_Warn.durationMs).toBeLessThanOrEqual(1500);
  });

  it('效果管理器能按顺序排空队列', () => {
    const manager = new EffectManager();
    manager.push({ type: 'tower-build' });
    manager.push({ type: 'coin-fly', payload: { reward: 20 } });
    const drained = manager.drain();

    expect(drained).toHaveLength(2);
    expect(drained[0].type).toBe('tower-build');
    expect(manager.drain()).toHaveLength(0);
  });

  it('locks the game shell to a fixed viewport inside a letterbox scroll shell', () => {
    const mainSource = readFileSync('src/main.ts', 'utf8');
    const htmlSource = readFileSync('index.html', 'utf8');

    expect(mainSource).toContain('const GAME_WIDTH = 1280');
    expect(mainSource).toContain('const GAME_HEIGHT = 800');
    expect(mainSource).toContain('mode: Phaser.Scale.NONE');
    expect(mainSource).not.toContain('mode: Phaser.Scale.RESIZE');
    expect(htmlSource).toContain('id="app-shell"');
    expect(htmlSource).toContain('id="stage-frame"');
    expect(htmlSource).toContain('overflow: auto;');
    expect(htmlSource).toContain('overscroll-behavior: contain;');
    expect(htmlSource).toContain('calc((100vw - 1300px) / 2)');
    expect(htmlSource).toContain('calc((100vh - 820px) / 2)');
    expect(htmlSource).toContain('width: 1300px;');
    expect(htmlSource).toContain('height: 820px;');
    expect(htmlSource).toContain('width: 1280px;');
    expect(htmlSource).toContain('height: 800px;');
  });

  it('keeps the upgrade card in the same dock cluster with shorter non-overlapping copy', () => {
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');

    expect(uiSceneSource).toMatch(/HUD_LAYOUT\.commandDock\.cardWidth \* 3/);
    expect(uiSceneSource).not.toMatch(/HUD_LAYOUT\.commandDock\.upgradeWidth/);
    expect(uiSceneSource).toContain("upgradeButton.detail.setText('SELECT TOWER FIRST');");
    expect(uiSceneSource).toContain("upgradeButton.detail.setText('AT MAX LEVEL');");
    expect(uiSceneSource).toMatch(/upgradeButton\.detail\.setText\(`\$\{this\.towerSelectionInfo\.nextUpgradeCost\}G \/\/ TO LV\.\$\{/);
  });

  it('wires a centered intro modal with clickable difficulty toggles and scaled waves from GameScene', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(sceneSource).toContain("private selectedDifficulty: GameDifficulty = 'easy';");
    expect(sceneSource).toContain('private setDifficultySelection(nextDifficulty: GameDifficulty): void {');
    expect(sceneSource).toContain('private readonly onDifficultyLeftKey = (): void => {');
    expect(sceneSource).toContain('private readonly onDifficultyRightKey = (): void => {');
    expect(sceneSource).toContain("this.input.keyboard?.on('keydown-LEFT', this.onDifficultyLeftKey);");
    expect(sceneSource).toContain("this.input.keyboard?.on('keydown-RIGHT', this.onDifficultyRightKey);");
    expect(sceneSource).toContain("this.input.keyboard?.on('keydown-A', this.onDifficultyLeftKey);");
    expect(sceneSource).toContain("this.input.keyboard?.on('keydown-D', this.onDifficultyRightKey);");
    expect(sceneSource).toContain('private renderOpeningOverlay(): void');
    expect(sceneSource).toContain('private renderTutorialOverlay(');
    expect(sceneSource).toContain('const panelLeft = -briefing.panelWidth / 2;');
    expect(sceneSource).toContain('this.introOverlayContainer = this.add.container(centerX, centerY, tutorialNodes);');
    expect(sceneSource).toContain("easyHitArea.setInteractive({ useHandCursor: true });");
    expect(sceneSource).toContain("hardHitArea.setInteractive({ useHandCursor: true });");
    expect(sceneSource).toContain("this.setDifficultySelection('easy');");
    expect(sceneSource).toContain("this.setDifficultySelection('hard');");
    expect(sceneSource).toContain("actionPlate.setInteractive({ useHandCursor: true });");
    expect(sceneSource).toContain('`DEPLOY // ${this.selectedDifficulty.toUpperCase()}`');
    expect(sceneSource).not.toContain('CLICK OR ENTER // DEPLOY');
    expect(sceneSource).not.toContain('const panelLeft = briefing.panelX - briefing.panelWidth / 2;');
    expect(sceneSource).toContain('applyDifficultyToWaves(levelConfig.waves, this.selectedDifficulty)');
  });

  it('wires lobster enemies and cannon-turret tower silhouettes into GameScene visuals', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(sceneSource).toContain('const turretShield =');
    expect(sceneSource).toContain('const cannonHousing =');
    expect(sceneSource).toContain('const ventLeft =');
    expect(sceneSource).toContain('const ventRight =');
    expect(sceneSource).toContain('const clawLeft =');
    expect(sceneSource).toContain('const clawRight =');
    expect(sceneSource).toContain('const antennaLeft =');
    expect(sceneSource).toContain('const antennaRight =');
    expect(sceneSource).toContain('const shellPlate =');
  });

  it('keeps the shell centered with a dark fullscreen stage wrapper', () => {
    const htmlSource = readFileSync('index.html', 'utf8');

    expect(htmlSource).toContain('#app-shell');
    expect(htmlSource).toContain('display: flex;');
    expect(htmlSource).toContain('justify-content: center;');
    expect(htmlSource).toContain('align-items: center;');
    expect(htmlSource).toContain('background: radial-gradient');
    expect(htmlSource).not.toContain('background: white');
  });

  it('renders the stage shell as a soft atmospheric wrapper instead of a hard border card', () => {
    const htmlSource = readFileSync('index.html', 'utf8');

    expect(htmlSource).toContain('position: relative;');
    expect(htmlSource).toContain('overflow: hidden;');
    expect(htmlSource).toContain('isolation: isolate;');
    expect(htmlSource).toContain('border: none;');
    expect(htmlSource).toContain('#stage-frame::after');
    expect(htmlSource).toContain('filter: blur(24px);');
    expect(htmlSource).not.toContain('border: 1px solid rgba(255, 214, 184, 0.18);');
    expect(htmlSource).not.toContain('inset 0 0 42px rgba(255, 146, 92, 0.08)');
  });

  it('uses one shared three-card dock formula across UIScene and HUD reserved bounds', () => {
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');
    const interactionUtilsSource = readFileSync('src/game/core/interactionUtils.ts', 'utf8');

    expect(uiSceneSource).toContain('const totalWidth = HUD_LAYOUT.commandDock.cardWidth * 3 + HUD_LAYOUT.commandDock.gap * 2;');
    expect(uiSceneSource).not.toContain('HUD_LAYOUT.commandDock.upgradeWidth');
    expect(interactionUtilsSource).toMatch(/HUD_LAYOUT\.commandDock\.cardWidth \* 3[\s\S]*?HUD_LAYOUT\.commandDock\.gap \* 2/);
    expect(interactionUtilsSource).not.toContain('HUD_LAYOUT.commandDock.upgradeWidth');
  });

  it('keeps blocked build tiles visible and reports path clicks instead of failing silently', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const interactionUtilsSource = readFileSync('src/game/core/interactionUtils.ts', 'utf8');

    expect(interactionUtilsSource).toContain("export type BuildPreviewVisualState = 'hidden' | 'valid' | 'invalid' | 'blocked';");
    expect(sceneSource).toContain('const previewState = resolveBuildPreviewVisualState(');
    expect(sceneSource).toContain("if (previewState === 'hidden') {");
    expect(sceneSource).toContain("previewState === 'blocked'");
    expect(sceneSource).toContain("this.handleBlockedBuildInteraction(buildState.reason);");
    expect(sceneSource).not.toContain("if (buildState.reason === 'PATH_BLOCKED') {\n      return;\n    }");
  });

  it('resets tutorial and overlay runtime flags before a restarted campaign begins again', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(sceneSource).toContain('private resetRuntimeState(): void {');
    expect(sceneSource).toContain('this.resetRuntimeState();');
    expect(sceneSource).toContain('this.introCompleted = false;');
    expect(sceneSource).toContain('this.introRunning = false;');
    expect(sceneSource).toContain('this.overlayMode = null;');
    expect(sceneSource).toContain('this.overlayState = null;');
    expect(sceneSource).toContain('this.hasShownFailureBanner = false;');
    expect(sceneSource).toContain('this.hasShownVictoryBanner = false;');
  });
});
