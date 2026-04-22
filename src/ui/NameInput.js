function buildHtml(width) {
  return `
<div style="
  font-family: monospace;
  background: rgba(0,0,0,0.88);
  border: 2px solid #ffffff;
  padding: 14px 16px;
  color: #ffffff;
  width: ${width}px;
  box-sizing: border-box;
  text-align: center;
">
  <div style="font-size:14px; margin-bottom: 8px;">ENTER YOUR NAME</div>
  <input id="lb-name-input"
    type="text"
    maxlength="12"
    autocomplete="off"
    spellcheck="false"
    style="
      width: 100%;
      padding: 6px 8px;
      font-family: monospace;
      font-size: 18px;
      text-align: center;
      background: #000000;
      color: #ffe800;
      border: 1px solid #666;
      outline: none;
      text-transform: uppercase;
      letter-spacing: 2px;
      box-sizing: border-box;
    " />
  <div style="margin-top: 8px; font-size: 11px; color:#888;">
    A-Z 0-9 space - &middot; Enter &middot; Esc=ANON
  </div>
</div>
`
}

export default class NameInput {
  constructor(scene, { x, y, width = 300, onConfirm }) {
    this.scene = scene
    this.onConfirm = onConfirm
    this._confirmed = false
    this._prevKeyboardEnabled = scene.input.keyboard.enabled

    this.dom = scene.add.dom(x, y).createFromHTML(buildHtml(width))
    this.input = this.dom.getChildByID('lb-name-input')
    this.input.value = ''

    this._onInput = () => {
      this.input.value = this._sanitize(this.input.value)
    }
    this._onKeyDown = (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault()
        this._confirm(this.input.value)
      } else if (ev.key === 'Escape') {
        ev.preventDefault()
        this._confirm('ANON')
      }
      ev.stopPropagation()
    }
    this.input.addEventListener('input', this._onInput)
    this.input.addEventListener('keydown', this._onKeyDown)

    scene.input.keyboard.enabled = false
    setTimeout(() => {
      try {
        this.input.focus()
      } catch {
        // ignore
      }
    }, 0)
  }

  _sanitize(raw) {
    return String(raw)
      .toUpperCase()
      .replace(/[^A-Z0-9 -]/g, '')
      .slice(0, 12)
  }

  _confirm(value) {
    if (this._confirmed) return
    this._confirmed = true
    const name = this._sanitize(value).trim() || 'ANON'
    const cb = this.onConfirm
    this.destroy()
    if (cb) cb(name)
  }

  destroy() {
    if (this.input) {
      this.input.removeEventListener('input', this._onInput)
      this.input.removeEventListener('keydown', this._onKeyDown)
    }
    if (this.dom) {
      this.dom.destroy()
      this.dom = null
    }
    if (this.scene && this.scene.input && this.scene.input.keyboard) {
      this.scene.input.keyboard.enabled = this._prevKeyboardEnabled
    }
  }
}
