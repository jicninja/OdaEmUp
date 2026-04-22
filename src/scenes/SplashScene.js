import Phaser from 'phaser'

/**
 * SplashScene — gate post-carga para resolver la policy de autoplay del
 * navegador. Muestra el logo de la empresa (odaclick.jpg) + prompt
 * "presione cualquier tecla o click para continuar". La primera
 * interacción desbloquea el AudioContext, arranca el BGM del menú y
 * transiciona a TitleScene. El BGM sigue vivo entre escenas porque el
 * SoundManager es propiedad del Game, no de la Scene.
 */
export default class SplashScene extends Phaser.Scene {
  constructor() {
    super('SplashScene')
  }

  create() {
    this._advanced = false

    this.cameras.main.fadeIn(400, 0, 0, 0)

    const cx = 640
    const cy = 360

    this.add.rectangle(cx, cy, 1280, 720, 0x000000).setOrigin(0.5)

    if (this.textures.exists('odaclick_logo')) {
      const logo = this.add.image(cx, cy - 40, 'odaclick_logo').setOrigin(0.5)
      // Fit: el logo puede venir con cualquier resolución; lo limitamos
      // a 600x360 manteniendo proporción, y después lo escalamos 1.5x.
      const maxW = 600
      const maxH = 360
      const scale = Math.min(maxW / logo.width, maxH / logo.height, 1) * 1.5
      logo.setScale(scale)
    } else {
      this.add
        .text(cx, cy - 40, 'ODACLICK', {
          fontFamily: 'monospace',
          fontSize: '96px',
          fontStyle: 'bold',
          color: '#ffe800',
        })
        .setOrigin(0.5)
    }

    const prompt = this.add
      .text(cx, cy + 220, 'PRESIONÁ ESPACIO PARA CONTINUAR', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.tweens.add({
      targets: prompt,
      alpha: 0.35,
      duration: 700,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    })

    // Texto muestra "espacio" pero aceptamos cualquier tecla o click
    // para avanzar (más tolerante con el usuario).
    this.input.keyboard.on('keydown', this._advance, this)
    this.input.on('pointerdown', this._advance, this)
  }

  _advance() {
    if (this._advanced) return
    this._advanced = true

    // Arranca el BGM del menú. La interacción recién ocurrida desbloquea
    // el AudioContext. El sonido se registra en el SoundManager global y
    // sigue vivo al cambiar de escena.
    if (this.cache.audio.has('bgm_menu') && !this.sound.get('bgm_menu')) {
      const bgm = this.sound.add('bgm_menu', { volume: 0.4, loop: true })
      bgm.play()
    }

    this.cameras.main.fadeOut(400, 0, 0, 0)
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('TitleScene')
    })
  }
}
