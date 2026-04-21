const PAUSE_DEPTH = 11000

export default class PauseOverlay {
  constructor(scene) {
    this.scene = scene

    this.overlay = scene.add
      .rectangle(640, 360, 1280, 720, 0x000000, 0.6)
      .setDepth(PAUSE_DEPTH)
      .setScrollFactor(0)
      .setVisible(false)

    this.titleText = scene.add
      .text(640, 320, 'PAUSE', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '64px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(PAUSE_DEPTH)
      .setScrollFactor(0)
      .setVisible(false)

    this.hintText = scene.add
      .text(640, 400, 'Press P to resume', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '24px',
        color: '#cccccc',
      })
      .setOrigin(0.5)
      .setDepth(PAUSE_DEPTH)
      .setScrollFactor(0)
      .setVisible(false)

    scene.paused = false

    this._toggleHandler = this._toggle.bind(this)
    scene.input.keyboard.on('keydown-P', this._toggleHandler)
  }

  _toggle() {
    if (this.scene.paused) {
      this._resume()
    } else {
      this._pause()
    }
  }

  _pause() {
    const scene = this.scene
    scene.physics.world.pause()
    scene.tweens.pauseAll()
    scene.time.paused = true
    scene.paused = true

    this.overlay.setVisible(true)
    this.titleText.setVisible(true)
    this.hintText.setVisible(true)
  }

  _resume() {
    const scene = this.scene
    scene.physics.world.resume()
    scene.tweens.resumeAll()
    scene.time.paused = false
    scene.paused = false

    this.overlay.setVisible(false)
    this.titleText.setVisible(false)
    this.hintText.setVisible(false)
  }

  isPaused() {
    return this.scene.paused === true
  }

  destroy() {
    if (this.scene && this.scene.input && this.scene.input.keyboard) {
      this.scene.input.keyboard.off('keydown-P', this._toggleHandler)
    }
    if (this.overlay) {
      this.overlay.destroy()
      this.overlay = null
    }
    if (this.titleText) {
      this.titleText.destroy()
      this.titleText = null
    }
    if (this.hintText) {
      this.hintText.destroy()
      this.hintText = null
    }
    this.scene = null
  }
}
