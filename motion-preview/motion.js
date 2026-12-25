/**
 * ============================================================================
 * ANTIGRAVITY // 4D VISUAL & MOTION ENGINE
 * Interactive Motion Preview & Asset Inspector
 *
 * Author: AG-0-04-1 [Interactive Motion & WebGL/Canvas Engineer]
 * Standards: Pure ES6+, Zero External Dependencies, High-DPI Canvas 2D/3D
 * ============================================================================
 */

'use strict';

/**
 * ----------------------------------------------------------------------------
 * 1. PARTICLE ENTITY
 * Represents an individual 3D-projected volumetric node in the cyber constellation
 * ----------------------------------------------------------------------------
 */
class Particle {
  constructor(width, height) {
    this.reset(width, height, true);
  }

  reset(width, height, randomizePosition = false) {
    // 3D coordinates: x, y in viewport space, z is depth factor (0.5 = far, 2.0 = near)
    this.z = 0.5 + Math.random() * 1.5;
    this.x = randomizePosition ? Math.random() * width : (Math.random() > 0.5 ? 0 : width);
    this.y = Math.random() * height;

    // Velocity components scaled by depth for parallax illusion
    const speed = (0.3 + Math.random() * 0.7) * (this.z * 0.6);
    const angle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    // Radius scaled by z-depth
    this.baseRadius = 1.2 + Math.random() * 1.8;
    this.radius = this.baseRadius * (this.z * 0.75);

    this.setPalette(Particle.palette);

    // Luminance pulse phase for organic breathing effect
    this.pulseAngle = Math.random() * Math.PI * 2;
    this.pulseSpeed = 0.02 + Math.random() * 0.04;
    this.baseAlpha = 0.35 + (this.z / 2.0) * 0.55;
    this.alpha = this.baseAlpha;
  }

  static palette = ['#00FF88', '#00E5FF', '#8B5CF6', '#10B981', '#FFFFFF'];

  setPalette(colors) {
    const sample = Math.random();
    const index = [0.45, 0.7, 0.85, 0.95, 1].findIndex(limit => sample < limit);
    this.color = colors[index];
  }

  update(width, height, mouse, repulsionRadius, speedMultiplier, enableRepulsion, step = 1) {
    // Update breathing pulse
    this.pulseAngle += this.pulseSpeed * step;
    const pulseFactor = 0.85 + Math.sin(this.pulseAngle) * 0.15;
    this.alpha = Math.min(1.0, this.baseAlpha * pulseFactor);

    // Mouse Repulsion Physics
    if (enableRepulsion && mouse.active) {
      const dx = this.x - mouse.x;
      const dy = this.y - mouse.y;
      const distSq = dx * dx + dy * dy;
      const repRadiusSq = repulsionRadius * repulsionRadius;

      if (distSq < repRadiusSq && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        // Force scales inversely with distance, amplified by foreground depth
        const force = ((1 - dist / repulsionRadius) * 4.2 * (this.z / 1.5));
        const normalX = dx / dist;
        const normalY = dy / dist;

        this.vx += normalX * force * 0.35 * step;
        this.vy += normalY * force * 0.35 * step;
      }
    }

    // Velocity dampening to avoid runaway acceleration
    this.vx *= 0.96 ** step;
    this.vy *= 0.96 ** step;

    // Minimum ambient drift kick
    const currentSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (currentSpeed < 0.2) {
      this.vx += (Math.random() - 0.5) * 0.1;
      this.vy += (Math.random() - 0.5) * 0.1;
    }

    // Update position
    this.x += this.vx * speedMultiplier * step;
    this.y += this.vy * speedMultiplier * step;

    // Boundary wrapping with margin
    const margin = 20;
    if (this.x < -margin) this.x = width + margin;
    else if (this.x > width + margin) this.x = -margin;
    if (this.y < -margin) this.y = height + margin;
    else if (this.y > height + margin) this.y = -margin;
  }

  draw(ctx, enableGlow) {
    ctx.save();
    ctx.globalAlpha = this.alpha;

    ctx.fillStyle = this.color;
    if (enableGlow && this.z > 1.2) {
      // A translucent halo avoids a separate Gaussian blur for every particle.
      ctx.globalAlpha = this.alpha * 0.13;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius * 2.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = this.alpha;
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * ----------------------------------------------------------------------------
 * 2. PARTICLE ENGINE
 * Manages 2D Canvas viewport, spatial constellation links, and physics loop
 * ----------------------------------------------------------------------------
 */
class ParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    // Core Simulation Parameters
    this.particleCount = window.innerWidth < 768 ? 50 : 110;
    this.linkDistance = 115;
    this.repulsionRadius = 120;
    this.speedMultiplier = 1.0;

    // Feature Toggles
    this.enableLinks = true;
    this.enableParticles = true;
    this.enableRepulsion = true;
    this.enableGlow = true;

    // Metrics State & Dynamic Shockwaves
    this.activeLinksCount = 0;
    this.particles = [];
    this.shockwaves = [];
    this.currentPalette = null;

    // Interactive Mouse Tracking
    this.mouse = {
      x: -1000,
      y: -1000,
      active: false
    };

    this.init();
  }

  init() {
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });

