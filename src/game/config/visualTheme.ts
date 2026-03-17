export const VISUAL_NORTH_STAR = [
  'Map first: keep HUD overlays minimal so the battlefield stays readable and interactive.',
  'Immediate feedback: build, hit, upgrade, and reward actions should feel hot, readable, and decisive.',
  'Unified style: post-apocalyptic wasteland direction with muddy earth, inferno routes, and red-dominant UI.'
] as const;

export const COLOR_THEME = {
  primary: {
    actionBlue: '#C94839',
    actionBlueSoft: '#E16A57',
    ctaOrange: '#F08A4B'
  },
  secondary: {
    skyBlue: '#FF8768',
    coinYellow: '#FFC45A'
  },
  semantic: {
    enemy: '#D8A6A1',
    danger: '#FF5944',
    safe: '#FFA877',
    warning: '#F3A65A',
    critical: '#FF4A3C'
  },
  background: {
    soilRoad: '#8C2F28',
    field: '#5D5048',
    fieldDark: '#433833',
    panel: '#1E100F',
    panelSoft: '#301716',
    controlBar: '#180C0B',
    boardTint: '#140708',
    roadGlow: '#D86A49',
    lifeTrack: '#2B1815',
    lifeGlow: '#F46B4C'
  },
  text: {
    strong: '#F6EBDD',
    reverse: '#FFF9F5',
    muted: '#D4B6A4',
    lowContrast: '#9F8578'
  },
  buildPreview: {
    valid: '#D25A48',
    invalid: '#C98B50',
    blocked: '#7A2B28'
  },
  markers: {
    entry: '#FF7E63',
    entryCore: '#FFE9D9',
    exit: '#FFD0A2',
    exitCore: '#FFF1E4'
  },
  projectiles: {
    machine: '#F57B5D',
    machineTrail: '#FFB494',
    flame: '#FF9D5C',
    impact: '#FFD8B0'
  }
} as const;

export const ENEMY_BODY_COLORS = {
  highHp: '#D6A095',
  lowHp: '#5F080C'
} as const;

export const UI_THEME = {
  fontHeading: "'Arial Black', 'Arial Narrow', 'Noto Sans SC', sans-serif",
  fontBody: "'Trebuchet MS', 'Segoe UI', 'Noto Sans SC', sans-serif",
  fontMono: "'Cascadia Mono', 'Consolas', monospace",
  borderRadius: 18,
  buttonRadius: 14,
  panelStroke: '#D9664D',
  panelStrokeWidth: 2,
  panelAlpha: 0.92,
  selectedGlow: '#FFB46E',
  disabledAlpha: 0.5,
  tooltipBackground: '#1B0D0C',
  tooltipBorder: '#F07A59',
  buttonBase: '#2A1413',
  buttonHover: '#4A1F1D',
  buttonSelected: '#A53E31',
  buttonStroke: '#D68166',
  buttonDisabled: '#5F4A46',
  controlBarFill: '#130707',
  pillBackground: '#241110',
  pillStroke: '#E17A59',
  toastBackground: '#140708',
  toastStroke: '#E06B52',
  commandDockFill: '#241110',
  commandDockActiveFill: '#6B241B',
  commandDockDisabledFill: '#3C2A27',
  commandDockStroke: '#E88966',
  commandDockGlow: '#FF7A59',
  tacticalPanelFill: '#1C0B0B',
  tacticalPanelStroke: '#CF6A4E',
  tacticalPanelMuted: '#8D6E62',
  shadowStrong: '#130607'
} as const;

export type BattleMood = 'standby' | 'deploy' | 'contact' | 'boss' | 'clear' | 'defeat' | 'victory';

interface BattleMoodTheme {
  statusLabel: string;
  missionColor: string;
  waveColor: string;
  statusColor: string;
  statusAlpha: number;
  dockFill: string;
  dockActiveFill: string;
  dockStroke: string;
  dockGlow: string;
}

