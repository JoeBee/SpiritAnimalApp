# Spirit Animal Detector 🦄

A kid-friendly Progressive Web App (PWA) built with **100% vanilla HTML, CSS, and JavaScript** — no frameworks, no build step, and no external APIs or AI required.

Snap a photo of your face (or pick one from your device) and watch a quick, hand-sketched **Spirit Animal** draw itself right over your face!

## Features
- **Pure Vanilla Modular Stack**: `index.html`, `styles.css`, `i18n.js`, `sounds.js`, `qr.js`, `animals.js`, `splash.js`, `share.js`, `app.js`, `manifest.json`, and `sw.js`.
- **18 Hand-Sketched Spirit Animals**: Owl, Rabbit, Wolf, Fox, Cat, Lion, Bear, Deer, Tiger, Panda, Frog, Puppy, Dragon, Unicorn, Elephant, Shark, Koala, and Butterfly.
- **18 Languages**: English, Español, Français, Deutsch, Italiano, Português, 日本語, 한국어, 中文 (简体), 中文 (繁體), Tiếng Việt, ไทย, Indonesia, Melayu, Tagalog, မြန်မာ, ខ្មែរ, and ລາວ — selectable right in the header before or after snapping a photo.
- **Playful Sounds & Spoken Names**: Synthesized Web Audio sounds for every animal plus friendly spoken animal names via built-in `speechSynthesis` for pre-readers (with persistent mute toggle).
- **Kid-Friendly Camera & Fit Controls**: Front/back camera switcher, optional **3-2-1 countdown timer**, photo picker fallback, drag/pinch/tilt-rotation alignment, 5 saved chalk colors, and dramatic **Lion Chomp / Owl Swoop** splash finales.
- **Share Cards with Scannable QR Code**: Full-size share card preview, one-tap Share, Copy, Save, and Copy link text — plus a pure-vanilla ISO QR code linking back to the app.
- **Offline-Ready PWA**: Installable on Android and iPhone/iPad (with built-in iOS install guide) and works offline once visited. Photos stay 100% on-device.

## How to Run Locally
Mobile browsers require **HTTPS** (or `localhost`) for camera access and PWA installation. Serve this folder with any static web server:

```powershell
# Using Node.js
npx serve -l 4200 .

# Or using Python
python -m http.server 4200
```

Then open `http://localhost:4200` in your browser, or visit the live GitHub Pages site at https://joebee.github.io/SpiritAnimalApp/.
