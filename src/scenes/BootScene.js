import Phaser from 'phaser'

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene')
  }

  preload() {
    this.load.video('intro_video', 'OdaEmUp.mp4', true)
    // Cargado acá (y no en PreloadScene) para poder mostrarlo DURANTE
    // la barra de carga de PreloadScene.
    this.load.image('odaclick_logo', 'odaclick.jpg')
  }

  create() {
    console.log('[Boot] ready')
    this.scene.start('PreloadScene')
  }
}
