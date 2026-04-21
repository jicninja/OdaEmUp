import { EVENTS } from '../utils/eventBus.js'

const FREQ = {
  swing: 440,
  hit: 220,
  player_hurt: 180,
  enemy_death: 130,
  wave_start: 660,
  game_over: 80,
}

export default class AudioManager {
  constructor(scene) {
    this.scene = scene
    this._ctx = null
    this._hitPlayedThisFrame = false
    this._listeners = []
    this._postUpdateHandler = () => { this._hitPlayedThisFrame = false }
  }

  _ensureContext() {
    if (this._ctx) return this._ctx
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    this._ctx = new Ctx()
    return this._ctx
  }

  play(key, { volume = 0.4, pitchVariation = 0 } = {}) {
    const ctx = this._ensureContext()
    if (!ctx) return
    const base = FREQ[key]
    if (!base) return
    const freq = base * (1 + (Math.random() * 2 - 1) * pitchVariation)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = freq
    osc.connect(gain)
    gain.connect(ctx.destination)
    const now = ctx.currentTime
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.01)
    gain.gain.linearRampToValueAtTime(0, now + 0.09)
    osc.start(now)
    osc.stop(now + 0.1)
  }

  bind() {
    const on = (evt, handler) => {
      this.scene.events.on(evt, handler, this)
      this._listeners.push([evt, handler])
    }

    on(EVENTS.PLAYER_ATTACKED, () => this.play('swing', { volume: 0.4, pitchVariation: 0.05 }))
    on(EVENTS.HIT_CONNECTED, () => {
      if (this._hitPlayedThisFrame) return
      this._hitPlayedThisFrame = true
      this.play('hit', { volume: 0.7, pitchVariation: 0.1 })
    })
    on(EVENTS.PLAYER_TOOK_DAMAGE, () => this.play('player_hurt', { volume: 0.6 }))
    on(EVENTS.ENEMY_KILLED, () => this.play('enemy_death', { volume: 0.5, pitchVariation: 0.08 }))
    on(EVENTS.WAVE_STARTED, () => this.play('wave_start', { volume: 0.4 }))
    on(EVENTS.PLAYER_DIED, () => this.play('game_over', { volume: 0.6 }))

    this.scene.events.on('postupdate', this._postUpdateHandler)
    return this
  }

  destroy() {
    this._listeners.forEach(([evt, handler]) => {
      this.scene.events.off(evt, handler, this)
    })
    this._listeners = []
    this.scene.events.off('postupdate', this._postUpdateHandler)
    if (this._ctx) {
      try { this._ctx.close() } catch (e) { /* ignore */ }
      this._ctx = null
    }
  }
}
