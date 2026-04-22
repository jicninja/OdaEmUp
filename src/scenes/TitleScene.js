import Phaser from 'phaser'
import { fetchTop } from '../systems/Leaderboard.js'
import { renderLeaderboardPanel } from '../ui/LeaderboardPanel.js'

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' })
  }

  create() {
    this._started = false
    this.bg = null
    this._menuBgm = null
    this._leaderboardOpen = false
    this._leaderboardOverlay = null
    this._leaderboardPanel = null

    this.cameras.main.fadeIn(400, 0, 0, 0)

    // Si venimos desde GameOver, puede seguir viva la música del juego:
    // cortarla para no pisarse con el BGM del menú.
    const lingeringGameBgm = this.sound.get('bgm_main')
    if (lingeringGameBgm && lingeringGameBgm.isPlaying) {
      lingeringGameBgm.stop()
    }

    // BGM del menú: SplashScene lo arranca tras la primera interacción
    // del usuario (necesaria para desbloquear el AudioContext). Acá lo
    // reutilizamos si ya existe; si no (p.ej. navegación directa a
    // TitleScene), lo creamos como fallback.
    const existing = this.sound.get('bgm_menu')
    if (existing) {
      this._menuBgm = existing
      if (!existing.isPlaying) existing.play()
    } else if (this.cache.audio.has('bgm_menu')) {
      this._menuBgm = this.sound.add('bgm_menu', { volume: 0.4, loop: true })
      if (this.sound.locked) {
        this.sound.once(Phaser.Sound.Events.UNLOCKED, () => {
          if (this._menuBgm && !this._menuBgm.isPlaying) this._menuBgm.play()
        })
      } else {
        this._menuBgm.play()
      }
    }

    // Al salir de la escena cortamos cualquier tween pendiente y paramos
    // el BGM (por si el fade aún no completó, p.ej. shutdown forzado).
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._menuBgm) {
        this.tweens.killTweensOf(this._menuBgm)
        if (this._menuBgm.isPlaying) this._menuBgm.stop()
        this._menuBgm.destroy()
        this._menuBgm = null
      }
      this._closeLeaderboard()
    })

    const cx = 640
    const cy = 360

    // Background: negro sólido.
    this.add.rectangle(cx, cy, 1280, 720, 0x000000).setOrigin(0.5)

    // Intro video (replaces logo/title). Plays once and stops on last frame.
    if (this.cache.video && this.cache.video.has('intro_video')) {
      const video = this.add.video(cx, 280, 'intro_video').setOrigin(0.5)
      video.setMute(true)

      const maxWidth = 900
      const maxHeight = 420
      const applyFit = () => {
        const w = video.width || video.displayWidth
        const h = video.height || video.displayHeight
        if (!w || !h) return
        const scale = Math.min(maxWidth / w, maxHeight / h, 1)
        video.setDisplaySize(w * scale, h * scale)
      }
      video.on('play', applyFit)

      video.play(false)
    } else {
      // Fallback when the video failed to load.
      const title = this.add
        .text(cx, 240, 'ODAEMUP', {
          fontFamily: 'monospace',
          fontSize: '128px',
          fontStyle: 'bold',
          color: '#ffe800',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5)

      this.tweens.add({
        targets: title,
        scale: 1.05,
        duration: 1500,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      })
    }

    // Prompt
    const prompt = this.add
      .text(cx, 500, 'PRESS SPACE TO START', {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.tweens.add({
      targets: prompt,
      alpha: 0.3,
      duration: 800,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    })

    this.add
      .text(cx, 550, 'PRESS L FOR LEADERBOARD', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#888888',
      })
      .setOrigin(0.5)

    // Version / credit
    this.add
      .text(20, 700, 'v0.3 \u2014 M3', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#666666',
      })
      .setOrigin(0, 1)

    // Input
    this.input.keyboard.on('keydown-SPACE', this._handleStart, this)
    this.input.keyboard.on('keydown-ENTER', this._handleStart, this)
    this.input.keyboard.on('keydown-L', () => this._openLeaderboard())
    this.input.keyboard.on('keydown-ESC', () => this._closeLeaderboard())
  }

  _handleStart() {
    if (this._started) return
    if (this._leaderboardOpen) return
    this._started = true

    // Fade out visual + fade out de BGM en paralelo. El scene.start se
    // dispara al terminar el fade de cámara. GameScene hace su propio
    // fadeIn al cargar.
    this.cameras.main.fadeOut(500, 0, 0, 0)
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (this._menuBgm) this._menuBgm.stop()
      this.scene.start('GameScene')
    })
    if (this._menuBgm && this._menuBgm.isPlaying) {
      this.tweens.add({
        targets: this._menuBgm,
        volume: 0,
        duration: 500,
      })
    }
  }

  update(time, delta) {
    if (this.bg) {
      this.bg.tilePositionX += (delta / 1000) * 20
    }
  }

  _openLeaderboard() {
    if (this._leaderboardOpen || this._started) return
    this._leaderboardOpen = true

    const cx = 640
    const cy = 360
    const dim = this.add
      .rectangle(cx, cy, 1280, 720, 0x000000, 0.75)
      .setOrigin(0.5)
    const frame = this.add
      .rectangle(cx, cy, 720, 420, 0x000000, 1)
      .setStrokeStyle(2, 0xffffff)
      .setOrigin(0.5)
    const closeHint = this.add
      .text(cx, cy + 190, 'ESC to close', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#888888',
      })
      .setOrigin(0.5)

    this._leaderboardOverlay = this.add.container(0, 0, [dim, frame, closeHint])
    this._leaderboardPanel = renderLeaderboardPanel(this, {
      x: cx - 240,
      y: cy - 180,
      entries: null,
      footer: null,
      highlightKey: null,
    })

    fetchTop(10).then((entries) => {
      if (!this._leaderboardOpen) return
      if (this._leaderboardPanel) {
        this._leaderboardPanel.destroy()
        this._leaderboardPanel = null
      }
      if (entries === null) {
        this._leaderboardPanel = renderLeaderboardPanel(this, {
          x: cx - 240,
          y: cy - 180,
          entries: [],
          footer: '— could not load —',
          highlightKey: null,
        })
      } else {
        this._leaderboardPanel = renderLeaderboardPanel(this, {
          x: cx - 240,
          y: cy - 180,
          entries,
          footer: null,
          highlightKey: null,
        })
      }
    })
  }

  _closeLeaderboard() {
    if (!this._leaderboardOpen) return
    this._leaderboardOpen = false
    if (this._leaderboardOverlay) {
      this._leaderboardOverlay.destroy()
      this._leaderboardOverlay = null
    }
    if (this._leaderboardPanel) {
      this._leaderboardPanel.destroy()
      this._leaderboardPanel = null
    }
  }
}
