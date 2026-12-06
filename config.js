/* ==========================================================================
   config.js — THE ONLY FILE YOU NEED TO EDIT
   --------------------------------------------------------------------------
   Everything personal (name, links, colours) and every layout value
   (position / rotation / scale of each AR element) lives here.

   AR coordinate system (set by MindAR, relative to your printed card):
     • The card's centre is (0, 0, 0).
     • The card is exactly 1 unit wide. Its height = image height / width
       (a standard 85×55 mm card ≈ 0.65, a 3.5×2 in card ≈ 0.57).
     • +X = right, +Y = up (towards the top edge of the card),
       +Z = out of the card towards the camera.
   So "0 0.8 0" is just above the top edge, "1.1 0 0" is right of the card.
   ========================================================================== */

window.AR_CONFIG = {
  /* ---------- Profile (shown on the loading screen and in AR) ---------- */
  profile: {
    name: 'Raximbek',
    // Shown under your name on the start screen (same as on the printed card). '' hides it.
    role: 'Fullstack Developer',
    // Placeholder tagline — replace with your own (e.g. "Web Developer").
    // Set to '' to hide it.
    tagline: 'Tap a button below to connect',
  },

  /* Brand colours (any CSS colour). Used for the placeholder model,
     the name tag, video frame and loading screen.
     Taken from the printed card: gold on navy. */
  brandColor: '#EAC57D',   // gold of the card's waves
  accentColor: '#F8D36E',  // bright gold of the logo
  inkColor: '#091C2B',     // navy background of the card (AR panels)

  /* Public URL where the site is deployed (used by tools/qr.html).
     Example: 'https://your-username.github.io/webar/'  — leave '' until deployed. */
  deployedUrl: 'https://rakhim1502.github.io/webar/',

  /* ---------- Asset paths (relative to index.html) ----------
     Missing files are detected automatically:
       target  → missing = setup instructions are shown, AR does NOT start
       model   → missing = animated placeholder shape
       video   → missing = designed "coming soon" panel
       cardPreview → only used as a thumbnail in the "point your camera" hint */
  assets: {
    target: './assets/targets.mind',
    model: './assets/model.glb',
    video: './assets/intro.mp4',
    cardPreview: './assets/card.jpg',
  },

  /* ---------- MindAR tracking tuning ----------
     Lower filterMinCF / filterBeta = less jitter but more lag.
     missTolerance = frames the card may be "missed" before targetLost fires. */
  tracking: {
    filterMinCF: 0.0001,
    filterBeta: 0.001,
    missTolerance: 5,
    warmupTolerance: 5,
  },

  /* ---------- 3D model (floats above the top edge of the card) ---------- */
  model: {
    position: '0 0.84 0.12',
    rotation: '0 0 0',
    scale: '1 1 1',
    size: 0.45,          // the model is auto-fitted so its largest side = this many card-widths
    spinSeconds: 12,     // one full turn every N seconds (0 = no spin)
  },

  /* ---------- Name tag (between the model and the card) ---------- */
  nameTag: {
    position: '0 0.46 0.02',
    rotation: '0 0 0',
    scale: '1 1 1',
    width: 0.9,
  },

  /* ---------- Video panel (next to the card) ----------
     Phones are usually held upright, and anything to the right of the card would be
     off-screen then. So there are two positions, picked automatically by screen orientation.
     Want it beside the card always? Set positionPortrait to the same value as position. */
  video: {
    position: '1.12 0 0',            // landscape screen: to the right of the card
    positionPortrait: '0 -1.03 0',   // portrait screen: below the social buttons
    rotation: '0 0 0',
    scale: '1 1 1',
    width: 1.0,          // height follows the video's aspect ratio automatically
    loop: true,
  },

  /* ---------- Social buttons (a row under the card) ---------- */
  socials: {
    position: '0 -0.5 0.02',
    rotation: '0 0 0',
    scale: '1 1 1',
    buttonSize: 0.2,     // visible tile size (card-widths) — 4 tiles + gaps ≈ the card's width
    gap: 0.06,           // space between tiles — also added to the invisible hit area
    /* Leave url as '' to hide a button. Order here = order on screen. */
    links: [
      { id: 'instagram', label: 'Instagram', color: '#E1306C', icon: './assets/icons/instagram.svg',
        url: 'https://instagram.com/rakhimovv15_' },
      { id: 'telegram',  label: 'Telegram',  color: '#229ED9', icon: './assets/icons/telegram.svg',
        url: 'https://t.me/r_15_02' },
      { id: 'linkedin',  label: 'LinkedIn',  color: '#0A66C2', icon: './assets/icons/linkedin.svg',
        url: 'https://www.linkedin.com/in/raximbek-raximov-42b99633b/' },
      { id: 'website',   label: 'Website',   color: '#111827', icon: './assets/icons/website.svg',
        url: 'https://www.rakhimdev.uz/' },
    ],
  },
};
