import Phaser from 'phaser'

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' })
  }

  init(data) {
    this.runData = {
      wave: data?.wave ?? 1,
      kills: data?.kills ?? 0,
      reason: data?.reason ?? 'KO',
    }
    this._transitioned = false
  }

  create() {
    const { wave, kills, reason } = this.runData

    // Background: flat black rect covering full canvas
    this.add.rectangle(640, 360, 1280, 720, 0x000000, 1.0)

    // Camera fade in
    this.cameras.main.fadeIn(500, 0, 0, 0)

    // Title "GAME OVER"
    this.add
      .text(640, 200, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '96px',
        fontStyle: 'bold',
        color: '#ff4444',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)

    // Subtitle (reason)
    const reasonText = this._reasonToSubtitle(reason)
    this.add
      .text(640, 260, reasonText, {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#cccccc',
      })
      .setOrigin(0.5)

    // Stats block
    this.add
      .text(640, 340, `WAVE REACHED: ${wave}`, {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(640, 390, `ENEMIES DEFEATED: ${kills}`, {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    // Prompts
    this.add
      .text(640, 540, 'Press R to retry', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(640, 580, 'Press T to return to title', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#aaaaaa',
      })
      .setOrigin(0.5)

    // Input handlers with debounce
    this.input.keyboard.on('keydown-R', () => {
      if (this._transitioned) return
      this._transitioned = true
      this.scene.start('GameScene')
    })

    this.input.keyboard.on('keydown-T', () => {
      if (this._transitioned) return
      this._transitioned = true
      this.scene.start('TitleScene')
    })
  }

  _reasonToSubtitle(reason) {
    switch (reason) {
      case 'KO':
        return 'Defeated in battle'
      default:
        return 'Defeated in battle'
    }
  }
}
