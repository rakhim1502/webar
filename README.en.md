# AR Business Card — Raximbek

> 🇺🇿 O‘zbekcha versiya: [README.md](README.md)

Scan a QR code → point the phone at the printed business card → a 3D model, an intro video and
clickable Instagram / Telegram / LinkedIn / Website buttons appear **anchored on the card**.
No app needed: it runs in the mobile browser (Android Chrome, iOS Safari).

Built with **A-Frame 1.6.0** + **MindAR.js 1.2.5** (image tracking), loaded from jsDelivr. No build step.

---

## Contents

1. [Project structure](#1-project-structure)
2. [Quick start](#2-quick-start)
3. [Add your assets](#3-add-your-assets)
4. [Compile the target image](#4-compile-the-target-image-cardjpg--targetsmind)
5. [Customize (config.js)](#5-customize-configjs)
6. [Test locally (desktop + phone)](#6-test-locally)
7. [Deploy for free](#7-deploy-for-free)
8. [Generate the QR code](#8-generate-the-qr-code)
9. [Tips for a good marker image](#9-tips-for-a-good-marker-image)
10. [Testing checklist](#10-testing-checklist)
11. [Browser / device limitations](#11-browser--device-limitations)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. Project structure

```
/index.html          The AR page: A-Frame scene + loading / hint / message overlays
/style.css           Styles for the 2D overlays
/config.js           ← YOUR SETTINGS: name, links, colours, positions of every AR element
/app.js              Logic: asset checks, placeholders, MindAR events, video, buttons
/tools/compile.html  Compiles assets/card.jpg → targets.mind in your browser
/tools/qr.html       QR code generator for your deployed URL (refuses localhost)
/tools/card-design.html  Source of the card.jpg design (edit + re-export instructions inside)
/assets/
   card.jpg          your card design (you add it)
   targets.mind      compiled tracking data (you generate it, see step 4)
   model.glb         optional 3D model      → placeholder shape if missing
   intro.mp4         optional intro video   → "coming soon" panel if missing
   icons/*.svg       social icons (included)
```

How the page works:

1. Checks HTTPS, camera support and that the libraries loaded.
2. Checks which assets exist. **No `targets.mind` = setup instructions, AR does not start.**
   A damaged or wrong-version `targets.mind` is detected too.
3. Builds the AR content from `config.js` using your files or placeholders.
4. You tap **Start AR** → camera + tracking start (the tap also lets the video play on iOS).
5. `targetFound` → content appears with a small pop animation, video plays (muted).
   `targetLost` → content hides, video pauses, the "Point your camera at the card" hint returns.

---

## 2. Quick start

```bash
# 1. Put your card design here:
#    assets/card.jpg

# 2. Start a local server in the project folder (needs Node.js)
npx serve .
#    → open http://localhost:3000/tools/compile.html, press Compile,
#      save the download as assets/targets.mind

# 3. Open http://localhost:3000 in desktop Chrome, allow the webcam,
#    and hold your card (or card.jpg on your phone screen) in front of it.
```

Then [deploy](#7-deploy-for-free) and [make the QR code](#8-generate-the-qr-code).

---

## 3. Add your assets

| File | Required | Recommendations | If missing |
|---|---|---|---|
| `assets/card.jpg` | to compile | The **exact design you print**. 1000–2000 px wide, JPG/PNG | compiler asks you to pick a file |
| `assets/targets.mind` | **yes** | Generated from card.jpg (step 4) | setup message, no AR |
| `assets/model.glb` | no | < 5 MB, low-poly. Draco compression OK | animated torus-knot placeholder in your brand colour |
| `assets/intro.mp4` | no | **H.264 + AAC**, 720p, < 10 MB, 5–30 s | designed "Intro video — coming soon" panel |

The model is **auto-scaled and centred**, so any size works. `model.size` in `config.js` sets how big it appears.
Built-in glTF animations are not played. To play them, add
[aframe-extras](https://github.com/c-frame/aframe-extras) and the `animation-mixer` component.

To convert a video to the safe format with [ffmpeg](https://ffmpeg.org/):

```bash
ffmpeg -i my-video.mov -vf "scale=1280:-2" -c:v libx264 -profile:v main -pix_fmt yuv420p \
       -c:a aac -b:a 128k -movflags +faststart assets/intro.mp4
```

---

## 4. Compile the target image (card.jpg → targets.mind)

MindAR cannot track a JPG directly. It needs the image's **feature points pre-computed** into a `.mind`
file. You must do this once, and again **every time the card design changes**.

### Option A: the included tool (recommended)

1. Start a local server (`npx serve .`). The tool doesn't work from `file://`.
2. Open `http://localhost:3000/tools/compile.html`. It loads `assets/card.jpg` automatically,
   or you can drag and drop another image.
3. Press **Compile** (10–60 s). `targets.mind` downloads automatically.
4. Move it to **`assets/targets.mind`**.

After compiling, the tool draws the detected **feature points** on your card. Many dots spread over
the whole card = good tracking. Large empty areas = weak spots (see [tips](#9-tips-for-a-good-marker-image)).

The tool uses the **same MindAR version (1.2.5)** as the AR page. `.mind` files are version-specific,
and the AR page warns you if the file came from an incompatible compiler.

### Option B: official online compiler

<https://hiukim.github.io/mind-ar-js-doc/tools/compile>. Upload card.jpg → Start → Download → save as
`assets/targets.mind`. (If the page warns about the version, use Option A.)

---

## 5. Customize (config.js)

Everything personal and every layout value is in `config.js`:

- `profile.name` / `profile.tagline`: shown on the loading screen and the AR name tag.
  The tagline is a placeholder, so replace it (e.g. "Web Developer").
- `profile.role`: shown under your name on the start screen ("Web Developer", as on the card).
- `brandColor` / `accentColor`: placeholder model, frames, loading screen.
- `socials.links`: your four links. **Set `url: ''` to hide a button.** Order = order on screen.
- `deployedUrl`: your public URL, used by the QR tool.

### Positioning AR elements

All AR elements are children of one `<a-entity mindar-image-target>`, so they stay glued to the card.
Units are relative to the card:

```
          +Y
           ↑        model (0, 0.78, 0.12)
           │        name tag (0, 0.43)
   ┌───────┼───────┐
   │       │(0,0,0)│ ──→ +X        video (1.12, 0, 0)  ← landscape screens
   │     CARD      │
   └───────────────┘   card is 1.0 wide; height = image h / w (≈ 0.57–0.65)
   [IG] [TG] [IN] [WEB]   socials (0, -0.5)
        video (0, -1.03)   ← portrait screens
   +Z points out of the card toward the camera
```

Each element (`model`, `nameTag`, `video`, `socials`) has `position`, `rotation` and `scale` strings
(`"x y z"`). The video panel switches between `position` (landscape screen) and `positionPortrait`
(portrait screen). On an upright phone, anything to the right of the card would be off-screen.
To keep it beside the card always, set both to the same value.

**Tip:** open the page with **`?debug`** (e.g. `http://localhost:3000/?debug`). It shows a green
rectangle exactly over the detected card, a red cube at its centre, an FPS panel, and `[AR]` logs in the console.

---

## 6. Test locally

The camera only works on **HTTPS** pages or on **`localhost`**.

### Desktop Chrome + webcam (easiest)

```bash
npx serve .                    # → http://localhost:3000
```

`localhost` counts as secure, so the webcam works. Show the printed card, or card.jpg on your phone
screen, to the webcam. Open DevTools → Console to see logs (add `?debug` for more).

> Prefer `npx serve` (or `npx http-server`) over `python -m http.server`. Python's server doesn't support
> HTTP *Range* requests, which iOS Safari requires for video.

### On your phone (needs HTTPS): use a tunnel

Keep `npx serve .` running, then in a second terminal:

**Cloudflare Tunnel** (free, no account):

```bash
# install: winget install Cloudflare.cloudflared   (macOS: brew install cloudflared)
cloudflared tunnel --url http://localhost:3000
# → prints https://something-random.trycloudflare.com  (open that on your phone)
```

**ngrok** (free account + authtoken required):

```bash
ngrok http 3000
# → https://xxxx.ngrok-free.app   (free plan shows a "Visit Site" warning page first; tap it)
```

To open the tunnel URL on your phone quickly, use `tools/qr.html` and tick
**"temporary test link"**. The QR is marked *TEST ONLY*, so don't print it.

Tunnel URLs change every time and stop when you close the terminal. **Never print them on cards.**

---

## 7. Deploy for free

Both options give you HTTPS automatically.

### GitHub Pages

```bash
git init
git add .
git commit -m "AR business card"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save**.
After about a minute the site is at `https://<your-username>.github.io/<repo-name>/`.

> GitHub Pages is **case-sensitive**: `Card.JPG` ≠ `card.jpg`. Use the exact lowercase names.

### Netlify

- **Drag & drop:** go to <https://app.netlify.com/drop> and drop the project folder. Done.
- **From GitHub:** *Add new site → Import from Git*, pick the repo. No build command, publish directory `/`.

You get `https://<name>.netlify.app` (renameable under *Site configuration → Change site name*).

After deploying, put the URL into `config.js` → `deployedUrl` and redeploy.

---

## 8. Generate the QR code

1. Open `https://<your-site>/tools/qr.html` (or the local copy).
2. It pre-fills `deployedUrl` from `config.js` (or the current site's address).
3. **Generate QR** → download **SVG** (best for print) or PNG.

The generator **refuses** `localhost`, LAN IPs (`192.168.x.x`, …), `.local` hosts and `http://` URLs.
It only allows tunnel addresses (ngrok, trycloudflare, …) as an explicit *TEST ONLY* code.

Command-line alternative: `npx qrcode -o qr.png "https://your-username.github.io/repo-name/"`

Print tips: at least **2 × 2 cm**, black on white, keep the white border (quiet zone), and test-scan
the printed result with an iPhone and an Android phone. If the QR is on the card itself, it is also part of the
tracking image, which is fine.

---

## 9. Tips for a good marker image

MindAR recognises the card by its **corners and fine detail**. Make it easy:

- ✅ **High contrast:** dark text and shapes on a light background (or the reverse).
- ✅ **Lots of detail spread across the whole card:** text, logo, patterns, photos, icons.
- ✅ **Asymmetric design**, so the card looks different when rotated.
- ✅ **Matte paper or matte lamination.** Glossy cards reflect lamps and lose tracking.
- ✅ Compile from the **same file you print**, so colours and layout match.
- ❌ **No repeating patterns** (grids, stripes, tiled logos). The tracker can't tell the copies apart.
- ❌ **No large empty or single-colour areas.** A plain card with a small logo tracks poorly.
- ❌ Avoid smooth gradients and blurry images. They have no "corners" to track.
- ❌ Don't use a thin border as the only detail.

After compiling, check the dot overlay in `tools/compile.html`: you want dots all over the card,
not clustered in one corner. Good lighting while scanning matters too.

---

## 10. Testing checklist

Test on real devices before printing. Expected behaviour:

| Test | Expected |
|---|---|
| Open URL on **Android Chrome** | Start screen → *Start AR* → camera prompt → camera view + hint |
| Open URL on **iOS Safari** | Same. The camera prompt may appear each visit |
| **Desktop Chrome** + webcam (`localhost`) | Same, using the webcam |
| Point at the card (**targetFound**) | Model, name tag, video and buttons pop in on the card. Hint disappears |
| Move the card away (**targetLost**) | Content disappears, video pauses, hint returns |
| **Tap** a social button | Link opens in a new tab. A toast offers a fallback link |
| Return to the AR tab | Camera resumes. Card is detected again |
| **Video** | Starts muted when the card is found. *🔇 Tap to unmute* (top-right) turns sound on |
| iOS **Low Power Mode** | Video may not autoplay. Button shows *▶️ Tap to play video* |
| Remove `model.glb` / `intro.mp4` | Placeholder shape / "coming soon" panel. No broken files |
| Remove `targets.mind` | "AR target not set up yet" with instructions. AR doesn't start |
| Deny camera permission | "Camera is not available" with fix-it steps |
| Set a social `url: ''` | That button disappears |

**What was verified during development:** automated tests in headless Chrome (desktop engine,
mobile viewport, touch events, simulated camera stream showing a test card) passed for all of these:

- compile, arReady, targetFound / targetLost / found again
- tap-to-open link, video play/pause/unmute
- placeholders for a missing or corrupt model and video
- missing, corrupt, truncated and wrong-version `targets.mind`
- denied camera, hidden social button, QR URL validation

**Real Android/iOS devices were not tested.** Use the table above on your own phones.

---

## 11. Browser / device limitations

Compatibility with every device is **not guaranteed**. Known points:

- **iOS:** camera in Safari works on iOS 11+. Other iOS browsers (Chrome, Firefox) need iOS 14.3+.
  Use an up-to-date iOS. Safari may ask for camera permission on every visit.
- **In-app browsers** (Instagram, Facebook, TikTok, sometimes Telegram) often block the camera.
  Users should choose "Open in browser". The page shows a tip when it detects one.
- **Autoplay:** video always starts muted (browser rule). Sound requires a tap. iOS Low Power Mode can
  block even muted autoplay, so the button then offers *Tap to play*.
- **Opening links** leaves the AR page. iOS may pause the camera in the background. The page tries
  to resume when you come back; if the view is frozen, reload.
- **Performance:** tracking runs on the GPU via WebGL. Old or low-end Android phones may be slow or
  laggy. Keep the model light (< 5 MB, low-poly) and the video ≤ 720p.
- **Video formats:** use H.264/AAC MP4. HEVC/H.265 and WebM won't play everywhere.
- **Lighting & paper:** dim light, strong reflections (glossy paper) or a bent card reduce tracking quality.
- **HTTPS** is mandatory on phones. Opening the page over `http://` (except localhost) shows an error.
- **One card** is tracked at a time (`maxTrack: 1`).
- **Desktop Safari/Firefox** usually work but were not a target.

---

## 12. Troubleshooting

| Problem | Fix |
|---|---|
| "AR target not set up yet" | Create `assets/targets.mind` (step 4). Check exact lowercase name |
| "targets.mind can't be used" | Re-compile with `tools/compile.html`, re-upload the whole file |
| Camera never starts | Must be HTTPS (or localhost). Check site camera permission. Leave in-app browsers |
| Card is not detected | Better light, matte card, hold it flat and fill ~50% of the screen. Improve the design (step 9) |
| Content jitters | Lower `tracking.filterMinCF` / `filterBeta` in `config.js` (more smoothing, more lag) |
| Content is offset / too big | Adjust `position` / `scale` in `config.js`. Use `?debug` to see the card outline |
| Video panel is off-screen | Change `video.positionPortrait` / `video.position` |
| Model is invisible | Check `model.glb` in <https://gltf-viewer.donmccurdy.com/>. The console shows a warning if loading fails |
| Video doesn't play on iPhone locally | Use `npx serve` (supports Range requests), not `python -m http.server` |
| `404` errors in the console for `model.glb` / `intro.mp4` | Expected when those optional files are missing: the page checks for them |
| Works on Wi-Fi tunnel, not after deploy | Check file-name case (GitHub Pages is case-sensitive) and that `assets/targets.mind` was committed |
