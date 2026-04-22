import { EVENTS } from '../utils/eventBus.js'
import { DEPTH_HUD } from '../utils/depth.js'

const HEARTS_TOTAL = 5
const HEART_X = 20
const HEART_Y = 20
const HEART_SPACING = 34
const HEART_SCALE = 1
const EMPTY_ALPHA = 0.22

export default class HUD {
  constructor(scene, player) {
    this.scene = scene
    this.player = player
    this.kills = 0

    this.hearts = this._buildHearts()

    this.hpText = scene.add
      .text(HEART_X + HEARTS_TOTAL * HEART_SPACING + 8, HEART_Y + 2, `${player.hp}`, {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0, 0)

    // Alineados al borde derecho (origin 1,0) para que no se salgan de
    // pantalla cuando crecen los dígitos (ej. KILLS: 9999).
    this.waveText = scene.add
      .text(1260, 20, 'WAVE 1', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(1, 0)

    this.killsText = scene.add
      .text(1260, 48, 'KILLS: 0', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(1, 0)

    this.milestoneText = scene.add
      .text(640, 24, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#cccccc',
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0)

    ;[...this.hearts, this.hpText, this.waveText, this.killsText, this.milestoneText].forEach(
      (el) => {
        el.setScrollFactor(0)
        el.setDepth(DEPTH_HUD)
      },
    )

    this._refreshHearts(player.hp)

    scene.events.on(EVENTS.PLAYER_TOOK_DAMAGE, this._onDamage, this)
    scene.events.on(EVENTS.WAVE_STARTED, this._onWaveStarted, this)
    scene.events.on(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
    scene.events.once('shutdown', () => {
      scene.events.off(EVENTS.PLAYER_TOOK_DAMAGE, this._onDamage, this)
      scene.events.off(EVENTS.WAVE_STARTED, this._onWaveStarted, this)
      scene.events.off(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
    })
  }

  _buildHearts() {
    const hearts = []
    const useSprite = this.scene.textures.exists('hud_heart')
    for (let i = 0; i < HEARTS_TOTAL; i++) {
      const x = HEART_X + i * HEART_SPACING
      const obj = useSprite
        ? this.scene.add.image(x, HEART_Y, 'hud_heart').setOrigin(0, 0).setScale(HEART_SCALE)
        : this.scene.add.rectangle(x, HEART_Y, 28, 28, 0xff4b6e).setOrigin(0, 0)
      hearts.push(obj)
    }
    return hearts
  }

  _refreshHearts(hp) {
    const perHeart = this.player.maxHp / HEARTS_TOTAL
    this.hearts.forEach((heart, i) => {
      const threshold = (i + 1) * perHeart
      const isFull = hp >= threshold
      const isPartial = !isFull && hp > i * perHeart
      heart.setAlpha(isFull ? 1 : isPartial ? 0.6 : EMPTY_ALPHA)
    })
  }

  _onDamage({ hp }) {
    this._refreshHearts(Math.max(0, hp))
    this.hpText.setText(`${Math.max(0, hp)}`)
    this.scene.tweens.add({
      targets: this.hearts,
      scale: { from: HEART_SCALE * 1.25, to: HEART_SCALE },
      duration: 120,
      ease: 'Quad.easeOut',
    })
  }

  _onWaveStarted(payload = {}) {
    const { index, milestone } = payload
    if (typeof index === 'number') {
      this.waveText.setText(`WAVE ${index}`)
    }

    this.waveText.setTint(0xffe800)
    this.waveText.setScale(1)
    this.scene.tweens.add({
      targets: this.waveText,
      scale: 1.4,
      duration: 125,
      ease: 'Sine.easeInOut',
      yoyo: true,
      onComplete: () => {
        this.waveText.setScale(1)
        this.waveText.clearTint()
      },
    })

    if (milestone && milestone.label) {
      this.milestoneText.setText(milestone.label)
      this.milestoneText.setAlpha(0)
      this.scene.tweens.add({
        targets: this.milestoneText,
        alpha: 1,
        duration: 500,
        ease: 'Linear',
        hold: 1000,
        yoyo: true,
      })
    }
  }

  _onEnemyKilled() {
    this.kills += 1
    this.killsText.setText(`KILLS: ${this.kills}`)
    this.killsText.setTint(0x66ff66)
    this.scene.time.delayedCall(100, () => {
      if (this.killsText && this.killsText.active) {
        this.killsText.clearTint()
      }
    })
  }
}
