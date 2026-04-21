import Phaser from 'phaser'
import Hitbox from './Hitbox.js'
import { EVENTS } from '../utils/eventBus.js'
import { TINT_HURT, FRAME_PIVOT_X, FRAME_PIVOT_Y } from '../config/graphics.js'

export default class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y) {
    const initialKey = scene.textures.exists('player_idle')
      ? 'player_idle'
      : 'player_placeholder_idle'
    super(scene, x, y, initialKey)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(FRAME_PIVOT_X, FRAME_PIVOT_Y)

    this.hp = 100
    this.maxHp = 100
    this.state = 'IDLE'
    this.facing = 1
    this.frozen = false
    this.iframes = false
    this._nextDustAt = 0

    this._playAnim('idle', true)
  }

  update(dt, input) {
    if (this.frozen || this.state === 'DEATH') return

    const locked = this.state === 'ATTACK' || this.state === 'HURT'

    const v = input.getMoveVector()
    const len = Math.hypot(v.x, v.y)
    if (len > 1) {
      v.x /= len
      v.y /= len
    }

    if (!locked) {
      this.x += v.x * 220 * dt
      this.y += v.y * 165 * dt
      this.y = Phaser.Math.Clamp(this.y, 440, 700)

      if (v.x !== 0) {
        this.facing = v.x > 0 ? 1 : -1
        this.setFlipX(v.x < 0)
        this.setOrigin(v.x < 0 ? 1 - FRAME_PIVOT_X : FRAME_PIVOT_X, FRAME_PIVOT_Y)
      }

      const moving = v.x !== 0 || v.y !== 0
      if (moving && this.state !== 'WALK') {
        this.state = 'WALK'
        this._playAnim('walk', true)
      } else if (!moving && this.state !== 'IDLE') {
        this.state = 'IDLE'
        this._playAnim('idle', true)
      }

      if (moving) this._maybeSpawnDust()
    }

    if (input.isAttackJustDown()) {
      this.attack()
    }

    this.setDepth(this.y)
  }

  attack() {
    if (this.state === 'ATTACK' || this.state === 'HURT' || this.state === 'DEATH') return

    this.state = 'ATTACK'
    this._playAnim('attack', true)
    if (this.anims.currentAnim) this.anims.timeScale = 1.4
    this.scene.events.emit(EVENTS.PLAYER_ATTACKED, {
      x: this.x,
      y: this.y,
      facing: this.facing,
    })

    this.scene.time.delayedCall(Math.round(166 / 1.4), () => {
      if (!this.active) return
      const hitbox = new Hitbox(
        this.scene,
        this.x + this.facing * 44,
        this.y,
        24,
        32,
        { damage: 15, ownerRef: this, ttl: Math.round(133 / 1.4) },
      )
      this.scene.playerHitboxes?.add(hitbox)
    })

    this.scene.time.delayedCall(Math.round(582 / 1.4), () => {
      if (!this.active) return
      this.anims.timeScale = 1
      if (this.state !== 'HURT' && this.state !== 'DEATH') {
        this.state = 'IDLE'
        this._playAnim('idle', true)
      }
    })
  }

  takeDamage(amount, fromX, fromY) {
    if (this.iframes || this.state === 'DEATH') return

    this.hp = Math.max(0, this.hp - amount)
    this.scene.events.emit(EVENTS.PLAYER_TOOK_DAMAGE, {
      amount,
      hp: this.hp,
    })

    let dx = this.x - fromX
    let dy = this.y - fromY
    const len = Math.hypot(dx, dy)
    if (len === 0) {
      dx = -this.facing
      dy = 0
    } else {
      dx /= len
      dy /= len
    }

    this.x += dx * 20
    this.y += dy * 20
    this.y = Phaser.Math.Clamp(this.y, 440, 700)

    this.state = 'HURT'
    this.iframes = true

    this.setTintFill(TINT_HURT)
    this.scene.tweens.add({
      targets: this,
      alpha: 0.5,
      yoyo: true,
      repeat: 5,
      duration: 100,
    })

    this.scene.time.delayedCall(600, () => {
      if (!this.active) return
      this.iframes = false
      this.alpha = 1
      this.clearTint()
      if (this.hp > 0 && this.state !== 'DEATH') {
        this.state = 'IDLE'
        this._playAnim('idle', true)
      }
    })

    if (this.hp === 0) {
      this.state = 'DEATH'
      this.clearTint()
      this._playAnim('death', true)
      this.scene.time.delayedCall(300, () => {
        this.scene?.events.emit(EVENTS.PLAYER_DIED, {})
      })
    }
  }

  _maybeSpawnDust() {
    if (typeof this.scene.spawnFx !== 'function') return
    const now = this.scene.time.now
    if (now < this._nextDustAt) return
    this._nextDustAt = now + 260
    const fx = this.scene.spawnFx('fx-dust', this.x - this.facing * 24, this.y - 70, {
      scale: 2,
      alpha: 0.85,
      depth: this.y + 100,
    })
    if (fx) {
      fx.setFlipX(this.facing < 0)
      this.scene.tweens.add({
        targets: fx,
        scaleX: 2,
        scaleY: 2.4,
        alpha: 0,
        y: fx.y - 14,
        duration: 360,
        ease: 'Sine.easeOut',
      })
    }
  }

  _playAnim(stateKey, ignoreIfPlaying) {
    const animKey = `player-${stateKey}`
    if (this.scene.anims.exists(animKey)) {
      this.anims.play(animKey, ignoreIfPlaying)
      return
    }
    const fallback = `player_placeholder_${stateKey}`
    if (this.scene.textures.exists(fallback)) {
      this.setTexture(fallback)
    }
  }
}
