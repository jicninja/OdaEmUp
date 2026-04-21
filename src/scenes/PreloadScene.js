import Phaser from 'phaser'
import { ASSET_MANIFEST } from '../config/assetManifest.js'

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene')
  }

  preload() {
    const { width, height } = this.scale
    const label = this.add
      .text(width / 2, height / 2 - 40, 'Loading…', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const barWidth = 400
    const barHeight = 20
    const barX = width / 2 - barWidth / 2
    const barY = height / 2

    const border = this.add
      .rectangle(width / 2, barY, barWidth + 4, barHeight + 4)
      .setStrokeStyle(2, 0xffffff)
    const fill = this.add
      .rectangle(barX, barY, 1, barHeight, 0xffe800)
      .setOrigin(0, 0.5)

    this.load.on('progress', (p) => {
      fill.width = barWidth * p
    })
    this.load.on('complete', () => {
      label.destroy()
      border.destroy()
      fill.destroy()
    })

    ASSET_MANIFEST.spritesheets.forEach((s) => {
      this.load.spritesheet(s.key, s.url, {
        frameWidth: s.frameWidth,
        frameHeight: s.frameHeight,
      })
    })
    ASSET_MANIFEST.images.forEach((img) => {
      this.load.image(img.key, img.url)
    })
    ASSET_MANIFEST.audio.forEach((a) => {
      this.load.audio(a.key, a.url)
    })
  }

  create() {
    this.scene.start('TitleScene')
  }
}