export const BATTLE_MOOD_THEME: Record<BattleMood, BattleMoodTheme> = {
  standby: {
    statusLabel: 'SCANNING THE ROUTE',
    missionColor: COLOR_THEME.text.muted,
    waveColor: COLOR_THEME.secondary.skyBlue,
    statusColor: COLOR_THEME.text.lowContrast,
    statusAlpha: 0.66,
    dockFill: '#241110',
    dockActiveFill: '#6B241B',
    dockStroke: '#E88966',
    dockGlow: '#FF7A59'
  },
  deploy: {
    statusLabel: 'AWAITING DEPLOYMENT',
    missionColor: COLOR_THEME.secondary.coinYellow,
    waveColor: COLOR_THEME.secondary.coinYellow,
    statusColor: COLOR_THEME.text.muted,
    statusAlpha: 0.82,
    dockFill: '#2B150F',
    dockActiveFill: '#7C341F',
    dockStroke: '#FFB06F',
    dockGlow: '#FFD18A'
  },
  contact: {
    statusLabel: 'HOSTILES INSIDE THE KILLBOX',
    missionColor: COLOR_THEME.text.muted,
    waveColor: COLOR_THEME.primary.ctaOrange,
    statusColor: COLOR_THEME.secondary.skyBlue,
    statusAlpha: 0.72,
    dockFill: '#29110F',
    dockActiveFill: '#7A2C1F',
    dockStroke: '#F08A4B',
    dockGlow: '#FF9360'
  },
  boss: {
    statusLabel: 'BOSS CONTACT',
    missionColor: COLOR_THEME.semantic.warning,
    waveColor: COLOR_THEME.semantic.danger,
    statusColor: COLOR_THEME.semantic.warning,
    statusAlpha: 0.9,
    dockFill: '#33100F',
    dockActiveFill: '#7D1712',
    dockStroke: '#FF7A59',
    dockGlow: '#FF5944'
  },
  clear: {
    statusLabel: 'SECTOR SECURED',
    missionColor: COLOR_THEME.secondary.coinYellow,
    waveColor: COLOR_THEME.secondary.coinYellow,
    statusColor: COLOR_THEME.text.muted,
    statusAlpha: 0.84,
    dockFill: '#2A180E',
    dockActiveFill: '#70411A',
    dockStroke: '#FFC45A',
    dockGlow: '#FFD88D'
  },
  defeat: {
    statusLabel: 'DEFENSE LINE COLLAPSED',
    missionColor: COLOR_THEME.semantic.danger,
    waveColor: COLOR_THEME.semantic.danger,
    statusColor: COLOR_THEME.text.strong,
    statusAlpha: 0.92,
    dockFill: '#260B0B',
    dockActiveFill: '#641917',
    dockStroke: '#FF5944',
    dockGlow: '#FF8A70'
  },
  victory: {
    statusLabel: 'OUTPOST SECURED',
    missionColor: COLOR_THEME.secondary.coinYellow,
    waveColor: COLOR_THEME.secondary.coinYellow,
    statusColor: COLOR_THEME.text.strong,
    statusAlpha: 0.88,
    dockFill: '#25160E',
    dockActiveFill: '#6F461B',
    dockStroke: '#FFC45A',
    dockGlow: '#FFE1A0'
  }
} as const;


export const LAYOUT_RHYTHM = {
  baseUnit: 8,
  panelGap: 16,
  panelPadding: 16,
  haloInset: 8,
  accentWidth: 4
} as const;

