import TiltDepthPipeline from '../shaders/TiltDepthPipeline.js'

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

// `mirror: true` genera una textura espejada horizontalmente y la usa
// como tile. Así la repetición es continua (la copia flipped conecta con
// la original por el borde), evitando el corte visible cuando el parallax
// desfasa la capa.
// `fx` aplica el shader TiltDepth (blur + desaturación + tinte frío)
// estilo Octopath. Valor = intensidad (0..1). `ground` y `near` quedan
// limpios — el jugador camina sobre/contra ellos.
const LAYERS = [
  { name: 'far',    width: 1280, height: 460, y: 0,   scrollFactor: 0.2, depth: -100, placeholder: 0x2a2a40, mirror: false, fx: 0.9, bloom: true  },
  { name: 'ground', width: 1280, height: 400, y: 320, scrollFactor: 1.0, depth:  -50, placeholder: 0x1a1a24, mirror: true,  fx: 0,   bloom: false },
  { name: 'near',   width: 1280, height: 450, y:  45, scrollFactor: 0.5, depth:  -10, placeholder: 0x3a3a50, mirror: true,  fx: 0.4, bloom: false },
]

// Bloom pulsante sobre el sky (far). `strength` oscila entre MIN y MAX
// con período fijo — respiración lenta y sutil.
const BLOOM_MIN = 0.4
const BLOOM_MAX = 1.4
const BLOOM_PERIOD_MS = 4200

// Referencias para calcular el offset de parallax atado al jugador. Centro
// X = mitad del área del arena; centro Y = punto medio del rango caminable.
const PLAYER_REF_X = 640
const PLAYER_REF_Y = 570

// Intensidad por capa. El `far` apenas se despega, el `near` se desliza un
// poco más en sentido contrario al jugador (parallax clásico: lo cercano
// parece moverse más rápido). El `ground` queda anclado al plano del
// jugador — la cámara no scrollea durante el gameplay.
const PARALLAX = {
  far:    { x: 0.025, y: 0 },
  near:   { x: -0.04, y: 0 },
  ground: { x: -0.05, y: 0 },
}

export default class Parallax {
  /**
   * @param {Phaser.Scene} scene
   * @param {string} bgKey - arena background key, e.g. 'arena_alley'
   */
  constructor(scene, bgKey) {
    this.scene = scene
    this.bgKey = bgKey
    this.player = null
    this.far = null
    this.near = null
    this.ground = null
    this._bloomFx = null
    this._bloomTime = 0
    this._build(bgKey)
  }

  /**
   * Ata el parallax al jugador. Llamado desde GameScene una vez creado el
   * Player (el Parallax se instancia antes para respetar el orden de depth).
   * @param {Phaser.GameObjects.Sprite} player
   */
  setPlayer(player) {
    this.player = player
  }

  /**
   * Swap the current arena background. Called on ARENA_CHANGED.
   * @param {string} bgKey
   */
  setArena(bgKey) {
    this._destroyLayers()
    this._bloomFx = null
    this.bgKey = bgKey
    this._build(bgKey)
  }

  /**
   * Per-frame tick. Desplaza `tilePositionX/Y` de las capas en función de
   * la posición del jugador respecto al centro del arena. Sin jugador o
   * con capas placeholder (Rectangle) es un no-op silencioso.
   * @param {number} dt
   */
  update(dt) {
    // Bloom pulsante (sinusoidal) sobre la capa `far`. Se anima aunque
    // no haya player seteado.
    if (this._bloomFx) {
      this._bloomTime += dt * 1000
      const t = (this._bloomTime % BLOOM_PERIOD_MS) / BLOOM_PERIOD_MS
      const s = 0.5 - 0.5 * Math.cos(t * Math.PI * 2) // 0..1..0
      this._bloomFx.strength = BLOOM_MIN + (BLOOM_MAX - BLOOM_MIN) * s
    }

    if (!this.player) return

    const dx = this.player.x - PLAYER_REF_X
    const dy = this.player.y - PLAYER_REF_Y

    for (const name of ['far', 'near', 'ground']) {
      const go = this[name]
      if (!go || go.tilePositionX === undefined) continue
      const k = PARALLAX[name]
      go.tilePositionX = -dx * k.x
      go.tilePositionY = -dy * k.y
    }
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
        const tileKey = layer.mirror ? this._ensureMirroredTexture(key) : key
        go = this.scene.add.tileSprite(
          centerX,
          centerY,
          layer.width,
          layer.height,
          tileKey,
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

      // Aplica el post-FX TiltDepth solo si es TileSprite y tiene fx > 0.
      // Rectangle placeholders no soportan postPipelines.
      if (layer.fx > 0 && typeof go.setPostPipeline === 'function') {
        go.setPostPipeline(TiltDepthPipeline)
        const pipe = go.getPostPipeline(TiltDepthPipeline)
        if (pipe && typeof pipe.setStrength === 'function') {
          pipe.setStrength(layer.fx)
        }
      }

      // Bloom sólo en la capa `far` (sky). La intensidad la anima
      // update() de forma sinusoidal para darle "respiración".
      if (layer.bloom && go.postFX && typeof go.postFX.addBloom === 'function') {
        this._bloomFx = go.postFX.addBloom(0xffffff, 1, 1, 1, BLOOM_MIN, 4)
      }

      this[layer.name] = go
    }
  }

  /**
   * Genera una textura 2×ancho con la imagen original seguida de su
   * reflejo horizontal, y la registra en `scene.textures` con la clave
   * `${srcKey}__mirror`. Así el TileSprite puede repetir sin mostrar
   * cortes en los bordes izquierdo/derecho. Idempotente: reutiliza la
   * textura ya generada si existe.
   * @param {string} srcKey
   * @returns {string} clave de la textura espejada (o `srcKey` si falla)
   */
  _ensureMirroredTexture(srcKey) {
    const mirrorKey = `${srcKey}__mirror`
    const textures = this.scene.textures
    if (textures.exists(mirrorKey)) return mirrorKey

    const src = textures.get(srcKey).getSourceImage()
    if (!src || !src.width || !src.height) return srcKey

    const w = src.width
    const h = src.height
    const canvas = textures.createCanvas(mirrorKey, w * 2, h)
    if (!canvas) return srcKey

    const ctx = canvas.getContext()
    ctx.drawImage(src, 0, 0)
    ctx.save()
    ctx.translate(w * 2, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(src, 0, 0)
    ctx.restore()
    canvas.refresh()
    return mirrorKey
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
