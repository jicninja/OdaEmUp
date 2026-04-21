import Phaser from 'phaser'

export default class Hitbox extends Phaser.GameObjects.Zone {
  constructor(scene, x, y, w, h, { damage, ownerRef, ttl }) {
    super(scene, x, y, w, h)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.body.setAllowGravity(false)
    this.body.moves = false

    this.damage = damage
    this.ownerRef = ownerRef
    this.ttl = ttl
    this.impactedSet = new Set()

    this._destroyTimer = scene.time.delayedCall(ttl, () => {
      if (this.active) this.destroy()
    })
  }

  preDestroy() {
    if (this._destroyTimer) {
      this._destroyTimer.remove(false)
      this._destroyTimer = null
    }
    this.impactedSet.clear()
  }
}
