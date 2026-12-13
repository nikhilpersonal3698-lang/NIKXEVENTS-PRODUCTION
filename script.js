/**
 * ==========================================================================
 * NIKX EVENTS — CORE ORCHESTRATOR (STAGE 2 FOUNDATION)
 * Stack: Vanilla ES6, Three.js, GSAP + ScrollTrigger, Lenis, SplitType, Lucide
 * ==========================================================================
 */

'use strict';

gsap.registerPlugin(ScrollTrigger);

/* --------------------------------------------------------------------------
   1. PROCEDURAL AUDIO ENGINE (Zero-dependency Web Audio + Howler ready)
   -------------------------------------------------------------------------- */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.masterGain = null;
    this.osc1 = null;
    this.osc2 = null;
    this.toggleBtn = document.getElementById('audio-toggle');
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Subtle deep nocturnal sub-drone
    this.osc1 = this.ctx.createOscillator();
    this.osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();

    this.osc1.type = 'sine';
    this.osc1.frequency.value = 55; // A1

    this.osc2.type = 'triangle';
    this.osc2.frequency.value = 82.41; // E2

    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.osc1.connect(filter);
    this.osc2.connect(filter);
    filter.connect(this.masterGain);

    this.osc1.start();
    this.osc2.start();
  }

  enable() {
    this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.masterGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.6);
    this.isPlaying = true;
    this.toggleBtn?.classList.add('is-playing');
  }

  disable() {
    if (!this.ctx) return;
    this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.3);
    this.isPlaying = false;
    this.toggleBtn?.classList.remove('is-playing');
  }

  toggle() {
    this.isPlaying ? this.disable() : this.enable();
  }

  playTick() {
    if (!this.isPlaying || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, this.ctx.currentTime + 0.045);

    gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.045);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }
}

/* --------------------------------------------------------------------------
   2. LENIS SMOOTH SCROLL & TELEMETRY SYNC
   -------------------------------------------------------------------------- */
class SmoothScrollController {
  constructor() {
    this.lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });

    this.progressBar = document.getElementById('scroll-progress-bar');
    this.percentLabel = document.getElementById('scroll-percent');
    this.scrollProgress = 0;

    this.bindEvents();
  }

  bindEvents() {
    this.lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      this.scrollProgress = e.progress || 0;

      if (this.progressBar) {
        this.progressBar.style.width = `${(this.scrollProgress * 100).toFixed(1)}%`;
      }
      if (this.percentLabel) {
        const pct = Math.round(this.scrollProgress * 100);
        this.percentLabel.textContent = `${String(pct).padStart(2, '0')}%`;
      }
    });

    gsap.ticker.add((time) => {
      this.lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    // Smooth anchor navigation
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const targetId = anchor.getAttribute('href');
        if (targetId.length > 1) {
          const targetEl = document.querySelector(targetId);
          if (targetEl) {
            e.preventDefault();
            document.getElementById('nav-drawer')?.classList.remove('is-open');
            this.lenis.scrollTo(targetEl, { offset: 0 });
          }
        }
      });
    });
  }
}

/* --------------------------------------------------------------------------
   3. PERSISTENT THREE.JS SPATIAL STAGE
   -------------------------------------------------------------------------- */
class WebGLStage {
  constructor(scrollController) {
    this.canvas = document.getElementById('webgl-canvas');
    this.scrollController = scrollController;
    if (!this.canvas || typeof THREE === 'undefined') return;

    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.clock = new THREE.Clock();

    try {
      const contextAttributes = { alpha: true, antialias: true, powerPreference: 'high-performance' };
      const context = this.canvas.getContext('webgl2', contextAttributes)
        || this.canvas.getContext('webgl', contextAttributes)
        || this.canvas.getContext('experimental-webgl', contextAttributes);
      if (!context) {
        console.warn('WebGL is unavailable; continuing without the spatial stage.');
        return;
      }

      this.initScene(context);
      this.createArchitectMesh();
      this.bindEvents();
      this.animate();
    } catch (error) {
      console.warn('WebGL spatial stage unavailable; continuing without it.', error);
      this.renderer?.dispose();
      this.renderer = null;
    }
  }

