import Phaser from 'phaser'
import { ASSET_MANIFEST } from '../config/assetManifest.js'

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene')
  }

  preload() {
    const { width, height } = this.scale

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000).setOrigin(0.5)

    // Logo de Odaclick visible durante la carga. Se precargó en BootScene
    // para que ya esté disponible cuando arranca PreloadScene.
    if (this.textures.exists('odaclick_logo')) {
      const logo = this.add.image(width / 2, height / 2 - 120, 'odaclick_logo').setOrigin(0.5)
      const maxWidth = 600
      const maxHeight = 360
      const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height, 1) * 1.5
      logo.setScale(scale)
    }

    const barY = height / 2 + 180
    const label = this.add
      .text(width / 2, barY - 40, 'Loading…', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const barWidth = 400
    const barHeight = 20
    const barX = width / 2 - barWidth / 2

    // Cyan Odaclick para la barra de carga y su borde.
    const ODA_CYAN = 0x00c8ff
    const border = this.add
      .rectangle(width / 2, barY, barWidth + 4, barHeight + 4)
      .setStrokeStyle(2, ODA_CYAN)
    const fill = this.add
      .rectangle(barX, barY, 1, barHeight, ODA_CYAN)
      .setOrigin(0, 0.5)

    this.load.on('progress', (p) => {
      fill.width = barWidth * p
    })
    this.load.on('complete', () => {
      label.destroy()
      border.destroy()
      fill.destroy()
    })

    const missing = []
    this.load.on('loaderror', (file) => {
      missing.push(file.key)
      console.warn(`[Preload] asset faltante: ${file.key} (${file.src})`)
    })
    this.load.on('complete', () => {
      if (missing.length > 0) {
        console.warn(
          `[Preload] ${missing.length} assets faltantes tolerados: ${missing.join(', ')}`,
        )
      }
    })

    ASSET_MANIFEST.spritesheets.forEach((s) => {
      this.load.spritesheet(s.key, s.path, {
        frameWidth: s.frameWidth,
        frameHeight: s.frameHeight,
      })
    })
    ASSET_MANIFEST.images.forEach((img) => {
      this.load.image(img.key, img.path)
    })
    ASSET_MANIFEST.audio.forEach((a) => {
      this.load.audio(a.key, a.path)
    })
  }

  create() {
    this.scene.start('SplashScene')
  }
}
