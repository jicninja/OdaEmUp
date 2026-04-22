import Phaser from 'phaser'

/**
 * TiltDepthPipeline — post-FX estilo Octopath Traveler: blur gaussiano
 * 3×3, desaturación leve, leve oscurecido y tinte frío para simular la
 * perspectiva atmosférica de las capas lejanas. Se aplica como post-FX
 * por GameObject (TileSprite de Parallax) y toma una intensidad via
 * `setStrength()` entre 0 (sin efecto) y 1 (efecto completo).
 *
 * Uso:
 *   layer.setPostPipeline(TiltDepthPipeline)
 *   layer.getPostPipeline(TiltDepthPipeline).setStrength(0.8)
 */
const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
varying vec2 outTexCoord;
uniform float uStrength;

void main() {
    vec2 uv = outTexCoord;
    float r = 0.004 * uStrength;

    // Kernel gaussiano 3x3 aproximado. Muestreamos RGBA para preservar
    // el alpha del layer (las capas de fondo tienen zonas transparentes
    // que no debemos rellenar con color opaco).
    vec4 acc = vec4(0.0);
    acc += texture2D(uMainSampler, uv + vec2(-r, -r)) * 0.0625;
    acc += texture2D(uMainSampler, uv + vec2( 0.0, -r)) * 0.125;
    acc += texture2D(uMainSampler, uv + vec2( r, -r)) * 0.0625;
    acc += texture2D(uMainSampler, uv + vec2(-r,  0.0)) * 0.125;
    acc += texture2D(uMainSampler, uv) * 0.25;
    acc += texture2D(uMainSampler, uv + vec2( r,  0.0)) * 0.125;
    acc += texture2D(uMainSampler, uv + vec2(-r,  r)) * 0.0625;
    acc += texture2D(uMainSampler, uv + vec2( 0.0,  r)) * 0.125;
    acc += texture2D(uMainSampler, uv + vec2( r,  r)) * 0.0625;

    vec3 col = acc.rgb;

    // Desaturación leve hacia gris.
    float gray = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(gray), 0.22 * uStrength);

    // Leve oscurecido atmosférico.
    col *= (1.0 - 0.08 * uStrength);

    // Tinte frío (empuja hacia azul muy sutil).
    col = mix(col, col * vec3(0.92, 0.96, 1.05), 0.35 * uStrength);

    gl_FragColor = vec4(col, acc.a);
}
`

export default class TiltDepthPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) {
    super({ game, fragShader: FRAG })
    this._strength = 1.0
  }

  setStrength(v) {
    this._strength = v
    return this
  }

  onPreRender() {
    this.set1f('uStrength', this._strength)
  }
}
