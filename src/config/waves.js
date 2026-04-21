export const WAVE_CONFIG = Object.freeze({
  baseCount: 2,
  countGrowth: 0.5,
  maxCount: 20,
  maxAlive: 5,
  spawnIntervalMs: 1500,
  milestoneSpawnIntervalMs: 750,
  hpScalePerTier: 0.10,
  damageScalePerTier: 0.05,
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