  initScene(context) {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070709, 0.045);

    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0, 14);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      context,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Rim & Accent Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambientLight);

    this.vermilionLight = new THREE.PointLight(0xff3b1d, 3.2, 30);
    this.vermilionLight.position.set(6, 4, 6);
    this.scene.add(this.vermilionLight);

    this.voltLight = new THREE.PointLight(0xd4ff00, 2.0, 30);
    this.voltLight.position.set(-6, -4, 5);
    this.scene.add(this.voltLight);
  }

  createArchitectMesh() {
    this.group = new THREE.Group();

    // Central faceted icosahedron core
    const geo = new THREE.IcosahedronGeometry(3.2, 2);
    this.basePositions = Float32Array.from(geo.attributes.position.array);

    const wireMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f6,
      wireframe: true,
      transparent: true,
      opacity: 0.16
    });

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0f1015,
      roughness: 0.25,
      metalness: 0.85,
      flatShading: true
    });

    this.wireMesh = new THREE.Mesh(geo, wireMat);
    this.coreMesh = new THREE.Mesh(geo, coreMat);
    this.coreMesh.scale.setScalar(0.96);

    this.group.add(this.wireMesh);
    this.group.add(this.coreMesh);

    // Ambient spatial particle field
    const particleCount = 420;
    const pGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      pPositions[i] = (Math.random() - 0.5) * 28;
      pPositions[i + 1] = (Math.random() - 0.5) * 28;
      pPositions[i + 2] = (Math.random() - 0.5) * 18;
    }

    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xd4ff00,
      size: 0.045,
      transparent: true,
      opacity: 0.55
    });

    this.particles = new THREE.Points(pGeo, pMat);
    this.scene.add(this.particles);
    this.scene.add(this.group);
  }

  dollyIn() {
    if (!this.camera) return;
    gsap.to(this.camera.position, {
      z: 10.5,
      duration: 1.8,
      ease: 'expo.out'
    });
  }

  bindEvents() {
    window.addEventListener('mousemove', (e) => {
      this.mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const elapsed = this.clock.getElapsedTime();
    const scroll = this.scrollController ? this.scrollController.scrollProgress : 0;

    // Smooth pointer damping
    this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.05;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.05;

    // Subtle organic vertex displacement
    const posAttr = this.wireMesh.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const ix = i * 3;
      const bx = this.basePositions[ix];
      const by = this.basePositions[ix + 1];
      const bz = this.basePositions[ix + 2];

      const wave = Math.sin(elapsed * 1.4 + bx * 1.1 + by * 1.1) * (0.12 + scroll * 0.25);
      posAttr.setXYZ(i, bx + bx * wave * 0.25, by + by * wave * 0.25, bz + bz * wave * 0.25);
    }
    posAttr.needsUpdate = true;

    // Group rotation driven by time, mouse, and scroll
    this.group.rotation.y = elapsed * 0.14 + this.mouse.x * 0.5 + scroll * Math.PI * 1.5;
    this.group.rotation.x = Math.sin(elapsed * 0.2) * 0.2 + this.mouse.y * 0.35;
    this.group.position.x = Math.sin(scroll * Math.PI) * 2.2;

    this.particles.rotation.y = -elapsed * 0.03;

    this.renderer.render(this.scene, this.camera);
  }
}

/* --------------------------------------------------------------------------
   4. CUSTOM MAGNETIC CURSOR
   -------------------------------------------------------------------------- */
class MagneticCursor {
  constructor(audioEngine) {
    this.cursor = document.getElementById('custom-cursor');
    this.label = document.getElementById('cursor-label');
    this.audio = audioEngine;
    if (!this.cursor) return;

    this.pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.target = { x: this.pos.x, y: this.pos.y };

    this.bindEvents();
    this.render();
  }

  bindEvents() {
    window.addEventListener('mousemove', (e) => {
      this.target.x = e.clientX;
      this.target.y = e.clientY;
    });

    document.querySelectorAll('[data-cursor]').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        this.cursor.classList.add('is-active');
        if (this.label) this.label.textContent = el.dataset.cursor;
        this.audio?.playTick();
      });

      el.addEventListener('mouseleave', () => {
        this.cursor.classList.remove('is-active');
        if (this.label) this.label.textContent = '';
      });
    });
  }

  render() {
    this.pos.x += (this.target.x - this.pos.x) * 0.18;
    this.pos.y += (this.target.y - this.pos.y) * 0.18;
    this.cursor.style.transform = `translate3d(${this.pos.x}px, ${this.pos.y}px, 0)`;
    requestAnimationFrame(() => this.render());
  }
}

