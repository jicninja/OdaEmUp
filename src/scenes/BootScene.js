import Phaser from 'phaser'

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene')
  }

  preload() {
    this.load.video('intro_video', 'OdaEmUp.mp4', true)
  }

  create() {
    console.log('[Boot] ready')
    this.scene.start('PreloadScene')
  }
}
