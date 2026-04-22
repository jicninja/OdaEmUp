import { WAVE_CONFIG } from '../config/waves.js'
import { MILESTONES, getMilestoneForWave } from '../config/MilestoneTemplates.js'
import { WORLD_X_MIN, WORLD_X_MAX, WORLD_Y_MIN, WORLD_Y_MAX } from '../config/world.js'
import Runner from '../entities/Runner.js'
import Tank from '../entities/Tank.js'
import { EVENTS } from '../utils/eventBus.js'

// Silence unused import linter while MILESTONES is re-exported for downstream
// systems that read it via `from '../systems/WaveManager.js'`. We don't use it
// directly here, but importing keeps the module graph consistent with the brief.
void MILESTONES

// Spawn dentro del rango clampeado por Enemy.update para que nunca exista
// un enemigo fuera de pantalla, ni siquiera durante el primer frame previo
// al clamp. +16/-16 en X para dar margen de error en el clamp del body.
const SPAWN_X_LEFT = WORLD_X_MIN + 16
const SPAWN_X_RIGHT = WORLD_X_MAX - 16
const SPAWN_Y_MIN = WORLD_Y_MIN
const SPAWN_Y_MAX = WORLD_Y_MAX
const FIRST_SPAWN_DELAY_MS = 300
const NEXT_WAVE_DELAY_MS = 2000

/**
 * WaveManager — drives sequential wave spawning for GameScene.
 *
 * Owns the spawn cadence, count scaling, tier/stat scaling, and tank ratio
 * mix per wave. Relies on `scene.enemies` (physics group created by
 * CombatSystem) for alive counting, and on the scene's event emitter for
 * lifecycle signals (`ENEMY_KILLED`, `WAVE_STARTED`, `WAVE_CLEARED`).
 *
 * Spec: specs/06-waves.md · Plan: plans/03-milestone-3-fase-a-complete.md §3.7
 */
