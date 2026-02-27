/**
 * WeatherFX — Canvas-based rain & snow plugin
 * @version 1.0.0
 * @author  WeatherFX
 * @license MIT
 *
 * Usage:
 *   const fx = new WeatherFX('#my-container', { mode: 'rain', count: 250 });
 *   fx.setMode('snow');
 *   fx.setOption('wind', 1.5);
 *   fx.destroy();
 */

// ─────────────────────────────────────────────
// Particle base class
// ─────────────────────────────────────────────
class Particle {
  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} config  – shared config reference
   * @param {number} W
   * @param {number} H
   */
  constructor(ctx, config, W, H) {
    this.ctx    = ctx;
    this.config = config;
    this.W      = W;
    this.H      = H;
  }

  /** Called each frame — override in subclass */
  update() {}

  /** Called each frame — override in subclass */
  draw() {}
}

// ─────────────────────────────────────────────
// RainDrop
// ─────────────────────────────────────────────
class RainDrop extends Particle {
  constructor(ctx, config, W, H, fromTop = false) {
    super(ctx, config, W, H);
    this.reset(fromTop);
  }

  reset(fromTop = false) {
    this.x            = Math.random() * this.W;
    this.y            = fromTop ? -Math.random() * this.H * 0.5 : Math.random() * this.H;
    this.len          = Math.random() * 18 + 8;
    this.speed        = (Math.random() * 0.6 + 0.7) * this.config.speed;
    this.opacity      = Math.random() * 0.4 + 0.15;
    this.width        = Math.random() * 1 + 0.4;
    this.splashing    = false;
    this.splashFrame  = 0;
    this.splashX      = 0;
    this.splashY      = 0;
  }

  update() {
    if (this.splashing) {
      this.splashFrame++;
      if (this.splashFrame > 8) {
        this.splashing = false;
        this.reset(true);
      }
      return;
    }
    this.x += this.config.wind;
    this.y += this.speed;
    if (this.y - this.len > this.H) {
      this.splashing   = true;
      this.splashFrame = 0;
      this.splashX     = this.x;
      this.splashY     = this.H;
    }
  }

  draw() {
    if (this.splashing) { this._drawSplash(); return; }

    const { ctx, config } = this;
    const tailX = this.x - config.wind * (this.len / this.speed) * 0.8;
    const tailY = this.y - this.len;

    const grad = ctx.createLinearGradient(tailX, tailY, this.x, this.y);
    grad.addColorStop(0,   `rgba(174,214,255,0)`);
    grad.addColorStop(0.6, `rgba(174,214,255,${this.opacity * 0.5})`);
    grad.addColorStop(1,   `rgba(200,230,255,${this.opacity})`);

    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = grad;
    ctx.lineWidth   = this.width;
    ctx.lineCap     = 'round';
    ctx.stroke();
  }

  _drawSplash() {
    const { ctx } = this;
    const progress = this.splashFrame / 8;
    const r        = this.splashFrame * 3.5;
    const opacity  = (1 - progress) * this.opacity * 1.5;

    ctx.beginPath();
    ctx.ellipse(this.splashX, this.splashY, r * 1.6, r * 0.35, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(174,214,255,${opacity * 0.6})`;
    ctx.lineWidth   = 0.8;
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 4) * i + Math.PI * 1.1;
      const sx    = this.splashX + Math.cos(angle) * r * 0.8;
      const sy    = this.splashY + Math.sin(angle) * r * 0.4 - progress * 6;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(174,214,255,${opacity * 0.8})`;
      ctx.fill();
    }
  }
}

// ─────────────────────────────────────────────
// Snowflake
// ─────────────────────────────────────────────
class Snowflake extends Particle {
  /**
   * @param {Float32Array} groundSnow  – shared ground accumulation buffer
   * @param {Function}     onLand      – callback(x, r) when flake lands
   */
  constructor(ctx, config, W, H, groundSnow, onLand, fromTop = false) {
    super(ctx, config, W, H);
    this.groundSnow = groundSnow;
    this.onLand     = onLand;
    this.reset(fromTop);
  }

  reset(fromTop = false) {
    this.x           = Math.random() * this.W;
    this.y           = fromTop ? -20 - Math.random() * this.H * 0.4 : Math.random() * this.H;
    this.r           = (Math.random() * 0.8 + 0.6) * this.config.snowSize;
    this.opacity     = Math.random() * 0.55 + 0.25;
    this.speed       = (Math.random() * 0.5 + 0.3) * this.config.speed * 0.28;
    this.wobble      = Math.random() * Math.PI * 2;
    this.wobbleSpeed = Math.random() * 0.025 + 0.008;
    this.wobbleAmp   = Math.random() * 1.2 + 0.3;
  }

