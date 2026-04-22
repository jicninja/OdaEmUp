import Phaser from 'phaser'

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' })
  }

  create() {
    this._started = false
    this.bg = null

    const cx = 640
    const cy = 360

    // Background: negro sólido.
    this.add.rectangle(cx, cy, 1280, 720, 0x000000).setOrigin(0.5)

    // Intro video (replaces logo/title). Plays once and stops on last frame.
    if (this.cache.video && this.cache.video.has('intro_video')) {
      const video = this.add.video(cx, 280, 'intro_video').setOrigin(0.5)
      video.setMute(true)

      const maxWidth = 900
      const maxHeight = 420
      const applyFit = () => {
        const w = video.width || video.displayWidth
        const h = video.height || video.displayHeight
        if (!w || !h) return
        const scale = Math.min(maxWidth / w, maxHeight / h, 1)
        video.setDisplaySize(w * scale, h * scale)
      }
      video.on('play', applyFit)

      video.play(false)
    } else {
      // Fallback when the video failed to load.
      const title = this.add
        .text(cx, 240, 'ODAEMUP', {
          fontFamily: 'monospace',
          fontSize: '128px',
          fontStyle: 'bold',
          color: '#ffe800',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5)

      this.tweens.add({
        targets: title,
        scale: 1.05,
        duration: 1500,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      })
    }

    // Prompt
    const prompt = this.add
      .text(cx, 500, 'PRESS SPACE TO START', {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.tweens.add({
      targets: prompt,
      alpha: 0.3,
      duration: 800,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    })

    // Version / credit
    this.add
      .text(20, 700, 'v0.3 \u2014 M3', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#666666',
      })
      .setOrigin(0, 1)

    // Input
    this.input.keyboard.on('keydown-SPACE', this._handleStart, this)
    this.input.keyboard.on('keydown-ENTER', this._handleStart, this)
  }

  _handleStart() {
    if (this._started) return
    this._started = true
    this.scene.start('GameScene')
  }

  update(time, delta) {
    if (this.bg) {
      this.bg.tilePositionX += (delta / 1000) * 20
    }
  }
}
