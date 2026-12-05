# AR vizitka — Raximbek

> 🇬🇧 English version: [README.en.md](README.en.md)

QR kodni skanerlang → telefon kamerasini bosma vizitkaga qarating → vizitka ustida 3D model,
tanishtiruv videosi va bosiladigan Instagram / Telegram / LinkedIn / Website tugmalari paydo bo‘ladi.
Ular **vizitkaga “yopishgan”** holda turadi.
Ilova o‘rnatish shart emas: hammasi mobil brauzerda ishlaydi (Android Chrome, iOS Safari).

Texnologiyalar: **A-Frame 1.6.0** + **MindAR.js 1.2.5** (rasmni kuzatish — image tracking), jsDelivr CDN orqali yuklanadi.
Build (yig‘ish) bosqichi yo‘q.

---

## Mundarija

1. [Loyiha tuzilishi](#tuzilish)
2. [Tez boshlash](#tez-boshlash)
3. [O‘z fayllaringizni qo‘shish](#fayllar)
4. [Marker rasmni kompilyatsiya qilish (card.jpg → targets.mind)](#kompilyatsiya)
5. [Sozlash (config.js)](#sozlash)
6. [Lokal sinab ko‘rish (kompyuter + telefon)](#lokal-test)
7. [Bepul joylashtirish (deploy)](#deploy)
8. [QR kod yaratish](#qr-kod)
9. [Yaxshi marker rasm uchun maslahatlar](#marker-maslahatlar)
10. [Sinov ro‘yxati](#sinov)
11. [Brauzer va qurilma cheklovlari](#cheklovlar)
12. [Muammolarni hal qilish](#muammolar)

---

<a id="tuzilish"></a>
## 1. Loyiha tuzilishi

```
/index.html          AR sahifa: A-Frame sahnasi + yuklanish / maslahat / xabar oynalari
/style.css           2D oynalar (overlay) uchun uslublar
/config.js           ← SIZNING SOZLAMALARINGIZ: ism, havolalar, ranglar, AR elementlarining joylashuvi
/app.js              Mantiq: fayllarni tekshirish, o‘rinbosarlar, MindAR hodisalari, video, tugmalar
/tools/compile.html  assets/card.jpg → targets.mind faylini brauzerda kompilyatsiya qiladi
/tools/qr.html       Joylashtirilgan sayt manzili uchun QR kod generatori (localhost’ni rad etadi)
/tools/card-design.html  card.jpg vizitka dizaynining manbasi (tahrirlash va qayta eksport qilish uchun)
/assets/
   card.jpg          vizitkangiz dizayni (o‘zingiz qo‘shasiz)
   targets.mind      kuzatish ma’lumotlari (o‘zingiz yaratasiz, 4-bo‘limga qarang)
   model.glb         ixtiyoriy 3D model      → bo‘lmasa, o‘rinbosar shakl ko‘rsatiladi
   intro.mp4         ixtiyoriy video         → bo‘lmasa, “tez orada” paneli ko‘rsatiladi
   icons/*.svg       ijtimoiy tarmoq ikonkalari (tayyor)
```

Sahifa qanday ishlaydi:

1. HTTPS, kamera qo‘llab-quvvatlanishi va kutubxonalar yuklanganini tekshiradi.
2. Qaysi fayllar mavjudligini tekshiradi. **`targets.mind` bo‘lmasa — sozlash yo‘riqnomasi ko‘rsatiladi, AR ishga tushmaydi.**
   Shikastlangan yoki boshqa versiyadagi `targets.mind` ham aniqlanadi.
3. `config.js` asosida AR kontentini quradi: sizning fayllaringiz yoki o‘rinbosarlar bilan.
4. Siz **Start AR** tugmasini bosasiz → kamera va kuzatish ishga tushadi (bu bosish iOS’da videoni ijro etishga ham ruxsat beradi).
5. `targetFound` (vizitka topildi) → kontent kichik animatsiya bilan paydo bo‘ladi, video ovozsiz ijro etiladi.
   `targetLost` (vizitka yo‘qoldi) → kontent yashirinadi, video pauza qilinadi, “Kamerani vizitkaga qarating” maslahati qaytadi.

---

<a id="tez-boshlash"></a>
## 2. Tez boshlash

```bash
# 1. Vizitka dizaynini shu yerga qo‘ying:
#    assets/card.jpg

# 2. Loyiha papkasida lokal serverni ishga tushiring (Node.js kerak)
npx serve .
#    → http://localhost:3000/tools/compile.html ni oching, Compile tugmasini bosing,
#      yuklab olingan faylni assets/targets.mind sifatida saqlang

# 3. Kompyuterdagi Chrome’da http://localhost:3000 ni oching, veb-kameraga ruxsat bering
#    va vizitkani (yoki telefon ekranidagi card.jpg’ni) kameraga ko‘rsating.
```

Keyin saytni [joylashtiring](#deploy) va [QR kod yarating](#qr-kod).

---

<a id="fayllar"></a>
## 3. O‘z fayllaringizni qo‘shish

| Fayl | Majburiymi | Tavsiyalar | Bo‘lmasa nima bo‘ladi |
|---|---|---|---|
| `assets/card.jpg` | kompilyatsiya uchun | Aynan **chop etiladigan dizayn**. Kengligi 1000–2000 px, JPG/PNG | kompilyator faylni qo‘lda tanlashni so‘raydi |
| `assets/targets.mind` | **ha** | card.jpg’dan yaratiladi (4-bo‘lim) | sozlash xabari chiqadi, AR ishlamaydi |
| `assets/model.glb` | yo‘q | < 5 MB, kam poligonli. Draco siqish mumkin | brend rangingizdagi aylanuvchi torus-knot shakli |
| `assets/intro.mp4` | yo‘q | **H.264 + AAC**, 720p, < 10 MB, 5–30 soniya | “Intro video — coming soon” paneli |

Model **avtomatik o‘lchamlanadi va markazlanadi**, shuning uchun istalgan o‘lchamdagi model mos keladi.
U qanchalik katta ko‘rinishini `config.js` dagi `model.size` belgilaydi.
Modelning ichki glTF animatsiyalari ijro etilmaydi. Ularni ishlatish uchun
[aframe-extras](https://github.com/c-frame/aframe-extras) kutubxonasi va `animation-mixer` komponentini qo‘shing.

Videoni xavfsiz formatga [ffmpeg](https://ffmpeg.org/) bilan o‘tkazish:

```bash
ffmpeg -i my-video.mov -vf "scale=1280:-2" -c:v libx264 -profile:v main -pix_fmt yuv420p \
       -c:a aac -b:a 128k -movflags +faststart assets/intro.mp4
```

---

<a id="kompilyatsiya"></a>
## 4. Marker rasmni kompilyatsiya qilish (card.jpg → targets.mind)

MindAR JPG faylni to‘g‘ridan-to‘g‘ri kuzata olmaydi. Unga rasmning **xususiyat nuqtalari (feature points)**
oldindan hisoblangan `.mind` fayli kerak. Buni bir marta qilasiz va **vizitka dizayni har safar o‘zgarganda qaytadan** bajarasiz.

### A variant: loyihadagi vosita (tavsiya etiladi)

1. Lokal serverni ishga tushiring (`npx serve .`). Vosita `file://` orqali ochilganda ishlamaydi.
2. `http://localhost:3000/tools/compile.html` ni oching. U `assets/card.jpg` ni avtomatik yuklaydi,
   yoki boshqa rasmni sudrab tashlashingiz mumkin.
3. **Compile** tugmasini bosing (10–60 soniya). `targets.mind` avtomatik yuklab olinadi.
4. Uni **`assets/targets.mind`** sifatida joylashtiring.

Kompilyatsiyadan so‘ng vosita vizitkangiz ustida topilgan **xususiyat nuqtalarini** chizib ko‘rsatadi.
Butun vizitka bo‘ylab tarqalgan ko‘p nuqta = yaxshi kuzatish. Katta bo‘sh joylar = zaif nuqtalar
([maslahatlarga](#marker-maslahatlar) qarang).

Vosita AR sahifa bilan **bir xil MindAR versiyasini (1.2.5)** ishlatadi. `.mind` fayllari versiyaga bog‘liq,
va agar fayl mos kelmaydigan kompilyatorda yaratilgan bo‘lsa, AR sahifa sizni ogohlantiradi.

### B variant: rasmiy onlayn kompilyator

<https://hiukim.github.io/mind-ar-js-doc/tools/compile>. card.jpg’ni yuklang → Start → Download →
`assets/targets.mind` sifatida saqlang. (Agar sahifa versiya haqida ogohlantirsa, A variantdan foydalaning.)

---

<a id="sozlash"></a>
## 5. Sozlash (config.js)

Barcha shaxsiy ma’lumotlar va joylashuv qiymatlari `config.js` faylida:

- `profile.name` / `profile.tagline`: yuklanish ekranida va AR’dagi ism yorlig‘ida ko‘rsatiladi.
  Tagline hozircha vaqtinchalik matn — o‘zingiznikiga almashtiring (masalan, “Web Developer”).
- `profile.role`: boshlang‘ich sahifada ismingiz ostida ko‘rsatiladigan lavozim (vizitkadagi kabi “Web Developer”).
- `brandColor` / `accentColor`: o‘rinbosar model, ramkalar, yuklanish ekrani ranglari.
- `socials.links`: to‘rtta havolangiz. **Tugmani yashirish uchun `url: ''` qilib qo‘ying.** Ro‘yxatdagi tartib = ekrandagi tartib.
- `deployedUrl`: saytingizning ommaviy manzili, QR vositasi uchun ishlatiladi.

### AR elementlarini joylashtirish

Barcha AR elementlar bitta `<a-entity mindar-image-target>` ichida joylashgan, shuning uchun ular vizitkaga
bog‘langan holda qoladi. O‘lchov birligi vizitkaga nisbatan:

```
          +Y
           ↑        model (0, 0.78, 0.12)
           │        ism yorlig‘i (0, 0.43)
   ┌───────┼───────┐
   │       │(0,0,0)│ ──→ +X        video (1.12, 0, 0)  ← gorizontal (landscape) ekranda
   │   VIZITKA     │
   └───────────────┘   vizitka kengligi 1.0; balandligi = rasm balandligi / kengligi (≈ 0.57–0.65)
   [IG] [TG] [IN] [WEB]   tugmalar (0, -0.5)
        video (0, -1.03)   ← vertikal (portrait) ekranda
   +Z vizitkadan kamera tomonga yo‘nalgan
```

Har bir element (`model`, `nameTag`, `video`, `socials`) uchun `position`, `rotation` va `scale` qiymatlari bor
(`"x y z"` ko‘rinishida). Video paneli `position` (gorizontal ekran) va `positionPortrait` (vertikal ekran)
o‘rtasida avtomatik almashadi. Telefon tik ushlanganda vizitkaning o‘ng tomonidagi narsa ekrandan chiqib ketadi.
Videoni doim vizitka yonida saqlamoqchi bo‘lsangiz, ikkalasiga bir xil qiymat bering.

**Maslahat:** sahifani **`?debug`** bilan oching (masalan, `http://localhost:3000/?debug`). Bunda aniqlangan vizitka
ustida yashil to‘rtburchak, markazida qizil kub, FPS paneli va konsolda `[AR]` yozuvlari ko‘rinadi.

---

<a id="lokal-test"></a>
## 6. Lokal sinab ko‘rish

Kamera faqat **HTTPS** sahifalarda yoki **`localhost`** da ishlaydi.

### Kompyuterdagi Chrome + veb-kamera (eng oson)

```bash
npx serve .                    # → http://localhost:3000
```

`localhost` xavfsiz hisoblanadi, shuning uchun veb-kamera ishlaydi. Chop etilgan vizitkani yoki telefon ekranidagi
card.jpg’ni kameraga ko‘rsating. Yozuvlarni ko‘rish uchun DevTools → Console’ni oching (ko‘proq ma’lumot uchun `?debug` qo‘shing).

> `python -m http.server` o‘rniga `npx serve` (yoki `npx http-server`) dan foydalaning. Python serveri
> HTTP *Range* so‘rovlarini qo‘llab-quvvatlamaydi, iOS Safari esa video uchun buni talab qiladi.

### Telefonda (HTTPS kerak): tunnel orqali

`npx serve .` ishlab turgan holda, ikkinchi terminalda:

**Cloudflare Tunnel** (bepul, akkaunt shart emas):

```bash
# o‘rnatish: winget install Cloudflare.cloudflared   (macOS: brew install cloudflared)
cloudflared tunnel --url http://localhost:3000
# → https://something-random.trycloudflare.com manzilini chiqaradi (uni telefonda oching)
```

**ngrok** (bepul akkaunt + authtoken kerak):

```bash
ngrok http 3000
# → https://xxxx.ngrok-free.app   (bepul tarifda avval “Visit Site” ogohlantirish sahifasi chiqadi — uni bosing)
```

Tunnel manzilini telefonda tez ochish uchun `tools/qr.html` dan foydalaning va
**“temporary test link”** belgisini qo‘ying. QR *TEST ONLY* deb belgilanadi — uni chop etmang.

Tunnel manzillari har safar o‘zgaradi va terminalni yopganingizda ishlamay qoladi. **Ularni hech qachon vizitkaga chop etmang.**

---

<a id="deploy"></a>
## 7. Bepul joylashtirish (deploy)

Ikkala variant ham HTTPS’ni avtomatik beradi.

### GitHub Pages

```bash
git init
git add .
git commit -m "AR business card"
git branch -M main
git remote add origin https://github.com/<foydalanuvchi-nomi>/<repo-nomi>.git
git push -u origin main
```

GitHub’da: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save**.
Taxminan bir daqiqadan so‘ng sayt `https://<foydalanuvchi-nomi>.github.io/<repo-nomi>/` manzilida ochiladi.

> GitHub Pages **katta-kichik harflarni farqlaydi**: `Card.JPG` ≠ `card.jpg`. Fayl nomlarini aynan kichik harflarda yozing.

### Netlify

- **Sudrab tashlash:** <https://app.netlify.com/drop> sahifasiga o‘ting va loyiha papkasini tashlang. Tayyor.
- **GitHub’dan:** *Add new site → Import from Git*, repozitoriyni tanlang. Build buyrug‘i yo‘q, publish papkasi `/`.

Sizga `https://<nom>.netlify.app` manzili beriladi (*Site configuration → Change site name* orqali nomini o‘zgartirish mumkin).

Joylashtirgandan so‘ng manzilni `config.js` → `deployedUrl` ga yozing va qayta joylashtiring.

---

<a id="qr-kod"></a>
## 8. QR kod yaratish

1. `https://<saytingiz>/tools/qr.html` ni oching (yoki lokal nusxasini).
2. U `config.js` dagi `deployedUrl` ni (yoki joriy sayt manzilini) avtomatik to‘ldiradi.
3. **Generate QR** → **SVG** (chop etish uchun eng yaxshisi) yoki PNG formatida yuklab oling.

Generator `localhost`, lokal tarmoq IP manzillari (`192.168.x.x`, …), `.local` hostlar va `http://` manzillarni **rad etadi**.
Tunnel manzillariga (ngrok, trycloudflare, …) faqat aniq belgilangan *TEST ONLY* kod sifatida ruxsat beradi.

Buyruq satri orqali muqobil usul: `npx qrcode -o qr.png "https://foydalanuvchi-nomi.github.io/repo-nomi/"`

Chop etish bo‘yicha maslahatlar: kamida **2 × 2 sm**, oq fonda qora rangda, atrofidagi oq hoshiyani (quiet zone) saqlang
va chop etilgan natijani iPhone hamda Android telefonda skanerlab tekshiring. Agar QR vizitkaning o‘zida bo‘lsa,
u ham kuzatiladigan rasmning bir qismi bo‘ladi — bu muammo emas.

---

<a id="marker-maslahatlar"></a>
## 9. Yaxshi marker rasm uchun maslahatlar

MindAR vizitkani uning **burchaklari va mayda detallari** orqali taniydi. Unga yordam bering:

- ✅ **Yuqori kontrast:** och fonda to‘q matn va shakllar (yoki aksincha).
- ✅ **Butun vizitka bo‘ylab ko‘p detal:** matn, logotip, naqshlar, fotosuratlar, ikonkalar.
- ✅ **Nosimmetrik dizayn**, shunda vizitka aylantirilganda boshqacha ko‘rinadi.
- ✅ **Mat qog‘oz yoki mat laminatsiya.** Yaltiroq vizitkalar chiroq nurini qaytaradi va kuzatish yo‘qoladi.
- ✅ **Chop etiladigan faylning o‘zidan** kompilyatsiya qiling, shunda ranglar va joylashuv mos keladi.
- ❌ **Takrorlanuvchi naqshlar bo‘lmasin** (to‘r, chiziqlar, qayta-qayta takrorlangan logotip). Kuzatuvchi nusxalarni farqlay olmaydi.
- ❌ **Katta bo‘sh yoki bir rangli maydonlar bo‘lmasin.** Kichik logotipli oddiy vizitka yomon kuzatiladi.
- ❌ Silliq gradiyentlar va xira rasmlardan qoching. Ularda kuzatish uchun “burchaklar” yo‘q.
- ❌ Yagona detal sifatida faqat ingichka ramkadan foydalanmang.

Kompilyatsiyadan so‘ng `tools/compile.html` dagi nuqtalarni tekshiring: nuqtalar bir burchakda to‘planmasdan,
butun vizitka bo‘ylab tarqalgan bo‘lishi kerak. Skanerlashda yaxshi yorug‘lik ham muhim.

---

<a id="sinov"></a>
## 10. Sinov ro‘yxati

Chop etishdan oldin haqiqiy qurilmalarda sinab ko‘ring. Kutilayotgan natijalar:

| Sinov | Kutilgan natija |
|---|---|
| Manzilni **Android Chrome** da ochish | Boshlang‘ich ekran → *Start AR* → kamera ruxsati so‘raladi → kamera ko‘rinishi + maslahat |
| Manzilni **iOS Safari** da ochish | Xuddi shunday. Kamera ruxsati har tashrifda so‘ralishi mumkin |
| Kompyuterdagi **Chrome** + veb-kamera (`localhost`) | Xuddi shunday, veb-kamera orqali |
| Kamerani vizitkaga qaratish (**targetFound**) | Model, ism yorlig‘i, video va tugmalar vizitka ustida paydo bo‘ladi. Maslahat yo‘qoladi |
| Vizitkani olib qo‘yish (**targetLost**) | Kontent yo‘qoladi, video pauza qilinadi, maslahat qaytadi |
| Ijtimoiy tarmoq tugmasini **bosish** | Havola yangi oynada ochiladi. Zaxira havolali kichik xabar chiqadi |
| AR oynasiga qaytish | Kamera davom etadi. Vizitka yana aniqlanadi |
| **Video** | Vizitka topilganda ovozsiz boshlanadi. *🔇 Tap to unmute* (o‘ng yuqori burchakda) ovozni yoqadi |
| iOS **Quvvatni tejash rejimi** (Low Power Mode) | Video avtomatik boshlanmasligi mumkin. Tugma *▶️ Tap to play video* ni ko‘rsatadi |
| `model.glb` / `intro.mp4` ni olib tashlash | O‘rinbosar shakl / “coming soon” paneli. Buzilgan fayllar yo‘q |
| `targets.mind` ni olib tashlash | Yo‘riqnoma bilan “AR target not set up yet” xabari. AR ishga tushmaydi |
| Kameraga ruxsat bermaslik | Tuzatish bosqichlari bilan “Camera is not available” xabari |
| Ijtimoiy tarmoq uchun `url: ''` qilish | O‘sha tugma yo‘qoladi |

**Ishlab chiqish davomida nimalar tekshirildi:** headless Chrome’dagi avtomatik testlar (kompyuter brauzeri dvigateli,
mobil ekran o‘lchami, teginish hodisalari, sinov vizitkasini ko‘rsatuvchi simulyatsiya qilingan kamera) quyidagilarning
barchasi uchun muvaffaqiyatli o‘tdi:

- kompilyatsiya, arReady, targetFound / targetLost / qayta topilish
- bosish orqali havolani ochish, videoni ijro etish / pauza / ovozni yoqish
- yo‘q yoki shikastlangan model va video uchun o‘rinbosarlar
- yo‘q, shikastlangan, chala yuklangan va boshqa versiyadagi `targets.mind`
- kameraga ruxsat berilmasligi, yashirilgan tugma, QR manzilini tekshirish

**Haqiqiy Android/iOS qurilmalarida sinov o‘tkazilmagan.** Yuqoridagi jadvalni o‘z telefonlaringizda bajaring.

---

<a id="cheklovlar"></a>
## 11. Brauzer va qurilma cheklovlari

Barcha qurilmalarda ishlashi **kafolatlanmaydi**. Ma’lum holatlar:

- **iOS:** Safari’da kamera iOS 11+ da ishlaydi. Boshqa iOS brauzerlari (Chrome, Firefox) uchun iOS 14.3+ kerak.
  iOS’ning so‘nggi versiyasidan foydalaning. Safari har tashrifda kamera ruxsatini so‘rashi mumkin.
- **Ilova ichidagi brauzerlar** (Instagram, Facebook, TikTok, ba’zan Telegram) ko‘pincha kamerani bloklaydi.
  Foydalanuvchi “Brauzerda ochish” (Open in browser) ni tanlashi kerak. Sahifa Instagram, Facebook yoki TikTok
  brauzerini aniqlasa, maslahat ko‘rsatadi (Telegram aniqlanmaydi).
- **Avtomatik ijro:** video doim ovozsiz boshlanadi (brauzer qoidasi). Ovoz uchun bosish kerak. iOS’ning quvvatni
  tejash rejimi ovozsiz avtomatik ijroni ham bloklashi mumkin, shunda tugma *Tap to play* ni taklif qiladi.
- **Havolalarni ochish** AR sahifasidan chiqib ketadi. iOS fonda kamerani to‘xtatib qo‘yishi mumkin. Qaytganingizda
  sahifa kamerani qayta yoqishga harakat qiladi; agar tasvir qotib qolsa, sahifani yangilang.
- **Tezlik:** kuzatish WebGL orqali GPU’da ishlaydi. Eski yoki arzon Android telefonlarda sekin ishlashi mumkin.
  Modelni yengil (< 5 MB, kam poligonli), videoni esa ≤ 720p qiling.
- **Video formatlari:** H.264/AAC MP4 dan foydalaning. HEVC/H.265 va WebM hamma joyda ishlamaydi.
- **Yorug‘lik va qog‘oz:** xira yorug‘lik, kuchli yaltirash (yaltiroq qog‘oz) yoki bukilgan vizitka kuzatish sifatini pasaytiradi.
- Telefonlarda **HTTPS** majburiy. Sahifani `http://` orqali ochish (localhost’dan tashqari) xatolik ko‘rsatadi.
- Bir vaqtda faqat **bitta vizitka** kuzatiladi (`maxTrack: 1`).
- **Kompyuterdagi Safari/Firefox** odatda ishlaydi, lekin asosiy maqsad emas edi.

---

<a id="muammolar"></a>
## 12. Muammolarni hal qilish

| Muammo | Yechim |
|---|---|
| “AR target not set up yet” | `assets/targets.mind` faylini yarating (4-bo‘lim). Nomi aynan kichik harflarda ekanini tekshiring |
| “targets.mind can’t be used” | `tools/compile.html` bilan qayta kompilyatsiya qiling, faylni to‘liq qayta yuklang |
| Kamera umuman ishga tushmaydi | HTTPS (yoki localhost) bo‘lishi shart. Saytning kamera ruxsatini tekshiring. Ilova ichidagi brauzerdan chiqing |
| Vizitka aniqlanmayapti | Yorug‘likni yaxshilang, mat vizitka ishlating, uni tekis tutib ekranning ~50% qismini egallating. Dizaynni yaxshilang (9-bo‘lim) |
| Kontent titrayapti | `config.js` da `tracking.filterMinCF` / `filterBeta` ni kamaytiring (ko‘proq silliqlik, lekin biroz kechikish) |
| Kontent siljigan / juda katta | `config.js` da `position` / `scale` ni o‘zgartiring. Vizitka chegarasini ko‘rish uchun `?debug` dan foydalaning |
| Video paneli ekrandan chiqib ketgan | `video.positionPortrait` / `video.position` ni o‘zgartiring |
| Model ko‘rinmayapti | `model.glb` ni <https://gltf-viewer.donmccurdy.com/> da tekshiring. Yuklashda xato bo‘lsa, konsolda ogohlantirish chiqadi |
| Lokal serverda video iPhone’da ijro etilmaydi | `python -m http.server` emas, `npx serve` dan foydalaning (Range so‘rovlarini qo‘llab-quvvatlaydi) |
| Konsolda `model.glb` / `intro.mp4` uchun `404` xatolari | Bu ixtiyoriy fayllar yo‘q bo‘lsa, bu normal holat: sahifa ularning mavjudligini tekshiradi |
| Tunnelda ishlaydi, lekin joylashtirgandan keyin ishlamaydi | Fayl nomlaridagi harflar katta-kichikligini tekshiring (GitHub Pages farqlaydi) va `assets/targets.mind` commit qilinganini tekshiring |