/* --------------------------------------------------------------------------
   5. PRELOADER & HERO ENTRY SEQUENCE
   -------------------------------------------------------------------------- */
class AppBoot {
  constructor() {
    this.audio = new AudioEngine();
    this.scroll = new SmoothScrollController();
    this.webgl = new WebGLStage(this.scroll);
    this.cursor = new MagneticCursor(this.audio);

    this.initIcons();
    this.initNavigation();
    this.runPreloader();
  }

  initIcons() {
    if (typeof lucide !== 'undefined') {
      lucide.createIcons();
    }
  }

  initNavigation() {
    const menuTrigger = document.getElementById('menu-trigger');
    const drawer = document.getElementById('nav-drawer');

    menuTrigger?.addEventListener('click', () => {
      drawer?.classList.toggle('is-open');
    });

    this.audio.toggleBtn?.addEventListener('click', () => {
      this.audio.toggle();
    });
  }

  runPreloader() {
    const loader = document.getElementById('preloader');
    const counter = document.getElementById('preloader-counter');
    const progress = document.getElementById('preloader-progress');
    const percent = document.getElementById('preloader-percent');
    if (!loader || !counter || !progress) {
      document.body.classList.remove('is-loading');
      this.webgl.dollyIn();
      this.animateHero();
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 300 : 2200;
    const startTime = performance.now();

    const updateLoader = (now) => {
      const elapsed = Math.min(now - startTime, duration);
      const linear = elapsed / duration;
      const eased = 1 - Math.pow(1 - linear, 3);
      const value = Math.max(1, Math.min(100, Math.round(eased * 100)));

      counter.textContent = String(value);
      progress.style.width = `${value}%`;
      if (percent) percent.textContent = `${String(value).padStart(3, '0')}%`;

      if (value < 100) {
        requestAnimationFrame(updateLoader);
        return;
      }

      loader.classList.add('is-ready');
      window.setTimeout(() => {
        loader.classList.add('is-hidden');
        document.body.classList.remove('is-loading');
        this.webgl.dollyIn();
        this.animateHero();
      }, reducedMotion ? 100 : 450);
    };

    requestAnimationFrame(updateLoader);
  }

  animateHero() {
    const heroTitle = document.querySelector('.hero-title');
    if (heroTitle && typeof SplitType !== 'undefined') {
      const split = new SplitType(heroTitle, { types: 'lines, chars' });
      gsap.from(split.chars, {
        yPercent: 110,
        opacity: 0,
        duration: 1.0,
        stagger: 0.018,
        ease: 'expo.out'
      });
    }

    gsap.from('.hero-kicker, .hero-bottom', {
      y: 28,
      opacity: 0,
      duration: 1.0,
      stagger: 0.15,
      delay: 0.25,
      ease: 'expo.out'
    });
  }
}

// Edit this list to add, remove, or replace local gallery photographs.
const EVENT_GALLERY_IMAGES = [
  { src: 'images/demo.jpg', title: 'Event Moment 01', alt: 'NIKX event moment 01' },
  { src: 'images/demo2.jpg', title: 'Event Moment 02', alt: 'NIKX event moment 02' },
  { src: 'images/demo3.jpg', title: 'Event Moment 03', alt: 'NIKX event moment 03' },
  { src: 'images/demo4.jpg', title: 'Event Moment 04', alt: 'NIKX event moment 04' },
  { src: 'images/demo5.jpg', title: 'Event Moment 05', alt: 'NIKX event moment 05' },
  { src: 'images/demo6.jpg', title: 'Event Moment 06', alt: 'NIKX event moment 06' },
  { src: 'images/demo7.jpg', title: 'Event Moment 07', alt: 'NIKX event moment 07' },
  { src: 'images/demo8.jpg', title: 'Event Moment 08', alt: 'NIKX event moment 08' },
  { src: 'images/demo9.jpg', title: 'Event Moment 09', alt: 'NIKX event moment 09' },
  { src: 'images/demo10.jpg', title: 'Event Moment 10', alt: 'NIKX event moment 10' },
  { src: 'images/demo11.jpg', title: 'Event Moment 11', alt: 'NIKX event moment 11' },
  { src: 'images/demo12.jpg', title: 'Event Moment 12', alt: 'NIKX event moment 12' },
  { src: 'images/demo13.jpg', title: 'Event Moment 13', alt: 'NIKX event moment 13' },
  { src: 'images/demo14.jpg', title: 'Event Moment 14', alt: 'NIKX event moment 14' },
  { src: 'images/demo15.jpg', title: 'Event Moment 15', alt: 'NIKX event moment 15' },
  { src: 'images/demo16.jpg', title: 'Event Moment 16', alt: 'NIKX event moment 16' },
  { src: 'images/demo17.jpg', title: 'Event Moment 17', alt: 'NIKX event moment 17' },
  { src: 'images/demo18.jpg', title: 'Event Moment 18', alt: 'NIKX event moment 18' },
  { src: 'images/demo19.jpg', title: 'Event Moment 19', alt: 'NIKX event moment 19' },
  { src: 'images/demo20.jpg', title: 'Event Moment 20', alt: 'NIKX event moment 20' },
  { src: 'images/demo21.jpg', title: 'Event Moment 21', alt: 'NIKX event moment 21' },
  { src: 'images/demo22.jpg', title: 'Event Moment 22', alt: 'NIKX event moment 22' },
  { src: 'images/demo23.jpg', title: 'Event Moment 23', alt: 'NIKX event moment 23' },
  { src: 'images/demo24.jpg', title: 'Event Moment 24', alt: 'NIKX event moment 24' }
];

class EventGalleryCarousel {
  constructor() {
    this.section = document.getElementById('event-gallery');
    this.frame = document.getElementById('gallery-frame');
    this.caption = document.getElementById('gallery-caption');
    this.count = document.getElementById('gallery-count');
    this.pagination = document.getElementById('gallery-pagination');
    this.currentIndex = 0;
    this.timer = null;
    this.transitionTimer = null;
    this.transitionId = 0;
    this.isPaused = false;
    this.isHovered = false;
    this.isFocused = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!this.section || !this.frame || !this.caption || !this.count || !this.pagination) return;

