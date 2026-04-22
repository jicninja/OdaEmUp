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
    const { wave, kills } = this.runData

    // Fondo negro + gameover.jpg como "título" centrado arriba (no full-screen).
    // La imagen se escala para caber dentro de una caja ~560x260 preservando
    // aspect ratio, así funciona con cualquier proporción del JPG.
    this.add.rectangle(640, 360, 1280, 720, 0x000000, 1.0)
    if (this.textures.exists('gameover_bg')) {
      const img = this.add.image(640, 200, 'gameover_bg').setOrigin(0.5)
      const tex = this.textures.get('gameover_bg').getSourceImage()
      const maxW = 560
      const maxH = 260
      const scale = Math.min(maxW / tex.width, maxH / tex.height, 1)
      img.setScale(scale)
    }

    // Camera fade in
    this.cameras.main.fadeIn(500, 0, 0, 0)

    // Stats block
    this.add
      .text(640, 370, `WAVE REACHED: ${wave}`, {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(640, 420, `ENEMIES DEFEATED: ${kills}`, {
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

    // Input handlers with debounce + fade out antes de cambiar escena.
    const transitionTo = (target) => {
      if (this._transitioned) return
      this._transitioned = true
      this.cameras.main.fadeOut(400, 0, 0, 0)
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start(target)
      })
    }
    this.input.keyboard.on('keydown-R', () => transitionTo('GameScene'))
    this.input.keyboard.on('keydown-T', () => transitionTo('TitleScene'))
  }

}
