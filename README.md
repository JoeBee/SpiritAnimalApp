# Spirit Animal Snap ✨

A kid-friendly Progressive Web App (PWA) built with **100% vanilla HTML, CSS, and JavaScript** — no frameworks, no build step, and no external APIs or AI required.

Snap a photo of your face (or pick one from your device) and watch a quick, hand-sketched **Spirit Animal** draw itself right over your face!

## Features
- **Pure Vanilla Stack**: Just `index.html`, `styles.css`, `i18n.js`, `sounds.js`, `animals.js`, `app.js`, `manifest.json`, and `sw.js`.
- **18 Hand-Sketched Spirit Animals**: Owl, Rabbit, Wolf, Fox, Cat, Lion, Bear, Deer, Tiger, Panda, Frog, Puppy, Dragon, Unicorn, Elephant, Shark, Koala, and Butterfly.
- **18 Languages**: English, Español, Français, Deutsch, Italiano, Português, 日本語, 한국어, 中文 (简体), 中文 (繁體), Tiếng Việt, ไทย, Indonesia, Melayu, Tagalog, မြန်မာ, ខ្មែរ, and ລາວ — selectable before or after snapping a photo.
- **Cute Synthesized Animal Sounds**: Pure Web Audio API sounds for every animal (plus sound on/off toggle and tap-to-replay emoji button).
- **Phone Camera + Photo Picker**: Front/back camera with a kid-friendly face guide oval, plus photo upload fallback, drag/pinch alignment, 5 chalk colors, and PNG save/share.
- **Offline-Ready PWA**: Installable to a phone home screen and works offline once visited. Photos stay 100% on-device.

## How to Run Locally
Mobile browsers require **HTTPS** (or `localhost`) for camera access and PWA installation. Serve this folder with any static web server:

```powershell
# Using Node.js
npx serve -l 4200 .

# Or using Python
python -m http.server 4200
```

Then open `http://localhost:4200` in your browser! To test on a phone, host this folder on any free HTTPS static host such as GitHub Pages, Netlify, or Cloudflare Pages.