export const CONTROL_SURFACE_STYLE = {
  shared: {
    haloStrokeWidth: 2,
    plateStrokeWidth: 3
  },
  dock: {
    haloAlpha: 0.1,
    haloStrokeAlpha: 0.48,
    plateAlpha: 0.96,
    plateDisabledAlpha: 0.78,
    plateStrokeAlpha: 0.92,
    plateDisabledStrokeAlpha: 0.36,
    selectedGlowAlpha: 0.18,
    bossGlowAlpha: 0.12,
    idleGlowAlpha: 0.08,
    disabledGlowAlpha: 0.04,
    selectedGlowStrokeAlpha: 0.44,
    idleGlowStrokeAlpha: 0.24,
    disabledGlowStrokeAlpha: 0.14,
    accentAlpha: 0.94,
    accentDisabledAlpha: 0.28
  },
  radial: {
    centerHaloAlpha: 0.08,
    centerHaloStrokeAlpha: 0.54,
    centerHaloPulseScale: 1.15,
    centerHaloPulseAlpha: 0.2,
    centerCoreAlpha: 0.96,
    centerCoreStrokeAlpha: 0.95,
    centerDotAlpha: 0.94,
    optionHaloEnabledAlpha: 0.16,
    optionHaloDisabledAlpha: 0.06,
    optionHaloStrokeEnabledAlpha: 0.58,
    optionHaloStrokeDisabledAlpha: 0.22,
    optionPlateEnabledAlpha: 0.98,
    optionPlateDisabledAlpha: 0.72,
    optionPlateStrokeEnabledAlpha: 0.94,
    optionPlateStrokeDisabledAlpha: 0.36,
    accentEnabledAlpha: 0.96,
    accentDisabledAlpha: 0.36,
    hoverFillAlpha: 1
  },
  motion: {
    hoverScale: 1.04,
    pressScale: 0.96
  }
} as const;

export const OVERLAY_TYPOGRAPHY = {
  title: 48,
  body: 22,
  stats: 18,
  action: 22,
  toast: 46,
  briefingEyebrow: 13,
  briefingTitle: 32,
  briefingMeta: 13,
  briefingSummary: 15,
  briefingCardTitle: 13,
  briefingCardBody: 13,
  briefingChip: 16,
  briefingHint: 13
} as const;

export const OVERLAY_TEXT_EFFECTS = {
  overlayTitle: {
    strokeThickness: 5,
    blur: 12
  },
  overlayBody: {
    strokeThickness: 4,
    lineSpacing: 10
  },
  overlayStats: {
    strokeThickness: 3,
    blur: 10
  },
  overlayAction: {
    strokeThickness: 4,
    blur: 14
  },
  toast: {
    strokeThickness: 4,
    blur: 16
  },
  briefingTitle: {
    strokeThickness: 3,
    blur: 10
  },
  briefingMeta: {
    strokeThickness: 2,
    blur: 8
  },
  briefingSummary: {
    strokeThickness: 2,
    lineSpacing: 4
  },
  briefingCardTitle: {
    strokeThickness: 2,
    blur: 8
  },
  briefingCardBody: {
    strokeThickness: 2,
    lineSpacing: 4
  },
  briefingChip: {
    strokeThickness: 2,
    blur: 8
  }
} as const;

export const OVERLAY_LAYOUT = {
  overlay: {
    glowWidth: 720,
    glowHeight: 248,
    topRailY: -108,
    bottomRailY: 118,
    railWidth: 392,
    railThickness: 3,
    titleY: -116,
    bodyY: -2,
    statsY: 92,
    actionYWithStats: 154,
    actionYWithoutStats: 132,
    bodyWrapWidth: 760
  },
  briefing: {
    panelOffsetY: -8,
    panelWidth: 624,
    panelHeight: 540,
    panelPadding: 28,
    dividerWidth: 520,
    eyebrowOffsetY: -186,
    titleOffsetY: -150,
    metaOffsetY: -116,
    summaryOffsetY: -88,
    summaryWrapWidth: 500,
    cardStartOffsetY: -44,
    cardWidth: 252,
    cardHeight: 74,
    cardGapX: 16,
    cardGapY: 14,
    cardInnerOffsetX: 16,
    cardTitleOffsetY: -16,
    cardBodyOffsetY: 11,
    difficultyOffsetY: 140,
    difficultyWidth: 452,
    difficultyHeight: 88,
    difficultyTitleOffsetY: -34,
    difficultyChipOffsetY: 0,
    difficultyChipWidth: 146,
    difficultyChipHeight: 46,
    difficultyChipGap: 16,
    difficultyHintOffsetY: 62,
    actionOffsetY: 238,
    actionWidth: 320,
    actionHeight: 48
  },
  toast: {
    topRailOffsetY: 28,
    bottomRailOffsetY: 28,
    railThickness: 3,
    minLineWidth: 220,
    maxLineWidth: 520,
    widthPerChar: 18
  }
} as const;

