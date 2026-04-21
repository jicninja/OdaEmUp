import { EVENTS } from '../utils/eventBus.js'

export default class AudioManager {
  constructor(scene) {
    this.scene = scene
    this._hitPlayedThisFrame = false
    this._listeners = []
    this._postUpdateHandler = () => {
      this._hitPlayedThisFrame = false
    }
  }

  play(key, { volume = 0.4, pitchVariation = 0 } = {}) {
    if (!this.scene.cache.audio.has(key)) return
    const detune = pitchVariation ? (Math.random() * 2 - 1) * pitchVariation * 1200 : 0
    this.scene.sound.play(key, { volume, detune })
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
    on(EVENTS.ENEMY_KILLED, () =>
      this.play('enemy_death', { volume: 0.5, pitchVariation: 0.08 }),
    )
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
  }
}