    this.renderPagination();
    this.bindEvents();
    this.preloadNext();
    this.scheduleAutoplay();
  }

  renderPagination() {
    this.pagination.innerHTML = EVENT_GALLERY_IMAGES.map((image, index) => `
      <button
        type="button"
        class="gallery-dot${index === this.currentIndex ? ' is-active' : ''}"
        data-gallery-index="${index}"
        aria-label="Show image ${index + 1}: ${image.title}"
        aria-current="${index === this.currentIndex ? 'true' : 'false'}"
      ></button>
    `).join('');
  }

  bindEvents() {
    this.section.querySelector('#gallery-previous').addEventListener('click', () => this.goTo(this.currentIndex - 1));
    this.section.querySelector('#gallery-next').addEventListener('click', () => this.goTo(this.currentIndex + 1));
    this.pagination.addEventListener('click', (event) => {
      const button = event.target.closest('[data-gallery-index]');
      if (button) this.goTo(Number(button.dataset.galleryIndex));
    });

    this.section.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      this.isHovered = true;
      this.updatePausedState();
    });
    this.section.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      this.isHovered = false;
      this.isFocused = false;
      this.updatePausedState();
    });
    this.section.addEventListener('focusin', () => {
      this.isFocused = true;
      this.updatePausedState();
    });
    this.section.addEventListener('focusout', (event) => {
      if (!this.section.contains(event.relatedTarget)) {
        this.isFocused = false;
        this.updatePausedState();
      }
    });

    let pointerStart = null;
    this.frame.addEventListener('pointerdown', (event) => {
      pointerStart = { x: event.clientX, y: event.clientY };
    });
    this.frame.addEventListener('pointerup', (event) => {
      if (!pointerStart) return;
      const deltaX = event.clientX - pointerStart.x;
      const deltaY = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY)) {
        this.goTo(this.currentIndex + (deltaX < 0 ? 1 : -1));
      }
    });
    this.frame.addEventListener('pointercancel', () => {
      pointerStart = null;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearAutoplay();
      else this.scheduleAutoplay();
    });
    this.reducedMotion.addEventListener('change', () => this.scheduleAutoplay());
    window.addEventListener('pagehide', () => this.destroy(), { once: true });
  }

  goTo(index) {
    if (EVENT_GALLERY_IMAGES.length < 2) return;
    const targetIndex = (index + EVENT_GALLERY_IMAGES.length) % EVENT_GALLERY_IMAGES.length;
    if (targetIndex === this.currentIndex) {
      this.scheduleAutoplay();
      return;
    }

    this.clearAutoplay();
    const transitionId = ++this.transitionId;
    const item = EVENT_GALLERY_IMAGES[targetIndex];
    const incoming = new Image();
    incoming.className = 'gallery-photo gallery-photo--entering';
    incoming.alt = item.alt;
    incoming.decoding = 'async';
    let didShow = false;
    const show = () => {
      if (didShow || transitionId !== this.transitionId) return;
      didShow = true;
      this.showImage(incoming, item, targetIndex);
    };
    incoming.onload = show;
    incoming.onerror = () => {
      if (transitionId !== this.transitionId) return;
      console.warn(`Gallery image failed to load: ${item.src}`);
      this.scheduleAutoplay();
    };
    incoming.src = item.src;
    if (incoming.complete && incoming.naturalWidth > 0) {
      show();
    }
  }

  showImage(incoming, item, index) {
    this.frame.querySelectorAll('.gallery-photo--exiting').forEach((image) => image.remove());
    const outgoing = this.frame.querySelector('.gallery-photo.is-active');
    if (outgoing) {
      outgoing.classList.remove('is-active');
      if (this.reducedMotion.matches) outgoing.remove();
      else outgoing.classList.add('gallery-photo--exiting');
    }

    this.frame.insertBefore(incoming, this.frame.querySelector('.gallery-scrim'));
    this.currentIndex = index;
    this.caption.textContent = item.title;
    this.count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(EVENT_GALLERY_IMAGES.length).padStart(2, '0')}`;
    this.updatePagination();

    if (this.reducedMotion.matches) {
      incoming.classList.remove('gallery-photo--entering');
      incoming.classList.add('is-active');
    } else {
      requestAnimationFrame(() => {
        incoming.classList.remove('gallery-photo--entering');
        incoming.classList.add('is-active');
      });
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = window.setTimeout(() => {
        this.frame.querySelectorAll('.gallery-photo--exiting').forEach((image) => image.remove());
      }, 1200);
    }

    this.preloadNext();
    this.scheduleAutoplay();
  }

  updatePagination() {
    this.pagination.querySelectorAll('.gallery-dot').forEach((dot, index) => {
      const active = index === this.currentIndex;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-current', active ? 'true' : 'false');
    });
  }

  preloadNext() {
    if (EVENT_GALLERY_IMAGES.length < 2) return;
    const nextIndex = (this.currentIndex + 1) % EVENT_GALLERY_IMAGES.length;
    const preload = new Image();
    preload.src = EVENT_GALLERY_IMAGES[nextIndex].src;
  }

  scheduleAutoplay() {
    this.clearAutoplay();
    if (this.isPaused || this.reducedMotion.matches || document.hidden || EVENT_GALLERY_IMAGES.length < 2) return;
    this.timer = window.setTimeout(() => this.goTo(this.currentIndex + 1), 3500);
  }

  clearAutoplay() {
    window.clearTimeout(this.timer);
    this.timer = null;
  }

  updatePausedState() {
    this.isPaused = this.isHovered || this.isFocused;
    if (this.isPaused) this.clearAutoplay();
    else this.scheduleAutoplay();
  }

  destroy() {
    this.clearAutoplay();
    window.clearTimeout(this.transitionTimer);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.nikxApp = new AppBoot();
  window.nikxApp.experiences = new ExperiencesController(window.nikxApp.audio);
  window.nikxApp.gallery = new EventGalleryCarousel();
});

/* --------------------------------------------------------------------------
   5B. HERO SPOTLIGHT, HUB TELEMETRY & SCROLL-SCRUBBED MANIFESTO
   -------------------------------------------------------------------------- */
class HeroManifestoController {
  constructor(webglStage, audioEngine) {
    this.webgl = webglStage;
    this.audio = audioEngine;
    this.initHubSwitcher();
    this.initSpotlight();
    this.initManifestoScroll();
  }

  initHubSwitcher() {
    const pills = document.querySelectorAll('.hub-pill');
    const coordsEl = document.getElementById('hero-coords');

    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        pills.forEach((p) => p.classList.remove('is-active'));
        pill.classList.add('is-active');

        if (coordsEl && pill.dataset.coords) {
          coordsEl.textContent = pill.dataset.coords;
        }

        // Shift Three.js accent lighting subtly between Mumbai (warm vermilion) and Pune (acid volt)
        if (this.webgl?.vermilionLight && this.webgl?.voltLight) {
          const isPune = pill.dataset.hub === 'PUNE';
          gsap.to(this.webgl.vermilionLight, {
            intensity: isPune ? 2.1 : 3.8,
            duration: 0.9,
            ease: 'power2.out'
          });
          gsap.to(this.webgl.voltLight, {
            intensity: isPune ? 3.6 : 2.0,
            duration: 0.9,
            ease: 'power2.out'
          });
        }

        this.audio?.playTick();
      });
    });
  }

  initSpotlight() {
    const hero = document.getElementById('hero');
    const spotlight = document.getElementById('hero-spotlight');
    if (!hero || !spotlight) return;

    hero.addEventListener('mousemove', (e) => {
      const rect = hero.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      spotlight.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
      spotlight.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
    });
  }

  initManifestoScroll() {
    const statement = document.getElementById('manifesto-statement');
    const pinWrap = document.getElementById('manifesto-pin');

    if (statement && typeof SplitType !== 'undefined') {
      const split = new SplitType(statement, { types: 'words' });

      gsap.fromTo(
        split.words,
        { opacity: 0.16, y: 12 },
        {
          opacity: 1,
          y: 0,
          stagger: 0.04,
          ease: 'none',
          scrollTrigger: {
            trigger: pinWrap || statement,
            start: 'top 78%',
            end: 'bottom 45%',
            scrub: 0.6
          }
        }
      );
    }

    gsap.from('.pillar-card', {
      y: 36,
      opacity: 0,
      duration: 0.85,
      stagger: 0.12,
      ease: 'expo.out',
      scrollTrigger: {
        trigger: '.manifesto-pillars',
        start: 'top 82%',
        once: true
      }
    });
  }
}

/* --------------------------------------------------------------------------
   5C. CURATED EXPERIENCES SWIPER & CATEGORY FILTER
   -------------------------------------------------------------------------- */
class ExperiencesController {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.wrapper = document.getElementById('experiences-wrapper');
    this.allCards = Array.from(document.querySelectorAll('.exp-card'));
    this.counterEl = document.getElementById('exp-counter');

    if (!this.wrapper || typeof Swiper === 'undefined') return;

    this.initSwiper();
    this.initFilters();
  }

  initSwiper() {
    this.swiper = new Swiper('#experiences-swiper', {
      slidesPerView: 1.15,
      spaceBetween: 18,
      grabCursor: true,
      navigation: {
        prevEl: '#exp-prev',
        nextEl: '#exp-next'
      },
      breakpoints: {
        680: { slidesPerView: 2.15, spaceBetween: 20 },
        1120: { slidesPerView: 3.1, spaceBetween: 24 }
      },
      on: {
        init: (sw) => this.updateCounter(sw),
        slideChange: (sw) => this.updateCounter(sw)
      }
    });
  }

  updateCounter(sw) {
    if (!this.counterEl) return;
    const total = sw.slides.length || 1;
    const current = Math.min(sw.activeIndex + 1, total);
    this.counterEl.textContent = `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  }

  initFilters() {
    const buttons = document.querySelectorAll('[data-exp-filter]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        const filter = btn.dataset.expFilter;
        this.wrapper.innerHTML = '';

        const matching =
          filter === 'ALL'
            ? this.allCards
            : this.allCards.filter((card) => card.dataset.category === filter);

        matching.forEach((card) => this.wrapper.appendChild(card));

        this.swiper.destroy(true, true);
        this.initSwiper();
        this.updateCounter(this.swiper);

        if (typeof lucide !== 'undefined') lucide.createIcons();
        this.audio?.playTick();
      });
    });
  }
}

