import Phaser from 'phaser'

export default class InputManager {
  constructor(scene) {
    this.scene = scene
    this.keys = scene.input.keyboard.addKeys({
      left:  Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up:    Phaser.Input.Keyboard.KeyCodes.W,
      down:  Phaser.Input.Keyboard.KeyCodes.S,
      leftArrow:  Phaser.Input.Keyboard.KeyCodes.LEFT,
      rightArrow: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      upArrow:    Phaser.Input.Keyboard.KeyCodes.UP,
      downArrow:  Phaser.Input.Keyboard.KeyCodes.DOWN,
      attack:      Phaser.Input.Keyboard.KeyCodes.J,
      attackAlt:   Phaser.Input.Keyboard.KeyCodes.SPACE,
      debugHurt:   Phaser.Input.Keyboard.KeyCodes.H,
    })
  }

  getMoveVector() {
    const left  = this.keys.left.isDown  || this.keys.leftArrow.isDown
    const right = this.keys.right.isDown || this.keys.rightArrow.isDown
    const up    = this.keys.up.isDown    || this.keys.upArrow.isDown
    const down  = this.keys.down.isDown  || this.keys.downArrow.isDown
    return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) }
  }

  isAttackJustDown() {
    return (
      Phaser.Input.Keyboard.JustDown(this.keys.attack) ||
      Phaser.Input.Keyboard.JustDown(this.keys.attackAlt)
    )
  }

  isDebugHurtJustDown() {
    return Phaser.Input.Keyboard.JustDown(this.keys.debugHurt)
  }
}
