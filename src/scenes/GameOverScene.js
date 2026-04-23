import Phaser from 'phaser'
import {
  fetchTop,
  submitScore,
  getStoredName,
  setStoredName,
  sanitizeName,
} from '../systems/Leaderboard.js'
import {
  renderLeaderboardPanel,
  pickHighlightKey,
  PANEL_WIDTH_PX,
} from '../ui/LeaderboardPanel.js'
import NameInput from '../ui/NameInput.js'

const PANEL_X = 800
const PANEL_Y = 90
const INPUT_CENTER_X = PANEL_X + PANEL_WIDTH_PX / 2
const INPUT_Y = 430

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
    this._submitted = false
    this._submitDone = false
    this._panel = null
    this._nameInput = null
  }

  create() {
    const { wave, kills } = this.runData

    this.add.rectangle(640, 360, 1280, 720, 0x000000, 1.0)
    if (this.textures.exists('gameover_bg')) {
      const img = this.add.image(320, 200, 'gameover_bg').setOrigin(0.5)
      const tex = this.textures.get('gameover_bg').getSourceImage()
      const maxW = 560
      const maxH = 260
      const scale = Math.min(maxW / tex.width, maxH / tex.height, 1)
      img.setScale(scale)
    }

    this.cameras.main.fadeIn(500, 0, 0, 0)

    this.add
      .text(320, 370, `WAVE REACHED: ${wave}`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 410, `ENEMIES DEFEATED: ${kills}`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 540, 'Press R to retry', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 575, 'Press T to return to title', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#aaaaaa',
      })
      .setOrigin(0.5)

    this._paintPanel({ entries: null, footer: null, highlightKey: null })

    fetchTop(10).then((entries) => {
      if (this._submitDone) return
      if (entries === null) {
        this._paintPanel({
          entries: [],
          footer: '— could not load —',
          highlightKey: null,
        })
      } else {
        this._paintPanel({ entries, footer: null, highlightKey: null })
      }
    })

    const stored = getStoredName()
    if (stored) {
      this._submitFlow(stored)
    } else {
      this._nameInput = new NameInput(this, {
        x: INPUT_CENTER_X,
        y: INPUT_Y,
        width: PANEL_WIDTH_PX,
        onConfirm: (name) => {
          if (name !== 'ANON') setStoredName(name)
          this._submitFlow(name)
        },
      })
    }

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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._nameInput) {
        this._nameInput.destroy()
        this._nameInput = null
      }
    })
  }

  async _submitFlow(rawName) {
    if (this._submitted) return
    this._submitted = true
    const name = sanitizeName(rawName)
    const payload = { name, kills: this.runData.kills, wave: this.runData.wave }
    const ok = await submitScore(payload)
    this._submitDone = true

    if (!ok) {
      this._paintPanel({
        entries: [],
        footer: '— offline —',
        highlightKey: null,
      })
      return
    }

    const entries = await fetchTop(10)
    if (entries === null) {
      this._paintPanel({
        entries: [],
        footer: '— could not load —',
        highlightKey: null,
      })
      return
    }
    const highlightKey = pickHighlightKey(entries, payload)
    this._paintPanel({ entries, footer: null, highlightKey })
  }

  _paintPanel({ entries, footer, highlightKey }) {
    if (this._panel) {
      this._panel.destroy()
      this._panel = null
    }
    this._panel = renderLeaderboardPanel(this, {
      x: PANEL_X,
      y: PANEL_Y,
      entries,
      footer,
      highlightKey,
    })
  }
}