    // Track mouse on entire window
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      this.mouse.active = false;
      this.mouse.x = -1000;
      this.mouse.y = -1000;
    }, { passive: true });

    // Interactive Shockwave Emitter on Click
    window.addEventListener('click', (e) => {
      // Avoid triggering when clicking controls drawer
      if (!e.target.closest('button, input, a, aside, canvas, [role=dialog]')) {
        this.emitShockwave(e.clientX, e.clientY);
      }
    }, { passive: true });

    // Touch Event Handling for Mobile / Tablets
    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        this.mouse.x = e.touches[0].clientX;
        this.mouse.y = e.touches[0].clientY;
        this.mouse.active = true;
      }
    }, { passive: true });

    window.addEventListener('touchend', (e) => {
      this.mouse.active = false;
      this.mouse.x = -1000;
      this.mouse.y = -1000;
    }, { passive: true });

    this.populateParticles();
    document.getElementById('sliderParticleCount').value = this.particleCount;
    document.getElementById('valParticleCount').textContent = this.particleCount;
  }

  emitShockwave(x, y) {
    if (this.paused || (!this.enableParticles && !this.enableLinks)) return;
    if (this.shockwaves.length >= 12) this.shockwaves.shift();
    const color = this.currentPalette ? this.currentPalette[0] : '#00FF88';
    this.shockwaves.push({ x, y, radius: 0, maxRadius: 240, alpha: 0.88, color });
    if (window.cyberAudio) window.cyberAudio.playImpulse();
  }

  retheme(colors) {
    if (!colors || colors.length === 0) return;
    const defaults = Particle.palette;
    const padded = colors.length >= 5
      ? colors.slice(0, 5)
      : [...colors, ...defaults.slice(colors.length, 5)];
    this.currentPalette = padded;
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].setPalette(padded);
    }
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    // Scale drawing context for crisp retina rendering
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  populateParticles() {
    this.particles = [];
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push(new Particle(this.width, this.height));
    }
  }

  setParticleCount(count) {
    count = Math.max(20, Math.min(400, count));
    this.particleCount = count;
    if (this.particles.length < count) {
      const diff = count - this.particles.length;
      for (let i = 0; i < diff; i++) {
        this.particles.push(new Particle(this.width, this.height));
      }
    } else if (this.particles.length > count) {
      this.particles.length = count;
    }
  }

  updateAndRender(step = 1) {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    if (!this.enableParticles && !this.enableLinks) {
      this.activeLinksCount = 0;
      this.shockwaves.length = 0;
      return;
    }

    // 1. Update all particle positions
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].update(
        width,
        height,
        this.mouse,
        this.repulsionRadius,
        this.speedMultiplier,
        this.enableRepulsion,
        step
      );
    }

    // 2. Draw Proximity Connection Conduits using a spatial hash grid (avg O(N))
    this.activeLinksCount = 0;
    if (this.enableLinks && this.linkDistance > 0) {
      const cellSize = this.linkDistance;
      const maxDistSq = cellSize * cellSize;
      const count = this.particles.length;
      const grid = new Map();

      for (let i = 0; i < count; i++) {
        const p = this.particles[i];
        const cx = Math.floor(p.x / cellSize);
        const cy = Math.floor(p.y / cellSize);
        const key = `${cx},${cy}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(i);
      }

      const drawPair = (i, j) => {
        const p1 = this.particles[i];
        const p2 = this.particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= maxDistSq) return;

        this.activeLinksCount++;
        const dist = Math.sqrt(distSq);
        const proximityRatio = 1 - (dist / cellSize);
        const zAvg = (p1.z + p2.z) * 0.5;
        const lineAlpha = proximityRatio * 0.42 * (zAvg / 1.5);

        ctx.globalAlpha = Math.min(0.85, Math.max(0.04, lineAlpha));
        ctx.lineWidth = Math.max(0.5, 1.2 * (zAvg / 1.5) * proximityRatio);
        ctx.strokeStyle = p1.color;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      };

      const offsets = [[1, 0], [-1, 1], [0, 1], [1, 1]];
      ctx.save();
      for (const [key, bucket] of grid) {
        for (let a = 0; a < bucket.length; a++) {
          for (let b = a + 1; b < bucket.length; b++) {
            drawPair(bucket[a], bucket[b]);
          }
        }
        const comma = key.indexOf(',');
        const cx = Number(key.slice(0, comma));
        const cy = Number(key.slice(comma + 1));
        for (let o = 0; o < offsets.length; o++) {
          const neighbor = grid.get(`${cx + offsets[o][0]},${cy + offsets[o][1]}`);
          if (!neighbor) continue;
          for (let a = 0; a < bucket.length; a++) {
            for (let b = 0; b < neighbor.length; b++) {
              drawPair(bucket[a], neighbor[b]);
            }
          }
        }
      }
      ctx.restore();
    }

    // 3. Draw Particle Nodes
    if (this.enableParticles) {
      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].draw(ctx, this.enableGlow);
      }
    }

    // Remove expired rings in reverse order.
    if (this.shockwaves.length > 0) {
      for (let s = this.shockwaves.length - 1; s >= 0; s--) {
        const sw = this.shockwaves[s];
        sw.radius += 5.5 * step;
        sw.alpha *= 0.94 ** step;

        if (sw.radius >= sw.maxRadius || sw.alpha < 0.02) {
          this.shockwaves.splice(s, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color || '#00FF88';
        ctx.lineWidth = 2.0;
        ctx.shadowColor = sw.color || '#00FF88';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();

        // Push nearby particles with radial impulse
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          const dx = p.x - sw.x;
          const dy = p.y - sw.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dist - sw.radius) < 30 && dist > 0) {
            const impulse = (30 - Math.abs(dist - sw.radius)) * 0.15 * step;
            p.x += (dx / dist) * impulse;
            p.y += (dy / dist) * impulse;
          }
        }
      }
    }
  }
}

/**
 * ----------------------------------------------------------------------------
 * 3. PARALLAX CONTROLLER
 * 3D Stage perspective tilting with smooth linear interpolation (lerp)
 * ----------------------------------------------------------------------------
 */
class ParallaxController {
  constructor(cardWrapper, cardGlare) {
    this.cardWrapper = cardWrapper;
    this.cardGlare = cardGlare;

    // Transform State
    this.currentRotX = 0;
    this.currentRotY = 0;
    this.targetRotX = 0;
    this.targetRotY = 0;
    this.currentTranslateZ = 0;
    this.targetTranslateZ = 0;

    // Tuning Parameters
    this.sensitivity = 1.0;
    this.maxTilt = 8; // degrees
    this.lerpFactor = 0.08;
    this.zoom = 1.0;

    // Feature Toggles
    this.enableParallax = true;
    this.enableAutoOrbit = false;
    this.orbitTimer = 0;

    this.init();
  }

  init() {
    window.addEventListener('mousemove', (e) => {
      if (!this.enableParallax || this.enableAutoOrbit || this.paused) return;

      const halfW = window.innerWidth * 0.5;
      const halfH = window.innerHeight * 0.5;

      // Normalized coordinates from screen center: [-1, +1]
      const nx = (e.clientX - halfW) / halfW;
      const ny = (e.clientY - halfH) / halfH;

      this.targetRotY = nx * this.maxTilt * this.sensitivity;
      this.targetRotX = -ny * this.maxTilt * this.sensitivity;
      this.targetTranslateZ = 18; // Lift forward toward camera
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      if (!this.enableAutoOrbit) {
        this.targetRotX = 0;
        this.targetRotY = 0;
        this.targetTranslateZ = 0;
      }
    }, { passive: true });

    // Gyroscope / DeviceOrientation on Mobile devices if supported
    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', (e) => {
        if (!this.enableParallax || this.enableAutoOrbit || this.paused) return;
        if (e.gamma !== null && e.beta !== null) {
          // Gamma is left/right [-90, 90], Beta is front/back [-180, 180]
          const clampedGamma = Math.max(-30, Math.min(30, e.gamma));
          const clampedBeta = Math.max(10, Math.min(70, e.beta)) - 40; // centered at 40deg viewing angle

          this.targetRotY = (clampedGamma / 30) * this.maxTilt * this.sensitivity;
          this.targetRotX = -(clampedBeta / 30) * this.maxTilt * this.sensitivity;
        }
      }, { passive: true });
    }
  }

  update(step = 1) {
    // Cinematic Idle Orbit Mode
    if (this.enableAutoOrbit) {
      this.orbitTimer += step / 60;
      this.targetRotY = Math.sin(this.orbitTimer) * (this.maxTilt * 0.75) * this.sensitivity;
      this.targetRotX = Math.cos(this.orbitTimer * 0.7) * (this.maxTilt * 0.5) * this.sensitivity;
      this.targetTranslateZ = 12;
    } else if (!this.enableParallax) {
      this.targetRotX = 0;
      this.targetRotY = 0;
      this.targetTranslateZ = 0;
    }

    const blend = 1 - (1 - this.lerpFactor) ** step;
    if (this.currentRotX === this.targetRotX && this.currentRotY === this.targetRotY &&
        this.currentTranslateZ === this.targetTranslateZ && this.lastZoom === this.zoom) {
      return { rotX: this.currentRotX, rotY: this.currentRotY };
    }
    this.lastZoom = this.zoom;
    this.currentRotX += (this.targetRotX - this.currentRotX) * blend;
    this.currentRotY += (this.targetRotY - this.currentRotY) * blend;
    this.currentTranslateZ += (this.targetTranslateZ - this.currentTranslateZ) * blend;

    if (Math.abs(this.targetRotX - this.currentRotX) < 0.005) this.currentRotX = this.targetRotX;
    if (Math.abs(this.targetRotY - this.currentRotY) < 0.005) this.currentRotY = this.targetRotY;
    if (Math.abs(this.targetTranslateZ - this.currentTranslateZ) < 0.05) this.currentTranslateZ = this.targetTranslateZ;

    if (this.cardWrapper) {
      const rx = this.currentRotX.toFixed(2);
      const ry = this.currentRotY.toFixed(2);
      const tz = this.currentTranslateZ.toFixed(1);

      this.cardWrapper.style.transform =
        `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(${tz}px) scale(${this.zoom.toFixed(2)})`;
    }

    // Update Specular Glare position
    if (this.cardGlare) {
      const glareX = 50 + (this.currentRotY / this.maxTilt) * 45;
      const glareY = 50 - (this.currentRotX / this.maxTilt) * 45;
      this.cardGlare.style.background =
        `radial-gradient(circle at ${glareX.toFixed(1)}% ${glareY.toFixed(1)}%, rgba(255, 255, 255, 0.16) 0%, transparent 65%)`;
    }

    return {
      rotX: this.currentRotX,
      rotY: this.currentRotY
    };
  }
}

/**
 * ----------------------------------------------------------------------------
 * 4. ASSET INSPECTOR
 * Manages switching between 6 profile assets and 4 format tiers
 * ----------------------------------------------------------------------------
 */
class AssetInspector {
  constructor() {
    this.assets = {
      hero: this.asset('hero', 1, 'Ravi Ranjan Singh', 'Software engineering, AI and cloud', 380),
      expertise: this.asset('expertise', 2, 'Engineering', 'What I build', 540),
      architecture: this.asset('architecture', 3, 'Architecture', 'Offline sync in ShiVi-D', 480),
      projects: this.asset('projects', 4, 'Projects', 'Selected work', 580),
      footer: this.asset('footer', 5, 'Signature', "It's all about to create.", 220),
      storyline: this.asset('storyline', 6, 'Field notes', 'Where I learned', 520)
    };

    this.formatLabels = {
      'svg': 'STANDALONE SVG',
      'motion-svg': 'MOTION SVG',
      'gif': 'ANIMATED GIF',
      'png': 'STATIC PNG'
    };

    this.currentAssetKey = 'hero';
    this.currentFormatKey = 'motion-svg';
    this.paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.dom = {
      img: document.getElementById('activeAssetImage'),
      fallback: document.getElementById('cardFallback'),
      fallbackTitle: document.getElementById('fallbackTitle'),
      fallbackMeta: document.getElementById('fallbackMeta'),
      fallbackPath: document.getElementById('fallbackPath'),
      headerId: document.getElementById('cardHeaderId'),
      headerTitle: document.getElementById('cardHeaderTitle'),
      headerDimensions: document.getElementById('cardHeaderDimensions'),
      headerFormat: document.getElementById('cardHeaderFormat'),
      footerPath: document.getElementById('cardFooterPath'),
      stageTarget: document.getElementById('stageCurrentTarget'),
      telemetryTarget: document.getElementById('telemetryTarget'),
      assetTabs: document.getElementById('assetTabs'),
      formatPills: document.getElementById('formatPills')
    };

    this.init();
  }

  asset(key, number, name, title, height) {
    return {
      name, title, id: `0${number} / ${name}`, dimensions: `1200 × ${height}`,
      paths: {
        svg: `assets/${key}.svg`,
        'motion-svg': `assets/motion/${key}-motion.svg`,
        gif: `assets/animated/${key}-motion.gif`,
        png: `assets/static/${key}.png`
      }
    };
  }

  init() {
    this.dom.assetTabs.addEventListener('keydown', event => {
      const keys = Object.keys(this.assets);
      const index = keys.indexOf(this.currentAssetKey);
      const destination = {
        ArrowLeft: (index + keys.length - 1) % keys.length,
        ArrowRight: (index + 1) % keys.length, Home: 0, End: keys.length - 1
      }[event.key];
      if (destination === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      this.setAsset(keys[destination]);
      this.dom.assetTabs.querySelector('.active').focus();
    });
    // Bind Tab Click Handlers
    if (this.dom.assetTabs) {
      this.dom.assetTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('.tab-btn');
        if (!btn) return;
        const assetKey = btn.dataset.asset;
        if (assetKey && this.assets[assetKey]) {
          this.setAsset(assetKey);
        }
      });
    }

    // Bind Format Pill Click Handlers
    if (this.dom.formatPills) {
      this.dom.formatPills.addEventListener('click', (e) => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        const formatKey = btn.dataset.format;
        if (formatKey && this.formatLabels[formatKey]) {
          this.setFormat(formatKey);
        }
      });
    }

    const { img, fallback, fallbackTitle, fallbackMeta } = this.dom;
    img.addEventListener('load', () => {
      img.style.display = 'block';
      fallback.style.display = 'none';
      fallback.classList.remove('is-error');
    });
    img.addEventListener('error', () => {
      // Try the repository copy once if the standalone preview is incomplete.
      const path = img.getAttribute('src') || '';
      if (path.startsWith('assets/')) {
        img.src = '../' + path;
        return;
      }
      img.style.display = 'none';
      fallback.style.display = 'flex';
      fallback.classList.add('is-error');
      fallbackTitle.textContent = 'Image unavailable';
      fallbackMeta.textContent = `Could not load ${path}. Select another format.`;
    });
    this.setAsset(this.currentAssetKey);
  }

  setAsset(assetKey) {
    if (!this.assets[assetKey]) return;
    this.currentAssetKey = assetKey;
    this.onSelect?.();

    // Update active tab styling
    const tabs = this.dom.assetTabs.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      const isActive = tab.dataset.asset === assetKey;
      tab.tabIndex = isActive ? 0 : -1;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    this.syncUI();
  }

  setFormat(formatKey) {
    if (!this.formatLabels[formatKey]) return;
    this.currentFormatKey = formatKey;
    this.onSelect?.();
    this.syncUI();
  }

  syncUI() {
    const asset = this.assets[this.currentAssetKey];
    const isAnimated = key => key === 'gif' || key === 'motion-svg';
    const format = this.paused && isAnimated(this.currentFormatKey) ? 'svg' : this.currentFormatKey;
    const formatLabel = this.formatLabels[format];
    const cleanPath = asset.paths[format];
    for (const pill of this.dom.formatPills.querySelectorAll('.pill-btn')) {
      const active = pill.dataset.format === format;
      pill.disabled = this.paused && isAnimated(pill.dataset.format);
      pill.classList.toggle('active', active);
      pill.setAttribute('aria-pressed', String(active));
    }

    // Header & Meta updates
    if (this.dom.headerId) this.dom.headerId.textContent = asset.id;
    if (this.dom.headerTitle) this.dom.headerTitle.textContent = asset.title;
    if (this.dom.headerDimensions) this.dom.headerDimensions.textContent = asset.dimensions;
    if (this.dom.headerFormat) this.dom.headerFormat.textContent = formatLabel;
    if (this.dom.footerPath) this.dom.footerPath.textContent = cleanPath;
    if (this.dom.stageTarget) this.dom.stageTarget.textContent = `${asset.name.toUpperCase()} (${asset.dimensions})`;
    if (this.dom.telemetryTarget) this.dom.telemetryTarget.textContent = `${asset.name.toUpperCase()} (${format.toUpperCase()})`;

    this.dom.img.alt = `${asset.name} — ${asset.title}`;
    this.dom.fallback.classList.remove('is-error');
    const panel = document.getElementById('cardWrapper');
    if (panel) panel.setAttribute('aria-labelledby', `assetTab-${this.currentAssetKey}`);
    this.dom.img.src = cleanPath;
  }
}

/**
 * ----------------------------------------------------------------------------
 * 5. HUD TELEMETRY MONITOR
 * Real-time performance diagnostics (FPS, Delta, Nodes, Tilt, Cursor, DPR)
 * ----------------------------------------------------------------------------
 */
class HUDTelemetry {
  constructor() {
    this.fpsEl = document.getElementById('telemetryFps');
    this.nodesEl = document.getElementById('telemetryParticles');
    this.linksEl = document.getElementById('telemetryLinks');
    this.deltaEl = document.getElementById('telemetryDelta');
    this.cursorEl = document.getElementById('telemetryCursor');
    this.tiltEl = document.getElementById('telemetryTilt');
    this.viewportEl = document.getElementById('telemetryViewport');
    this.clockEl = document.getElementById('telemetryClock');
    this.uptimeEl = document.getElementById('telemetryUptime');

    this.lastFrameTime = performance.now();
    this.sessionStart = performance.now();
    this.frameDeltas = [];
    this.maxSamples = 30;
    this.lastTelemetryUpdate = 0;

    // Mouse coordinates
    this.mouseX = 0;
    this.mouseY = 0;

    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    }, { passive: true });

    this.updateViewportReadout();
    window.addEventListener('resize', () => this.updateViewportReadout(), { passive: true });
  }

  updateViewportReadout() {
    if (this.viewportEl) {
      const dpr = (window.devicePixelRatio || 1).toFixed(1);
      this.viewportEl.textContent = `${window.innerWidth}×${window.innerHeight} @ ${dpr}x`;
    }
  }

  tick(currentTime, particleCount, linkCount, rotation) {
    const delta = currentTime - this.lastFrameTime;
    this.lastFrameTime = currentTime;

    // Rolling frame delta sample buffer
    this.frameDeltas.push(delta);
    if (this.frameDeltas.length > this.maxSamples) {
      this.frameDeltas.shift();
    }

    // Refresh UI readouts at ~10Hz for smooth readability without DOM thrashing
    if (currentTime - this.lastTelemetryUpdate > 95) {
      this.lastTelemetryUpdate = currentTime;

      const avgDelta = this.frameDeltas.reduce((a, b) => a + b, 0) / this.frameDeltas.length;
      const fps = Math.round(1000 / (avgDelta || 16.67));

      if (this.fpsEl) this.fpsEl.textContent = Math.min(120, fps);
      if (this.nodesEl) this.nodesEl.textContent = particleCount;
      if (this.linksEl) this.linksEl.textContent = linkCount;
      if (this.deltaEl) this.deltaEl.textContent = `${avgDelta.toFixed(1)}ms`;

      if (this.clockEl) {
        const now = new Date();
        this.clockEl.textContent = now.toTimeString().split(' ')[0];
      }
      if (this.uptimeEl) {
        const sec = Math.floor((currentTime - this.sessionStart) / 1000);
        this.uptimeEl.textContent = `${sec}s`;
      }

      if (this.cursorEl) {
        this.cursorEl.textContent = `X: ${this.mouseX}, Y: ${this.mouseY}`;
      }

      if (this.tiltEl && rotation) {
        const signX = rotation.rotX >= 0 ? '+' : '';
        const signY = rotation.rotY >= 0 ? '+' : '';
        this.tiltEl.textContent = `θx: ${signX}${rotation.rotX.toFixed(1)}°, θy: ${signY}${rotation.rotY.toFixed(1)}°`;
      }
    }
  }

  static showToast(message) {
    const toast = document.getElementById('cyberToast');
    const toastMessage = document.getElementById('toastMessage');
    if (!toast) return;
    if (toastMessage) toastMessage.textContent = message;
    toast.classList.add('show');
    clearTimeout(HUDTelemetry._toastTimer);
    HUDTelemetry._toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }
}

/**
 * ----------------------------------------------------------------------------
 * 6. CONTROLS & PALETTE MANAGER
 * Binds sliders, toggles, design token clipboard actions, and quick presets
 * ----------------------------------------------------------------------------
 */
class ControlsManager {
  constructor(engine, parallax) {
    this.engine = engine;
    this.parallax = parallax;

    this.drawer = document.getElementById('controlsDrawer');
    this.btnToggleDrawer = document.getElementById('btnToggleDrawer');
    this.btnCloseDrawer = document.getElementById('btnCloseDrawer');
    this.toast = document.getElementById('cyberToast');
    this.toastMessage = document.getElementById('toastMessage');

    this.init();
  }

  init() {
    // Drawer open / close triggers
    if (this.btnToggleDrawer && this.drawer) {
      this.btnToggleDrawer.addEventListener('click', () => this.toggleDrawer());
    }

    if (this.btnCloseDrawer && this.drawer) {
      this.btnCloseDrawer.addEventListener('click', () => this.closeDrawer());
    }

    // 1. Particle Sliders
    this.bindSlider('sliderParticleCount', 'valParticleCount', '', (val) => {
      this.engine.setParticleCount(parseInt(val, 10));
    });

    this.bindSlider('sliderLinkDistance', 'valLinkDistance', 'px', (val) => {
      this.engine.linkDistance = parseInt(val, 10);
    });

    this.bindSlider('sliderRepulsion', 'valRepulsion', 'px', (val) => {
      this.engine.repulsionRadius = parseInt(val, 10);
    });

    this.bindSlider('sliderSpeed', 'valSpeed', 'x', (val) => {
      this.engine.speedMultiplier = parseFloat(val);
    });

    // 2. Camera Zoom & Parallax Sensitivity Sliders
    this.bindSlider('sliderCameraZoom', 'valCameraZoom', 'x', (val) => {
      this.parallax.zoom = parseFloat(val);
    });

    this.bindSlider('sliderParallax', 'valParallax', 'x', (val) => {
      this.parallax.sensitivity = parseFloat(val);
    });

    // 3. Feature Checkbox Toggles
    this.bindCheckbox('chkEnableLinks', (checked) => {
      this.engine.enableLinks = checked;
    });

    this.bindCheckbox('chkEnableParticles', (checked) => {
      this.engine.enableParticles = checked;
    });

    this.bindCheckbox('chkEnableParallax', (checked) => {
      this.parallax.enableParallax = checked;
    });

    this.bindCheckbox('chkEnableRepulsion', (checked) => {
      this.engine.enableRepulsion = checked;
    });

    this.bindCheckbox('chkEnableAutoOrbit', (checked) => {
      this.parallax.enableAutoOrbit = checked;
    });

    this.bindCheckbox('chkEnableGlow', (checked) => {
      this.engine.enableGlow = checked;
    });

    this.bindCheckbox('chkReducedMotion', (checked) => {
      this.setReducedMotion(checked);
    });

    // 4. Design Token Palette Swatches (Click to copy)
    const paletteGrid = document.getElementById('paletteGrid');
    if (paletteGrid) {
      paletteGrid.addEventListener('click', (e) => {
        const swatch = e.target.closest('.token-swatch');
        if (!swatch) return;
        const hex = swatch.dataset.token;
        const name = swatch.dataset.name;
        if (hex) {
          this.copyToClipboard(hex, `Copied ${name} (${hex}) to clipboard`);
        }
      });
    }

    // 5. Preset Configurations
    const presetsContainer = document.querySelector('.presets-row');
    if (presetsContainer) {
      presetsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-preset');
        if (!btn) return;
        this.applyPreset(btn.dataset.preset);
      });
    }

    // 6. Reset to Defaults
    const btnReset = document.getElementById('btnResetDefaults');
    if (btnReset) {
      btnReset.addEventListener('click', () => this.applyPreset('balanced'));
    }
  }

  toggleDrawer() {
    if (!this.drawer) return;
    if (this.drawer.classList.contains('open')) this.closeDrawer();
    else this.openDrawer();
  }

  openDrawer() {
    if (!this.drawer) return;
    this.previousFocus = document.activeElement;
    this.drawer.classList.add('open');
    this.btnToggleDrawer?.setAttribute('aria-expanded', 'true');
    this.btnCloseDrawer?.focus({ preventScroll: true });
  }

  closeDrawer() {
    if (!this.drawer || !this.drawer.classList.contains('open')) return;
    this.drawer.classList.remove('open');
    this.btnToggleDrawer?.setAttribute('aria-expanded', 'false');
    this.previousFocus?.focus({ preventScroll: true });
  }

  bindSlider(sliderId, labelId, suffix, callback) {
    const slider = document.getElementById(sliderId);
    const label = document.getElementById(labelId);
    if (!slider) return;

    slider.addEventListener('input', (e) => {
      const val = e.target.value;
      if (label) label.textContent = `${val}${suffix}`;
      callback(val);
    });
  }

  bindCheckbox(checkboxId, callback) {
    const checkbox = document.getElementById(checkboxId);
    if (!checkbox) return;

    checkbox.addEventListener('change', (e) => {
      callback(e.target.checked);
    });
  }

  applyPreset(presetName) {
    const presets = {
      balanced: {
        count: window.innerWidth < 768 ? 50 : 110,
        link: 115,
        repulsion: 120,
        speed: 1.0,
        parallax: 1.0,
        links: true,
        particles: true,
        repulsionEnabled: true,
        autoOrbit: false,
        glow: true
      },
      neural: {
        count: 240,
        link: 140,
        repulsion: 160,
        speed: 0.8,
        parallax: 1.2,
        links: true,
        particles: true,
        repulsionEnabled: true,
        autoOrbit: false,
        glow: true
      },
      nebula: {
        count: 90,
        link: 160,
        repulsion: 90,
        speed: 0.4,
        parallax: 1.5,
        links: true,
        particles: true,
        repulsionEnabled: true,
        autoOrbit: true,
        glow: true
      },
      performance: {
        count: 70,
        link: 85,
        repulsion: 80,
        speed: 1.0,
        parallax: 0.8,
        links: true,
        particles: true,
        repulsionEnabled: true,
        autoOrbit: false,
        glow: false
      }
    };

    const cfg = presets[presetName] || presets.balanced;

    // Apply values to Engine and Parallax
    this.engine.setParticleCount(cfg.count);
    this.engine.linkDistance = cfg.link;
    this.engine.repulsionRadius = cfg.repulsion;
    this.engine.speedMultiplier = cfg.speed;
    this.engine.enableLinks = cfg.links;
    this.engine.enableParticles = cfg.particles;
    this.engine.enableRepulsion = cfg.repulsionEnabled;
    this.engine.enableGlow = cfg.glow;

    this.parallax.sensitivity = cfg.parallax;
    this.parallax.enableAutoOrbit = cfg.autoOrbit;

    // Sync input sliders & labels
    this.updateInput('sliderParticleCount', 'valParticleCount', cfg.count, '');
    this.updateInput('sliderLinkDistance', 'valLinkDistance', cfg.link, 'px');
    this.updateInput('sliderRepulsion', 'valRepulsion', cfg.repulsion, 'px');
    this.updateInput('sliderSpeed', 'valSpeed', cfg.speed.toFixed(1), 'x');
    this.updateInput('sliderParallax', 'valParallax', cfg.parallax.toFixed(1), 'x');

    this.updateCheck('chkEnableLinks', cfg.links);
    this.updateCheck('chkEnableParticles', cfg.particles);
    this.updateCheck('chkEnableRepulsion', cfg.repulsionEnabled);
    this.updateCheck('chkEnableAutoOrbit', cfg.autoOrbit);
    this.updateCheck('chkEnableGlow', cfg.glow);

    this.showToast(`Applied preset: ${presetName.toUpperCase()}`);
  }

  updateInput(sliderId, labelId, value, suffix) {
    const slider = document.getElementById(sliderId);
    const label = document.getElementById(labelId);
    if (slider) slider.value = value;
    if (label) label.textContent = `${value}${suffix}`;
  }

  updateCheck(checkId, checked) {
    const el = document.getElementById(checkId);
    if (el) el.checked = checked;
  }

  copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast(successMsg);
      }).catch(() => {
        this.fallbackCopy(text, successMsg);
      });
    } else {
      this.fallbackCopy(text, successMsg);
    }
  }

  fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      this.showToast(successMsg);
    } catch (err) {
      this.showToast(`Selected ${text}`);
    }
    document.body.removeChild(ta);
  }

  setReducedMotion(enabled) {
    this.updateCheck('chkReducedMotion', enabled);
    this.onMotionChange(enabled);
  }

  showToast(message) {
    HUDTelemetry.showToast(message);
  }
}

/**
 * ----------------------------------------------------------------------------
 * 7. PROCEDURAL CYBERNETIC SYNTHESIZER
 * Zero-dependency Web Audio API procedural audio generator
 * ----------------------------------------------------------------------------
 */
class CyberAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  init() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) this.ctx = new AudioContextClass();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.init();
      this.startDrone();
    } else {
      this.stopDrone();
    }
    return this.enabled;
  }

  startDrone() {
    if (!this.enabled || !this.ctx) return;
    if (this._droneOsc) return;
    try {
      this._droneOsc = this.ctx.createOscillator();
      this._droneGain = this.ctx.createGain();
      this._droneFilter = this.ctx.createBiquadFilter();

      this._droneOsc.type = 'sawtooth';
      this._droneOsc.frequency.setValueAtTime(55, this.ctx.currentTime);

      this._droneFilter.type = 'lowpass';
      this._droneFilter.frequency.setValueAtTime(140, this.ctx.currentTime);
      this._droneFilter.Q.setValueAtTime(3, this.ctx.currentTime);

      this._droneGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this._droneGain.gain.exponentialRampToValueAtTime(0.012, this.ctx.currentTime + 1.5);

      this._droneOsc.connect(this._droneFilter);
      this._droneFilter.connect(this._droneGain);
      this._droneGain.connect(this.ctx.destination);
      this._droneOsc.start();
    } catch (e) {}
  }

  stopDrone() {
    if (this._droneGain && this.ctx) {
      try {
        this._droneGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.8);
        setTimeout(() => {
          if (this._droneOsc) {
            try {
              this._droneOsc.stop();
              this._droneOsc.disconnect();
            } catch (err) {}
            this._droneOsc = null;
          }
        }, 850);
      } catch (e) {
        this._droneOsc = null;
      }
    }
  }

  playArchLayerChord(layerIndex) {
    if (!this.enabled || !this.ctx) return;
    const chords = [
      [261.63, 329.63, 392.00],
      [293.66, 369.99, 440.00],
      [329.63, 415.30, 493.88],
      [349.23, 440.00, 523.25],
      [392.00, 493.88, 587.33],
      [440.00, 554.37, 659.25]
    ];
    const freqs = chords[layerIndex % chords.length] || chords[0];
    freqs.forEach((f, i) => {
      setTimeout(() => this.playTone(f, 'sine', 0.22, 0.035), i * 40);
    });
  }

  playTone(freq = 440, type = 'sine', duration = 0.12, gainVal = 0.04) {
    if (!this.enabled || !this.ctx) return;
    try {
      this.triggerSpectrum(Math.round(duration * 1000) + 60);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      // AudioContext policy suppression safe-catch
    }
  }

  triggerSpectrum(duration = 200) {
    const el = document.getElementById('audioSpectrum');
    if (!el) return;
    el.classList.add('playing');
    if (this._spectrumTimer) clearTimeout(this._spectrumTimer);
    this._spectrumTimer = setTimeout(() => {
      el.classList.remove('playing');
    }, duration);
  }

  playImpulse() {
    this.playTone(660, 'sine', 0.18, 0.05);
    setTimeout(() => this.playTone(880, 'sine', 0.12, 0.03), 40);
  }

  playShockwave() {
    if (!this.enabled || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(750, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(65, this.ctx.currentTime + 0.28);
      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.30);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.30);
    } catch (e) {}
  }

  playKeyClick() {
    if (!this.enabled || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200 + Math.random() * 400, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.015, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.025);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.025);
    } catch (e) {}
  }

  playChime() {
    const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5
    freqs.forEach((f, i) => {
      setTimeout(() => this.playTone(f, 'sine', 0.16, 0.035), i * 55);
    });
  }

  playStoryActChord(actIndex) {
    if (!this.enabled || !this.ctx) return;
    const chords = [
      [220, 440, 554.37],     // Act 1: A major military clarion
      [293.66, 440, 587.33],   // Act 2: D carrier frequency
      [329.63, 493.88, 659.25],// Act 3: E hackathon crucible
      [349.23, 523.25, 698.46],// Act 4: F neural swarm
      [392, 587.33, 783.99]    // Act 5: G sovereign horizons
    ];
    const freqs = chords[actIndex % chords.length] || chords[0];
    freqs.forEach((f, i) => {
      setTimeout(() => this.playTone(f, 'sine', 0.20, 0.035), i * 45);
    });
  }

  playExecute() {
    this.playTone(587.33, 'triangle', 0.10, 0.04);
    setTimeout(() => this.playTone(880, 'sine', 0.15, 0.04), 45);
  }

  playAlert() {
    this.playTone(320, 'sawtooth', 0.12, 0.04);
    setTimeout(() => this.playTone(240, 'sawtooth', 0.15, 0.04), 80);
  }
}

/**
 * ----------------------------------------------------------------------------
 * 8. DYNAMIC CYBER THEME MANAGER
 * Switches live CSS tokens, particle distribution palettes, and UI accents
 * ----------------------------------------------------------------------------
 */
class CyberThemeManager {
  static THEMES = {
    matrix: {
      key: 'matrix',
      name: 'MATRIX CYBER',
      primary: '#00FF88',
      secondary: '#00E5FF',
      accent: '#8B5CF6',
      colors: ['#00FF88', '#00E5FF', '#8B5CF6', '#10B981', '#FFFFFF']
    },
    synthwave: {
      key: 'synthwave',
      name: 'SYNTHWAVE SUNSET',
      primary: '#FF007F',
      secondary: '#00F0FF',
      accent: '#FFE600',
      colors: ['#FF007F', '#00F0FF', '#FFE600', '#FF52B0', '#FFFFFF']
    },
    cyberpunk: {
      key: 'cyberpunk',
      name: 'CYBERPUNK GOLD',
      primary: '#FFE600',
      secondary: '#00E5FF',
      accent: '#FF2A55',
      colors: ['#FFE600', '#00E5FF', '#FF2A55', '#FACC15', '#FFFFFF']
    },
    abyssal: {
      key: 'abyssal',
      name: 'DEEP ABYSSAL',
      primary: '#00FFA3',
      secondary: '#38BDF8',
      accent: '#6366F1',
      colors: ['#00FFA3', '#38BDF8', '#6366F1', '#6EE7B7', '#FFFFFF']
    }
  };

  constructor(engine, audio) {
    this.engine = engine;
    this.audio = audio;
    this.themeKeys = Object.keys(CyberThemeManager.THEMES);
    this.currentIndex = 0;
    this.lblTheme = document.getElementById('lblThemeName');
    this.btnToggle = document.getElementById('btnToggleTheme');

    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => this.cycle());
    }
  }

  getCurrentTheme() {
    return CyberThemeManager.THEMES[this.themeKeys[this.currentIndex]];
  }

  cycle() {
    this.currentIndex = (this.currentIndex + 1) % this.themeKeys.length;
    this.apply(this.themeKeys[this.currentIndex]);
  }

  apply(key) {
    const theme = CyberThemeManager.THEMES[key];
    if (!theme) return;
    this.currentIndex = this.themeKeys.indexOf(key);

    if (key === 'matrix') {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = key;
    }

    if (this.lblTheme) {
      this.lblTheme.textContent = theme.name.split(' ')[0];
    }

    if (this.engine) {
      this.engine.retheme(theme.colors);
    }

    if (this.audio) {
      this.audio.playChime();
    }

    HUDTelemetry.showToast(`Theme switched: ${theme.name}`);
  }
}

/**
 * ----------------------------------------------------------------------------
 * 8.5 INTERACTIVE CYBERNETIC MISSION STORYLINE THEATER
 * 5-Act Narrative Odyssey: Military Discipline -> Carrier Telephony ->
 * National Crucible -> Multi-Agent Swarms -> Sovereign Horizons
 * ----------------------------------------------------------------------------
 */
class StorylineTheaterManager {
  constructor(engine, audio, inspector) {
    this.engine = engine;
    this.audio = audio;
    this.inspector = inspector;
    this.modal = document.getElementById('storylineModal');
    this.btnToggle = document.getElementById('btnToggleStoryline');
    this.btnClose = document.getElementById('btnCloseStoryline');
    this.btnPrev = document.getElementById('btnStoryPrev');
    this.btnPlay = document.getElementById('btnStoryPlay');
    this.btnNext = document.getElementById('btnStoryNext');
    this.progressFill = document.getElementById('storylineProgressFill');
    this.progressBar = document.getElementById('storylineProgressBar');
    this.actBadge = document.getElementById('storylineActBadge');
    this.actIndexLabel = document.getElementById('storylineActIndex');
    this.actCountLabel = document.getElementById('storylineActCount');
    this.actTitle = document.getElementById('storylineActTitle');
    this.actSubtitle = document.getElementById('storylineActSubtitle');
    this.actText = document.getElementById('storylineActText');
    this.actMetrics = document.getElementById('storylineActMetrics');
    this.theaterCard = document.getElementById('storylineTheaterCard');

    this.actTabs = [
      document.getElementById('actTab1'),
      document.getElementById('actTab2'),
      document.getElementById('actTab3'),
      document.getElementById('actTab4'),
      document.getElementById('actTab5')
    ];

    this.isOpen = false;
    this.currentAct = 0;
    this.isPlaying = false;
    this.playTimer = null;
    this.typewriterTimer = null;

    this.acts = [
      {
        badge: '01 / NCC', title: 'Leading cadets in Ranchi',
        subtitle: '19 Jharkhand Battalion NCC', color: '#00FF88',
        narrative: 'As an Under Officer, I help new cadets learn the drill. Breaking a sequence into small, repeatable steps is useful when I introduce someone to a codebase, too.',
        metrics: ['Under Officer', 'Best Cadet 2019', 'Taekwondo black belt']
      },
      {
        badge: '02 / NETWORKS', title: 'Following the fibre',
        subtitle: 'BSNL fibre exchange visit', color: '#00D9FF',
        narrative: 'At the exchange I followed a fibre connection from the optical line terminal through the distribution network. A web request depends on a lot of physical equipment before it reaches an API.',
        metrics: ['GPON', 'Fibre to the home', 'Routing']
      },
      {
        badge: '03 / TEAMWORK', title: 'Building together at NIT Delhi',
        subtitle: 'Build with Bharat 2.0', color: '#FFB84D',
        narrative: 'I led Team SHIVI@808 in the national semi-finals. Under time pressure the hardest decision was which part of our idea we could demonstrate clearly.',
        metrics: ['Team lead', 'National semi-finalist']
      },
      {
        badge: '04 / AI TOOLS', title: 'Working with sales data',
        subtitle: 'PravRaha', color: '#B9A3FF',
        narrative: 'My internship combined React, API integration and data cleaning. The ShiVi-AI repository shows how a sales team can spot stalled deals using sample data.',
        metrics: ['React', 'Python', 'Revenue operations']
      },
      {
        badge: '05 / OFFLINE', title: 'Designing for an unreliable connection',
        subtitle: 'BhashaSetu AI and ShiVi-D', color: '#00DFA5',
        narrative: 'A teacher needs lesson materials even when a connection drops. A field team needs to record an incident and send it later. One application downloads language packs in advance, the other queues outbound reports.',
        metrics: ['Language packs', 'Local storage', 'Sync retries']
      }
    ];

    this.init();
  }

  init() {
    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => this.toggle());
    }
    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }
    if (this.btnPrev) {
      this.btnPrev.addEventListener('click', () => this.prev());
    }
    if (this.btnNext) {
      this.btnNext.addEventListener('click', () => this.next());
    }
    if (this.btnPlay) {
      this.btnPlay.addEventListener('click', () => this.toggleAutoPlay());
    }

    this.actTabs.forEach((tab, idx) => {
      if (tab) {
        tab.addEventListener('click', () => this.goToAct(idx));
        tab.addEventListener('keydown', (event) => {
          const dest = { ArrowLeft: (idx + this.acts.length - 1) % this.acts.length, ArrowRight: (idx + 1) % this.acts.length, Home: 0, End: this.acts.length - 1 }[event.key];
          if (dest === undefined) return;
          event.preventDefault();
          event.stopPropagation();
          this.goToAct(dest);
          this.actTabs[dest]?.focus();
        });
      }
    });

    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.close();
      });
    }

    this.renderAct(0, false);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (!this.modal) return;
    this.modal.classList.add('open');
    this.previousFocus = document.activeElement;
    this.modal.setAttribute('aria-hidden', 'false');
    this.btnClose.focus({ preventScroll: true });
    this.isOpen = true;
    if (this.btnToggle) {
      this.btnToggle.classList.add('active');
      this.btnToggle.setAttribute('aria-expanded', 'true');
    }
    if (this.audio) this.audio.playChime();
    this.renderAct(this.currentAct, true);
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.remove('open');
    this.previousFocus?.focus({ preventScroll: true });
    this.modal.setAttribute('aria-hidden', 'true');
    this.isOpen = false;
    if (this.btnToggle) {
      this.btnToggle.classList.remove('active');
      this.btnToggle.setAttribute('aria-expanded', 'false');
    }
    this.stopAutoPlay();
    clearInterval(this.typewriterTimer);
    this.typewriterTimer = null;
  }

  next() {
    const nextIdx = (this.currentAct + 1) % this.acts.length;
    this.goToAct(nextIdx);
  }

  prev() {
    const prevIdx = (this.currentAct - 1 + this.acts.length) % this.acts.length;
    this.goToAct(prevIdx);
  }

  goToAct(index) {
    if (index < 0 || index >= this.acts.length) return;
    this.currentAct = index;
    this.renderAct(index, true);
  }

  toggleAutoPlay() {
    if (this.isPlaying) {
      this.stopAutoPlay();
    } else {
      this.startAutoPlay();
    }
  }

  startAutoPlay() {
    if (this.engine.paused) return;
    this.isPlaying = true;
    if (this.btnPlay) {
      this.btnPlay.textContent = '⏸ PAUSE';
      this.btnPlay.classList.add('active');
    }
    this.playTimer = setInterval(() => {
      this.next();
    }, 6000);
  }

  stopAutoPlay() {
    this.isPlaying = false;
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
    if (this.btnPlay) {
      this.btnPlay.textContent = '▶ AUTO';
      this.btnPlay.classList.remove('active');
    }
  }

  renderAct(index, playFeedback = true) {
    const act = this.acts[index];
    if (!act) return;

    if (this.actBadge) {
      this.actBadge.textContent = act.badge;
      this.actBadge.style.borderColor = act.color;
      this.actBadge.style.color = act.color;
      this.actBadge.style.background = `${act.color}18`;
    }
    if (this.actIndexLabel) this.actIndexLabel.textContent = `STEP ${index + 1} OF ${this.acts.length}`;
    if (this.actTitle) this.actTitle.textContent = act.title;
    if (this.actSubtitle) {
      this.actSubtitle.textContent = act.subtitle;
      this.actSubtitle.style.color = act.color;
    }

    // Typewriter narrative effect
    if (this.actText) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
      this.actText.style.borderLeftColor = act.color;
      const fullText = act.narrative;
      if (playFeedback && !this.engine.paused) {
        this.actText.textContent = '';
        let charIdx = 0;
        this.typewriterTimer = setInterval(() => {
          if (charIdx < fullText.length) {
            this.actText.textContent += fullText[charIdx];
            charIdx++;
          } else {
            clearInterval(this.typewriterTimer);
            this.typewriterTimer = null;
          }
        }, 12);
      } else {
        this.actText.textContent = fullText;
      }
    }

    // Metrics pills (textContent avoids HTML interpolation)
    if (this.actMetrics) {
      this.actMetrics.textContent = '';
      act.metrics.forEach((m) => {
        const pill = document.createElement('span');
        pill.className = 'story-metric-pill';
        pill.style.borderColor = `${act.color}55`;
        pill.style.color = act.color;
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = act.color;
        pill.appendChild(dot);
        pill.appendChild(document.createTextNode(m));
        this.actMetrics.appendChild(pill);
      });
    }

    // Progress bar fill
    if (this.progressFill) {
      const pct = ((index + 1) / this.acts.length) * 100;
      this.progressFill.style.width = `${pct}%`;
      this.progressFill.style.background = `linear-gradient(90deg, #00FF88, ${act.color})`;
      this.progressFill.style.boxShadow = `0 0 10px ${act.color}`;
    }

    // Update active tab buttons
    this.actTabs.forEach((tab, i) => {
      if (tab) {
        const active = i === index;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active) {
          tab.style.borderColor = act.color;
          tab.style.background = `${act.color}22`;
        } else {
          tab.style.borderColor = '';
          tab.style.background = '';
        }
      }
    });

    if (playFeedback) {
      if (this.audio) {
        this.audio.playStoryActChord(index);
      }
      if (this.engine) {
        this.engine.retheme([act.color, '#00D9FF', '#8B5CF6']);
        this.engine.emitShockwave(window.innerWidth / 2, window.innerHeight / 2);
      }
      HUDTelemetry.showToast(`Storyline: ${act.badge}`);
    }
  }
}