/* --------------------------------------------------------------------------
   5D. LINEUP ROSTER & MATTER.JS INTERACTIVE CULTURE PIT
   -------------------------------------------------------------------------- */
class LineupPhysicsController {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.container = document.getElementById('physics-pit');
    this.zeroGBtn = document.getElementById('physics-zero-g');
    this.shakeBtn = document.getElementById('physics-shake');
    this.zeroG = false;

    this.initRosterAnim();
    if (this.container && typeof Matter !== 'undefined') {
      this.initPhysicsWhenVisible();
    }
  }

  initRosterAnim() {
    gsap.from('.talent-card', {
      y: 34,
      opacity: 0,
      duration: 0.85,
      stagger: 0.1,
      ease: 'expo.out',
      scrollTrigger: {
        trigger: '.talent-grid',
        start: 'top 84%',
        once: true
      }
    });
  }

  initPhysicsWhenVisible() {
    ScrollTrigger.create({
      trigger: this.container,
      start: 'top 88%',
      once: true,
      onEnter: () => this.setupMatter()
    });
  }

  setupMatter() {
    const { Engine, Render, Runner, Bodies, Composite, Mouse, MouseConstraint, Body, Events } = Matter;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.engine = Engine.create();
    this.engine.gravity.y = 0.95;

    this.render = Render.create({
      element: this.container,
      engine: this.engine,
      options: {
        width,
        height,
        wireframes: false,
        background: 'transparent',
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
      }
    });

    // Boundaries
    const wallOpts = { isStatic: true, render: { visible: false } };
    const walls = [
      Bodies.rectangle(width / 2, height + 25, width + 100, 50, wallOpts),
      Bodies.rectangle(width / 2, -25, width + 100, 50, wallOpts),
      Bodies.rectangle(-25, height / 2, 50, height + 100, wallOpts),
      Bodies.rectangle(width + 25, height / 2, 50, height + 100, wallOpts)
    ];

    const tags = [
      { label: 'CORPORATE EVENTS', bg: '#FF3B1D', fg: '#F4F4F6' },
      { label: 'PHOTOGRAPHY', bg: '#D4FF00', fg: '#070709' },
      { label: 'CINEMATIC VIDEOGRAPHY', bg: '#161821', fg: '#F4F4F6', stroke: '#F4F4F6' },
      { label: 'DJ & LIVE BANDS',  bg: '#FF3B1D', fg: '#F4F4F6' },
      { label: 'STAGE & TRUSS DESIGN', bg: '#D4FF00', fg: '#070709' },
      { label: 'SOUND & LIGHTING', bg: '#161821', fg: '#D4FF00', stroke: '#D4FF00' },
      { label: 'LIVE SHADERS', bg: '#161821', fg: '#F4F4F6', stroke: '#525460' },
      { label: 'PRODUCT LAUNCHES', bg: '#F4F4F6', fg: '#070709' },
      { label: 'ARTIST MANAGEMENT', bg: '#161821', fg: '#FF3B1D', stroke: '#FF3B1D' },
      { label: 'FIREWORKS', bg: '#161821', fg: '#F4F4F6', stroke: '#F4F4F6' },
      { label: 'DJ & LIVE BANDS',  bg: '#FF3B1D', fg: '#F4F4F6' },
      { label: 'HOSPITALITY SERVICES', bg: '#F4F4F6', fg: '#070709' },
      { label: 'Event Management', bg: '#161821', fg: '#F4F4F6', stroke: '#525460' },
      { label: 'Professional Anchors', bg: '#D4FF00', fg: '#070709' },
      { label: 'Dance Performances', bg: '#D4FF00', fg: '#070709' },
      { label: 'Live Entertainment', bg: '#161821', fg: '#D4FF00', stroke: '#D4FF00' },
      { label: 'LED Video Walls',  bg: '#FF3B1D', fg: '#F4F4F6' },
      { label: 'SFX & Pyrotechnics', bg: '#161821', fg: '#F4F4F6', stroke: '#F4F4F6' },
      { label: 'Premium Catering', bg: '#161821', fg: '#FF3B1D', stroke: '#FF3B1D' },
      { label: 'Brand Activations', bg: '#161821', fg: '#D4FF00', stroke: '#D4FF00' },
      { label: 'Award Nights', bg: '#F4F4F6', fg: '#070709' },


    ];

    this.pillBodies = tags.map((tag, idx) => {
      const pillW = Math.max(132, tag.label.length * 10.5 + 34);
      const pillH = 42;
      const x = 80 + ((idx * 115) % Math.max(200, width - 160));
      const y = 35 + Math.floor(idx / 4) * 55;

      const body = Bodies.rectangle(x, y, pillW, pillH, {
        chamfer: { radius: 21 },
        restitution: 0.72,
        friction: 0.08,
        frictionAir: 0.012,
        render: {
          fillStyle: tag.bg,
          strokeStyle: tag.stroke || tag.bg,
          lineWidth: 1.5
        }
      });
      body.customTag = tag;
      return body;
    });

    Composite.add(this.engine.world, [...walls, ...this.pillBodies]);

    // Mouse / Pointer Drag Interaction
    const mouse = Mouse.create(this.render.canvas);
    mouse.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    // Allow page scrolling when wheel is used over canvas
    mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
    mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);

    const mouseConstraint = MouseConstraint.create(this.engine, {
      mouse,
      constraint: {
        stiffness: 0.18,
        render: { visible: false }
      }
    });
    Composite.add(this.engine.world, mouseConstraint);
    this.render.mouse = mouse;

    // Render crisp typography inside each physics pill
    Events.on(this.render, 'afterRender', () => {
      const ctx = this.render.context;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      this.pillBodies.forEach((b) => {
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = b.customTag.fg;
        ctx.fillText(b.customTag.label, 0, 1);
        ctx.restore();
      });
    });

    Render.run(this.render);
    this.runner = Runner.create();
    Runner.run(this.runner, this.engine);

    // Controls
    this.zeroGBtn?.addEventListener('click', () => {
      this.zeroG = !this.zeroG;
      this.engine.gravity.y = this.zeroG ? 0 : 0.95;
      this.zeroGBtn.textContent = `ZERO-G: ${this.zeroG ? 'ON' : 'OFF'}`;
      this.zeroGBtn.classList.toggle('is-active', this.zeroG);
      if (this.zeroG) {
        this.pillBodies.forEach((b) => {
          Body.setVelocity(b, { x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 5 });
        });
      }
      this.audio?.playTick();
    });

    this.shakeBtn?.addEventListener('click', () => {
      this.pillBodies.forEach((b) => {
        Body.applyForce(b, b.position, {
          x: (Math.random() - 0.5) * 0.18,
          y: -0.16 - Math.random() * 0.12
        });
      });
      this.audio?.playTick();
    });
  }
}

this.lineup = new LineupPhysicsController(this.audio);

/* --------------------------------------------------------------------------
   5E. EVENT ENQUIRY WHATSAPP HANDOFF
   -------------------------------------------------------------------------- */
class EventEnquiryController {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.form = document.getElementById('nikx-event-form');
    if (!this.form) return;
    this.bindEvents();
  }

  bindEvents() {
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!this.form.reportValidity()) return;

      const data = new FormData(this.form);
      const message = [
        'Hello NIKX EVENTS & PRODUCTION!',
        '',
        `Full Name: ${data.get('name')}`,
        `Phone Number: ${data.get('phone')}`,
        `Email Address: ${data.get('email')}`,
        `Event Type: ${data.get('eventType')}`,
        `Event Date: ${data.get('date')}`,
        `Event Location: ${data.get('location')}`,
        `Estimated Budget: ${data.get('budget') || 'Not specified'}`,
        `Message / Requirements: ${data.get('message')}`
      ].join('\n');

      this.audio?.playTick();
      window.open(`https://wa.me/917821073698?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    });
  }
}

new EventEnquiryController(window.nikxApp?.audio);