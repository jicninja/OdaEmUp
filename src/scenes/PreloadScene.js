import Phaser from 'phaser'
import { ASSET_MANIFEST } from '../config/assetManifest.js'

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene')
  }

  preload() {
    const { width, height } = this.scale

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000).setOrigin(0.5)

    let introVideo = null
    if (this.cache.video && this.cache.video.has('intro_video')) {
      introVideo = this.add.video(width / 2, height / 2 - 120, 'intro_video').setOrigin(0.5)
      introVideo.setMute(true)
      const maxWidth = 900
      const maxHeight = 420
      introVideo.on('play', () => {
        const w = introVideo.width || introVideo.displayWidth
        const h = introVideo.height || introVideo.displayHeight
        if (!w || !h) return
        const scale = Math.min(maxWidth / w, maxHeight / h, 1)
        introVideo.setDisplaySize(w * scale, h * scale)
      })
      introVideo.play(false)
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
    this.scene.start('TitleScene')
  }
}