/**
 * ----------------------------------------------------------------------------
 * 8.6 INTERACTIVE SYSTEMS ARCHITECTURE EXPLORER MODAL
 * 6-layer distributed control plane explorer with real-time specs & audio feedback
 * ----------------------------------------------------------------------------
 */
class ArchitectureExplorerManager {
  constructor(engine, audio) {
    this.engine = engine;
    this.audio = audio;
    this.modal = document.getElementById('architectureModal');
    this.theaterCard = document.getElementById('architectureTheaterCard');
    this.btnToggle = document.getElementById('btnToggleArchitecture');
    this.btnClose = document.getElementById('btnCloseArchitecture');
    this.btnPrev = document.getElementById('btnArchPrev');
    this.btnNext = document.getElementById('btnArchNext');

    this.layerBadge = document.getElementById('archLayerBadge');
    this.latencyPill = document.getElementById('archLatencyPill');
    this.protocolPill = document.getElementById('archProtocolPill');
    this.layerTitle = document.getElementById('archLayerTitle');
    this.layerDesc = document.getElementById('archLayerDesc');
    this.specTech = document.getElementById('archSpecTech');
    this.specSec = document.getElementById('archSpecSec');
    this.specGuar = document.getElementById('archSpecGuar');

    this.layerButtons = [
      document.getElementById('archLayer0'),
      document.getElementById('archLayer1'),
      document.getElementById('archLayer2'),
      document.getElementById('archLayer3'),
      document.getElementById('archLayer4'),
      document.getElementById('archLayer5')
    ];

    this.isOpen = false;
    this.currentLayer = 0;

    this.layers = [
      {
        badge: '01 / INTERFACE', latency: 'UI', protocol: 'HTTP',
        title: 'Show what happened to a submission',
        desc: 'Separate pending, saved locally and delivered states so a user knows when a retry is needed.',
        tech: 'React, TypeScript', security: 'Validate on the server as well as in the form.',
        guarantee: 'The connection drops while a report is being sent.', color: '#00FF88'
      },
      {
        badge: '02 / GATEWAY', latency: 'ACCESS', protocol: 'HTTPS',
        title: 'Check each request',
        desc: 'Keep enrolment and officer review separate. An officer needs different permissions from a cadet.',
        tech: 'HTTP, session middleware', security: 'Check identity and role on each protected route.',
        guarantee: 'A cadet tries to approve an application.', color: '#00D9FF'
      },
      {
        badge: '03 / SERVICES', latency: 'SYNC', protocol: 'REST',
        title: 'Make retries predictable',
        desc: 'A client may lose the response after a successful write. Reuse the same operation ID when sending the request again.',
        tech: 'Node.js, FastAPI', security: 'Scope operation IDs to the authenticated user.',
        guarantee: 'The server receives the same report twice.', color: '#FFB84D'
      },
      {
        badge: '04 / AI TOOLS', latency: 'REVIEW', protocol: 'MCP',
        title: 'Give reviewers the source',
        desc: 'Show supporting records next to a suggested follow-up. Let a person approve the action before a tool sends it.',
        tech: 'Retrieval, model tools', security: 'Limit tool permissions to the requested task.',
        guarantee: 'The source is missing or contradicts the suggestion.', color: '#B9A3FF'
      },
      {
        badge: '05 / STORAGE', latency: 'CACHE', protocol: 'SQL',
        title: 'Keep the working set bounded',
        desc: 'NCC CRM caps its in-memory cache at 5,000 entries. Eviction should leave the underlying database record intact.',
        tech: 'PostgreSQL, Redis', security: 'Separate cached data by access scope.',
        guarantee: 'Add one more entry to a full cache.', color: '#F19AC2'
      },
      {
        badge: '06 / DELIVERY', latency: 'CI', protocol: 'GIT',
        title: 'Test the profile before publishing',
        desc: 'The profile uses Python checks for local references, SVG structure and parity between the repository and the offline preview.',
        tech: 'GitHub Actions, Python', security: 'Limit write access to jobs that publish changes.',
        guarantee: 'One of the two asset copies changes unexpectedly.', color: '#00DFA5'
      }
    ];

    this.init();
  }

