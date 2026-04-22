import Phaser from 'phaser'
import { EVENTS } from '../utils/eventBus.js'
import {
  ARENA_WIDTH,
  ARENA_HEIGHT,
  WORLD_X_MIN as X_MIN,
  WORLD_X_MAX as X_MAX,
  WORLD_Y_MIN as Y_MIN,
  WORLD_Y_MAX as Y_MAX,
} from '../config/world.js'

// Re-exports kept for consumers that still import bounds from this module.
export { ARENA_WIDTH, X_MIN, X_MAX, Y_MIN, Y_MAX }

const ARROW_X = 1180
const ARROW_Y = 380
const PLAYER_RESPAWN_X = 96
const PLAYER_RESPAWN_Y = 570
const PAN_DURATION = 1200
const TRIGGER_EDGE = X_MAX - 16

export default class ArenaController {
  constructor(scene, player) {
    this.scene = scene
    this.player = player
    this.state = 'ARENA_ACTIVE'

    this.milestoneId = 0
    this.milestoneRolloverFn = null

    this.arrow = null
    this.arrowTween = null
    this.panTween = null
    this._arenaChangedEmitted = false

    scene.arenaLocked = false

    scene.cameras.main.setScroll(0, 0)
    scene.cameras.main.setBounds(0, 0, ARENA_WIDTH, ARENA_HEIGHT)

    this._onWaveCleared = this._onWaveCleared.bind(this)
    scene.events.on(EVENTS.WAVE_CLEARED, this._onWaveCleared)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy())
    scene.events.once(Phaser.Scenes.Events.DESTROY, () => this.destroy())
  }

  update() {
    if (this.state === 'ARENA_ACTIVE') {
      this.player.x = Phaser.Math.Clamp(this.player.x, X_MIN, X_MAX)
      this.player.y = Phaser.Math.Clamp(this.player.y, Y_MIN, Y_MAX)
      return
    }

    if (this.state === 'ARENA_CLEARED') {
      this.player.x = Phaser.Math.Clamp(this.player.x, X_MIN, X_MAX)
      this.player.y = Phaser.Math.Clamp(this.player.y, Y_MIN, Y_MAX)
      if (this.player.x >= TRIGGER_EDGE) {
        this._startTransition()
      }
      return
    }

    // TRANSITION: player is frozen; clamp Y just in case.
    if (this.state === 'TRANSITION') {
      this.player.y = Phaser.Math.Clamp(this.player.y, Y_MIN, Y_MAX)
    }
  }

  _onWaveCleared(payload) {
    if (this.state !== 'ARENA_ACTIVE') return

    const isRollover =
      typeof this.milestoneRolloverFn === 'function'
        ? !!this.milestoneRolloverFn(payload)
        : true

    if (!isRollover) return

    this._enterCleared()
  }

  _enterCleared() {
    this.state = 'ARENA_CLEARED'

    if (this.arrow) {
      this.arrow.destroy()
      this.arrow = null
    }

    this.arrow = this.scene.textures.exists('arrow_next')
      ? this.scene.add
          .image(ARROW_X, ARROW_Y, 'arrow_next')
          .setOrigin(0.5)
          .setDepth(9000)
          .setScrollFactor(0)
      : this.scene.add
          .text(ARROW_X, ARROW_Y, '\u2192 GO', {
            fontSize: '32px',
            color: '#ffe800',
          })
          .setOrigin(0.5)
          .setDepth(9000)
          .setScrollFactor(0)

    this.arrowTween = this.scene.tweens.add({
      targets: this.arrow,
      alpha: { from: 1, to: 0.4 },
      duration: 400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  }

  _startTransition() {
    this.state = 'TRANSITION'
    this._arenaChangedEmitted = false

    if (this.arrowTween) {
      this.arrowTween.stop()
      this.arrowTween = null
    }
    if (this.arrow) {
      this.arrow.destroy()
      this.arrow = null
    }

    this.scene.arenaLocked = true
    if (this.player.body && typeof this.player.body.setVelocity === 'function') {
      this.player.body.setVelocity(0, 0)
    }
    if ('frozen' in this.player) {
      this.player.frozen = true
    }

    const cam = this.scene.cameras.main
    const midScroll = ARENA_WIDTH
    const midMs = PAN_DURATION / 2

    // Phase 1: scroll out to the right (simulates leaving current arena).
    this.panTween = this.scene.tweens.add({
      targets: cam,
      scrollX: midScroll,
      duration: midMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this._emitArenaChanged()
        // Snap camera back to 0 for the "new" arena and teleport player.
        cam.setScroll(0, 0)
        this.player.x = PLAYER_RESPAWN_X
        this.player.y = PLAYER_RESPAWN_Y
        if (this.player.setFlipX) this.player.setFlipX(false)
        this.player.facing = 1

        // Phase 2: gentle settle pan (simulates camera catching up in new arena).
        this.panTween = this.scene.tweens.add({
          targets: cam,
          scrollX: 0,
          duration: midMs,
          ease: 'Sine.easeInOut',
          onComplete: () => this._finishTransition(),
        })
      },
    })
  }

  _emitArenaChanged() {
    if (this._arenaChangedEmitted) return
    this._arenaChangedEmitted = true
    this.milestoneId += 1
    this.scene.events.emit(EVENTS.ARENA_CHANGED, {
      milestoneId: this.milestoneId,
      direction: 'right',
    })
  }

  _finishTransition() {
    this.panTween = null
    this.scene.arenaLocked = false
    if ('frozen' in this.player) {
      this.player.frozen = false
    }
    this.state = 'ARENA_ACTIVE'
  }

  destroy() {
    if (this.scene && this.scene.events) {
      this.scene.events.off(EVENTS.WAVE_CLEARED, this._onWaveCleared)
    }
    if (this.arrowTween) {
      this.arrowTween.stop()
      this.arrowTween = null
    }
    if (this.arrow) {
      this.arrow.destroy()
      this.arrow = null
    }
    if (this.panTween) {
      this.panTween.stop()
      this.panTween = null
    }
  }
}