export default class WaveManager {
  /**
   * @param {Phaser.Scene} scene
   */
  constructor(scene) {
    this.scene = scene
    this.waveIndex = 0
    this.waveActive = false
    this.pendingSpawns = 0
    this.killedThisWave = 0

    this._nextSpawnAt = 0
    this._spawnIntervalMs = WAVE_CONFIG.spawnIntervalMs
    this._hpMult = 1
    this._dmgMult = 1
    this._speedMult = 1
    this._atkSpeedMult = 1
    this._tankRatio = 0

    this._onEnemyKilled = this._onEnemyKilled.bind(this)
    scene.events.on(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
  }

  /**
   * Begin the run at wave 1. Called by GameScene after the player is ready.
   */
  start() {
    this.waveIndex = 1
    this._startWave(this.waveIndex)
  }

  /**
   * Drive the spawn cadence. Safe to call every frame.
   * @param {number} time  Scene time (ms).
   * @param {number} _delta  Unused; kept for update-signature parity.
   */
  update(time, _delta) {
    if (!this.waveActive) return
    if (this.pendingSpawns <= 0) return
    const aliveCount = this.scene.enemies ? this.scene.enemies.countActive(true) : 0
    if (aliveCount >= WAVE_CONFIG.maxAlive) return
    if (time < this._nextSpawnAt) return

    this._spawnOne()
    this.pendingSpawns -= 1
    this._nextSpawnAt = time + this._spawnIntervalMs
  }

  /**
   * Unbind listeners. Called by GameScene on shutdown.
   */
  destroy() {
    if (this.scene && this.scene.events) {
      this.scene.events.off(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
    }
  }

  // ---- internals ---------------------------------------------------------

  _startWave(index) {
    const {
      baseCount,
      countGrowth,
      maxCount,
      onboardingWaves,
      tierWaveSize,
      hpScalePerTier,
      damageScalePerTier,
      spawnIntervalMs,
      milestoneSpawnIntervalMs,
    } = WAVE_CONFIG

    const grown = Math.floor(baseCount + countGrowth * (index - 1))
    let count = Math.min(maxCount, grown)
    if (index <= onboardingWaves) count = Math.min(count, baseCount)

    this.waveIndex = index
    this.pendingSpawns = count
    this.killedThisWave = 0
    this.waveActive = true

    const isMilestoneWave = index % tierWaveSize === 0
    this._spawnIntervalMs = isMilestoneWave ? milestoneSpawnIntervalMs : spawnIntervalMs

    const tier = Math.floor((index - 1) / tierWaveSize)
    this._hpMult = 1 + hpScalePerTier * tier
    this._dmgMult = 1 + damageScalePerTier * tier
    // Ramp within each tier too (small per-wave nudge) so difficulty grows
    // continuously instead of only jumping every 10 waves.
    const withinTier = (index - 1) % tierWaveSize
    const innerRamp = withinTier / tierWaveSize
    this._speedMult = 1 + WAVE_CONFIG.speedScalePerTier * (tier + innerRamp)
    this._atkSpeedMult = 1 + WAVE_CONFIG.attackSpeedScalePerTier * (tier + innerRamp)
    this._tankRatio = this._resolveTankRatio(index)

    this.scene.events.emit(EVENTS.WAVE_STARTED, {
      index,
      count,
      milestone: getMilestoneForWave(index),
    })

    this._nextSpawnAt = this.scene.time.now + FIRST_SPAWN_DELAY_MS
  }

  _resolveTankRatio(waveIndex) {
    // WAVE_CONFIG.tankRatios is an array of { fromWave, ratio }. We pick the
    // highest-fromWave entry whose threshold is <= waveIndex. This matches
    // specs/06-waves.md §3.2 semantics (the brief's tier-indexed access would
    // only be correct if the array were a bare list of numbers).
    const table = WAVE_CONFIG.tankRatios
    let ratio = 0
    for (let i = 0; i < table.length; i += 1) {
      const entry = table[i]
      if (waveIndex >= entry.fromWave && entry.ratio >= ratio) ratio = entry.ratio
    }
    return ratio
  }

  _spawnOne() {
    const EnemyClass = Math.random() < this._tankRatio ? Tank : Runner
    const x = Math.random() < 0.5 ? SPAWN_X_LEFT : SPAWN_X_RIGHT
    const y = SPAWN_Y_MIN + Math.random() * (SPAWN_Y_MAX - SPAWN_Y_MIN)

    const e = new EnemyClass(this.scene, x, y)
    e.hp = Math.round(e.hp * this._hpMult)
    e.maxHp = e.hp
    e.attackDamage = Math.round(e.attackDamage * this._dmgMult)
    e.contactDamage = Math.round(e.contactDamage * this._dmgMult)
    e.speed = e.speed * this._speedMult
    // Faster attack cadence: divide durations by the multiplier so all three
    // attack phases plus the cooldown scale together.
    const atk = this._atkSpeedMult
    e.attackWindup = Math.max(40, Math.round(e.attackWindup / atk))
    e.attackActive = Math.max(40, Math.round(e.attackActive / atk))
    e.attackRecover = Math.max(60, Math.round(e.attackRecover / atk))
    e.attackCooldown = Math.max(200, Math.round(e.attackCooldown / atk))

    if (this.scene.enemies) this.scene.enemies.add(e)
  }

  _onEnemyKilled() {
    if (!this.waveActive) return
    this.killedThisWave += 1
    // Enemy._die() emits ENEMY_KILLED synchronously pero el sprite queda
    // `active` durante DEATH_FADE_MS mientras corre el tween de alpha.
    // Contar por `isAlive` (que _die ya seteó en false) en vez de countActive
    // maneja correctamente el caso de varios enemigos muriendo dentro del
    // mismo fade window — antes `countActive - 1` sólo descontaba uno y
    // dejaba la wave colgada.
    const aliveCount = this.scene.enemies
      ? this.scene.enemies.getChildren().filter((e) => e.isAlive).length
      : 0
    if (this.pendingSpawns === 0 && aliveCount === 0) {
      this._clearWave()
    }
  }

  _clearWave() {
    this.waveActive = false
    const cleared = this.waveIndex
    this.scene.events.emit(EVENTS.WAVE_CLEARED, {
      index: cleared,
      milestone: getMilestoneForWave(cleared),
      nextMilestone: getMilestoneForWave(cleared + 1),
    })
    this.scene.time.delayedCall(NEXT_WAVE_DELAY_MS, () => this._startWave(cleared + 1))
  }
}