  init() {
    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => this.toggle());
    }
    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }
    if (this.btnPrev) {
      this.btnPrev.addEventListener('click', () => this.prev());
    }
    if (this.btnNext) {
      this.btnNext.addEventListener('click', () => this.next());
    }

    this.layerButtons.forEach((btn, idx) => {
      if (btn) {
        btn.addEventListener('click', () => this.goToLayer(idx));
        btn.addEventListener('keydown', (event) => {
          const dest = { ArrowLeft: (idx + this.layers.length - 1) % this.layers.length, ArrowRight: (idx + 1) % this.layers.length, Home: 0, End: this.layers.length - 1 }[event.key];
          if (dest === undefined) return;
          event.preventDefault();
          event.stopPropagation();
          this.goToLayer(dest);
          this.layerButtons[dest]?.focus();
        });
      }
    });

    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.close();
      });
    }

    this.renderLayer(0, false);
  }

  open() {
    if (!this.modal) return;
    this.isOpen = true;
    this.modal.classList.add('open');
    this.previousFocus = document.activeElement;
    this.modal.setAttribute('aria-hidden', 'false');
    this.btnClose.focus({ preventScroll: true });
    if (this.btnToggle) {
      this.btnToggle.classList.add('active');
      this.btnToggle.setAttribute('aria-expanded', 'true');
    }
    if (this.audio) {
      this.audio.playChime();
      this.audio.playArchLayerChord(this.currentLayer);
    }
  }

  close() {
    if (!this.modal) return;
    this.isOpen = false;
    this.modal.classList.remove('open');
    this.previousFocus?.focus({ preventScroll: true });
    this.modal.setAttribute('aria-hidden', 'true');
    if (this.btnToggle) {
      this.btnToggle.classList.remove('active');
      this.btnToggle.setAttribute('aria-expanded', 'false');
    }
    if (this.audio) this.audio.playKeyClick();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  prev() {
    const nextIdx = (this.currentLayer - 1 + this.layers.length) % this.layers.length;
    this.goToLayer(nextIdx);
  }

  next() {
    const nextIdx = (this.currentLayer + 1) % this.layers.length;
    this.goToLayer(nextIdx);
  }

  goToLayer(index) {
    if (index < 0 || index >= this.layers.length) return;
    this.currentLayer = index;
    this.renderLayer(index, true);
  }

  renderLayer(index, playFeedback = false) {
    const layer = this.layers[index];
    if (!layer) return;

    this.layerButtons.forEach((btn, idx) => {
      if (!btn) return;
      const active = idx === index;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      if (active) {
        btn.style.borderColor = layer.color;
        btn.style.background = `${layer.color}22`;
      } else {
        btn.style.borderColor = '';
        btn.style.background = '';
      }
    });

    if (this.layerBadge) {
      this.layerBadge.textContent = layer.badge;
      this.layerBadge.style.color = layer.color;
      this.layerBadge.style.borderColor = layer.color;
    }
    if (this.latencyPill) this.latencyPill.textContent = layer.latency;
    if (this.protocolPill) this.protocolPill.textContent = layer.protocol;
    if (this.layerTitle) this.layerTitle.textContent = layer.title;
    if (this.layerDesc) {
      this.layerDesc.textContent = layer.desc;
      this.layerDesc.style.borderLeftColor = layer.color;
    }
    if (this.specTech) this.specTech.textContent = layer.tech;
    if (this.specSec) this.specSec.textContent = layer.security;
    if (this.specGuar) this.specGuar.textContent = layer.guarantee;

    if (playFeedback) {
      if (this.audio) {
        this.audio.playKeyClick();
        this.audio.playArchLayerChord(index);
      }
      if (this.engine) {
        this.engine.retheme([layer.color, '#00D9FF', '#8B5CF6']);
        this.engine.emitShockwave(window.innerWidth / 2, window.innerHeight / 2);
      }
      HUDTelemetry.showToast(`Architecture: ${layer.badge}`);
    }
  }
}

