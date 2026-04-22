import { EVENTS } from '../utils/eventBus.js'

// Z-tolerance HD recalibrado: 32 px en 1280x720 (spec 03 §3, override del plan M2 que dice 12 px)
const Z_TOLERANCE = 32
const HITSTOP_MS = 200

export default class CombatSystem {
  constructor(scene) {
    this.scene = scene

    scene.playerHitboxes = scene.physics.add.group()
    scene.enemies = scene.physics.add.group({ runChildUpdate: true })
    // Created eagerly so we can register overlap once a player is bound,
    // regardless of whether any enemy has attacked yet.
    scene.enemyHitboxes = scene.physics.add.group()

    scene.physics.add.overlap(
      scene.playerHitboxes,
      scene.enemies,
      this._onHit,
      null,
      this,
    )

    this._playerOverlap = null
    this._hitSfxPlayedThisFrame = false
    this._onPostUpdate = () => {
      this._hitSfxPlayedThisFrame = false
    }
    scene.events.on('postupdate', this._onPostUpdate)
    scene.events.once('shutdown', this._destroy, this)
    scene.events.once('destroy', this._destroy, this)
  }

  _destroy() {
    if (!this.scene || !this.scene.events) return
    this.scene.events.off('postupdate', this._onPostUpdate)
    this.scene = null
  }

  /**
   * Register overlap between enemy hitboxes and the player. Must be called
   * after the Player instance exists (GameScene wiring order).
   * @param {Phaser.GameObjects.Sprite} player
   */
  bindPlayer(player) {
    if (this._playerOverlap) return
    this._playerOverlap = this.scene.physics.add.overlap(
      this.scene.enemyHitboxes,
      player,
      this._onEnemyHitPlayer,
      null,
      this,
    )
  }

  _onEnemyHitPlayer(a, b) {
    const hitbox = a && a.impactedSet ? a : b
    const player = hitbox === a ? b : a
    if (!hitbox || !player || !hitbox.impactedSet) return
    if (!hitbox.active || !player.active) return
    if (this.scene.time.now < player.iframesUntil || player.state === 'DEATH') return
    if (hitbox.impactedSet.has(player)) return

    const attacker = hitbox.ownerRef
    if (!attacker) return
    if (Math.abs(attacker.y - player.y) > Z_TOLERANCE) return

    hitbox.impactedSet.add(player)

    // Player.takeDamage already handles iframes, knockback, HURT state,
    // PLAYER_TOOK_DAMAGE / PLAYER_DIED events.
    player.takeDamage(hitbox.damage, attacker.x, attacker.y)

    this._applyHitstop(player, () => {
      if (!player.active) return
      if (player.state === 'DEATH' || player.hp <= 0) return
      player.state = 'IDLE'
      player._playAnim?.('idle', true)
    })
  }

  _applyHitstop(obj, onResume) {
    if (!obj || obj.frozen) return
    obj.frozen = true
    const anims = obj.anims
    const prevTimeScale = anims ? anims.timeScale : 1
    if (anims) {
      anims.pause()
      anims.timeScale = 0
    }
    const body = obj.body
    const prevVel = body ? { x: body.velocity.x, y: body.velocity.y } : null
    if (body) body.setVelocity(0, 0)

    // Pause any active tweens on this object so knockback / alpha flashes
    // don't fight the freeze. Without this, takeDamage's tweens keep running
    // and the sprite looks like it's still moving during hitstop.
    const pausedTweens = this.scene.tweens.getTweensOf(obj) || []
    pausedTweens.forEach((t) => t.pause())

    this.scene.time.delayedCall(HITSTOP_MS, () => {
      if (!obj.active) {
        pausedTweens.forEach((t) => {
          if (t && !t.isDestroyed?.()) t.resume()
        })
        return
      }
      obj.frozen = false
      if (obj.anims) {
        obj.anims.timeScale = prevTimeScale
        obj.anims.resume()
      }
      if (body && prevVel) body.setVelocity(prevVel.x, prevVel.y)
      pausedTweens.forEach((t) => {
        if (t && !t.isDestroyed?.()) t.resume()
      })
      if (typeof onResume === 'function') onResume()
    })
  }

  _onHit(a, b) {
    const hitbox = a && a.impactedSet ? a : b
    const enemy = hitbox === a ? b : a
    if (!hitbox || !enemy || !hitbox.impactedSet) return
    if (!hitbox.active || !enemy.active) return
    // Enemy usa iframesUntil (no un bool `iframes`) y su estado de muerte
    // es 'DEATH', no 'DEAD'. El guard previo nunca matcheaba y dejaba que
    // los FX de impacto + hitstop se dispararan sobre enemigos en iframes
    // y durante los 300 ms del fade de muerte.
    if (this.scene.time.now < enemy.iframesUntil || !enemy.isAlive) return
    if (hitbox.impactedSet.has(enemy)) return

    const attacker = hitbox.ownerRef
    if (!attacker) return
    if (Math.abs(attacker.y - enemy.y) > Z_TOLERANCE) return

    hitbox.impactedSet.add(enemy)

    enemy.takeDamage(hitbox.damage, attacker.x, attacker.y)

    this.scene.events.emit(EVENTS.HIT_CONNECTED, {
      attacker,
      target: enemy,
      damage: hitbox.damage,
      x: enemy.x,
      y: enemy.y,
    })

    if (typeof this.scene.spawnFx === 'function') {
      // Y offset chosen to land mid-torso. The player-sheet origin puts
      // world-y at the shadow/ground line (~pixel 230 of the 256 frame), so
      // the drawn body sits ~30–190 px above world-y. Hip is ~y-80, torso
      // center ~y-110. Matches the convention the dust FX uses (y-70 = feet).
      this.scene.spawnFx('fx-hit-spark', enemy.x, enemy.y - 110, { scale: 1 })
    }

    this._applyHitstop(enemy)

    // anti-stack SFX stub (el AudioManager real llega en M3)
    if (!this._hitSfxPlayedThisFrame) {
      this._hitSfxPlayedThisFrame = true
    }
  }
}
