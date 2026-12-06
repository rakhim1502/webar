/* ==========================================================================
   app.js — AR business card logic
   --------------------------------------------------------------------------
   Flow:
     1. Environment checks (HTTPS, camera API, libraries loaded)
     2. Asset checks — which of targets.mind / model.glb / intro.mp4 exist
        • no targets.mind → show setup instructions and STOP (never fake tracking)
     3. Build the AR content from config.js (real assets or placeholders)
     4. "Start AR" tap → start MindAR (camera + tracking)
     5. targetFound → hide hint, play video   |   targetLost → show hint, pause video
   Add ?debug to the URL to see FPS stats, a card outline and console logs.
   ========================================================================== */
(function () {
  'use strict';

  const CFG = window.AR_CONFIG;
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const INK = CFG.inkColor || '#091C2B'; // navy panels in AR (name tag, video placeholder)

  const $ = (id) => document.getElementById(id);
  const scene = $('scene');
  const target = $('card-target');

  const state = {
    arReady: false,
    started: false,
    targetVisible: false,
    lostAt: 0,
    video: null,          // <video> element, only when intro.mp4 exists and is playable
    videoBlocked: false,  // true when the browser refused video.play()
    lastOpen: 0,
    cardAspect: null,     // height/width of card.jpg (only used by ?debug outline)
  };
  // Exposed for debugging in the browser console: window.arApp.state
  window.arApp = { state, config: CFG };

  const log = (...a) => { if (DEBUG) console.info('[AR]', ...a); };

  /* ======================================================================
     1. SCREEN HELPERS (loading / start / message)
     ====================================================================== */
  function showState(name) {
    ['loading', 'start', 'message'].forEach((n) => { $('state-' + n).hidden = n !== name; });
    $('steps').hidden = name === 'message'; // the 1-2-3 steps make no sense next to an error
    const screen = $('screen');
    screen.hidden = false;
    screen.classList.remove('is-hiding');
  }

  function setLoading(text) {
    showState('loading');
    $('loading-text').textContent = text;
  }

  /** Shows a message panel. `body` is trusted HTML written in this file only. */
  function showMessage(title, body, { retry = false } = {}) {
    showState('message');
    $('message-title').textContent = title;
    $('message-body').innerHTML = body;
    $('retry-btn').hidden = !retry;
    $('hint').hidden = true;
    $('unmute-btn').hidden = true;
  }

  function hideScreen() {
    const screen = $('screen');
    screen.classList.add('is-hiding');
    setTimeout(() => { screen.hidden = true; }, 350);
  }

  function applyBranding() {
    const root = document.documentElement.style;
    root.setProperty('--brand', CFG.brandColor);
    root.setProperty('--accent', CFG.accentColor);
    const name = CFG.profile.name || '';
    $('screen-name').textContent = name;
    $('fallback-name').textContent = name + '.';
    $('screen-role').textContent = CFG.profile.role || '';
    $('screen-role').hidden = !CFG.profile.role;

    // Top bar shows the website's domain (from the "website" social link), if there is one.
    const site = (CFG.socials.links || []).find((l) => l.id === 'website' && isConfiguredUrl(l.url));
    if (site) $('screen-site').textContent = new URL(site.url).hostname.replace(/^www\./, '');
    else $('screen-site').hidden = true;

    $('retry-btn').addEventListener('click', () => location.reload());
    buildHeroCard();
    buildDirectLinks();
    enableCardTilt();
  }

  /** The start screen shows the real card image; a designed stand-in if card.jpg is missing. */
  function buildHeroCard() {
    loadImage(CFG.assets.cardPreview).then((img) => {
      if (img) {
        // Match the 3D card and the AR hint frame to the card image's real proportions.
        document.documentElement.style.setProperty('--card-ratio', String(img.naturalWidth / img.naturalHeight));
        $('hero-card').src = img.src;
        $('hero-card').hidden = false;
      } else {
        $('hero-card-fallback').hidden = false;
      }
    });
  }

  /** Plain links on the start screen — they still work if the camera can't be used. */
  function buildDirectLinks() {
    const links = (CFG.socials.links || []).filter((l) => isConfiguredUrl(l.url));
    if (!links.length) return;
    const list = $('direct-list');
    links.forEach((link) => {
      const a = document.createElement('a');
      a.className = 'chip';
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const icon = document.createElement('span');
      icon.className = 'chip__icon';
      icon.style.background = link.color || CFG.brandColor;
      const img = document.createElement('img');
      img.alt = '';
      img.src = link.icon;
      img.onerror = () => { icon.textContent = (link.label || '?')[0]; img.remove(); };
      icon.appendChild(img);
      a.append(icon, document.createTextNode(link.label));
      list.appendChild(a);
    });
    $('direct-links').hidden = false;
  }

  /** On computers, the card leans gently toward the mouse pointer. */
  function enableCardTilt() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = $('card3d');
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || $('screen').hidden) return;
      const dx = e.clientX / window.innerWidth - 0.5;
      const dy = e.clientY / window.innerHeight - 0.5;
      card.style.setProperty('--ry', `${-18 + dx * 16}deg`);
      card.style.setProperty('--rx', `${16 - dy * 12}deg`);
    });
  }

  /* ======================================================================
     2. ASSET CHECKS
     ====================================================================== */

  /**
   * Returns true if `url` points to a real, non-empty file.
   * Uses HEAD (no download). Falls back to a 1-byte range request if HEAD is
   * not allowed. Rejects text/html responses: many dev servers / SPA hosts answer
   * a missing file with index.html and status 200.
   */
  async function assetExists(url) {
    if (!url) return false;
    try {
      let res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (res.status === 405 || res.status === 501) {
        res = await fetch(url, { headers: { Range: 'bytes=0-0' }, cache: 'no-store' });
      }
      if (!res.ok) return false;
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (type.includes('text/html')) return false;
      const len = res.headers.get('content-length');
      if (len !== null && Number(len) === 0) return false;
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Loads targets.mind and checks it is a complete MindAR 1.2.x file BEFORE starting AR.
   * Why: MindAR 1.2.5 fails silently inside its loader on a damaged file (tracking would
   * just never start), so we validate it ourselves and show a clear message instead.
   * Returns { exists: boolean, problem: string|null }.
   */
  async function checkTargetFile(url) {
    try {
      const res = await fetch(url, { cache: 'no-cache' }); // revalidate; MindAR's own fetch then hits the HTTP cache
      if (!res.ok) return { exists: false, problem: null };
      if ((res.headers.get('content-type') || '').toLowerCase().includes('text/html')) return { exists: false, problem: null };
      return { exists: true, problem: validateMindFile(await res.arrayBuffer()) };
    } catch (err) {
      return { exists: false, problem: null };
    }
  }

  const MIND_FORMAT_VERSION = 2; // file format written by the MindAR 1.2.x compiler

  /**
   * A .mind file is MessagePack: { v: 2, dataList: [ one entry per target ] }.
   * This walks the whole structure (without building it) so garbage, truncated uploads
   * and wrong versions are detected. Returns null if OK, otherwise a human-readable reason.
   */
  function validateMindFile(buffer) {
    const b = new Uint8Array(buffer);
    const dv = new DataView(buffer);
    if (b.length < 16) return 'the file is empty or too small';
    // Header: map(2) · "v" · <version> · "dataList" · [array]
    if (b[0] !== 0x82 || b[1] !== 0xa1 || b[2] !== 0x76) return 'it is not a MindAR target file';
    if (b[3] !== MIND_FORMAT_VERSION) {
      return `it was made for a different MindAR version (format v${b[3]}, this page needs v${MIND_FORMAT_VERSION})`;
    }
    if (b[13] === 0x90) return 'it contains no image targets';

    let p = 0;
    let pending = 1; // number of values still to read
    const skip = (n) => { p += n; if (p > b.length) throw new RangeError('truncated'); };
    const len = (bytes) => {
      const at = p;
      skip(bytes);
      return bytes === 1 ? b[at] : bytes === 2 ? dv.getUint16(at) : dv.getUint32(at);
    };
    try {
      while (pending-- > 0) {
        const t = b[p];
        skip(1);
        if (t <= 0x7f || t >= 0xe0 || t === 0xc0 || t === 0xc2 || t === 0xc3) continue; // small ints, nil, booleans
        if (t <= 0x8f) { pending += 2 * (t & 0x0f); continue; }  // fixmap
        if (t <= 0x9f) { pending += t & 0x0f; continue; }        // fixarray
        if (t <= 0xbf) { skip(t & 0x1f); continue; }             // fixstr
        switch (t) {
          case 0xc4: case 0xd9: skip(len(1)); break;             // bin8 / str8
          case 0xc5: case 0xda: skip(len(2)); break;             // bin16 / str16
          case 0xc6: case 0xdb: skip(len(4)); break;             // bin32 / str32
          case 0xc7: skip(1 + len(1)); break;                    // ext8
          case 0xc8: skip(1 + len(2)); break;                    // ext16
          case 0xc9: skip(1 + len(4)); break;                    // ext32
          case 0xcc: case 0xd0: skip(1); break;                  // uint8 / int8
          case 0xcd: case 0xd1: skip(2); break;                  // uint16 / int16
          case 0xca: case 0xce: case 0xd2: skip(4); break;       // float32 / uint32 / int32
          case 0xcb: case 0xcf: case 0xd3: skip(8); break;       // float64 / uint64 / int64
          case 0xd4: skip(2); break; case 0xd5: skip(3); break;  // fixext 1 / 2
          case 0xd6: skip(5); break; case 0xd7: skip(9); break;  // fixext 4 / 8
          case 0xd8: skip(17); break;                            // fixext 16
          case 0xdc: pending += len(2); break;                   // array16
          case 0xdd: pending += len(4); break;                   // array32
          case 0xde: pending += 2 * len(2); break;               // map16
          case 0xdf: pending += 2 * len(4); break;               // map32
          default: return 'the file is damaged';                 // 0xc1 is never valid
        }
      }
    } catch (err) {
      return 'the file is incomplete (cut off during upload or download?)';
    }
    if (p !== b.length) return 'the file is damaged (unexpected extra data)';
    return null;
  }

  function loadImage(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);   // missing icon → letter fallback, never a broken image
      img.src = url;
    });
  }

  function waitForScene() {
    return new Promise((resolve) => {
      if (scene.hasLoaded) resolve();
      else scene.addEventListener('loaded', resolve, { once: true });
    });
  }

  /* ======================================================================
     3. BUILDING THE AR CONTENT
     ====================================================================== */

  /** Creates an element, appends it, then sets attributes (objects → "a: b; c: d"). */
  function entity(tag, attrs, parent) {
    const el = document.createElement(tag);
    if (parent) parent.appendChild(el);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      el.setAttribute(key, typeof value === 'object' ? AFRAME.utils.styleParser.stringify(value) : value);
    });
    return el;
  }

  /** Creates (or reuses) a hidden <canvas> that A-Frame can use as a texture via "#id". */
  function makeCanvas(id, width, height) {
    let canvas = document.getElementById(id);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = id;
      $('texture-holder').appendChild(canvas);
    }
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /** Sets the largest font (≤ size) at which `text` fits into maxWidth. */
  function fitFont(g, text, maxWidth, weight, size) {
    let s = size;
    do {
      g.font = `${weight} ${s}px ${FONT}`;
      s -= 2;
    } while (g.measureText(text).width > maxWidth && s > 10);
  }

  /** Applies position / rotation / scale from config to an anchor + prepares the "pop-in" animation. */
  function placeAnchor(id, cfg) {
    const el = $(id);
    el.setAttribute('position', cfg.position || '0 0 0');
    el.setAttribute('rotation', cfg.rotation || '0 0 0');
    el.setAttribute('scale', cfg.scale || '1 1 1');
    const s = AFRAME.utils.coordinates.parse(cfg.scale || '1 1 1');
    const from = `${s.x * 0.4} ${s.y * 0.4} ${s.z * 0.4}`;
    el.setAttribute('animation__pop', {
      property: 'scale', from, to: `${s.x} ${s.y} ${s.z}`,
      dur: 450, easing: 'easeOutBack', startEvents: 'ar-pop',
    });
    return el;
  }

  /* ---------- 3a. 3D model (real .glb or animated placeholder) ---------- */
  function buildModel(hasModel) {
    const anchor = placeAnchor('model-anchor', CFG.model);
    const size = CFG.model.size || 0.45;

    // "spinner" rotates slowly around the vertical axis.
    const spinner = entity('a-entity', {}, anchor);
    if (CFG.model.spinSeconds > 0) {
      spinner.setAttribute('animation__spin', {
        property: 'rotation', from: '0 0 0', to: '0 360 0',
        dur: CFG.model.spinSeconds * 1000, easing: 'linear', loop: true,
      });
    }

    if (!hasModel) {
      log('model.glb not found → placeholder');
      addPlaceholderModel(spinner, size);
      return;
    }

    const model = entity('a-entity', { 'gltf-model': `url(${CFG.assets.model})` }, spinner);
    model.addEventListener('model-loaded', () => fitModel(model, size));
    model.addEventListener('model-error', (e) => {
      console.warn('[AR] model.glb failed to load, using placeholder.', e.detail);
      model.remove();
      addPlaceholderModel(spinner, size);
    });
  }

  /** Brand-coloured torus knot with an accent ring, gently bobbing. */
  function addPlaceholderModel(parent, size) {
    const bob = entity('a-entity', {
      animation__bob: {
        property: 'position', from: '0 -0.02 0', to: '0 0.02 0',
        dir: 'alternate', dur: 1600, easing: 'easeInOutSine', loop: true,
      },
    }, parent);
    entity('a-torus-knot', {
      radius: size * 0.27,
      'radius-tubular': size * 0.07,
      p: 2, q: 3,
      'segments-tubular': 128,
      material: { color: CFG.brandColor, metalness: 0.3, roughness: 0.25 },
      animation__tumble: { property: 'rotation', from: '0 0 0', to: '360 0 0', dur: 9000, easing: 'linear', loop: true },
    }, bob);
    entity('a-torus', {
      radius: size * 0.48,
      'radius-tubular': 0.006,
      'segments-tubular': 96,
      rotation: '75 0 0',
      material: { color: CFG.accentColor, shader: 'flat' },
    }, bob);
  }

  /** Scales any .glb so its largest side = `size`, and centres it on the anchor. */
  function fitModel(el, size) {
    const THREE = AFRAME.THREE;
    const root = el.getObject3D('mesh');
    if (!root) return;
    // Bounding box in the model's own space (world matrices are all-zero while
    // the card is not tracked, so Box3.setFromObject would return nothing).
    const box = new THREE.Box3();
    root.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const chain = [];
      for (let o = child; o && o !== root; o = o.parent) { o.updateMatrix(); chain.push(o.matrix); }
      const m = new THREE.Matrix4();
      for (let i = chain.length - 1; i >= 0; i--) m.multiply(chain[i]);
      box.union(child.geometry.boundingBox.clone().applyMatrix4(m));
    });
    if (box.isEmpty()) return;
    const dims = box.getSize(new THREE.Vector3());
    const scale = size / (Math.max(dims.x, dims.y, dims.z) || 1);
    const center = box.getCenter(new THREE.Vector3());
    el.object3D.scale.setScalar(scale);
    el.object3D.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    log('model fitted, scale', scale.toFixed(4));
  }

  /* ---------- 3b. Name tag ---------- */
  function buildNameTag() {
    const anchor = placeAnchor('name-anchor', CFG.nameTag);
    const name = CFG.profile.name || '';
    const tagline = CFG.profile.tagline || '';
    if (!name && !tagline) return;

    const W = 1024, H = tagline ? 250 : 170;
    const g = makeCanvas('tex-name', W, H).getContext('2d');
    roundRect(g, 0, 0, W, H, 56);
    g.globalAlpha = 0.88;
    g.fillStyle = INK;
    g.fill();
    g.globalAlpha = 1;
    const grad = g.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, CFG.brandColor);
    grad.addColorStop(1, CFG.accentColor);
    g.fillStyle = grad;
    g.fillRect(56, H - 14, W - 112, 6);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#FFFFFF';
    fitFont(g, name, W - 120, 700, 96);
    g.fillText(name, W / 2, tagline ? 96 : H / 2 - 4);
    if (tagline) {
      g.fillStyle = CFG.brandColor;
      fitFont(g, tagline, W - 120, 500, 46);
      g.fillText(tagline, W / 2, 182);
    }

    const width = CFG.nameTag.width || 0.9;
    entity('a-plane', {
      width, height: width * H / W,
      material: { shader: 'flat', src: '#tex-name', transparent: true },
    }, anchor);
  }

  /* ---------- 3c. Video panel (real intro.mp4 or designed placeholder) ---------- */
  function drawVideoPlaceholder() {
    const W = 1024, H = 576;
    const g = makeCanvas('tex-video-placeholder', W, H).getContext('2d');
    // navy panel like the card, with a gold sweep in the corner
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    const sweep = g.createLinearGradient(W * 0.6, 0, W, H);
    sweep.addColorStop(0, CFG.accentColor);
    sweep.addColorStop(1, CFG.brandColor);
    g.globalAlpha = 0.9;
    g.fillStyle = sweep;
    g.beginPath(); g.moveTo(W * 0.78, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * 0.92, H);
    g.bezierCurveTo(W * 0.98, H * 0.6, W * 0.7, H * 0.4, W * 0.78, 0); g.fill();
    g.globalAlpha = 1;
    // subtle diagonal stripes
    g.strokeStyle = 'rgba(255,255,255,0.04)';
    g.lineWidth = 18;
    for (let x = -H; x < W; x += 64) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
    // play button: gold disc, navy triangle
    g.fillStyle = CFG.brandColor;
    g.beginPath(); g.arc(W / 2, 220, 92, 0, Math.PI * 2); g.fill();
    g.fillStyle = INK;
    g.beginPath(); g.moveTo(W / 2 - 30, 172); g.lineTo(W / 2 - 30, 268); g.lineTo(W / 2 + 52, 220); g.closePath(); g.fill();
    // text
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#FFFFFF';
    g.font = `700 64px ${FONT}`;
    g.fillText('Intro video', W / 2, 382);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = `500 38px ${FONT}`;
    g.fillText('Coming soon', W / 2, 448);
    return '#tex-video-placeholder';
  }

  /** Video goes beside the card on landscape screens, below it on portrait screens. */
  function applyVideoLayout() {
    const portrait = window.innerHeight > window.innerWidth;
    const pos = portrait && CFG.video.positionPortrait ? CFG.video.positionPortrait : CFG.video.position;
    $('video-anchor').setAttribute('position', pos);
  }

  function buildVideo(hasVideo) {
    const anchor = placeAnchor('video-anchor', CFG.video);
    applyVideoLayout();
    window.addEventListener('resize', applyVideoLayout);
    const w = CFG.video.width || 1;
    const border = 0.025;

    const frame = entity('a-plane', {
      width: w + border * 2, height: w * 9 / 16 + border * 2, position: '0 0 -0.004',
      material: { shader: 'flat', color: CFG.brandColor },
    }, anchor);
    const screen = entity('a-plane', { width: w, height: w * 9 / 16 }, anchor);

    const setAspect = (ratio) => {          // ratio = height / width
      screen.setAttribute('height', w * ratio);
      frame.setAttribute('height', w * ratio + border * 2);
    };
    const usePlaceholder = () => {
      setAspect(9 / 16);
      screen.setAttribute('material', { shader: 'flat', src: drawVideoPlaceholder() });
    };

    if (!hasVideo) {
      log('intro.mp4 not found → placeholder panel');
      usePlaceholder();
      return;
    }

    // iOS needs: muted + playsinline (+ webkit-playsinline for older iOS) to play inline without a tap.
    const video = document.createElement('video');
    video.id = 'intro-video';
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('preload', 'auto');
    video.loop = CFG.video.loop !== false;
    video.src = CFG.assets.video;
    $('texture-holder').appendChild(video);

    video.addEventListener('loadedmetadata', () => {
      if (video.videoWidth) setAspect(video.videoHeight / video.videoWidth);
    });
    // Unsupported codec / corrupt file → fall back to the placeholder panel.
    video.addEventListener('error', () => {
      console.warn('[AR] intro.mp4 could not be played (codec/format?). Using placeholder.');
      state.video = null;
      $('unmute-btn').hidden = true;
      usePlaceholder();
    }, { once: true });
    ['play', 'pause', 'volumechange'].forEach((ev) => video.addEventListener(ev, updateSoundButton));

    screen.setAttribute('material', { shader: 'flat', src: '#intro-video' });
    state.video = video;
  }

  /* ---------- 3d. Social buttons ---------- */
  function isConfiguredUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const u = new URL(url);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch (e) {
      return false;
    }
  }

  /** Draws a rounded tile: brand colour, white icon, label underneath. */
  function drawButtonTexture(link, icon) {
    const S = 384;
    const id = 'tex-btn-' + link.id;
    const g = makeCanvas(id, S, S).getContext('2d');
    roundRect(g, 4, 4, S - 8, S - 8, 84);
    g.fillStyle = link.color || CFG.brandColor;
    g.fill();
    const shine = g.createLinearGradient(0, 0, 0, S);
    shine.addColorStop(0, 'rgba(255,255,255,0.22)');
    shine.addColorStop(0.55, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.stroke();

    const iconSize = S * 0.42;
    if (icon) {
      g.drawImage(icon, (S - iconSize) / 2, S * 0.15, iconSize, iconSize);
    } else {
      g.fillStyle = '#FFFFFF';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 ${Math.round(iconSize)}px ${FONT}`;
      g.fillText((link.label || '?')[0], S / 2, S * 0.15 + iconSize / 2);
    }
    g.fillStyle = '#FFFFFF';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, link.label || '', S - 48, 600, 50);
    g.fillText(link.label || '', S / 2, S * 0.8);
    return '#' + id;
  }

  async function buildSocials() {
    const anchor = placeAnchor('socials-anchor', CFG.socials);
    const links = (CFG.socials.links || []).filter((l) => isConfiguredUrl(l.url));
    const hidden = (CFG.socials.links || []).length - links.length;
    if (hidden) log(`${hidden} social button(s) hidden (no valid url in config.js)`);
    if (!links.length) return;

    const size = CFG.socials.buttonSize || 0.24;
    const gap = CFG.socials.gap || 0.05;
    const step = size + gap;
    const startX = -((links.length - 1) * step) / 2;
    const icons = await Promise.all(links.map((l) => loadImage(l.icon)));

    links.forEach((link, i) => {
      // Invisible, slightly bigger plane = the touch target (.clickable is what the raycaster tests).
      const hit = entity('a-plane', {
        class: 'clickable',
        width: step, height: step,
        position: `${startX + i * step} 0 0`,
        material: { shader: 'flat', transparent: true, opacity: 0, depthWrite: false },
        animation__down: { property: 'scale', to: '0.88 0.88 1', dur: 90, easing: 'easeOutQuad', startEvents: 'mousedown' },
        animation__up: { property: 'scale', to: '1 1 1', dur: 160, easing: 'easeOutBack', startEvents: 'mouseup, mouseleave' },
      }, anchor);
      // The visible tile sits just in front of its hit area.
      entity('a-plane', {
        width: size, height: size, position: '0 0 0.002',
        material: { shader: 'flat', src: drawButtonTexture(link, icons[i]), transparent: true },
      }, hit);

      hit.addEventListener('click', () => {
        if (!state.targetVisible) return; // ignore taps on content that is not on screen
        openLink(link);
      });
    });
  }

  /** Opens a link straight from the tap handler (counts as a user gesture → no pop-up blocker). */
  function openLink(link) {
    const now = Date.now();
    if (now - state.lastOpen < 800) return; // one tap can produce touch + mouse events
    state.lastOpen = now;
    log('open', link.url);
    window.open(link.url, '_blank', 'noopener,noreferrer');
    // With "noopener" window.open() always returns null, so we cannot detect a blocked
    // pop-up — show a short fallback link instead.
    showToast(link);
  }

  let toastTimer = 0;
  function showToast(link) {
    const toast = $('toast');
    toast.textContent = `Opening ${link.label}… `;
    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Tap here if it didn’t open';
    toast.appendChild(a);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
  }

  /* ---------- 3e. Debug outline of the card (?debug) ---------- */
  function buildDebugOutline() {
    const h = state.cardAspect || 0.6;
    entity('a-plane', {
      width: 1, height: h,
      material: { shader: 'flat', color: '#00FF88', opacity: 0.25, transparent: true, wireframe: false },
    }, $('debug-anchor'));
    entity('a-box', { width: 0.05, height: 0.05, depth: 0.05, color: '#FF0055' }, $('debug-anchor'));
  }

  /* ======================================================================
     4. VIDEO PLAYBACK + SOUND BUTTON
     ====================================================================== */
  function playVideo() {
    const video = state.video;
    if (!video) return;
    const p = video.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        state.videoBlocked = false;
        updateSoundButton();
      }).catch((err) => {
        // Typical: NotAllowedError (autoplay with sound, iOS Low Power Mode).
        if (!video.muted) {               // retry muted — muted autoplay is far more permissive
          video.muted = true;
          playVideo();
          return;
        }
        console.warn('[AR] video.play() was blocked:', err && err.name);
        state.videoBlocked = true;
        updateSoundButton();
      });
    }
  }

  function pauseVideo() {
    if (state.video && !state.video.paused) state.video.pause();
  }

  /** Called inside the "Start AR" tap: a play() during a user gesture unlocks later play() calls on iOS. */
  function primeVideo() {
    const video = state.video;
    if (!video) return;
    video.muted = true;
    const p = video.play();
    if (p && p.then) {
      p.then(() => { if (!state.targetVisible) video.pause(); }).catch(() => {});
    }
  }

  function updateSoundButton() {
    const btn = $('unmute-btn');
    const video = state.video;
    btn.hidden = !(video && state.targetVisible);
    if (!video) return;
    if (state.videoBlocked || video.paused) btn.textContent = '▶️ Tap to play video';
    else if (video.muted) btn.textContent = '🔇 Tap to unmute';
    else btn.textContent = '🔊 Sound on · tap to mute';
  }

  function onSoundButton() {
    const video = state.video;
    if (!video) return;
    if (state.videoBlocked || video.paused || video.muted) {
      video.muted = false;               // allowed: we are inside a tap handler
      const p = video.play();
      if (p && p.then) {
        p.then(() => { state.videoBlocked = false; updateSoundButton(); })
          .catch((err) => { console.warn('[AR] play with sound failed:', err && err.name); });
      }
    } else {
      video.muted = true;
    }
    updateSoundButton();
  }

  /* ======================================================================
     5. MINDAR EVENTS
     ====================================================================== */
  function onTargetFound() {
    log('targetFound');
    state.targetVisible = true;
    $('hint').hidden = true;
    // Pop-in animation, but not when tracking only flickered for a moment.
    if (Date.now() - state.lostAt > 1500) {
      ['model-anchor', 'name-anchor', 'video-anchor', 'socials-anchor'].forEach((id) => $(id).emit('ar-pop', null, false));
    }
    playVideo();
    updateSoundButton();
  }

  function onTargetLost() {
    log('targetLost');
    state.targetVisible = false;
    state.lostAt = Date.now();
    if (state.arReady) $('hint').hidden = false;
    pauseVideo();
    updateSoundButton();
  }

  /**
   * Safety net: a promise rejection before arReady means the AR engine failed to start.
   * (Damaged targets.mind files are caught earlier by validateMindFile, because MindAR's
   * loader does not reliably surface that error; watchStartup() is the final fallback.)
   */
  function onStartupRejection(event) {
    if (state.arReady) return;
    const reason = event.reason;
    console.error('[AR] startup failed:', reason);
    showMessage('Could not start image tracking', `
      <p>The AR engine failed while loading <code>${CFG.assets.target}</code>.</p>
      <p>Most likely the file is damaged or was not produced by the MindAR 1.2.x compiler.
         Re-create it with <a href="./tools/compile.html">tools/compile.html</a> and upload it again.</p>
      <p class="muted small">Details: ${escapeHtml(String((reason && reason.message) || reason))}</p>`,
    { retry: true });
  }

  function onArError(event) {
    console.error('[AR] arError', event.detail);
    showMessage('Camera is not available', `
      <p>We couldn't access your camera. To fix it:</p>
      <ol>
        <li><b>iPhone / iPad:</b> open this page in <b>Safari</b>, tap <b>aA</b> in the address bar → <i>Website Settings</i> → <i>Camera</i> → <b>Allow</b>.</li>
        <li><b>Android:</b> open in <b>Chrome</b>, tap the icon left of the address → <i>Permissions</i> → <i>Camera</i> → <b>Allow</b>.</li>
        <li>If you opened the link inside Instagram, Telegram or another app, choose <b>“Open in browser”</b>.</li>
        <li>Close other apps that may be using the camera.</li>
      </ol>`,
    { retry: true });
  }

  function onArReady() {
    log('arReady');
    window.removeEventListener('unhandledrejection', onStartupRejection);

    // A targets.mind from an incompatible compiler version loads as "0 targets" without an
    // error. Tracking would silently never work, so say so instead of pretending.
    const ar = scene.systems['mindar-image-system'];
    const dims = ar.controller && ar.controller.markerDimensions;
    if (!dims || !dims.length) {
      try { ar.stop(); } catch (e) { /* ignore */ }
      showMessage('targets.mind contains no usable target', `
        <p>The file loaded, but MindAR found no image target in it. It was probably compiled with a
           different MindAR version.</p>
        <p>Re-compile <code>assets/card.jpg</code> with <a href="./tools/compile.html">tools/compile.html</a>
           (uses MindAR 1.2.5, same as this page) and replace <code>${CFG.assets.target}</code>.</p>`,
      { retry: true });
      return;
    }

    state.arReady = true;
    hideScreen();
    if (!state.targetVisible) $('hint').hidden = false;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ======================================================================
     6. START AR (called from the "Start AR" button)
     ====================================================================== */
  function startAR() {
    if (state.started) return;
    state.started = true;
    primeVideo();
    setLoading('Starting camera… please allow camera access.');

    const ar = scene.systems['mindar-image-system'];
    // These fields are read by MindAR 1.2.5 when start() runs (see mindar-image-aframe source),
    // so config.js stays the single place for paths and tuning.
    ar.imageTargetSrc = CFG.assets.target;
    ar.filterMinCF = CFG.tracking.filterMinCF;
    ar.filterBeta = CFG.tracking.filterBeta;
    ar.missTolerance = CFG.tracking.missTolerance;
    ar.warmupTolerance = CFG.tracking.warmupTolerance;
    // MindAR's own showStats needs a global `Stats` library that its bundle does not include,
    // so for ?debug we use A-Frame's built-in stats panel instead.
    ar.showStats = false;
    if (DEBUG) {
      scene.setAttribute('stats', '');
      document.body.classList.add('is-debug');
    }

    window.addEventListener('unhandledrejection', onStartupRejection);
    watchStartup(ar);
    try {
      ar.start();
    } catch (err) {
      onStartupRejection({ reason: err });
    }
  }

  /** Updates the loading text once the camera runs, and warns if tracking never becomes ready. */
  function watchStartup(ar) {
    let cameraOnSince = 0;
    const timer = setInterval(() => {
      if (state.arReady || !$('state-message').hidden) return clearInterval(timer);
      if (!cameraOnSince && ar.video && ar.video.readyState >= 1) {
        cameraOnSince = Date.now();
        setLoading('Loading AR target…');
      }
      if (cameraOnSince && Date.now() - cameraOnSince > 45000) {
        clearInterval(timer);
        showMessage('This is taking too long', `
          <p>The camera is on, but image tracking did not start within 45 seconds.
             Your device may be too slow or out of memory. Close other tabs and try again.</p>`,
        { retry: true });
      }
    }, 1000);
  }

  /** After coming back from Instagram/Telegram etc., resume the camera feed (iOS pauses it). */
  function onVisibilityChange() {
    if (document.hidden) {
      pauseVideo();
      return;
    }
    const ar = scene.systems['mindar-image-system'];
    if (!state.arReady || !ar || !ar.video) return;
    const stream = ar.video.srcObject;
    const track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
    if (track && track.readyState === 'ended') {
      log('camera track ended → restarting AR');
      state.arReady = false;
      setLoading('Restarting camera…');
      window.addEventListener('unhandledrejection', onStartupRejection);
      try { ar.stop(); } catch (e) { /* already stopped */ }
      ar.start();
    } else if (ar.video.paused) {
      ar.video.play().catch(() => {});
    }
    if (state.targetVisible) playVideo();
  }

  /* ======================================================================
     7. BOOT
     ====================================================================== */
  function targetSetupMessage() {
    showMessage('AR target not set up yet', `
      <p>Image tracking can't start because <code>${CFG.assets.target.replace(/^\.\//, '')}</code> is missing.
         The AR content will not be shown until a compiled target exists.</p>
      <ol>
        <li>Save your business card design as <code>assets/card.jpg</code>.</li>
        <li>Open <a href="./tools/compile.html">tools/compile.html</a> and press <b>Compile</b>.</li>
        <li>Save the downloaded file as <code>assets/targets.mind</code>.</li>
        <li>Reload this page.</li>
      </ol>
      <p class="muted small">Full guide: README.md, section 4.</p>`);
  }

  async function boot() {
    applyBranding();

    if (location.protocol === 'file:') {
      return showMessage('Open this page through a web server', `
        <p>Browsers block the camera and file loading on <code>file://</code> pages.</p>
        <p>Run a local server in the project folder, e.g. <code>npx serve .</code> or
           <code>python -m http.server 8080</code>, then open <code>http://localhost:8080</code>.</p>`);
    }
    if (!window.AFRAME || !AFRAME.components['mindar-image']) {
      return showMessage('Could not load the AR libraries', `
        <p>A-Frame or MindAR did not load from the CDN. Check your internet connection and try again.</p>`,
      { retry: true });
    }
    if (!window.isSecureContext) {
      return showMessage('HTTPS is required', `
        <p>Browsers only allow camera access on <b>https://</b> pages (or <code>localhost</code>).</p>
        <p>Open the https:// version of this link.</p>`);
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return showMessage('Camera not supported here', `
        <p>This browser does not allow web pages to use the camera.
           Please open the link in <b>Safari</b> (iPhone) or <b>Chrome</b> (Android).</p>`);
    }

    setLoading('Checking files…');
    const [targetFile, hasModel, hasVideo, cardImg] = await Promise.all([
      checkTargetFile(CFG.assets.target),
      assetExists(CFG.assets.model),
      assetExists(CFG.assets.video),
      assetExists(CFG.assets.cardPreview).then((ok) => (ok ? loadImage(CFG.assets.cardPreview) : null)),
    ]);
    log('assets', JSON.stringify({ targets: targetFile, model: hasModel, video: hasVideo, card: !!cardImg }));

    if (cardImg) {
      state.cardAspect = cardImg.naturalHeight / cardImg.naturalWidth;
      $('hint-card').src = cardImg.src;
      $('hint-card').hidden = false;
    }

    if (!targetFile.exists) return targetSetupMessage();
    if (targetFile.problem) {
      return showMessage('targets.mind can’t be used', `
        <p>The AR target file exists, but ${escapeHtml(targetFile.problem)}.</p>
        <p>Re-compile <code>assets/card.jpg</code> with <a href="./tools/compile.html">tools/compile.html</a>
           (MindAR 1.2.5 — the same version as this page) and replace
           <code>${CFG.assets.target.replace(/^\.\//, '')}</code>.</p>`);
    }

    setLoading('Preparing scene…');
    await waitForScene();

    target.addEventListener('targetFound', onTargetFound);
    target.addEventListener('targetLost', onTargetLost);
    scene.addEventListener('arReady', onArReady);
    scene.addEventListener('arError', onArError);
    document.addEventListener('visibilitychange', onVisibilityChange);
    $('unmute-btn').addEventListener('click', onSoundButton);

    buildModel(hasModel);
    buildNameTag();
    buildVideo(hasVideo);
    if (DEBUG) buildDebugOutline();
    await buildSocials();

    // Proactive tip for in-app browsers that often block the camera.
    if (/Instagram|FBAN|FBAV|Line\/|Snapchat|TikTok|musical_ly/i.test(navigator.userAgent)) {
      $('screen-tip').textContent = 'If the camera doesn’t start, open this page in Safari or Chrome.';
      $('screen-tip').hidden = false;
    }

    showState('start');
    $('start-btn').addEventListener('click', startAR, { once: true });
  }

  boot().catch((err) => {
    console.error(err);
    showMessage('Something went wrong', `<p>${escapeHtml(String(err && err.message || err))}</p>`, { retry: true });
  });
})();