/**
 * ----------------------------------------------------------------------------
 * 9. INTERACTIVE CYBER TELEMETRY TERMINAL CONSOLE
 * Standalone client-side command interpreter with tactile sound & quick pills
 * ----------------------------------------------------------------------------
 */
class CyberTerminal {
  constructor(engine, themeManager, audio, inspector, storylineTheater, architectureExplorer) {
    this.engine = engine;
    this.themeManager = themeManager;
    this.audio = audio;
    this.inspector = inspector;
    this.storylineTheater = storylineTheater;
    this.architectureExplorer = architectureExplorer;

    this.drawer = document.getElementById('terminalDrawer');
    this.output = document.getElementById('terminalOutput');
    this.input = document.getElementById('terminalInput');
    this.btnToggle = document.getElementById('btnToggleTerminal');
    this.btnClose = document.getElementById('btnCloseTerminal');
    this.btnClear = document.getElementById('btnTermClear');
    this.pills = document.querySelectorAll('.term-pill');

    this.isOpen = false;
    this.history = [];
    this.historyIdx = -1;

    this.init();
  }

  init() {
    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => this.toggle());
    }
    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }
    if (this.btnClear) {
      this.btnClear.addEventListener('click', () => this.clear());
    }

    if (this.input) {
      this.input.addEventListener('keydown', (e) => {
        if (this.audio) this.audio.playKeyClick();
        if (e.key === 'Enter') {
          const cmd = this.input.value.trim();
          this.input.value = '';
          if (cmd) {
            this.history.push(cmd);
            this.historyIdx = this.history.length;
            this.execute(cmd);
          }
        } else if (e.key === 'ArrowUp') {
          if (this.history.length > 0 && this.historyIdx > 0) {
            this.historyIdx--;
            this.input.value = this.history[this.historyIdx];
          }
          e.preventDefault();
        } else if (e.key === 'ArrowDown') {
          if (this.historyIdx < this.history.length - 1) {
            this.historyIdx++;
            this.input.value = this.history[this.historyIdx];
          } else {
            this.historyIdx = this.history.length;
            this.input.value = '';
          }
          e.preventDefault();
        } else if (e.key === 'Escape') {
          this.close();
        }
      });
    }

    if (this.pills) {
      this.pills.forEach((pill) => {
        pill.addEventListener('click', () => {
          const cmd = pill.dataset.cmd;
          if (cmd) {
            this.execute(cmd);
            if (this.input) this.input.focus();
          }
        });
      });
    }

    this.printBanner();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (!this.drawer) return;
    this.previousFocus = document.activeElement;
    this.drawer.classList.add('open');
    this.isOpen = true;
    if (this.btnToggle) {
      this.btnToggle.classList.add('active');
      this.btnToggle.setAttribute('aria-expanded', 'true');
    }
    if (this.input) setTimeout(() => this.input.focus(), 150);
    if (this.audio) this.audio.playChime();
  }

  close() {
    if (!this.drawer || !this.isOpen) return;
    this.drawer.classList.remove('open');
    this.isOpen = false;
    if (this.btnToggle) {
      this.btnToggle.classList.remove('active');
      this.btnToggle.setAttribute('aria-expanded', 'false');
    }
    this.previousFocus?.focus({ preventScroll: true });
  }

  clear() {
    if (this.output) this.output.innerHTML = '';
  }

  printBanner() {
    const banner = [
      '<span class="term-line-system">====================================================================</span>',
      '<span class="term-line-success">  MOTION LAB // COMMAND CONSOLE</span>',
      '<span class="term-line-accent">  Ravi Ranjan Singh (@Hellthefox808) · Sarala Birla University</span>',
      '<span class="term-line-system">====================================================================</span>',
      'Type <span class="term-line-success">\'help\'</span> for commands or select a quick action below.'
    ].join('\n');
    this.print(banner);
  }

  print(html) {
    if (!this.output) return;
    const div = document.createElement('div');
    div.innerHTML = html;
    this.output.appendChild(div);
    this.output.scrollTop = this.output.scrollHeight;
  }

  execute(rawCmd) {
    const line = document.createElement('div');
    line.className = 'term-line-prompt';
    line.textContent = `guest@antigravity:~$ ${rawCmd}`;
    this.output?.appendChild(line);
    const parts = rawCmd.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts[1] ? parts[1].toLowerCase() : '';

    if (this.audio) this.audio.playExecute();

    switch (cmd) {
      case 'help':
        this.print([
          '<span class="term-line-accent">DIRECTIVES &amp; SYSTEM COMMANDS:</span>',
          '  <span class="term-line-success">status</span>      - Display live runtime telemetry, FPS, and node topology',
          '  <span class="term-line-success">projects</span>    - List public projects',
          '  <span class="term-line-success">experience</span>  - Display professional engineering apprenticeships',
          '  <span class="term-line-success">skills</span>      - Print enterprise technology stack and capability matrix',
          '  <span class="term-line-success">storyline</span>   - Launch 5-act interactive mission narrative theater',
          '  <span class="term-line-success">act [1-5]</span>    - Jump directly to specific mission chronology act',
          '  <span class="term-line-success">architecture</span>- Launch 6-layer distributed systems architecture explorer',
          '  <span class="term-line-success">layer [1-6]</span>  - Jump directly to specific architectural control plane layer',
          '  <span class="term-line-success">4d [shape]</span>  - Switch 4D manifold (tesseract, orthoplex, 24cell, clifford, hopf, off)',
          '  <span class="term-line-success">proj [mode]</span> - Switch 4D->3D projection (stereo, persp)',
          '  <span class="term-line-success">theme [key]</span> - Set/cycle theme (matrix, synthwave, cyberpunk, abyssal)',
          '  <span class="term-line-success">audio [cmd]</span> - Synthesizer audio control (on, off, toggle)',
          '  <span class="term-line-success">shockwave</span>   - Trigger kinetic quantum impulse particle blast',
          '  <span class="term-line-success">whoami</span>      - Display operator dossier, credentials &amp; honors',
          '  <span class="term-line-success">clear</span>       - Clear console buffer',
          '  <span class="term-line-success">exit</span>        - Close terminal interface'
        ].join('\n'));
        break;

      case 'status':
        const fps = document.getElementById('telemetryFps')?.textContent || '60';
        const uptime = document.getElementById('telemetryUptime')?.textContent || '0s';
        const theme = this.themeManager?.getCurrentTheme()?.name || 'MATRIX CYBER';
        const audioState = this.audio?.enabled ? 'ACTIVE (Online)' : 'MUTED (Offline)';
        this.print([
          '<span class="term-line-accent">[LIVE TELEMETRY SNAPSHOT]</span>',
          `  Framerate:       <span class="term-line-success">${fps} FPS</span>`,
          `  Active Nodes:    <span class="term-line-success">${this.engine?.particles?.length ?? 0}</span>`,
          `  Active Conduits: <span class="term-line-success">${this.engine?.activeLinksCount || 0}</span>`,
          `  Active Theme:    <span class="term-line-success">${theme}</span>`,
          `  Procedural Synth:<span class="term-line-success">${audioState}</span>`,
          `  System Uptime:   <span class="term-line-success">${uptime}</span>`,
          `  Screen Res:      <span class="term-line-success">${window.innerWidth}x${window.innerHeight} @ ${window.devicePixelRatio || 1}x DPR</span>`
        ].join('\n'));
        break;

      case 'projects':
        this.print([
          '<span class="term-line-accent">[PUBLIC PROJECTS]</span>',
          '  NCC CRM           Cadet applications, approvals and attendance',
          '  ShiVi-D           Offline disaster coordination and sync retries',
          '  BhashaSetu AI     Multilingual lessons and offline language packs',
          '  NTEIS             Transport emissions prototype (synthetic data)',
          '  PravRaha/ShiVi-AI RevOps pipeline analysis (sample sales data)',
          '  Travel Nest       Stay pricing, fees and taxes before checkout',
          '  AgriGuard         Harvest batch, grade and origin tracking',
          '  Expense Tracker   Filtering and spending by category',
          '  Profile: <a href="https://github.com/Hellthefox808" target="_blank" rel="noopener noreferrer" style="color: #00E5FF">https://github.com/Hellthefox808</a>'
        ].join('\n'));
        break;

      case 'experience':
        this.print([
          '<span class="term-line-accent">[EXPERIENCE]</span>',
          '  PravRaha    AI software engineering internship',
          '  BSNL        Fibre exchange visit',
          '  Cognifyz    Data science internship'
        ].join('\n'));
        break;

      case 'skills':
        this.print([
          '<span class="term-line-accent">[TECHNOLOGY STACK]</span>',
          '  • <span class="term-line-success">Languages:</span> TypeScript, Python, SQL',
          '  • <span class="term-line-success">Web &amp; APIs:</span> React, Next.js, Node.js, FastAPI',
          '  • <span class="term-line-success">Data &amp; Infra:</span> PostgreSQL, Prisma, Redis, SQLite, Docker, GitHub Actions, AWS',
          '  • <span class="term-line-success">AI &amp; Eval:</span> Retrieval-augmented generation, model tool calls, pandas, scikit-learn'
        ].join('\n'));
        break;

      case '4d':
        if (window.hyper4D) {
          const validShapes = ['tesseract', 'orthoplex', '24cell', 'clifford', 'hopf', 'off'];
          if (!arg) {
            const next = window.hyper4D.cycleShape();
            this.print(`<span class="term-line-success">4D Manifold cycled to: ${next.toUpperCase()}</span>`);
          } else if (arg === 'off') {
            window.hyper4D.enabled = false;
            window.hyper4D.syncUI();
            this.print('<span class="term-line-warning">4D Manifold projection disabled.</span>');
          } else if (validShapes.includes(arg)) {
            window.hyper4D.enabled = true;
            window.hyper4D.setShape(arg);
            this.print(`<span class="term-line-success">4D Manifold active: ${arg.toUpperCase()}</span>`);
          } else {
            this.print('<span class="term-line-warning">Usage: 4d [tesseract|orthoplex|24cell|clifford|hopf|off]</span>');
          }
        }
        break;

      case 'proj':
        if (window.hyper4D) {
          const mode = arg === 'persp' ? 'perspective' : (arg === 'stereo' ? 'stereographic' : '');
          if (mode) {
            window.hyper4D.projection = mode;
            window.hyper4D.syncUI();
            this.print(`<span class="term-line-success">4D->3D projection set to: ${mode.toUpperCase()}</span>`);
          } else {
            const next = window.hyper4D.toggleProjection();
            this.print(`<span class="term-line-success">4D->3D projection toggled to: ${next.toUpperCase()}</span>`);
          }
        }
        break;

      case 'theme':
        if (arg && Object.hasOwn(CyberThemeManager.THEMES, arg)) {
          this.themeManager.apply(arg);
          this.print(`<span class="term-line-success">Visual theme switched to: ${arg.toUpperCase()}</span>`);
        } else {
          this.themeManager.cycle();
          const cur = this.themeManager.getCurrentTheme();
          this.print(`<span class="term-line-success">Visual theme cycled to: ${cur.name}</span>`);
        }
        break;

      case 'audio':
        if (arg === 'on') {
          if (!this.audio.enabled) this.audio.toggle();
          this.print('<span class="term-line-success">Cybernetic audio synthesizer ACTIVATED.</span>');
        } else if (arg === 'off') {
          if (this.audio.enabled) this.audio.toggle();
          this.print('<span class="term-line-warning">Cybernetic audio synthesizer MUTED.</span>');
        } else {
          const state = this.audio.toggle();
          this.print(`<span class="term-line-success">Audio toggled: ${state ? 'ON' : 'OFF'}</span>`);
        }
        const audioBtn = document.getElementById('btnToggleAudio');
        if (audioBtn) {
          audioBtn.classList.toggle('active', this.audio.enabled);
          const icon = audioBtn.querySelector('.btn-icon');
          const text = audioBtn.querySelector('.btn-text');
          if (icon) icon.textContent = this.audio.enabled ? '🔊' : '🔇';
          if (text) text.textContent = this.audio.enabled ? 'AUDIO: ON' : 'AUDIO';
        }
        break;

      case 'shockwave':
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        if (this.engine) this.engine.emitShockwave(cx, cy);
        if (this.audio) this.audio.playShockwave();
        this.print('<span class="term-line-success">Quantum impulse shockwave deployed at coordinates (center).</span>');
        break;

      case 'whoami':
        this.print([
          '<span class="term-line-accent">[PROFILE SUMMARY]</span>',
          '  Name:       Ravi Ranjan Singh (@Hellthefox808)',
          '  Location:   Ranchi, India',
          '  Focus:      Software engineering, applied AI and cloud systems',
          '  Degree:     B.Tech CSE, Sarala Birla University (2023–2027), Data Science &amp; Cloud',
          '  NCC:        Under Officer (previously Sergeant), 19 Jharkhand Battalion NCC',
          '  Awards:     Best Cadet &amp; NCC scholarship (2019 school award) · Taekwondo black belt (1st Dan)',
          '  Hackathon:  Team SHIVI@808, Build with Bharat 2.0 national semi-finalist (NIT Delhi)'
        ].join('\n'));
        break;

      case 'storyline':
        if (this.storylineTheater) {
          this.storylineTheater.open();
          this.print('<span class="term-line-success">Launching Cybernetic Mission Storyline Theater...</span>');
        } else {
          this.print('<span class="term-line-warning">Storyline subsystem initializing...</span>');
        }
        break;

      case 'act':
        if (this.storylineTheater) {
          const actNum = parseInt(arg, 10);
          if (actNum >= 1 && actNum <= 5) {
            this.storylineTheater.open();
            this.storylineTheater.goToAct(actNum - 1);
            this.print(`<span class="term-line-success">Navigated to Act ${actNum} in Storyline Theater.</span>`);
          } else {
            this.print('<span class="term-line-warning">Usage: act [1-5] (e.g. "act 3")</span>');
          }
        }
        break;

      case 'architecture':
      case 'arch':
        if (this.architectureExplorer) {
          this.architectureExplorer.open();
          this.print('<span class="term-line-success">Launching Distributed Control Plane Architecture Explorer...</span>');
        } else {
          this.print('<span class="term-line-warning">Architecture subsystem initializing...</span>');
        }
        break;

      case 'layer':
        if (this.architectureExplorer) {
          const layerNum = parseInt(arg, 10);
          if (layerNum >= 1 && layerNum <= 6) {
            this.architectureExplorer.open();
            this.architectureExplorer.goToLayer(layerNum - 1);
            this.print(`<span class="term-line-success">Navigated to Layer ${layerNum} in Architecture Explorer.</span>`);
          } else {
            this.print('<span class="term-line-warning">Usage: layer [1-6] (e.g. "layer 4")</span>');
          }
        }
        break;

      case 'clear':
        this.clear();
        break;

      case 'exit':
      case 'quit':
        this.close();
        break;

      default:
        if (this.audio) this.audio.playAlert();
        this.print('<span class="term-line-warning">Unknown command. Type help for the list.</span>');
        break;
    }
  }
}

