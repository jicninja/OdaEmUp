/**
 * Parallax — three-layer background stub for the current arena.
 *
 * Creates three TileSprites (or Rectangle placeholders when the textures
 * haven't been loaded yet) covering the HD 1280x720 canvas:
 *
 *   far    — 1280x460 @ y=0,    scrollFactor 0.2, depth -100
 *   ground — 1280x400 @ y=320,  scrollFactor 1.0, depth  -50
 *   near   — 1280x450 @ y=45,   scrollFactor 0.5, depth  -10
 *
 * Asset keys are derived from the arena background key:
 *   `${bgKey}_far`, `${bgKey}_near`, `${bgKey}_ground`.
 *
 * Fase A stub: textures are not required to exist. Missing textures are
 * replaced by flat-colored Rectangles so GameScene does not crash when
 * this module is wired in before M4 loads the real art.
 */

const LAYERS = [
  { name: 'far',    width: 1280, height: 460, y: 0,   scrollFactor: 0.2, depth: -100, placeholder: 0x2a2a40 },
  { name: 'ground', width: 1280, height: 400, y: 320, scrollFactor: 1.0, depth:  -50, placeholder: 0x1a1a24 },
  { name: 'near',   width: 1280, height: 450, y:  45, scrollFactor: 0.5, depth:  -10, placeholder: 0x3a3a50 },
]

export default class Parallax {
  /**
   * @param {Phaser.Scene} scene
   * @param {string} bgKey - arena background key, e.g. 'arena_alley'
   */
  constructor(scene, bgKey) {
    this.scene = scene
    this.bgKey = bgKey
    this.far = null
    this.near = null
    this.ground = null
    this._build(bgKey)
  }

  /**
   * Swap the current arena background. Called on ARENA_CHANGED.
   * @param {string} bgKey
   */
  setArena(bgKey) {
    this._destroyLayers()
    this.bgKey = bgKey
    this._build(bgKey)
  }

  /**
   * Per-frame tick. Reserved for idle parallax scrolling of the far/near
   * layers; currently a no-op placeholder for Fase A.
   * @param {number} dt
   */
  update(dt) {
    // no-op: idle parallax drift will be enabled in Fase B once real
    // textures are loaded and tilePositionX produces a visible effect.
    void dt
  }

  /**
   * Destroy all layers. Safe to call multiple times.
   */
  destroy() {
    this._destroyLayers()
    this.scene = null
  }

  _build(bgKey) {
    for (const layer of LAYERS) {
      const key = `${bgKey}_${layer.name}`
      const centerX = layer.width / 2
      const centerY = layer.y + layer.height / 2
      let go

      if (this.scene.textures.exists(key)) {
        go = this.scene.add.tileSprite(
          centerX,
          centerY,
          layer.width,
          layer.height,
          key,
        )
      } else {
        // eslint-disable-next-line no-console
        console.warn(
          `[Parallax] missing texture: ${key} — using placeholder color`,
        )
        go = this.scene.add.rectangle(
          centerX,
          centerY,
          layer.width,
          layer.height,
          layer.placeholder,
          1,
        )
      }

      go.setScrollFactor(layer.scrollFactor)
      go.setDepth(layer.depth)

      this[layer.name] = go
    }
  }

  _destroyLayers() {
    for (const layer of LAYERS) {
      const go = this[layer.name]
      if (go && typeof go.destroy === 'function') {
        go.destroy()
      }
      this[layer.name] = null
    }
  }
}