  update() {
    this.wobble += this.wobbleSpeed;
    this.x += this.config.wind * 0.6 + Math.sin(this.wobble) * this.wobbleAmp;
    this.y += this.speed;

    const xi      = Math.round(this.x);
    const snowH   = (xi >= 0 && xi < this.W) ? this.groundSnow[xi] : 0;
    const snowTop = this.H - snowH;

    if (this.y + this.r >= snowTop) {
      this.onLand(this.x, this.r);
      this.reset(true);
      return;
    }
    // Horizontal wrap
    if (this.x < -10)          this.x = this.W + 10;
    if (this.x > this.W + 10)  this.x = -10;
  }

  draw() {
    const { ctx } = this;
    const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.r * 2.2);
    grad.addColorStop(0,   `rgba(240,250,255,${this.opacity})`);
    grad.addColorStop(0.5, `rgba(210,235,255,${this.opacity * 0.6})`);
    grad.addColorStop(1,   `rgba(180,220,255,0)`);

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${this.opacity * 0.85})`;
    ctx.fill();
  }
}

// ─────────────────────────────────────────────
// WeatherFX  — main plugin class
// ─────────────────────────────────────────────

/**
 * @typedef {'rain'|'snow'} WeatherMode
 *
 * @typedef {Object} WeatherFXOptions
 * @property {WeatherMode} [mode='rain']      - Initial weather mode
 * @property {number}      [count=250]        - Particle count
 * @property {number}      [wind=0.5]         - Wind strength (-3 … 3)
 * @property {number}      [speed=14]         - Fall speed
 * @property {number}      [snowSize=2.5]     - Snow flake size (snow mode only)
 * @property {string}      [zIndex='0']       - Canvas z-index
 * @property {boolean}     [fullscreen=false] - Fill the viewport (ignores container size)
 */

class WeatherFX {
  /**
   * @param {string|HTMLElement} target  - CSS selector or DOM element
   * @param {WeatherFXOptions}   options
   */
  constructor(target, options = {}) {
    // Resolve container
    this._container = typeof target === 'string'
      ? document.querySelector(target)
      : target;

    if (!this._container) throw new Error(`WeatherFX: target "${target}" not found`);

    // Merge defaults
    this._config = {
      mode:       'rain',
      count:      250,
      wind:       0.5,
      speed:      14,
      snowSize:   2.5,
      zIndex:     '0',
      fullscreen: false,
      ...options,
    };

    this._particles  = [];
    this._groundSnow = null;
    this._rafId      = null;
    this._W          = 0;
    this._H          = 0;

    this._initCanvas();
    this._initGround();
    this._initParticles();
    this._bindResize();
    this._loop();
  }

  // ── Public API ─────────────────────────────

  /**
   * Switch weather mode
   * @param {WeatherMode} mode
   */
  setMode(mode) {
    if (mode !== 'rain' && mode !== 'snow') {
      throw new Error(`WeatherFX: unknown mode "${mode}". Use "rain" or "snow".`);
    }
    this._config.mode = mode;
    setTimeout(() => {
      this._initGround();
      this._initParticles();
    }, 150);
    return this;
  }

  /**
   * Update a single config option live
   * @param {'count'|'wind'|'speed'|'snowSize'} key
   * @param {number} value
   */
  setOption(key, value) {
    this._config[key] = value;

    if (key === 'count') this._adjustCount();
    if (key === 'snowSize') {
      this._particles.forEach(p => {
        if (p instanceof Snowflake)
          p.r = (Math.random() * 0.8 + 0.6) * this._config.snowSize;
      });
    }
    return this;
  }

  /** Pause animation */
  pause() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    return this;
  }

  /** Resume animation */
  resume() {
    if (!this._rafId) this._loop();
    return this;
  }

  /** Clear ground snow accumulation (snow mode) */
  clearGround() {
    this._initGround();
    return this;
  }

  /** Remove canvas and clean up all listeners */
  destroy() {
    this.pause();
    window.removeEventListener('resize', this._resizeHandler);
    this._canvas.remove();
    this._particles  = [];
    this._groundSnow = null;
  }

  // ── Private ────────────────────────────────

  _initCanvas() {
    this._canvas     = document.createElement('canvas');
    this._ctx        = this._canvas.getContext('2d');

    Object.assign(this._canvas.style, {
      position:      this._config.fullscreen ? 'fixed' : 'absolute',
      top:           '0',
      left:          '0',
      width:         '100%',
      height:        '100%',
      pointerEvents: 'none',
      zIndex:        String(this._config.zIndex),
      display:       'block',
    });

    // Container needs position context for absolute canvas
    const cs = getComputedStyle(this._container);
    if (!this._config.fullscreen && cs.position === 'static') {
      this._container.style.position = 'relative';
    }

    this._container.appendChild(this._canvas);
    this._resize();
  }

  _resize() {
    if (this._config.fullscreen) {
      this._W = this._canvas.width  = window.innerWidth;
      this._H = this._canvas.height = window.innerHeight;
    } else {
      const rect = this._container.getBoundingClientRect();
      this._W = this._canvas.width  = rect.width  || window.innerWidth;
      this._H = this._canvas.height = rect.height || window.innerHeight;
    }
  }

  _bindResize() {
    this._resizeHandler = () => {
      this._resize();
      this._initGround();
      this._initParticles();
    };
    window.addEventListener('resize', this._resizeHandler);
  }

  _initGround() {
    this._groundSnow = new Float32Array(this._W).fill(0);
  }

  _addSnowToGround(x, amount) {
    const xi  = Math.round(x);
    const max = this._H * 0.35;
    for (let d = -3; d <= 3; d++) {
      const nx = xi + d;
      if (nx >= 0 && nx < this._W) {
        this._groundSnow[nx] += amount * (1 - Math.abs(d) * 0.2);
        if (this._groundSnow[nx] > max) this._groundSnow[nx] = max;
      }
    }
  }

  _initParticles() {
    this._particles = [];
    const count = this._config.count;

    for (let i = 0; i < count; i++) {
      this._particles.push(this._makeParticle(false));
    }
  }

  _makeParticle(fromTop = true) {
    const { _ctx: ctx, _config: cfg, _W: W, _H: H } = this;

    if (cfg.mode === 'rain') {
      return new RainDrop(ctx, cfg, W, H, fromTop);
    } else {
      return new Snowflake(
        ctx, cfg, W, H,
        this._groundSnow,
        (x, r) => this._addSnowToGround(x, r * 0.9),
        fromTop
      );
    }
  }

  _adjustCount() {
    while (this._particles.length < this._config.count) {
      this._particles.push(this._makeParticle(true));
    }
    while (this._particles.length > this._config.count) {
      this._particles.pop();
    }
  }

  _drawBackground() {
    const { _ctx: ctx, _config: cfg, _W: W, _H: H } = this;
    const cx = W / 2;

    if (cfg.mode === 'snow') {
      const fog = ctx.createRadialGradient(cx, H, 0, cx, H, H * 0.8);
      fog.addColorStop(0, 'rgba(60,90,140,0.07)');
      fog.addColorStop(1, 'rgba(10,20,40,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, W, H);
    } else {
      const fog = ctx.createRadialGradient(cx, H, 0, cx, H, H * 0.7);
      fog.addColorStop(0, 'rgba(40,80,140,0.06)');
      fog.addColorStop(1, 'rgba(40,80,140,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, W, H);
    }
  }

  _drawGround() {
    if (this._config.mode !== 'snow') return;

    const { _ctx: ctx, _groundSnow: gs, _W: W, _H: H } = this;
    const MAX_H = H * 0.35;

    const smooth = new Float32Array(W);
    for (let i = 1; i < W - 1; i++) {
      smooth[i] = (gs[i - 1] + gs[i] * 2 + gs[i + 1]) / 4;
    }
    smooth[0]     = smooth[1];
    smooth[W - 1] = smooth[W - 2];

    const grad = ctx.createLinearGradient(0, H - MAX_H, 0, H);
    grad.addColorStop(0,   'rgba(220,240,255,0.85)');
    grad.addColorStop(0.4, 'rgba(190,220,248,0.88)');
    grad.addColorStop(1,   'rgba(160,200,235,0.75)');

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < W; i++) ctx.lineTo(i, H - smooth[i]);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, H - smooth[0]);
    for (let i = 1; i < W; i++) ctx.lineTo(i, H - smooth[i]);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth   = 1.5;
    ctx.stroke();
  }

  _loop() {
    const tick = () => {
      const { _ctx: ctx, _config: cfg, _W: W, _H: H } = this;

      ctx.fillStyle = cfg.mode === 'snow'
        ? 'rgba(13,21,32,0.22)'
        : 'rgba(10,14,26,0.28)';
      ctx.fillRect(0, 0, W, H);

      this._drawBackground();

      for (const p of this._particles) {
        p.W = W;
        p.H = H;
        p.update();
        p.draw();
      }

      this._drawGround();
      this._rafId = requestAnimationFrame(tick);
    };

    this._rafId = requestAnimationFrame(tick);
  }
}

// ── Export (UMD-lite: works as <script> tag or ES module import) ──
if (typeof module !== 'undefined' && module.exports) {
  module.exports = WeatherFX;
} else if (typeof define === 'function' && define.amd) {
  define(() => WeatherFX);
} else {
  window.WeatherFX = WeatherFX;
}