/**
 * ----------------------------------------------------------------------------
 * 10. KEYBOARD SHORTCUTS CHEATSHEET MODAL
 * ----------------------------------------------------------------------------
 */
class ShortcutsModalManager {
  constructor() {
    this.modal = document.getElementById('shortcutsModal');
    this.btnToggle = document.getElementById('btnToggleShortcuts');
    this.btnClose = document.getElementById('btnCloseShortcuts');
    this.isOpen = false;
    this.init();
  }

  init() {
    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => this.toggle());
    }
    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.close();
      });
    }
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (!this.modal) return;
    this.modal.classList.add('open');
    this.previousFocus = document.activeElement;
    this.modal.setAttribute('aria-hidden', 'false');
    this.btnToggle?.setAttribute('aria-expanded', 'true');
    this.btnClose.focus({ preventScroll: true });
    this.isOpen = true;
    if (window.cyberAudio) window.cyberAudio.playChime();
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.remove('open');
    this.previousFocus?.focus({ preventScroll: true });
    this.modal.setAttribute('aria-hidden', 'true');
    this.btnToggle?.setAttribute('aria-expanded', 'false');
    this.isOpen = false;
  }
}

/**
 * ----------------------------------------------------------------------------
 * 11. GLOBAL SHORTCUTS & HOTKEY DISPATCHER
 * ----------------------------------------------------------------------------
 */
class GlobalKeyboardManager {
  constructor(engine, themeManager, audio, terminal, shortcutsModal, controls, inspector, storylineTheater, architectureExplorer) {
    this.engine = engine;
    this.themeManager = themeManager;
    this.audio = audio;
    this.terminal = terminal;
    this.shortcutsModal = shortcutsModal;
    this.controls = controls;
    this.inspector = inspector;
    this.storylineTheater = storylineTheater;
    this.architectureExplorer = architectureExplorer;

    this.init();
  }