export const OVERLAY_SURFACE_STYLE = {
  overlay: {
    backdropAlpha: 0.64,
    glowAlpha: 0.06,
    topRailAlpha: 0.8,
    bottomRailAlpha: 0.42
  },
  briefing: {
    backdropAlpha: 0.3,
    panelAlpha: 0.9,
    panelGlowAlpha: 0.1,
    panelStrokeAlpha: 0.34,
    accentAlpha: 0.8,
    cardAlpha: 0.74,
    cardStrokeAlpha: 0.24,
    cardAccentAlpha: 0.88,
    difficultyAlpha: 0.8,
    difficultyStrokeAlpha: 0.32,
    chipActiveAlpha: 0.9,
    chipIdleAlpha: 0.3,
    chipStrokeAlpha: 0.74,
    actionAlpha: 0.22,
    actionStrokeAlpha: 0.72
  },
  toast: {
    topRailAlpha: 0.65,
    bottomRailAlpha: 0.32
  }
} as const;

export const OVERLAY_FEEDBACK = {
  actionPulse: {
    dimAlpha: 0.42,
    durationMs: 720
  },
  toastExit: {
    minDelayMs: 180,
    reserveMs: 320,
    durationMs: 320,
    risePx: 6
  }
} as const;

export const MAP_GUIDANCE_STYLE = {
  edgeMarker: {
    bandCount: 3,
    bandLengthRatio: 0.78,
    bandThicknessRatio: 0.24,
    bandAlphaStart: 0.38,
    bandAlphaStep: 0.11,
    bandMinAlpha: 0.09,
    bandOffsetStartRatio: 0,
    bandOffsetStepRatio: 0.16,
    coreOffsetRatio: 0.14,
    socketSizeRatio: 0.46,
    socketAlpha: 0.16,
    socketStrokeAlpha: 0.58,
    arrowWidthRatio: 0.22,
    arrowHeightRatio: 0.16,
    arrowAlpha: 0.98,
    arrowStrokeAlpha: 0.94,
    notchOuterWidthRatio: 0.08,
    notchOuterHeightRatio: 0.28,
    notchInnerHeightRatio: 0.18,
    notchOuterAlpha: 0.86,
    notchInnerAlpha: 0.9,
    diamondOuterSizeRatio: 0.34,
    diamondOuterAlpha: 0.36,
    diamondSizeRatio: 0.24,
    diamondAlpha: 0.98,
    diamondStrokeAlpha: 0.96,
    axisThinRatio: 0.08,
    axisLongRatio: 0.28,
    axisAlpha: 0.94,
    labelFontSize: 13,
    labelStrokeThickness: 2,
    labelBlur: 10,
    labelOffsetMainRatio: 0.72,
    labelOffsetSideRatio: 0.68,
    labelOffsetCenterRatio: 0.38
  },
  buildPreview: {
    tileValidAlpha: 0.22,
    tileInvalidAlpha: 0.14,
    ghostValidAlpha: 0.88,
    ghostInvalidAlpha: 0.52,
    shadowAlpha: 0.16,
    baseValidAlpha: 0.28,
    baseInvalidAlpha: 0.16,
    capValidAlpha: 0.24,
    capInvalidAlpha: 0.15,
    barrelValidAlpha: 0.26,
    barrelInvalidAlpha: 0.16,
    coreValidAlpha: 0.62,
    coreInvalidAlpha: 0.36,
    capLighten: 52,
    barrelLighten: 80,
    coreLighten: 110,
    machineBarrelAngle: 0,
    flameBarrelAngle: -4,
    flameBarrelInsetX: 2
  }
} as const;
export const HUD_TYPOGRAPHY = {
  label: 16,
  value: 22,
  mission: 16,
  wave: 28,
  status: 14,
  score: 22,
  towerTitle: 18,
  towerStats: 14,
  commandTitle: 16,
  commandDetail: 11,
  commandHotkey: 13,
  radialIcon: 20,
  radialLabel: 15,
  radialDetail: 11,
  radialTag: 13
} as const;
export const HUD_TEXT_EFFECTS = {
  label: {
    strokeThickness: 3,
    blur: 8,
    shadowColor: UI_THEME.toastStroke
  },
  value: {
    strokeThickness: 4,
    blur: 10
  },
  battle: {
    strokeThickness: 4,
    blur: 12
  },
  towerStats: {
    strokeThickness: 3,
    blur: 8,
    shadowColor: UI_THEME.toastStroke,
    lineSpacing: 4
  },
  controlTitle: {
    strokeThickness: 4,
    blur: 10
  },
  controlDetail: {
    strokeThickness: 3,
    blur: 8,
    shadowColor: UI_THEME.toastStroke,
    lineSpacing: 2
  },
  hotkey: {
    strokeThickness: 3,
    blur: 6
  },
  radialTag: {
    strokeThickness: 2,
    blur: 6
  }
} as const;

