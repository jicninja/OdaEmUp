import Phaser from 'phaser'
import { GAME_CONFIG } from './config/game.js'
import BootScene from './scenes/BootScene.js'
import PreloadScene from './scenes/PreloadScene.js'
import SplashScene from './scenes/SplashScene.js'
import TitleScene from './scenes/TitleScene.js'
import GameScene from './scenes/GameScene.js'
import GameOverScene from './scenes/GameOverScene.js'

new Phaser.Game({
  ...GAME_CONFIG,
  scene: [BootScene, PreloadScene, SplashScene, TitleScene, GameScene, GameOverScene],
})
