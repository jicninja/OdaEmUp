import Phaser from 'phaser'
import { EVENTS } from '../utils/eventBus.js'
import {
  makeAllPlayerPlaceholders,
  makeAllEnemyPlaceholders,
} from '../utils/placeholders.js'
import Player from '../entities/Player.js'
import InputManager from '../systems/InputManager.js'
import CombatSystem from '../systems/CombatSystem.js'
import ArenaController from '../world/ArenaController.js'
import HUD from '../ui/HUD.js'
import WaveManager from '../systems/WaveManager.js'
import AudioManager from '../systems/AudioManager.js'
import PauseOverlay from '../ui/PauseOverlay.js'
import Parallax from '../world/Parallax.js'
import { WAVE_CONFIG } from '../config/waves.js'
import { MILESTONES } from '../config/MilestoneTemplates.js'

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene')
  }

  create() {
    console.log('[Game] create')

    // Polish §3.16 — fade in from black on scene start.
    this.cameras.main.fadeIn(400, 0, 0, 0)

    makeAllPlayerPlaceholders(this)
    makeAllEnemyPlaceholders(this)
    this._createPlayerAnims()
    this._createFxAnims()

    // Background parallax (initial arena matches MILESTONES[0].bgKey).
    this.parallax = new Parallax(this, 'arena_alley')

    this.combat = new CombatSystem(this)

    this.player = new Player(this, 200, 570)
    // Now that the player exists, register enemyHitboxes × player overlap.
    this.combat.bindPlayer(this.player)
    // Ata el parallax al jugador para que las capas far/near se desplacen
    // sutilmente según la posición del personaje.
    this.parallax.setPlayer(this.player)

    this.arena = new ArenaController(this, this.player)
    // Rollover only on milestone waves (every tierWaveSize waves).
    this.arena.milestoneRolloverFn = ({ index }) =>
      index % WAVE_CONFIG.tierWaveSize === 0

    this.hud = new HUD(this, this.player)
    this.audio = new AudioManager(this).bind()
    this.pauseOverlay = new PauseOverlay(this)
    this.inputManager = new InputManager(this)

    // ARENA_CHANGED → swap parallax arena. ArenaController emits a numeric
    // milestoneId counter (1, 2, 3...); map it to the MILESTONES array.
    this._onArenaChanged = ({ milestoneId }) => {
      const idx = ((milestoneId % MILESTONES.length) + MILESTONES.length) % MILESTONES.length
      const bgKey = MILESTONES[idx].bgKey
      this.parallax?.setArena(bgKey)
    }
    this.events.on(EVENTS.ARENA_CHANGED, this._onArenaChanged)

    // PLAYER_DIED → fade out and transition to GameOverScene.
    this.events.once(EVENTS.PLAYER_DIED, () => {
      this.cameras.main.fadeOut(500, 0, 0, 0)
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('GameOverScene', {
          wave: this.waveManager?.waveIndex ?? 1,
          kills: this.hud?.kills ?? 0,
          reason: 'KO',
        })
      })
    })

    this.waveManager = new WaveManager(this)
    this.waveManager.start()

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this._shutdown, this)
  }

  _shutdown() {
    // Los managers que se auto-suscriben a 'shutdown' (ArenaController,
    // HUD, AudioManager, WaveManager, CombatSystem) ya limpian sus propios
    // listeners. Acá sólo desenchufamos lo que vive directo en GameScene
    // (handler de ARENA_CHANGED) y destruimos lo que no hace cleanup solo
    // (Parallax, PauseOverlay).
    if (this._onArenaChanged) {
      this.events.off(EVENTS.ARENA_CHANGED, this._onArenaChanged)
      this._onArenaChanged = null
    }
    if (this.parallax) {
      this.parallax.destroy()
      this.parallax = null
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy()
      this.pauseOverlay = null
    }
  }

  update(time, delta) {
    if (!this.player || !this.arena) return
    // PauseOverlay sets `scene.paused` and halts physics/tweens/time. We
    // additionally skip manual update loops here so the player and arena
    // controller are fully frozen while paused.
    if (this.paused) return

    const dt = delta / 1000
    this.player.update(dt, this.inputManager)
    this.arena.update()
    if (this.parallax) this.parallax.update(dt)
    if (this.waveManager) this.waveManager.update(time, delta)
    if (this.inputManager.isDebugHurtJustDown()) {
      this.player.takeDamage(15, this.player.x + 100, this.player.y)
    }
  }

  _createPlayerAnims() {
    // Player usa sheets `clota/` 3x3 @ 256px (9 frames).
    // Enemies reutilizan las sheets 6x6 @ 256px originales (35 frames).
    const defs = [
      { key: 'player-idle', sheet: 'player_idle', frameRate: 12, repeat: -1, end: 34 },
      { key: 'player-walk', sheet: 'player_walk', frameRate: 24, repeat: -1, end: 34 },
      { key: 'player-attack', sheet: 'player_attack', frameRate: 60, repeat: 0, end: 34 },
      { key: 'player-death', sheet: 'player_death', frameRate: 24, repeat: 0, end: 34 },
      { key: 'enemy-idle', sheet: 'enemy_idle', frameRate: 12, repeat: -1, end: 34 },
      { key: 'enemy-walk', sheet: 'enemy_walk', frameRate: 24, repeat: -1, end: 34 },
      { key: 'enemy-attack', sheet: 'enemy_attack', frameRate: 60, repeat: 0, end: 34 },
      { key: 'enemy-death', sheet: 'enemy_death', frameRate: 24, repeat: 0, end: 34 },
    ]
    defs.forEach((d) => {
      if (this.anims.exists(d.key)) return
      if (!this.textures.exists(d.sheet)) return
      this.anims.create({
        key: d.key,
        frames: this.anims.generateFrameNumbers(d.sheet, { start: 0, end: d.end }),
        frameRate: d.frameRate,
        repeat: d.repeat,
      })
    })
  }

  _createFxAnims() {
    const defs = [
      { key: 'fx-hit-spark', sheet: 'hit_spark', end: 3, frameRate: 30 },
      { key: 'fx-dust', sheet: 'dust', end: 2, frameRate: 8 },
    ]
    defs.forEach((d) => {
      if (this.anims.exists(d.key)) return
      if (!this.textures.exists(d.sheet)) return
      this.anims.create({
        key: d.key,
        frames: this.anims.generateFrameNumbers(d.sheet, { start: 0, end: d.end }),
        frameRate: d.frameRate,
        repeat: 0,
      })
    })
  }

  spawnFx(animKey, x, y, { scale = 1, depth = null, alpha = 1 } = {}) {
    if (!this.anims.exists(animKey)) return null
    const textureKey = this.anims.get(animKey).frames[0].textureKey
    const fx = this._acquireFxSprite(textureKey, x, y)
    fx.setScale(scale)
    fx.setAlpha(alpha)
    fx.setFlipX(false)
    fx.setRotation(0)
    fx.setDepth(depth ?? y + 1)
    // Phaser pasa (anim, frame, sprite) al listener de animationcomplete;
    // cerramos sobre `fx` para evitar depender de ese orden.
    fx.once('animationcomplete', () => this._releaseFxSprite(fx))
    fx.play(animKey)
    return fx
  }

  // Pool simple de sprites FX. En waves densas el anterior `add.sprite(...).destroy()`
  // por cada hit generaba churn de GC notorio. Mantenemos un free-list y
  // recycle: los sprites desactivados se reactivan con nueva textura/posición.
  _acquireFxSprite(textureKey, x, y) {
    const pool = (this._fxPool ||= [])
    let fx
    while (pool.length) {
      const candidate = pool.pop()
      if (candidate && candidate.active === false && candidate.scene === this) {
        fx = candidate
        break
      }
    }
    if (!fx) {
      fx = this.add.sprite(x, y, textureKey)
    } else {
      fx.setActive(true).setVisible(true)
      fx.setTexture(textureKey)
      fx.setPosition(x, y)
    }
    return fx
  }

  _releaseFxSprite(fx) {
    if (!fx || fx.scene !== this) return
    // Player._maybeSpawnDust adjunta tweens que mutan alpha/y/scale del FX.
    // Si quedan corriendo cuando lo reciclamos, pisan al siguiente uso.
    this.tweens.killTweensOf(fx)
    fx.anims.stop()
    fx.setActive(false).setVisible(false)
    this._fxPool ||= []
    this._fxPool.push(fx)
  }
}