export const HUD_LAYOUT = {
  lifeLabel: {
    x: 24,
    y: 16
  },
  lifeBar: {
    x: 24,
    y: 40,
    width: 248,
    height: 20,
    glowInset: LAYOUT_RHYTHM.accentWidth,
    fillInset: LAYOUT_RHYTHM.accentWidth,
    valueGap: LAYOUT_RHYTHM.panelGap,
    valueOffsetY: -8
  },
  centerStack: {
    missionY: 16,
    waveY: 40,
    statusY: 72
  },
  wave: {
    y: 16
  },
  statusLine: {
    y: 72
  },
  towerFocus: {
    x: 24,
    y: 76,
    width: 336,
    height: 88,
    paddingX: LAYOUT_RHYTHM.panelPadding,
    paddingY: LAYOUT_RHYTHM.panelPadding,
    accentInset: LAYOUT_RHYTHM.panelPadding,
    accentWidth: LAYOUT_RHYTHM.accentWidth,
    contentInsetX: LAYOUT_RHYTHM.accentWidth * 2,
    titleOffsetY: -2,
    contentGap: LAYOUT_RHYTHM.panelGap
  },
  rightStack: {
    inset: 24,
    top: 16,
    gap: LAYOUT_RHYTHM.panelGap * 2
  },
  commandDock: {
    bottomInset: 32,
    cardWidth: 192,
    cardHeight: 88,
    upgradeWidth: 192,
    gap: LAYOUT_RHYTHM.panelGap + LAYOUT_RHYTHM.haloInset,
    paddingX: LAYOUT_RHYTHM.panelPadding,
    paddingY: LAYOUT_RHYTHM.panelPadding,
    haloInset: LAYOUT_RHYTHM.haloInset,
    accentWidth: LAYOUT_RHYTHM.accentWidth,
    contentInsetX: LAYOUT_RHYTHM.accentWidth * 2,
    contentWidthTrim: LAYOUT_RHYTHM.panelPadding - LAYOUT_RHYTHM.haloInset + LAYOUT_RHYTHM.accentWidth,
    titleOffsetY: -4,
    detailOffsetY: 28,
    hotkeyOffsetY: 1,
    titleWrapTrim: 44
  },
  radialMenu: {
    radiusDesktop: 112,
    radiusTouch: 124,
    safeMargin: 228,
    cardWidth: 168,
    cardHeight: 112,
    cardInsetX: LAYOUT_RHYTHM.panelPadding,
    cardInsetY: LAYOUT_RHYTHM.panelPadding,
    haloInset: LAYOUT_RHYTHM.haloInset,
    accentWidth: LAYOUT_RHYTHM.accentWidth,
    contentInsetX: LAYOUT_RHYTHM.accentWidth * 2,
    contentWidthTrim: LAYOUT_RHYTHM.panelPadding - LAYOUT_RHYTHM.haloInset + LAYOUT_RHYTHM.accentWidth,
    titleOffsetY: -2,
    hotkeyOffsetY: 2,
    labelOffsetY: 24,
    detailOffsetY: 52,
    footerOffsetY: 2,
    labelWrapTrim: 28,
    centerHaloRadius: 40,
    centerCoreRadius: 24,
    centerDotRadius: 8,
    hitRadius: 58
  },
  buildPreview: {
    cellInsetPx: LAYOUT_RHYTHM.haloInset,
    ghostShadowWidthRatio: 0.52,
    ghostShadowHeight: 14,
    ghostBaseWidthRatio: 0.42,
    ghostBaseHeightRatio: 0.32,
    ghostShadowOffsetY: 16,
    ghostCoreRadiusRatio: 0.06,
    minGhostShadowWidth: 42
  }
} as const;