  init() {
    window.addEventListener('keydown', (e) => {
      const activeEl = document.activeElement;
      const dialog = document.querySelector('[role="dialog"].open');
      if (dialog && e.key === 'Tab') {
        const buttons = Array.from(dialog.querySelectorAll('button:not(:disabled)')).filter(b => b.tabIndex >= 0);
        if (buttons.length > 0) {
          const edge = e.shiftKey ? buttons[0] : buttons.at(-1);
          if (!dialog.contains(activeEl) || activeEl === edge) {
            e.preventDefault();
            (e.shiftKey ? buttons.at(-1) : buttons[0]).focus();
          }
        }
        return;
      }
      if (dialog && !['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const shortcut = { storylineModal: 's', architectureModal: 'm', shortcutsModal: '?' };
        if (e.key.toLowerCase() !== shortcut[dialog.id]) return;
      }
      const isInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');

      if (isInput && activeEl.id === 'terminalInput') {
        if (e.key === 'Escape') {
          this.terminal.close();
          e.preventDefault();
        }
        return;
      }

      if (isInput || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.key === ' ' && activeEl?.matches('button, a')) return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          const cx = window.innerWidth / 2;
          const cy = window.innerHeight / 2;
          if (this.engine) this.engine.emitShockwave(cx, cy);
          if (this.audio) this.audio.playShockwave();
          HUDTelemetry.showToast('Kinetic Shockwave Deployed [Space]');
          break;

        case 't':
        case 'T':
          e.preventDefault();
          if (this.themeManager) this.themeManager.cycle();
          break;

        case 'd':
        case 'D':
          e.preventDefault();
          if (window.hyper4D) {
            const nextShape = window.hyper4D.cycleShape();
            HUDTelemetry.showToast(`4D Manifold: ${nextShape.toUpperCase()} [D]`);
          }
          break;

        case 's':
        case 'S':
          e.preventDefault();
          if (this.storylineTheater) this.storylineTheater.toggle();
          break;

        case 'm':
        case 'M':
          e.preventDefault();
          if (this.architectureExplorer) this.architectureExplorer.toggle();
          break;

        case 'ArrowLeft':
          if (this.storylineTheater && this.storylineTheater.isOpen) {
            e.preventDefault();
            this.storylineTheater.prev();
          } else if (this.architectureExplorer && this.architectureExplorer.isOpen) {
            e.preventDefault();
            this.architectureExplorer.prev();
          }
          break;

        case 'ArrowRight':
          if (this.storylineTheater && this.storylineTheater.isOpen) {
            e.preventDefault();
            this.storylineTheater.next();
          } else if (this.architectureExplorer && this.architectureExplorer.isOpen) {
            e.preventDefault();
            this.architectureExplorer.next();
          }
          break;

        case 'a':
        case 'A':
          e.preventDefault();
          if (this.audio) {
            const state = this.audio.toggle();
            const btn = document.getElementById('btnToggleAudio');
            if (btn) {
              btn.classList.toggle('active', state);
              const icon = btn.querySelector('.btn-icon');
              const text = btn.querySelector('.btn-text');
              if (icon) icon.textContent = state ? '🔊' : '🔇';
              if (text) text.textContent = state ? 'AUDIO: ON' : 'AUDIO';
            }
            HUDTelemetry.showToast(`Procedural Synth: ${state ? 'ENABLED' : 'MUTED'} [A]`);
          }
          break;

        case '`':
        case '~':
          e.preventDefault();
          if (this.terminal) this.terminal.toggle();
          break;

        case 'c':
        case 'C':
          e.preventDefault();
          this.controls?.toggleDrawer();
          break;

        case '?':
          e.preventDefault();
          if (this.shortcutsModal) this.shortcutsModal.toggle();
          break;

        case 'f':
        case 'F':
          e.preventDefault();
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
            HUDTelemetry.showToast('Fullscreen Mode Activated [F]');
          } else {
            document.exitFullscreen().catch(() => {});
            HUDTelemetry.showToast('Fullscreen Mode Exited [F]');
          }
          break;

        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
          e.preventDefault();
          const assetKeys = ['hero', 'expertise', 'architecture', 'projects', 'footer', 'storyline'];
          const idx = parseInt(e.key, 10) - 1;
          if (idx >= 0 && idx < assetKeys.length && this.inspector) {
            this.inspector.setAsset(assetKeys[idx]);
            if (this.audio) this.audio.playChime();
          }
          break;

        case 'Escape':
          if (this.shortcutsModal?.isOpen) this.shortcutsModal.close();
          else if (this.storylineTheater?.isOpen) this.storylineTheater.close();
          else if (this.architectureExplorer?.isOpen) this.architectureExplorer.close();
          else if (this.terminal?.isOpen) this.terminal.close();
          else if (this.controls?.drawer?.classList.contains('open')) this.controls.closeDrawer();
          break;
      }
    });
  }
}

/**
 * ----------------------------------------------------------------------------
 * 11.5 TRUE 4D POLYTOPE & MANIFOLD PROJECTION ENGINE
 * Supports: Tesseract (8-cell), Orthoplex (16-cell), 24-Cell, Clifford Torus,
 * and Hopf Fibration using 6-plane SO(4) rotation + stereographic/perspective
 * 4D->3D->2D projection and W-depth holographic coloring.
 * ----------------------------------------------------------------------------
 */
