import Phaser from 'phaser'

export const GAME_CONFIG = {
  type: Phaser.WEBGL,
  parent: 'game-root',
  width: 1280,
  height: 720,
  backgroundColor: '#1a1a24',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  dom: {
    createContainer: true,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false },
  },
}