export const HEALTH_COLOR_THRESHOLDS = {
  healthy: {
    minRatio: 0.5,
    color: '#2ECC71'
  },
  warning: {
    minRatio: 0.2,
    color: '#F39C12'
  },
  danger: {
    minRatio: 0,
    color: '#E74C3C'
  }
} as const;

export const HUD_FEEDBACK = {
  lifeBar: {
    trackAlpha: 0.96,
    fillAlpha: 0.98,
    frameThickness: 2,
    frameAlpha: 0.9,
    transitionMs: 180
  },
  scorePulse: {
    scale: 1.06,
    durationMs: 120
  },
  scoreDrift: {
    risePx: 8,
    baseAlpha: 0.92,
    boostAlpha: 1,
    echoScale: 1.2,
    echoAlpha: 0.42,
    echoRisePx: 10,
    durationMs: 180
  },
  statusPulse: {
    missionScale: 1.02,
    waveScale: 1.04,
    statusScale: 1.06,
    durationMs: 140,
    staggerMs: 24
  },
  statusColorTransition: {
    durationMs: 220,
    staggerMs: 28,
    missionAlpha: 0.92,
    waveAlpha: 0.96,
    statusAlpha: 1
  },
  towerFocus: {
    introScale: 0.96,
    frameAlpha: 0.84,
    accentAlpha: 0.96,
    titleAlpha: 1,
    statsAlpha: 0.92,
    strokeWidth: 2,
    durationMs: 180,
    hideDurationMs: 120
  },
  lifeDamageFlash: {
    durationMs: 170,
    offsetPx: 8,
    tint: COLOR_THEME.semantic.critical,
    glowAlpha: 0.68,
    valueScale: 1.12,
    frameThickness: 3
  },
  goldPulse: {
    durationMs: 220,
    scale: 1.16,
    risePx: 4,
    glowBlur: 18
  },
  goldImpact: {
    trailCount: 3,
    ringCount: 2,
    sparkCount: 4,
    durationMs: 260
  }
} as const;



export const COMBAT_FEEDBACK_STYLE = {
  muzzleFlash: {
    offsetX: 28,
    offsetY: -7,
    radius: 7,
    alpha: 0.9,
    scale: 1.6,
    durationMs: 140
  },
  machineHit: {
    ringRadius: 12,
    ringBossRadius: 18,
    ringAlpha: 0.34,
    ringExpandRadius: 24,
    ringBossExpandRadius: 34,
    ringStrokeAlpha: 0.82,
    flashWidth: 17,
    flashBossWidth: 24,
    flashHeight: 11,
    flashBossHeight: 16,
    flashAlpha: 0.22,
    flashScaleX: 1.4,
    flashScaleY: 0.7,
    flashDurationMs: 110,
    sparkWidth: 3,
    sparkHeight: 10,
    sparkBossHeight: 15,
    sparkAlpha: 0.92,
    sparkStartOffsetX: -4,
    sparkStartOffsetY: 6,
    sparkTravelMinX: 10,
    sparkTravelMaxX: 18,
    sparkBossTravelMaxX: 26,
    sparkTravelY: 12,
    sparkScaleY: 0.2,
    sparkDurationMs: 100,
    sparkDurationStepMs: 12
  }
} as const;

export const CONTROL_TEXT_STATE = {
  idle: {
    color: COLOR_THEME.text.muted,
    alpha: 0.82,
    scale: 1,
    shadowColor: COLOR_THEME.text.muted
  },
  selected: {
    color: COLOR_THEME.secondary.coinYellow,
    alpha: 1,
    scale: 1.03,
    shadowColor: COLOR_THEME.secondary.coinYellow
  },
  warning: {
    color: COLOR_THEME.semantic.warning,
    alpha: 1,
    scale: 1.01,
    shadowColor: COLOR_THEME.semantic.warning
  },
  disabled: {
    color: COLOR_THEME.text.lowContrast,
    alpha: 0.34,
    scale: 0.96,
    shadowColor: COLOR_THEME.text.lowContrast
  }
} as const;

