import { EVENTS } from '../utils/eventBus.js'
import { DEPTH_HUD } from '../utils/depth.js'

const BAR_WIDTH = 200
const BAR_HEIGHT = 20

export default class HUD {
  constructor(scene, player) {
    this.scene = scene
    this.player = player
    this.kills = 0

    const heart = scene.add.rectangle(20, 20, 24, 24, 0xff4b6e).setOrigin(0, 0)
    const bg = scene.add.rectangle(56, 22, BAR_WIDTH, BAR_HEIGHT, 0x2f2f44).setOrigin(0, 0)
    const border = scene.add
      .rectangle(56, 22, BAR_WIDTH, BAR_HEIGHT)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xecece4)
    this.fill = scene.add
      .rectangle(56, 22, BAR_WIDTH, BAR_HEIGHT, 0xff4b6e)
      .setOrigin(0, 0)

    this.hpText = scene.add
      .text(268, 18, `${player.hp}/${player.maxHp}`, {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0, 0)

    this.waveText = scene.add
      .text(1180, 20, 'WAVE 1', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0, 0)

    this.killsText = scene.add
      .text(1180, 48, 'KILLS: 0', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0, 0)

    this.milestoneText = scene.add
      .text(640, 24, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#cccccc',
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0)

    ;[
      heart,
      bg,
      border,
      this.fill,
      this.hpText,
      this.waveText,
      this.killsText,
      this.milestoneText,
    ].forEach((el) => {
      el.setScrollFactor(0)
      el.setDepth(DEPTH_HUD)
    })

    scene.events.on(EVENTS.PLAYER_TOOK_DAMAGE, this._onDamage, this)
    scene.events.on(EVENTS.WAVE_STARTED, this._onWaveStarted, this)
    scene.events.on(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
    scene.events.once('shutdown', () => {
      scene.events.off(EVENTS.PLAYER_TOOK_DAMAGE, this._onDamage, this)
      scene.events.off(EVENTS.WAVE_STARTED, this._onWaveStarted, this)
      scene.events.off(EVENTS.ENEMY_KILLED, this._onEnemyKilled, this)
    })
  }

  _onDamage({ hp }) {
    const targetWidth = BAR_WIDTH * (hp / this.player.maxHp)
    this.scene.tweens.add({
      targets: this.fill,
      width: Math.max(0, targetWidth),
      duration: 200,
      onUpdate: () => {
        this.hpText.setText(`${Math.max(0, hp)}/${this.player.maxHp}`)
      },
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
