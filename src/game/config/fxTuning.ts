export const FX_TUNING = {
  gates: {
    pulseScale: 1.18,
    pulseDurationMs: 700,
    glowAlpha: 0.2
  },
  projectiles: {
    machine: {
      minFlightMs: 72,
      maxFlightMs: 170,
      speedFactor: 0.36,
      trailTickStride: 2,
      trailDurationMs: 86,
      echoTrailCount: 2,
      impactShardCount: 4,
      impactEchoCount: 2
    },
    flame: {
      beamDurationMs: 120,
      emberCount: 5,
      emberMinDurationMs: 105,
      emberMaxDurationMs: 170,
      ribbonCount: 3,
      scorchLifetimeMs: 280
    }
  },
  combat: {
    hitRingDurationMs: 160,
    burnDebuffMs: 1400,
    burnEmberCount: 5,
    remainsLifetimeMs: 820,
    burnResidueCount: 3,
    maxBattlefieldResidues: 20,
    machineHitSparkCount: 4
  },
  camera: {
    buildShake: 0.0026,
    bossShake: 0.0024,
    baseHitShake: 0.0038
  }
} as const;