export const WASTELAND_DECOR = {
  craterCount: 6,
  crackCount: 5,
  stainAlpha: 0.14,
  dustAlpha: 0.1,
  routeHeatAlpha: 0.12,
  routeEmberAlpha: 0.08
} as const;

export const ENEMY_CONTACT_STYLE = {
  spawnPulse: {
    normalRadius: 12,
    bossRadius: 18,
    fillAlpha: 0.28,
    strokeAlpha: 0.84,
    expandRadius: 30,
    bossExpandRadius: 44,
    durationMs: 260
  },
  deathBurst: {
    mistRadius: 11,
    mistBossRadius: 18,
    mistAlpha: 0.18,
    mistOffsetX: 24,
    mistOffsetYUp: 28,
    mistOffsetYDown: 20,
    mistScaleX: 1.5,
    mistScaleY: 1.2,
    mistDurationMs: 280,
    mistBossDurationMs: 420,
    shardWidth: 6,
    shardBossWidth: 8,
    shardHeight: 12,
    shardBossHeight: 18,
    shardAlpha: 0.92,
    shardOffsetX: 34,
    shardOffsetYUp: 38,
    shardOffsetYDown: 22,
    shardScaleX: 0.36,
    shardScaleY: 0.2,
    shardDurationMs: 240,
    shardBossDurationMs: 360
  }
} as const;
export const ENEMY_VISUAL_FX = {
  torsoBobPx: 2.6,
  limbSwingDeg: 16,
  tentacleSwingDeg: 22,
  eyePulseAlpha: 0.16,
  hitSpikeCount: 5,
  deathShardCount: 7,
  deathMistCount: 4
} as const;

export const VISUAL_LAYERS = {
  background: 0,
  path: 10,
  towers: 20,
  enemies: 30,
  projectiles: 40,
  floatingText: 50,
  uiBase: 90,
  ui: 100,
  uiOverlay: 110,
  uiModal: 120
} as const;

export const ACCESSIBILITY_RULES = {
  minimumHudFontSize: 32,
  minimumHintFontSize: 24,
  minimumDamageFontSize: 20,
  minimumTouchTargetPx: 44,
  minimumTouchGapPx: 8,
  minimumContrastRatio: 4.5
} as const;

export function getKillsHudAnchor(screenWidth: number): { x: number; y: number } {
  return {
    x: screenWidth - HUD_LAYOUT.rightStack.inset,
    y: HUD_LAYOUT.rightStack.top
  };
}

export function getGoldHudAnchor(screenWidth: number): { x: number; y: number } {
  return {
    x: screenWidth - HUD_LAYOUT.rightStack.inset,
    y: HUD_LAYOUT.rightStack.top + HUD_LAYOUT.rightStack.gap
  };
}

export function getCommandDockAnchor(screenWidth: number, screenHeight: number): { x: number; y: number } {
  return {
    x: screenWidth / 2,
    y: screenHeight - HUD_LAYOUT.commandDock.bottomInset - HUD_LAYOUT.commandDock.cardHeight / 2
  };
}

export function getHealthColorByRatio(ratio: number): string {
  if (ratio >= HEALTH_COLOR_THRESHOLDS.healthy.minRatio) {
    return HEALTH_COLOR_THRESHOLDS.healthy.color;
  }

  if (ratio >= HEALTH_COLOR_THRESHOLDS.warning.minRatio) {
    return HEALTH_COLOR_THRESHOLDS.warning.color;
  }

  return HEALTH_COLOR_THRESHOLDS.danger.color;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '');
  const value = Number.parseInt(normalized, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (value: number): string => value.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function getEnemyBodyColorByRatio(ratio: number): string {
  const safeRatio = Math.max(0, Math.min(1, ratio));
  const high = hexToRgb(ENEMY_BODY_COLORS.highHp);
  const low = hexToRgb(ENEMY_BODY_COLORS.lowHp);
  const r = Math.round(low.r + (high.r - low.r) * safeRatio);
  const g = Math.round(low.g + (high.g - low.g) * safeRatio);
  const b = Math.round(low.b + (high.b - low.b) * safeRatio);
  return rgbToHex(r, g, b);
}



