class Hyper4DEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.enabled = true;
    this.shape = 'tesseract';
    this.projection = 'stereographic';
    this.shapes = ['tesseract', 'orthoplex', '24cell', 'clifford', 'hopf'];
    this.shapeLabels = {
      tesseract: '4D: TESS',
      orthoplex: '4D: 16-C',
      '24cell': '4D: 24-C',
      clifford: '4D: TORUS',
      hopf: '4D: HOPF'
    };

    // Independent 4D rotation angles & angular velocities
    this.angles = { xz: 0.25, yz: 0.42, xw: 0, yw: 0, zw: 0 };
    this.velXW = 0.6;
    this.velYW = 0.4;
    this.velZW = 0.2;

    this.mouseTiltX = 0;
    this.mouseTiltY = 0;
    this.spinVelX = 0;
    this.spinVelY = 0;

    this.geometries = {
      tesseract: this._buildTesseract(),
      orthoplex: this._buildOrthoplex(),
      '24cell': this._build24Cell(),
      clifford: this._buildCliffordTorus(),
      hopf: this._buildHopfFibration()
    };

    this._bindUI();
    this.syncUI();
  }

  _buildTesseract() {
    const verts = [];
    for (let i = 0; i < 16; i++) {
      verts.push([(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1, (i & 8) ? 1 : -1]);
    }
    const edges = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        const x = i ^ j;
        if (x === 1 || x === 2 || x === 4 || x === 8) edges.push([i, j]);
      }
    }
    return { verts, edges };
  }

  _buildOrthoplex() {
    const verts = [];
    for (let ax = 0; ax < 4; ax++) {
      for (const s of [-1.45, 1.45]) {
        const v = [0, 0, 0, 0];
        v[ax] = s;
        verts.push(v);
      }
    }
    const edges = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        // Connect all pairs except antipodal opposite vertices
        if ((i ^ 1) !== j) edges.push([i, j]);
      }
    }
    return { verts, edges };
  }

  _build24Cell() {
    // 24 vertices: all permutations of (±1, ±1, 0, 0)
    const verts = [];
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        for (const s1 of [-1, 1]) {
          for (const s2 of [-1, 1]) {
            const v = [0, 0, 0, 0];
            v[i] = s1;
            v[j] = s2;
            verts.push(v);
          }
        }
      }
    }
    const edges = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        let d2 = 0;
        for (let k = 0; k < 4; k++) {
          const d = verts[i][k] - verts[j][k];
          d2 += d * d;
        }
        if (Math.abs(d2 - 2.0) < 0.01) edges.push([i, j]);
      }
    }
    return { verts, edges };
  }

  _buildCliffordTorus() {
    const verts = [];
    const edges = [];
    const nu = 16, nv = 12;
    const inv = 1.0 / Math.sqrt(2);
    for (let i = 0; i < nu; i++) {
      const u = (i / nu) * Math.PI * 2;
      for (let j = 0; j < nv; j++) {
        const v = (j / nv) * Math.PI * 2;
        verts.push([
          inv * Math.cos(u) * 1.4,
          inv * Math.sin(u) * 1.4,
          inv * Math.cos(v) * 1.4,
          inv * Math.sin(v) * 1.4
        ]);
        const idx = i * nv + j;
        edges.push([idx, i * nv + ((j + 1) % nv)]);
        edges.push([idx, ((i + 1) % nu) * nv + j]);
      }
    }
    return { verts, edges };
  }

  _buildHopfFibration() {
    const verts = [];
    const edges = [];
    const fibers = 12;
    const segs = 28;
    const basePts = [];
    // Sample base points along two latitude bands on S^2
    for (let i = 0; i < fibers; i++) {
      const theta = i < 6 ? 0.82 : 1.52;
      const phi = ((i % 6) / 6) * Math.PI * 2 + (i < 6 ? 0 : 0.52);
      basePts.push([
        Math.sin(theta) * Math.cos(phi),
        Math.sin(theta) * Math.sin(phi),
        Math.cos(theta)
      ]);
    }
    for (let f = 0; f < basePts.length; f++) {
      const [bx, by, bz] = basePts[f];
      const baseIdx = verts.length;
      const alpha = Math.sqrt(Math.max(0.001, (1 + bz) / 2));
      const beta = Math.sqrt(Math.max(0.001, (1 - bz) / 2));
      const phiAngle = Math.atan2(by, bx);
      for (let s = 0; s < segs; s++) {
        const psi = (s / segs) * Math.PI * 2;
        const a = psi;
        const b = psi - phiAngle;
        verts.push([
          alpha * Math.cos(a) * 1.45,
          alpha * Math.sin(a) * 1.45,
          beta * Math.cos(b) * 1.45,
          beta * Math.sin(b) * 1.45
        ]);
        edges.push([baseIdx + s, baseIdx + ((s + 1) % segs)]);
      }
    }
    return { verts, edges };
  }

  _bindUI() {
    const btnCycle = document.getElementById('btnToggle4D');
    if (btnCycle) {
      btnCycle.addEventListener('click', () => {
        const next = this.cycleShape();
        HUDTelemetry.showToast(`4D Manifold: ${next.toUpperCase()}`);
      });
    }

    const row = document.getElementById('hyper4DShapesRow');
    if (row) {
      row.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-shape]');
        if (!btn) return;
        this.enabled = true;
        this.setShape(btn.dataset.shape);
        HUDTelemetry.showToast(`4D Manifold: ${btn.dataset.shape.toUpperCase()}`);
      });
    }

    const bindVel = (id, lblId, key) => {
      const el = document.getElementById(id);
      const lbl = document.getElementById(lblId);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        this[key] = v;
        if (lbl) lbl.textContent = `${v.toFixed(1)}x`;
      });
    };
    bindVel('slider4DXW', 'val4DXW', 'velXW');
    bindVel('slider4DYW', 'val4DYW', 'velYW');
    bindVel('slider4DZW', 'val4DZW', 'velZW');

    const chkEnable = document.getElementById('chkEnable4D');
    if (chkEnable) {
      chkEnable.addEventListener('change', (e) => {
        this.enabled = e.target.checked;
        this.syncUI();
      });
    }
    const chkStereo = document.getElementById('chk4DStereo');
    if (chkStereo) {
      chkStereo.addEventListener('change', (e) => {
        this.projection = e.target.checked ? 'stereographic' : 'perspective';
        this.syncUI();
      });
    }

    let drag = null;
    const endDrag = event => {
      if (drag?.id !== event.pointerId) return;
      try {
        if (this.canvas.hasPointerCapture?.(event.pointerId)) {
          this.canvas.releasePointerCapture(event.pointerId);
        }
      } catch {}
      drag = null;
    };
    this.canvas.addEventListener('pointerdown', event => {
      try { this.canvas.setPointerCapture?.(event.pointerId); } catch {}
      this.spinVelX = 0;
      this.spinVelY = 0;
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('lostpointercapture', () => { drag = null; });
    this.canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = (event.clientX - drag.x) * 0.012;
      const dy = -(event.clientY - drag.y) * 0.012;
      this.mouseTiltY += dx;
      this.mouseTiltX += dy;
      this.spinVelY = dx * 28;
      this.spinVelX = dy * 28;
      drag.x = event.clientX;
      drag.y = event.clientY;
      this.redraw?.();
    });
    this.canvas.addEventListener('keydown', event => {
      const step = 0.14;
      switch (event.key) {
        case 'ArrowLeft': this.mouseTiltY -= step; break;
        case 'ArrowRight': this.mouseTiltY += step; break;
        case 'ArrowUp': this.mouseTiltX += step; break;
        case 'ArrowDown': this.mouseTiltX -= step; break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      this.redraw?.();
    });
  }

  setShape(shape) {
    if (!Object.hasOwn(this.geometries, shape)) return;
    this.shape = shape;
    this.syncUI();
  }

  cycleShape() {
    this.enabled = true;
    const idx = this.shapes.indexOf(this.shape);
    this.shape = this.shapes[(idx + 1) % this.shapes.length];
    this.syncUI();
    return this.shape;
  }

  toggleProjection() {
    this.projection = this.projection === 'stereographic' ? 'perspective' : 'stereographic';
    this.syncUI();
    return this.projection;
  }

  resetView() {
    this.angles = { xz: 0.25, yz: 0.42, xw: 0, yw: 0, zw: 0 };
    this.mouseTiltX = 0;
    this.mouseTiltY = 0;
    this.spinVelX = 0;
    this.spinVelY = 0;
    this.redraw?.();
  }

  syncUI() {
    this.onShapeChange?.(this.enabled);
    const lbl = document.getElementById('lbl4DShape');
    if (lbl) lbl.textContent = this.enabled ? (this.shapeLabels[this.shape] || '4D: ON') : '4D: OFF';
    const chkEnable = document.getElementById('chkEnable4D');
    if (chkEnable) chkEnable.checked = this.enabled;
    const chkStereo = document.getElementById('chk4DStereo');
    if (chkStereo) chkStereo.checked = this.projection === 'stereographic';
    const row = document.getElementById('hyper4DShapesRow');
    if (row) {
      row.querySelectorAll('button[data-shape]').forEach(btn => {
        btn.classList.toggle('active', this.enabled && btn.dataset.shape === this.shape);
      });
    }
  }

  _lerpHueColor(wNorm) {
    // #8B5CF6 (far W) -> #00D9FF (mid W) -> #00FF88 (near W)
    if (wNorm < 0.5) {
      const k = wNorm * 2;
      const r = Math.round(139 - 139 * k);
      const g = Math.round(92 + (217 - 92) * k);
      const b = Math.round(246 + (255 - 246) * k);
      return `rgb(${r},${g},${b})`;
    }
    const k = (wNorm - 0.5) * 2;
    const g = Math.round(217 + (255 - 217) * k);
    const b = Math.round(255 + (136 - 255) * k);
    return `rgb(0,${g},${b})`;
  }

  render(width, height, dtSec) {
    if (!this.enabled) return;
    const geom = this.geometries[this.shape];
    if (!geom) return;

    const dt = Math.min(0.05, Math.max(0, dtSec));
    const tau = Math.PI * 2;
    if (dt > 0) {
      this.mouseTiltX += this.spinVelX * dt;
      this.mouseTiltY += this.spinVelY * dt;
      const damp = Math.exp(-dt * 4.5);
      this.spinVelX = Math.abs(this.spinVelX * damp) < 0.002 ? 0 : this.spinVelX * damp;
      this.spinVelY = Math.abs(this.spinVelY * damp) < 0.002 ? 0 : this.spinVelY * damp;
    }
    this.angles.xw = (this.angles.xw + dt * 0.55 * this.velXW) % tau;
    this.angles.yw = (this.angles.yw + dt * 0.42 * this.velYW) % tau;
    this.angles.zw = (this.angles.zw + dt * 0.30 * this.velZW) % tau;
    this.angles.xz = (this.angles.xz + dt * 0.16) % tau;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const radius = Math.min(width, height) * 0.43;
    const sphere = Math.hypot(...geom.verts[0]);

    const cxw = Math.cos(this.angles.xw), sxw = Math.sin(this.angles.xw);
    const cyw = Math.cos(this.angles.yw), syw = Math.sin(this.angles.yw);
    const czw = Math.cos(this.angles.zw), szw = Math.sin(this.angles.zw);
    const cxz = Math.cos(this.angles.xz + this.mouseTiltY), sxz = Math.sin(this.angles.xz + this.mouseTiltY);
    const cyz = Math.cos(this.angles.yz + this.mouseTiltX), syz = Math.sin(this.angles.yz + this.mouseTiltX);

    const projected = geom.verts.map(([x, y, z, w]) => {
      [x, w] = [x * cxw - w * sxw, x * sxw + w * cxw];
      [y, w] = [y * cyw - w * syw, y * syw + w * cyw];
      [z, w] = [z * czw - w * szw, z * szw + w * czw];
      [x, z] = [x * cxz - z * sxz, x * sxz + z * cxz];
      [y, z] = [y * cyz - z * syz, y * syz + z * cyz];

      // Stereographic projection is unbounded near its pole. Compress the
      // radial distance smoothly so a close vertex never clips the viewport.
      const distance = this.projection === 'stereographic' ? sphere : 2 * sphere;
      const scale4 = sphere / Math.max(0.001, distance - w);
      const scale3 = scale4 / (1 + Math.hypot(x, y, z) * scale4 / (2 * sphere));
      const depth = z * scale3 / sphere;
      const perspective = scale3 / (1 - depth * 0.22);
      return { x: x * perspective, y: y * perspective, z: depth, w };
    });
    const extent = Math.max(...projected.map(v => Math.hypot(v.x, v.y)), 0.01);
    for (const point of projected) {
      point.x = cx + point.x * radius / extent;
      point.y = cy + point.y * radius / extent;
    }

    // Back-to-front painter's sort so near edges layer cleanly over distant edges.
    const sortedEdges = geom.edges.map(([a, b]) => {
      const va = projected[a], vb = projected[b];
      return { va, vb, zAvg: (va.z + vb.z) * 0.5, wNorm: Math.max(0, Math.min(1, ((va.w + vb.w) * 0.5 + sphere) / (2 * sphere))) };
    }).sort((e1, e2) => e1.zAvg - e2.zAvg);

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < sortedEdges.length; i++) {
      const { va, vb, zAvg, wNorm } = sortedEdges[i];
      const color = this._lerpHueColor(wNorm);
      const zAlpha = Math.max(0.16, Math.min(1, 0.62 + zAvg * 0.42));
      ctx.strokeStyle = color;
      if (wNorm > 0.58) {
        // Lightweight bloom pass for near-W edges (avoids costly shadowBlur).
        ctx.globalAlpha = zAlpha * 0.16;
        ctx.lineWidth = 3.2 + wNorm * 2.2;
        ctx.beginPath();
        ctx.moveTo(va.x, va.y);
        ctx.lineTo(vb.x, vb.y);
        ctx.stroke();
      }
      ctx.globalAlpha = zAlpha;
      ctx.lineWidth = 0.75 + wNorm * 1.15;
      ctx.beginPath();
      ctx.moveTo(va.x, va.y);
      ctx.lineTo(vb.x, vb.y);
      ctx.stroke();
    }

    // Painter-sorted vertex singularities with subtle halo on near-W nodes.
    const sortedVerts = projected.slice().sort((a, b) => a.z - b.z);
    for (let i = 0; i < sortedVerts.length; i++) {
      const v = sortedVerts[i];
      const wNorm = Math.max(0, Math.min(1, (v.w + sphere) / (2 * sphere)));
      const color = this._lerpHueColor(wNorm);
      ctx.fillStyle = color;
      if (wNorm > 0.6) {
        ctx.globalAlpha = 0.18 * wNorm;
        ctx.beginPath();
        ctx.arc(v.x, v.y, 3.2 + wNorm * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.72 + wNorm * 0.28;
      ctx.beginPath();
      ctx.arc(v.x, v.y, 1.1 + wNorm * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * ----------------------------------------------------------------------------
 * 12. APPLICATION BOOTSTRAPPER
 * Orchestrates unified animation frame loop and lifecycle initialization
 * ----------------------------------------------------------------------------
 */
class MotionApp {
  static start() {
    const canvas = document.getElementById('particleCanvas');
    const cardWrapper = document.getElementById('cardWrapper');
    const cardGlare = document.getElementById('cardGlare');

    if (!canvas) {
      console.error('[ANTIGRAVITY] Critical: #particleCanvas element not found.');
      return;
    }

    // Instantiate Core Subsystems
    const engine = new ParticleEngine(canvas);
    const modelCanvas = document.getElementById('modelCanvas');
    const hyper4D = new Hyper4DEngine(modelCanvas);
    window.hyper4D = hyper4D;
    const parallax = new ParallaxController(cardWrapper, cardGlare);
    const inspector = new AssetInspector();
    const telemetry = new HUDTelemetry();
    const controls = new ControlsManager(engine, parallax);

    // Audio Synthesizer Integration
    const audio = new CyberAudio();
    window.cyberAudio = audio;
    const audioBtn = document.getElementById('btnToggleAudio');
    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        const isOn = audio.toggle();
        audioBtn.classList.toggle('active', isOn);
        const icon = audioBtn.querySelector('.btn-icon');
        const text = audioBtn.querySelector('.btn-text');
        if (icon) icon.textContent = isOn ? '🔊' : '🔇';
        if (text) text.textContent = isOn ? 'AUDIO: ON' : 'AUDIO';
      });
    }

    // Cyber Theme Manager
    const themeManager = new CyberThemeManager(engine, audio);

    // Storyline Theater Integration
    const storylineTheater = new StorylineTheaterManager(engine, audio, inspector);

    // Systems Architecture Explorer Integration
    const architectureExplorer = new ArchitectureExplorerManager(engine, audio);

    // Cyber CLI Terminal Console
    const terminal = new CyberTerminal(engine, themeManager, audio, inspector, storylineTheater, architectureExplorer);

    // Shortcuts Cheatsheet Modal
    const shortcutsModal = new ShortcutsModalManager();

    // Global Keyboard Hotkey Dispatcher
    new GlobalKeyboardManager(
      engine,
      themeManager,
      audio,
      terminal,
      shortcutsModal,
      controls,
      inspector,
      storylineTheater,
      architectureExplorer
    );

    const stage = document.getElementById('modelStage');
    const toggle = document.getElementById('toggleStage');
    const pause = document.getElementById('pauseMotion');
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const shapeName = document.getElementById('shapeName');
    const names = {
      tesseract: 'Tesseract', orthoplex: '16-cell', '24cell': '24-cell',
      clifford: 'Clifford torus', hopf: 'Hopf fibration'
    };
    let width = 0;
    let height = 0;
    let frameId = null;
    let previousTime = 0;
    let lastBackground = 0;

    function sizeModel() {
      if (stage.hidden) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = modelCanvas.clientWidth;
      height = modelCanvas.clientHeight;
      if (width <= 0 || height <= 0) return;
      modelCanvas.width = Math.round(width * ratio);
      modelCanvas.height = Math.round(height * ratio);
      hyper4D.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      hyper4D.render(width, height, 0);
    }

    function showModel(visible) {
      stage.hidden = !visible;
      document.querySelector('.stage-eyebrow').hidden = visible;
      cardWrapper.hidden = visible;
      toggle.textContent = visible ? 'View profile' : 'Explore 4D';
      toggle.setAttribute('aria-pressed', String(visible));
      if (!visible) return;
      shapeName.textContent = names[hyper4D.shape];
      modelCanvas.setAttribute('aria-label', names[hyper4D.shape] + '. Drag or use arrow keys to rotate.');
      sizeModel();
    }

    hyper4D.onShapeChange = showModel;
    hyper4D.redraw = () => {
      if (engine.paused) hyper4D.render(width, height, 0);
    };
    inspector.onSelect = () => showModel(false);
    toggle.addEventListener('click', () => {
      if (!stage.hidden) return showModel(false);
      hyper4D.enabled = true;
      hyper4D.syncUI();
      modelCanvas.focus({ preventScroll: true });
    });
    document.getElementById('nextShape').addEventListener('click', () => hyper4D.cycleShape());
    document.getElementById('swapLens').addEventListener('click', () => {
      HUDTelemetry.showToast(hyper4D.toggleProjection());
    });
    document.getElementById('resetView').addEventListener('click', () => {
      hyper4D.resetView();
      HUDTelemetry.showToast('4D view reset');
    });
    new ResizeObserver(sizeModel).observe(modelCanvas);

    function frame(now) {
      frameId = null;
      if (engine.paused || document.hidden) return;
      const elapsed = (now - previousTime) / 1000;
      previousTime = now;
      const step = Math.min(3, elapsed * 60);
      // Under load, spend the frame budget on the foreground model first.
      if (stage.hidden || elapsed < 1 / 30 || now - lastBackground >= 100) {
        engine.updateAndRender(Math.min(6, (now - lastBackground) * 0.06));
        lastBackground = now;
      }
      if (!stage.hidden) hyper4D.render(width, height, elapsed);
      const rotation = stage.hidden ? parallax.update(step) : null;
      telemetry.tick(now, engine.particles.length, engine.activeLinksCount, rotation);
      frameId = requestAnimationFrame(frame);
    }

    function schedule() {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      if (engine.paused || document.hidden) return;
      previousTime = performance.now();
      lastBackground = previousTime;
      telemetry.lastFrameTime = previousTime;
      frameId = requestAnimationFrame(frame);
    }

    controls.onMotionChange = paused => {
      engine.paused = paused;
      parallax.paused = paused;
      document.body.classList.toggle('paused', paused);
      pause.textContent = paused ? 'Play motion' : 'Pause motion';
      document.querySelector('.status-label').textContent = paused ? 'PAUSED' : 'LIVE';
      inspector.paused = paused;
      inspector.syncUI();
      storylineTheater.btnPlay.disabled = paused;
      if (paused) {
        hyper4D.spinVelX = 0;
        hyper4D.spinVelY = 0;
        storylineTheater.stopAutoPlay();
        storylineTheater.renderAct(storylineTheater.currentAct, false);
        engine.shockwaves.length = 0;
        telemetry.fpsEl.textContent = '—';
        telemetry.deltaEl.textContent = '—';
      }
      schedule();
    };
    pause.addEventListener('click', () => controls.setReducedMotion(!engine.paused));
    preference.addEventListener('change', event => controls.setReducedMotion(event.matches));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (storylineTheater.isPlaying) storylineTheater.stopAutoPlay();
        if (storylineTheater.typewriterTimer) {
          clearInterval(storylineTheater.typewriterTimer);
          storylineTheater.typewriterTimer = null;
          storylineTheater.renderAct(storylineTheater.currentAct, false);
        }
      }
      schedule();
    });
    controls.setReducedMotion(preference.matches);
  }
}

// Auto-boot on DOM readiness
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => MotionApp.start());
} else {
  MotionApp.start();
}
