export const WAVE_CONFIG = Object.freeze({
  baseCount: 2,
  countGrowth: 0.5,
  maxCount: 20,
  maxAlive: 5,
  spawnIntervalMs: 1500,
  milestoneSpawnIntervalMs: 750,
  hpScalePerTier: 0.10,
  damageScalePerTier: 0.05,
  // Per-tier multiplicative bumps for movement and attack cadence. Applied in
  // WaveManager._spawnOne. e.g. at tier 3 (waves 31–40) a runner moves at
  // base * (1 + 0.08*3) = 1.24x and winds up / attacks / recovers at
  // base / (1 + 0.06*3) ≈ 0.847x duration.
  speedScalePerTier: 0.08,
  attackSpeedScalePerTier: 0.06,
  tierWaveSize: 10,
  onboardingWaves: 2,
  tankRatios: Object.freeze([
    Object.freeze({ fromWave: 1, ratio: 0.0 }),
    Object.freeze({ fromWave: 3, ratio: 0.2 }),
    Object.freeze({ fromWave: 5, ratio: 0.3 }),
    Object.freeze({ fromWave: 10, ratio: 0.4 }),
    Object.freeze({ fromWave: 15, ratio: 0.5 }),
  ]),
})
