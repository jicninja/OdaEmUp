import Phaser from 'phaser'
import Hitbox from './Hitbox.js'
import { EVENTS } from '../utils/eventBus.js'
import { TINT_HURT, PLAYER_PIVOT_X, PLAYER_PIVOT_Y } from '../config/graphics.js'
import { WORLD_Y_MIN, WORLD_Y_MAX } from '../config/world.js'

export default class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y) {
    const initialKey = scene.textures.exists('player_idle')
      ? 'player_idle'
      : 'player_placeholder_idle'
    super(scene, x, y, initialKey)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(PLAYER_PIVOT_X, PLAYER_PIVOT_Y)

    this.hp = 100
    this.maxHp = 100
    this.state = 'IDLE'
    this.facing = 1
    this.frozen = false
    // Timestamp (scene.time.now) hasta el cual el player es invulnerable.
    // `0` = nunca tuvo iframes. Mismo formato que Enemy.iframesUntil —
    // unifica el guard que hace CombatSystem._onHit / _onEnemyHitPlayer.
    this.iframesUntil = 0
    this._nextDustAt = 0

    // Sombra proyectada: mismo sprite, achatado y espejado en Y, tintado
    // en negro con transparencia. Se sincroniza frame/flip en update().
    this.shadow = scene.add.sprite(x, y, initialKey)
    this.shadow.setOrigin(PLAYER_PIVOT_X, PLAYER_PIVOT_Y)
    this.shadow.setTintFill(0x000000)
    this.shadow.setAlpha(0.35)
    this.shadow.setScale(1, -0.4)
    this.shadow.setDepth(y - 1)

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
      this.y = Phaser.Math.Clamp(this.y, WORLD_Y_MIN, WORLD_Y_MAX)

      if (v.x !== 0) {
        this.facing = v.x > 0 ? 1 : -1
        this.setFlipX(v.x < 0)
        this.setOrigin(v.x < 0 ? 1 - PLAYER_PIVOT_X : PLAYER_PIVOT_X, PLAYER_PIVOT_Y)
      }

      const moving = v.x !== 0 || v.y !== 0
      if (moving && this.state !== 'WALK') {
        this.state = 'WALK'
        this._playAnim('walk', true)
        if (this.anims.currentAnim) this.anims.timeScale = 2.4
      } else if (!moving && this.state !== 'IDLE') {
        this.state = 'IDLE'
        this._playAnim('idle', true)
        this.anims.timeScale = 1
      }

      if (moving) this._maybeSpawnDust()
    }

    if (input.isAttackJustDown()) {
      this.attack()
    }

    this.setDepth(this.y)
    this._syncShadow()
  }

  _syncShadow() {
    if (!this.shadow) return
    // Offset vertical: la sombra queda clavada unos píxeles por encima de
    // los pies reales del player. Con setScale(1, -0.4) toda la silueta
    // se proyecta hacia arriba desde este punto.
    this.shadow.setPosition(this.x, this.y - 24)
    this.shadow.setDepth(this.y - 1)
    this.shadow.setTexture(this.texture.key)
    if (this.frame) this.shadow.setFrame(this.frame.name)
    this.shadow.setFlipX(this.flipX)
    this.shadow.setOrigin(this.originX, this.originY - 0.12)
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
    if (this.scene.time.now < this.iframesUntil || this.state === 'DEATH') return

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
    this.y = Phaser.Math.Clamp(this.y, WORLD_Y_MIN, WORLD_Y_MAX)

    this.state = 'HURT'
    const IFRAMES_MS = 600
    this.iframesUntil = this.scene.time.now + IFRAMES_MS

    this.setTintFill(TINT_HURT)
    this.scene.tweens.add({
      targets: this,
      alpha: 0.5,
      yoyo: true,
      repeat: 5,
      duration: 100,
    })

    this.scene.time.delayedCall(IFRAMES_MS, () => {
      if (!this.active) return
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
    const fx = this.scene.spawnFx('fx-dust', this.x - this.facing * 24, this.y - 25, {
      scale: 1,
      alpha: 0.85,
      depth: this.y + 100,
    })
    if (fx) {
      // El anchor visual del cloud no está centrado en el frame (52x64).
      // Para que quede clavado al pie del player en ambas direcciones
      // mirroreamos el origin en flip — mismo truco que usa el Player con
      // FRAME_PIVOT_X. Ajustar DUST_PIVOT_X si sigue corrido:
      //   < 0.5 → cloud visual queda más a la izquierda del spawn
      //   > 0.5 → cloud visual queda más a la derecha del spawn
      const DUST_PIVOT_X = 0.3
      fx.setFlipX(this.facing < 0)
      fx.setOrigin(this.facing < 0 ? 1 - DUST_PIVOT_X : DUST_PIVOT_X, 0.5)
      this.scene.tweens.add({
        targets: fx,
        scaleX: 1,
        scaleY: 1.2,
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
