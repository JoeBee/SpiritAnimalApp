/**
 * Spirit Animal Snap — Main Vanilla JS Controller
 * Camera capture, photo upload, animated sketch reveal, touch drag/pinch,
 * playful Web Audio chimes, PNG export/share, and PWA registration.
 */

(function () {
  'use strict';

  const CANVAS_W = 750;
  const CANVAS_H = 1000;

  // Matches the dashed SVG guide oval in index.html (viewBox 300x400: cx=150, cy=216, rx=75, ry=98)
  const DEFAULT_FACE = {
    cx: CANVAS_W * 0.5,
    cy: CANVAS_H * 0.54,
    rx: CANVAS_W * 0.25,
    ry: CANVAS_H * 0.245
  };

  // DOM References
  const cameraView = document.getElementById('cameraView');
  const resultView = document.getElementById('resultView');
  const video = document.getElementById('cameraVideo');
  const faceGuide = document.getElementById('faceGuide');
  const flashOverlay = document.getElementById('flashOverlay');
  const cameraFallback = document.getElementById('cameraFallback');
  const fallbackTitle = document.getElementById('fallbackTitle');
  const fallbackMsg = document.getElementById('fallbackMsg');

  const snapBtn = document.getElementById('snapBtn');
  const flipCameraBtn = document.getElementById('flipCameraBtn');
  const cameraModeBtn = document.getElementById('cameraModeBtn');
  const cameraModeIcon = document.getElementById('cameraModeIcon');
  const cameraModeLabel = document.getElementById('cameraModeLabel');
  const photosBtnLabel = document.getElementById('photosBtnLabel');
  const flipCameraLabel = document.getElementById('flipCameraLabel');
  const retryCameraBtn = document.getElementById('retryCameraBtn');
  const photoUploadInput = document.getElementById('photoUploadInput');
  const photoUploadFallback = document.getElementById('photoUploadFallback');

  const resultCanvas = document.getElementById('resultCanvas');
  const resultCtx = resultCanvas.getContext('2d');
  const animalBanner = document.getElementById('animalBanner');
  const animalSoundBtn = document.getElementById('animalSoundBtn');
  const animalEmoji = document.getElementById('animalEmoji');
  const animalTitle = document.getElementById('animalTitle');
  const animalDesc = document.getElementById('animalDesc');
  const animalPicker = document.getElementById('animalPicker');
  const surpriseBtn = document.getElementById('surpriseBtn');
  const dragHint = document.getElementById('dragHint');

  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const resetFitBtn = document.getElementById('resetFitBtn');
  const retakeBtn = document.getElementById('retakeBtn');
  const saveBtn = document.getElementById('saveBtn');

  const soundBtn = document.getElementById('soundBtn');
  const soundIcon = document.getElementById('soundIcon');
  const installBtn = document.getElementById('installBtn');
  const toastEl = document.getElementById('toast');
  const ptrIndicator = document.getElementById('ptrIndicator');
  const ptrIcon = document.getElementById('ptrIcon');
  const ptrText = document.getElementById('ptrText');
  const splashScreen = document.getElementById('splashScreen');
  const splashCanvas = document.getElementById('splashCanvas');
  const shareModal = document.getElementById('shareModal');
  const shareModalTitle = document.getElementById('shareModalTitle');
  const closeShareBtn = document.getElementById('closeShareBtn');
  const sharePhotoBtn = document.getElementById('sharePhotoBtn');
  const sharePhotoLabel = document.getElementById('sharePhotoLabel');
  const copyShareBtn = document.getElementById('copyShareBtn');
  const copyShareLabel = document.getElementById('copyShareLabel');
  const downloadPhotoBtn = document.getElementById('downloadPhotoBtn');
  const downloadPhotoLabel = document.getElementById('downloadPhotoLabel');
  const copyLinkTextBtn = document.getElementById('copyLinkTextBtn');
  const expandImageBtn = document.getElementById('expandImageBtn');
  const fullscreenModal = document.getElementById('fullscreenModal');
  const fullscreenImage = document.getElementById('fullscreenImage');
  const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
  const fullscreenCopyBtn = document.getElementById('fullscreenCopyBtn');
  const fullscreenCopyLabel = document.getElementById('fullscreenCopyLabel');
  const colorDots = Array.from(document.querySelectorAll('.color-dot'));
  const languageSelects = [
    document.getElementById('headerLanguageSelect'),
    document.getElementById('languageSelect')
  ].filter(Boolean);

  // Translatable label references
  const appTitleEl = document.getElementById('appTitle');
  const installLabelEl = document.getElementById('installLabel');
  const guideBubbleEl = document.getElementById('guideBubble');
  const snapLabelEl = document.getElementById('snapLabel');
  const useCameraLabelEl = document.getElementById('useCameraLabel');
  const pickPhotoLabelEl = document.getElementById('pickPhotoLabel');
  const newPhotoLabelEl = document.getElementById('newPhotoLabel');
  const savePicLabelEl = document.getElementById('savePicLabel');

  // Offscreen canvas storing the clean captured photo (without lines)
  const photoBuffer = document.createElement('canvas');
  photoBuffer.width = CANVAS_W;
  photoBuffer.height = CANVAS_H;
  const photoCtx = photoBuffer.getContext('2d');

  // Application State
  const state = {
    stream: null,
    facingMode: 'user',
    activeDeviceId: null,
    isMirrored: true,
    isSwitchingCamera: false,
    soundEnabled: true,
    audioCtx: null,
    deferredInstallPrompt: null,
    lang: 'en',
    fallbackKind: 'default',
    currentAnimal: window.SPIRIT_ANIMALS[0],
    sketchColor: '#FFFDF7',
    face: { ...DEFAULT_FACE },
    baseFace: { ...DEFAULT_FACE },
    animId: null,
    animProgress: 1,
    hasMovedLines: false
  };

  // --- Translations (i18n) ---
  function getDict() {
    const all = window.SPIRIT_TRANSLATIONS || {};
    return all[state.lang] || all.en;
  }

  function getAnimalCopy(animal) {
    const dict = getDict();
    const entry = dict && dict.animals && dict.animals[animal.id];
    if (entry) {
      return { name: entry[0], title: entry[1], description: entry[2] };
    }
    return { name: animal.name, title: animal.title, description: animal.description };
  }

  function detectInitialLanguage() {
    const all = window.SPIRIT_TRANSLATIONS || {};
    try {
      const saved = localStorage.getItem('spiritAnimalLang');
      if (saved && all[saved]) return saved;
    } catch (_) {}
    const raw = (navigator.language || 'en').toLowerCase();
    if ((raw === 'zh-tw' || raw === 'zh-hk' || raw === 'zh-mo' || raw.includes('hant')) && all['zh-TW']) {
      return 'zh-TW';
    }
    if (raw.startsWith('fil') && all.tl) {
      return 'tl';
    }
    const base = raw.slice(0, 2);
    return all[base] ? base : 'en';
  }

  function updateFallbackTexts() {
    const d = getDict();
    if (state.fallbackKind === 'https') {
      fallbackTitle.textContent = d.cameraHttpsTitle;
      fallbackMsg.textContent = d.cameraHttpsMsg;
    } else if (state.fallbackKind === 'denied') {
      fallbackTitle.textContent = d.cameraDeniedTitle;
      fallbackMsg.textContent = d.cameraDeniedMsg;
    } else if (state.fallbackKind === 'missing') {
      fallbackTitle.textContent = d.cameraMissingTitle;
      fallbackMsg.textContent = d.cameraMissingMsg;
    } else {
      fallbackTitle.textContent = d.fallbackTitle;
      fallbackMsg.textContent = d.fallbackMsg;
    }
  }

  function applyLanguage(langCode) {
    const all = window.SPIRIT_TRANSLATIONS || {};
    state.lang = all[langCode] ? langCode : 'en';
    document.documentElement.lang = state.lang;
    try {
      localStorage.setItem('spiritAnimalLang', state.lang);
    } catch (_) {}

    languageSelects.forEach((sel) => {
      if (sel.value !== state.lang) sel.value = state.lang;
    });

    const d = getDict();
    appTitleEl.textContent = d.appTitle;
    installLabelEl.textContent = d.install;
    guideBubbleEl.textContent = d.guideBubble;
    snapLabelEl.textContent = d.snap;
    useCameraLabelEl.textContent = d.useCamera;
    pickPhotoLabelEl.textContent = d.pickPhoto;
    dragHint.textContent = d.dragHint;
    newPhotoLabelEl.textContent = d.newPhoto;
    savePicLabelEl.textContent = d.savePic;
    if (shareModalTitle) shareModalTitle.textContent = `🦄 ${d.shareModalTitle}`;
    if (sharePhotoLabel) sharePhotoLabel.textContent = d.shareBtn;
    if (copyShareLabel) copyShareLabel.textContent = d.copyBtn;
    if (fullscreenCopyLabel) fullscreenCopyLabel.textContent = d.copyBtn;
    if (downloadPhotoLabel) downloadPhotoLabel.textContent = d.downloadPhotoBtn;
    if (copyLinkTextBtn) copyLinkTextBtn.textContent = d.copyLinkTextBtn;
    if (photosBtnLabel) photosBtnLabel.textContent = d.photosBtn;
    if (flipCameraLabel) flipCameraLabel.textContent = d.flipCamera;
    updateCameraModeUI();
    updateFallbackTexts();

    // Update animal picker labels and active banner without restarting animation
    const chips = animalPicker.querySelectorAll('.animal-chip');
    chips.forEach((chip) => {
      const animal = window.SPIRIT_ANIMALS.find((a) => a.id === chip.dataset.id);
      if (animal) {
        const labelSpan = chip.querySelector('.chip-name');
        if (labelSpan) labelSpan.textContent = getAnimalCopy(animal).name;
      }
    });

    const copy = getAnimalCopy(state.currentAnimal);
    animalTitle.textContent = copy.title;
    animalDesc.textContent = copy.description;
  }

  function initLanguageDropdown() {
    const all = window.SPIRIT_TRANSLATIONS || {};
    state.lang = detectInitialLanguage();
    languageSelects.forEach((sel) => {
      sel.innerHTML = '';
      Object.keys(all).forEach((code) => {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = all[code].label;
        sel.appendChild(opt);
      });
      sel.value = state.lang;
      sel.addEventListener('change', () => {
        playPop();
        applyLanguage(sel.value);
      });
    });
  }

  // --- Playful Vanilla Web Audio Helpers (delegated to sounds.js) ---
  function playShutterSound() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) {
      window.SPIRIT_SOUNDS.playShutter();
    }
  }

  function playMagicChime() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) {
      window.SPIRIT_SOUNDS.playMagicChime();
    }
  }

  function playPop() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) {
      window.SPIRIT_SOUNDS.playPop();
    }
  }

  function playCurrentAnimalSound(animal) {
    if (state.soundEnabled && window.SPIRIT_SOUNDS && animal) {
      window.SPIRIT_SOUNDS.playAnimalSound(animal.id);
    }
  }

  // --- Toast Helper ---
  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2400);
  }

  // --- Camera Handling ---
  function updateCameraModeUI() {
    const d = getDict();
    const isRear = state.facingMode === 'environment';
    if (cameraModeIcon) cameraModeIcon.textContent = isRear ? '📷' : '🤳';
    if (cameraModeLabel) cameraModeLabel.textContent = isRear ? d.camBack : d.camFront;
  }

  function stopCamera() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
    video.srcObject = null;
  }

  function showCameraFallback(kind) {
    state.fallbackKind = kind;
    updateFallbackTexts();
    cameraFallback.classList.remove('hidden');
    faceGuide.classList.add('hidden');
    if (cameraModeBtn) cameraModeBtn.classList.add('hidden');
  }

  function hideCameraFallback() {
    cameraFallback.classList.add('hidden');
    faceGuide.classList.remove('hidden');
    if (cameraModeBtn) cameraModeBtn.classList.remove('hidden');
  }

  async function openStreamForMode(desiredMode, previousDeviceId) {
    const baseDims = { width: { ideal: 1080 }, height: { ideal: 1440 } };

    // 1) Try exact facingMode first (most reliable on iOS Safari & Android Chrome)
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: Object.assign({ facingMode: { exact: desiredMode } }, baseDims),
        audio: false
      });
    } catch (err) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        throw err;
      }
    }

    // 2) Fallback: enumerate video devices and pick the opposite camera by label or deviceId
    if (navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (cams.length > 1) {
          const wantRear = desiredMode === 'environment';
          const rearRx = /back|rear|environment|world|traseira|trasera|arrière|rück/i;
          const frontRx = /front|user|selfie|facetime|frontal/i;
          const chosen =
            cams.find((c) => c.deviceId !== previousDeviceId && (wantRear ? rearRx.test(c.label) : frontRx.test(c.label))) ||
            cams.find((c) => c.deviceId !== previousDeviceId);
          if (chosen && chosen.deviceId) {
            return await navigator.mediaDevices.getUserMedia({
              video: Object.assign({ deviceId: { exact: chosen.deviceId } }, baseDims),
              audio: false
            });
          }
        }
      } catch (_) {}
    }

    // 3) Final fallback: ideal facingMode (works on single-camera laptops/devices)
    return await navigator.mediaDevices.getUserMedia({
      video: Object.assign({ facingMode: { ideal: desiredMode } }, baseDims),
      audio: false
    });
  }

  async function startCamera(opts) {
    const isFlip = Boolean(opts && opts.isFlip);
    const prevDeviceId = state.activeDeviceId;
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showCameraFallback('https');
      return;
    }

    // Brief pause when flipping so mobile hardware releases the previous sensor cleanly
    if (isFlip) {
      await new Promise((r) => setTimeout(r, 120));
    }

    try {
      const stream = await openStreamForMode(state.facingMode, prevDeviceId);
      state.stream = stream;

      const track = stream.getVideoTracks()[0];
      const settings = track && track.getSettings ? track.getSettings() : {};
      const newDeviceId = settings.deviceId || null;

      // Reflect actual camera facing mode when the browser reports it
      if (settings.facingMode === 'environment' || settings.facingMode === 'user') {
        state.facingMode = settings.facingMode;
      }
      state.activeDeviceId = newDeviceId;
      state.isMirrored = state.facingMode === 'user';

      video.srcObject = stream;
      video.classList.toggle('mirrored', state.isMirrored);
      await video.play();
      hideCameraFallback();
      updateCameraModeUI();

      if (isFlip) {
        const d = getDict();
        if (prevDeviceId && newDeviceId && prevDeviceId === newDeviceId) {
          showToast(d.toastOneCam);
        } else {
          showToast(state.facingMode === 'environment' ? d.toastBackCam : d.toastFrontCam);
        }
      }
    } catch (err) {
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      showCameraFallback(denied ? 'denied' : 'missing');
    }
  }

  async function handleFlipCamera() {
    if (state.isSwitchingCamera) return;
    state.isSwitchingCamera = true;
    playPop();
    state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
    updateCameraModeUI();
    try {
      await startCamera({ isFlip: true });
    } finally {
      state.isSwitchingCamera = false;
    }
  }

  // Draw any image or video source into photoBuffer using cover-fit cropping
  function drawCoverToPhotoBuffer(source, srcW, srcH, mirrorX) {
    const targetAspect = CANVAS_W / CANVAS_H;
    const srcAspect = srcW / srcH;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (srcAspect > targetAspect) {
      sw = srcH * targetAspect;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / targetAspect;
      sy = (srcH - sh) / 2;
    }

    photoCtx.save();
    photoCtx.fillStyle = '#1F1A3D';
    photoCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    if (mirrorX) {
      photoCtx.translate(CANVAS_W, 0);
      photoCtx.scale(-1, 1);
    }
    photoCtx.drawImage(source, sx, sy, sw, sh, 0, 0, CANVAS_W, CANVAS_H);
    photoCtx.restore();
  }

  // Optional progressive enhancement: if the browser natively provides FaceDetector,
  // gently center the sketch over the detected face. Otherwise keep the face guide oval.
  async function autoFitFaceIfSupported() {
    state.baseFace = { ...DEFAULT_FACE };
    state.face = { ...DEFAULT_FACE };

    if (!('FaceDetector' in window)) return;
    try {
      const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      const faces = await detector.detect(photoBuffer);
      if (faces && faces.length > 0) {
        const box = faces[0].boundingBox;
        if (box.width > 60 && box.height > 60) {
          const detected = {
            cx: box.x + box.width * 0.5,
            cy: box.y + box.height * 0.48,
            rx: box.width * 0.54,
            ry: box.height * 0.56
          };
          state.baseFace = detected;
          state.face = { ...detected };
        }
      }
    } catch (_) {
      // Gracefully fall back to DEFAULT_FACE
    }
  }

  // Pick a random Spirit Animal (preferring a different one than current)
  function pickRandomAnimal(avoidCurrent) {
    const list = window.SPIRIT_ANIMALS;
    if (list.length <= 1) return list[0];
    let candidate = list[Math.floor(Math.random() * list.length)];
    if (avoidCurrent) {
      let guard = 0;
      while (candidate.id === state.currentAnimal.id && guard < 10) {
        candidate = list[Math.floor(Math.random() * list.length)];
        guard++;
      }
    }
    return candidate;
  }

  // Snap from live camera
  async function handleSnap() {
    if (!state.stream || video.readyState < 2) {
      await startCamera();
      return;
    }

    playShutterSound();
    flashOverlay.classList.add('flash');
    requestAnimationFrame(() => {
      setTimeout(() => flashOverlay.classList.remove('flash'), 40);
    });

    drawCoverToPhotoBuffer(
      video,
      video.videoWidth || 720,
      video.videoHeight || 960,
      state.isMirrored
    );

    stopCamera();
    await enterResultView();
  }

  // Handle photo file upload fallback
  function handlePhotoFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        playShutterSound();
        drawCoverToPhotoBuffer(img, img.naturalWidth, img.naturalHeight, false);
        stopCamera();
        await enterResultView();
      };
      img.onerror = () => showToast(getDict().toastPhotoErr);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function enterResultView() {
    await autoFitFaceIfSupported();
    state.hasMovedLines = false;
    dragHint.classList.remove('fade-out');

    cameraView.classList.add('hidden');
    resultView.classList.remove('hidden');

    const chosen = pickRandomAnimal(false);
    selectAnimal(chosen, true);
  }

  function returnToCamera() {
    cancelAnimationFrame(state.animId);
    resultView.classList.add('hidden');
    cameraView.classList.remove('hidden');
    startCamera();
  }

  // --- Rendering & Magic Sketch Animation ---
  function renderFrame(progress) {
    resultCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    resultCtx.drawImage(photoBuffer, 0, 0);

    window.drawSpiritAnimal(resultCtx, state.currentAnimal, state.face, {
      color: state.sketchColor,
      progress
    });
  }

  function animateSketchReveal() {
    cancelAnimationFrame(state.animId);
    const duration = 1050; // ms
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth ease-out curve so final sparkles pop nicely
      const eased = 1 - Math.pow(1 - t, 2.2);
      state.animProgress = eased;
      renderFrame(eased);

      if (t < 1) {
        state.animId = requestAnimationFrame(step);
      } else {
        state.animProgress = 1;
      }
    }

    state.animId = requestAnimationFrame(step);
  }

  function updateAnimalUI() {
    const a = state.currentAnimal;
    const copy = getAnimalCopy(a);
    animalEmoji.textContent = a.emoji;
    animalTitle.textContent = copy.title;
    animalDesc.textContent = copy.description;

    // Retrigger gentle banner pop
    animalBanner.style.animation = 'none';
    void animalBanner.offsetWidth;
    animalBanner.style.animation = '';

    const chips = animalPicker.querySelectorAll('.animal-chip');
    chips.forEach((chip) => {
      const active = chip.dataset.id === a.id;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
      if (active) {
        chip.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  function selectAnimal(animal, withSound) {
    state.currentAnimal = animal;
    updateAnimalUI();
    if (withSound) playCurrentAnimalSound(animal);
    animateSketchReveal();
  }

  // Build animal picker chips dynamically from SPIRIT_ANIMALS
  function initAnimalPicker() {
    animalPicker.innerHTML = '';
    window.SPIRIT_ANIMALS.forEach((animal) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'animal-chip';
      btn.dataset.id = animal.id;
      btn.setAttribute('aria-pressed', 'false');
      const copy = getAnimalCopy(animal);
      btn.innerHTML = `<span class="chip-emoji" aria-hidden="true">${animal.emoji}</span><span class="chip-name">${copy.name}</span>`;
      btn.addEventListener('click', () => {
        selectAnimal(animal, true);
      });
      animalPicker.appendChild(btn);
    });
  }

  // --- Drag & Pinch-to-Zoom on Result Canvas ---
  const activePointers = new Map();
  let dragStart = null;
  let pinchStart = null;
  let topLeftTapStart = null;

  async function preparePendingExport() {
    const { outCanvas, payload } = renderExportCanvas();
    const filename = `spirit-animal-${state.currentAnimal.id}.png`;
    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    const file = new File([blob], filename, { type: 'image/png' });
    const dataUrl = outCanvas.toDataURL('image/png');
    pendingExport = { blob, file, dataUrl, filename, payload };
    return pendingExport;
  }

  function openFullscreenImage() {
    if (!fullscreenModal || !fullscreenImage) return;
    playPop();
    renderFrame(1);
    fullscreenImage.src = resultCanvas.toDataURL('image/png');
    fullscreenModal.classList.remove('hidden');
    // Pre-build a fresh share card (with text, link & QR) so tapping Copy is instant
    pendingExport = null;
    preparePendingExport().catch(() => {});
  }

  function closeFullscreenImage() {
    if (fullscreenModal) fullscreenModal.classList.add('hidden');
  }

  if (fullscreenCopyBtn) {
    fullscreenCopyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      playPop();
      const exp = pendingExport || (await preparePendingExport());
      if (!exp) return;
      const result = await tryCopyImageCard(exp.blob, exp.payload, exp.dataUrl);
      if (result) showToast(getDict().toastCopied);
    });
  }

  if (expandImageBtn) {
    expandImageBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFullscreenImage();
    });
  }

  if (closeFullscreenBtn) {
    closeFullscreenBtn.addEventListener('click', () => {
      playPop();
      closeFullscreenImage();
    });
  }

  if (fullscreenModal) {
    fullscreenModal.addEventListener('click', (e) => {
      if (e.target === fullscreenModal || e.target === fullscreenImage) {
        closeFullscreenImage();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fullscreenModal && !fullscreenModal.classList.contains('hidden')) {
      closeFullscreenImage();
    }
  });

  function canvasCoordsFromEvent(e) {
    const rect = resultCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H
    };
  }

  function hideDragHintOnce() {
    if (!state.hasMovedLines) {
      state.hasMovedLines = true;
      dragHint.classList.add('fade-out');
    }
  }

  function clampFace() {
    state.face.rx = Math.max(70, Math.min(340, state.face.rx));
    state.face.ry = Math.max(70, Math.min(340, state.face.ry));
    state.face.cx = Math.max(40, Math.min(CANVAS_W - 40, state.face.cx));
    state.face.cy = Math.max(80, Math.min(CANVAS_H - 40, state.face.cy));
  }

  resultCanvas.addEventListener('pointerdown', (e) => {
    resultCanvas.setPointerCapture(e.pointerId);
    const pt = canvasCoordsFromEvent(e);
    activePointers.set(e.pointerId, pt);

    if (activePointers.size === 1) {
      dragStart = { x: pt.x, y: pt.y, cx: state.face.cx, cy: state.face.cy };
      pinchStart = null;
      topLeftTapStart = (pt.x <= CANVAS_W * 0.26 && pt.y <= CANVAS_H * 0.22)
        ? { id: e.pointerId, x: pt.x, y: pt.y }
        : null;
    } else if (activePointers.size === 2) {
      topLeftTapStart = null;
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStart = {
        dist: Math.max(10, dist),
        rx: state.face.rx,
        ry: state.face.ry,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        cx: state.face.cx,
        cy: state.face.cy
      };
      dragStart = null;
    }
  });

  resultCanvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, canvasCoordsFromEvent(e));

    if (activePointers.size === 1 && dragStart) {
      const pt = activePointers.get(e.pointerId);
      if (topLeftTapStart && Math.hypot(pt.x - topLeftTapStart.x, pt.y - topLeftTapStart.y) > 14) {
        topLeftTapStart = null;
      }
      state.face.cx = dragStart.cx + (pt.x - dragStart.x);
      state.face.cy = dragStart.cy + (pt.y - dragStart.y);
      clampFace();
      hideDragHintOnce();
      renderFrame(1);
    } else if (activePointers.size === 2 && pinchStart) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / pinchStart.dist;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      state.face.rx = pinchStart.rx * scale;
      state.face.ry = pinchStart.ry * scale;
      state.face.cx = pinchStart.cx + (midX - pinchStart.midX);
      state.face.cy = pinchStart.cy + (midY - pinchStart.midY);
      clampFace();
      hideDragHintOnce();
      renderFrame(1);
    }
  });

  function clearPointer(e) {
    const wasTopLeftTap = Boolean(
      e.type === 'pointerup' &&
      topLeftTapStart &&
      topLeftTapStart.id === e.pointerId
    );
    topLeftTapStart = null;

    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      dragStart = { x: remaining.x, y: remaining.y, cx: state.face.cx, cy: state.face.cy };
      pinchStart = null;
    } else if (activePointers.size === 0) {
      dragStart = null;
      pinchStart = null;
    }

    if (wasTopLeftTap) {
      openFullscreenImage();
    }
  }

  resultCanvas.addEventListener('pointerup', clearPointer);
  resultCanvas.addEventListener('pointercancel', clearPointer);

  // Fit Toolbar Buttons
  function scaleFace(factor) {
    playPop();
    state.face.rx *= factor;
    state.face.ry *= factor;
    clampFace();
    hideDragHintOnce();
    renderFrame(1);
  }

  zoomInBtn.addEventListener('click', () => scaleFace(1.1));
  zoomOutBtn.addEventListener('click', () => scaleFace(0.9));
  resetFitBtn.addEventListener('click', () => {
    playPop();
    state.face = { ...state.baseFace };
    renderFrame(1);
    showToast(getDict().toastCentered);
  });

  // --- Color Picker ---
  colorDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      playPop();
      state.sketchColor = dot.dataset.color;
      colorDots.forEach((d) => {
        const isMe = d === dot;
        d.classList.toggle('active', isMe);
        d.setAttribute('aria-checked', String(isMe));
      });
      renderFrame(1);
    });
  });

  // --- Social Share Link & Hype Caption Builder ---
  const PUBLIC_APP_URL = 'https://joebee.github.io/SpiritAnimalApp/';

  function getShareUrl() {
    const loc = window.location;
    if (!loc || loc.protocol === 'file:' || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(loc.hostname)) {
      return PUBLIC_APP_URL;
    }
    const cleanPath = (loc.pathname || '/').replace(/\/index\.html$/i, '/');
    return `${loc.origin}${cleanPath}`;
  }

  function buildSocialSharePayload(animal, copy) {
    const d = getDict();
    const shareUrl = getShareUrl();
    const messageOnly = (d.shareHype || 'My Spirit Animal is {emoji} {title} 🐾\n— {desc}\n✨ Find out yours!')
      .replace('{emoji}', animal.emoji)
      .replace('{title}', copy.title)
      .replace('{desc}', copy.description);
    const title = `🦄 ${d.shareTitle.replace('{title}', copy.title)} | Spirit Animal Detector`;
    const text = `${messageOnly}\n${shareUrl}`;
    return { title, messageOnly, text, url: shareUrl };
  }

  // Holds the pre-rendered export PNG & payload while the Share Modal is open
  let pendingExport = null;

  async function tryCopyCaption(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    // Classic fallback for browsers where Clipboard API is restricted
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function tryCopyImageCard(blob, payload, dataUrl) {
    if (navigator.clipboard && navigator.clipboard.write && typeof window.ClipboardItem === 'function') {
      // 1) Try image/png + text/html (rich apps paste image + clickable text; chat apps paste the image card instead of dropping it for text/plain)
      if (dataUrl && payload) {
        try {
          const safeMsgHtml = escapeHtml(payload.messageOnly).replace(/\n/g, '<br>\n');
          const safeUrl = escapeHtml(payload.url);
          const html = `<p>${safeMsgHtml}<br>\n<a href="${safeUrl}">${safeUrl}</a></p><img src="${dataUrl}" alt="${escapeHtml(payload.title)}">`;
          const htmlBlob = new Blob([html], { type: 'text/html' });
          await navigator.clipboard.write([
            new window.ClipboardItem({
              'image/png': Promise.resolve(blob),
              'text/html': Promise.resolve(htmlBlob)
            })
          ]);
          return 'image+html';
        } catch (_) {}
      }

      // 2) Fallback: image/png only (Promise-wrapped for Safari compatibility)
      try {
        await navigator.clipboard.write([
          new window.ClipboardItem({ 'image/png': Promise.resolve(blob) })
        ]);
        return 'image';
      } catch (_) {}

      // 3) Secondary attempt with direct Blob for older Chromium builds
      try {
        await navigator.clipboard.write([
          new window.ClipboardItem({ 'image/png': blob })
        ]);
        return 'image';
      } catch (_) {}
    }

    // 4) Final fallback only if browser blocks image clipboard entirely
    const ok = await tryCopyCaption((payload && payload.text) || '');
    return ok ? 'text' : false;
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          // Handle CJK / Thai / unbroken long strings character-by-character
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
              if (lines.length >= maxLines) break;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    return lines.slice(0, maxLines);
  }

  function renderExportCanvas() {
    const copy = getAnimalCopy(state.currentAnimal);
    const payload = buildSocialSharePayload(state.currentAnimal, copy);

    const FOOTER_H = 216;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = CANVAS_W;
    outCanvas.height = CANVAS_H + FOOTER_H;
    const ctx = outCanvas.getContext('2d');

    // 1) Draw photo + rough-sketched Spirit Animal on top
    ctx.drawImage(photoBuffer, 0, 0);
    window.drawSpiritAnimal(ctx, state.currentAnimal, state.face, {
      color: state.sketchColor,
      progress: 1
    });

    // 2) Draw storybook share card footer containing the multi-line message + link + small QR code
    ctx.save();
    ctx.fillStyle = '#FFF9EC';
    ctx.fillRect(0, CANVAS_H, CANVAS_W, FOOTER_H);

    // Sunny gold divider stripe
    ctx.fillStyle = '#FFD93D';
    ctx.fillRect(0, CANVAS_H, CANVAS_W, 8);

    const hasQR = Boolean(window.SPIRIT_QR && window.SPIRIT_QR.drawQRCode);
    const qrBoxSize = 172;
    const qrX = CANVAS_W - qrBoxSize - 20;
    const qrY = CANVAS_H + 8 + Math.round((FOOTER_H - 8 - qrBoxSize) / 2);

    // Text column sits cleanly to the left of the QR code (or full-width if QR unavailable)
    const textCenterX = hasQR ? Math.round((qrX - 12) / 2) : CANVAS_W / 2;
    const textMaxW = hasQR ? qrX - 36 : CANVAS_W - 48;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Render each explicit newline cleanly (headline, em-dash description, friendly call-to-action)
    const rawLines = payload.messageOnly.split('\n').filter(Boolean);
    const line1 = rawLines[0] || '';
    const line2 = rawLines[1] || '';
    const line3 = rawLines[2] || '';

    ctx.fillStyle = '#2A2356';
    ctx.font = '900 24px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
    ctx.fillText(line1, textCenterX, CANVAS_H + 42, textMaxW);

    ctx.fillStyle = '#5F5989';
    ctx.font = '800 19px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
    ctx.fillText(line2, textCenterX, CANVAS_H + 78, textMaxW);

    ctx.fillStyle = '#5B4BDF';
    ctx.font = '900 20px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
    ctx.fillText(line3, textCenterX, CANVAS_H + 114, textMaxW);

    // Clean link pill under text
    const shortUrl = payload.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const urlLabel = `🦄 ${shortUrl}`;
    ctx.font = '900 19px ui-rounded, system-ui, sans-serif';
    const pillW = Math.min(textMaxW, ctx.measureText(urlLabel).width + 38);
    const pillH = 42;
    const pillX = textCenterX - pillW / 2;
    const pillY = CANVAS_H + FOOTER_H - pillH - 18;
    const r = 21;

    ctx.fillStyle = '#5B4BDF';
    ctx.beginPath();
    ctx.moveTo(pillX + r, pillY);
    ctx.lineTo(pillX + pillW - r, pillY);
    ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + r, r);
    ctx.lineTo(pillX + pillW, pillY + pillH - r);
    ctx.arcTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH, r);
    ctx.lineTo(pillX + r, pillY + pillH);
    ctx.arcTo(pillX, pillY + pillH, pillX, pillY + pillH - r, r);
    ctx.lineTo(pillX, pillY + r);
    ctx.arcTo(pillX, pillY, pillX + r, pillY, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFDF7';
    ctx.fillText(urlLabel, textCenterX, pillY + pillH / 2 + 1, pillW - 22);

    // Crisp scannable QR code on the right side of the footer (opens the app directly)
    if (hasQR) {
      try {
        window.SPIRIT_QR.drawQRCode(ctx, payload.url, qrX, qrY, qrBoxSize, '#1F1A3D', '#FFFFFF');
        ctx.strokeStyle = '#E5DCFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(qrX, qrY, qrBoxSize, qrBoxSize);
      } catch (_) {}
    }
    ctx.restore();

    return { outCanvas, copy, payload };
  }

  function closeShareModal() {
    if (shareModal) shareModal.classList.add('hidden');
  }

  function downloadPendingPhoto(alsoCopied) {
    if (!pendingExport) return;
    const url = URL.createObjectURL(pendingExport.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = pendingExport.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    const d = getDict();
    showToast(alsoCopied ? d.toastSavedCopied : d.toastSaved);
  }

  // Open Save / Share Modal with pre-built PNG share card
  async function handleSavePicture() {
    playMagicChime();

    const exp = await preparePendingExport();
    if (!exp) {
      showToast(getDict().toastSaveErr);
      return;
    }

    if (shareModal) shareModal.classList.remove('hidden');

    // Automatically copy the share card image + rich text to the clipboard
    tryCopyImageCard(exp.blob, exp.payload, exp.dataUrl);
  }

  // Share Modal Button Handlers (synchronous user gestures for iOS/Android Web Share!)
  if (closeShareBtn) {
    closeShareBtn.addEventListener('click', () => {
      playPop();
      closeShareModal();
    });
  }

  if (shareModal) {
    shareModal.addEventListener('click', (e) => {
      if (e.target === shareModal) closeShareModal();
    });
  }

  if (sharePhotoBtn) {
    sharePhotoBtn.addEventListener('click', async () => {
      if (!pendingExport) return;
      const d = getDict();
      const caption = pendingExport.payload.text;

      // Copy is part of sharing: ensure image card + formatted text are on the clipboard too
      tryCopyImageCard(pendingExport.blob, pendingExport.payload, pendingExport.dataUrl);

      if (navigator.share) {
        // 1) Share image file + clean multi-line text (single link, no OMG, no hashtags)
        const shareData = {
          title: pendingExport.payload.title,
          text: caption,
          files: [pendingExport.file]
        };
        try {
          if (!navigator.canShare || navigator.canShare(shareData)) {
            await navigator.share(shareData);
            showToast(d.toastShared);
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }

        // 2) Fallback: share clean text + single link if browser doesn't support file sharing
        try {
          await navigator.share({
            title: pendingExport.payload.title,
            text: pendingExport.payload.messageOnly,
            url: pendingExport.payload.url
          });
          showToast(d.toastShared);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      // 3) Desktop/no-Web-Share fallback: copy image card + formatted text directly
      const copied = await tryCopyImageCard(pendingExport.blob, pendingExport.payload, pendingExport.dataUrl);
      if (copied) {
        showToast(d.toastCopied);
      } else {
        downloadPendingPhoto(false);
      }
    });
  }

  if (copyShareBtn) {
    copyShareBtn.addEventListener('click', async () => {
      if (!pendingExport) return;
      playPop();
      const result = await tryCopyImageCard(pendingExport.blob, pendingExport.payload, pendingExport.dataUrl);
      if (result) showToast(getDict().toastCopied);
    });
  }

  if (downloadPhotoBtn) {
    downloadPhotoBtn.addEventListener('click', async () => {
      playPop();
      const copied = pendingExport ? await tryCopyCaption(pendingExport.payload.text) : false;
      downloadPendingPhoto(copied);
    });
  }

  if (copyLinkTextBtn) {
    copyLinkTextBtn.addEventListener('click', async () => {
      if (!pendingExport) return;
      playPop();
      const ok = await tryCopyCaption(pendingExport.payload.text);
      if (ok) showToast(getDict().toastCopied);
    });
  }

  // --- Wire Up Buttons ---
  snapBtn.addEventListener('click', handleSnap);

  flipCameraBtn.addEventListener('click', handleFlipCamera);
  if (cameraModeBtn) {
    cameraModeBtn.addEventListener('click', handleFlipCamera);
  }

  retryCameraBtn.addEventListener('click', () => {
    playPop();
    startCamera();
  });

  photoUploadInput.addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  });

  photoUploadFallback.addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  });

  surpriseBtn.addEventListener('click', () => {
    selectAnimal(pickRandomAnimal(true), true);
  });

  if (animalSoundBtn) {
    animalSoundBtn.addEventListener('click', () => {
      playCurrentAnimalSound(state.currentAnimal);
    });
  }

  retakeBtn.addEventListener('click', () => {
    playPop();
    returnToCamera();
  });

  saveBtn.addEventListener('click', handleSavePicture);

  soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    soundBtn.setAttribute('aria-label', state.soundEnabled ? 'Sound on' : 'Sound off');
    if (state.soundEnabled) playPop();
  });

  // --- PWA Install Prompt & Service Worker ---
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    const result = await state.deferredInstallPrompt.userChoice;
    if (result.outcome === 'accepted') {
      showToast(getDict().toastInstalled);
    }
    state.deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // --- Pull-to-Refresh for Phones & Installed PWAs ---
  function initPullToRefresh() {
    if (!ptrIndicator) return;
    const THRESHOLD = 72;
    let startX = 0;
    let startY = 0;
    let pulling = false;
    let ready = false;
    let refreshing = false;

    window.addEventListener('touchstart', (e) => {
      if (refreshing || e.touches.length !== 1) return;
      // Don't hijack dragging sketch lines on the canvas
      if (e.target && e.target.closest && e.target.closest('#resultCanvas')) return;
      // Don't hijack scrolling the animal grid unless it is already at the top
      if (e.target && e.target.closest && e.target.closest('#animalPicker') && animalPicker.scrollTop > 0) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 2) return;

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pulling = true;
      ready = false;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!pulling || refreshing || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (dy <= 10 || Math.abs(dx) > dy * 0.85) {
        if (dy < -8) {
          pulling = false;
          ptrIndicator.style.opacity = '0';
          ptrIndicator.style.transform = 'translate(-50%, -110%)';
        }
        return;
      }

      // Smooth damped drag distance
      const pull = Math.min(115, dy * 0.55);
      const d = getDict();
      ready = pull >= THRESHOLD;

      ptrIndicator.classList.add('dragging');
      ptrIndicator.classList.toggle('ready', ready);
      ptrIndicator.style.opacity = String(Math.min(1, pull / 32));
      ptrIndicator.style.transform = `translate(-50%, ${Math.round(pull - 42)}px)`;
      if (ptrIcon) ptrIcon.textContent = ready ? '🔄' : '⬇️';
      if (ptrText) ptrText.textContent = ready ? d.ptrRelease : d.ptrPull;

      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    function finishPull() {
      if (!pulling || refreshing) return;
      pulling = false;
      ptrIndicator.classList.remove('dragging');

      if (ready) {
        refreshing = true;
        const d = getDict();
        ptrIndicator.classList.add('ready', 'refreshing');
        ptrIndicator.style.opacity = '1';
        ptrIndicator.style.transform = 'translate(-50%, 16px)';
        if (ptrIcon) ptrIcon.textContent = '🔄';
        if (ptrText) ptrText.textContent = d.ptrRefreshing;
        playPop();

        const reloadNow = () => window.location.reload();
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistration()
            .then((reg) => (reg ? reg.update().catch(() => {}) : null))
            .finally(() => setTimeout(reloadNow, 260));
        } else {
          setTimeout(reloadNow, 260);
        }
      } else {
        ptrIndicator.classList.remove('ready');
        ptrIndicator.style.opacity = '0';
        ptrIndicator.style.transform = 'translate(-50%, -110%)';
      }
    }

    window.addEventListener('touchend', finishPull, { passive: true });
    window.addEventListener('touchcancel', finishPull, { passive: true });
  }

  // --- Quick Animated Splash Screen (Flying Stick-Figure Animals) ---
  function initSplashScreen() {
    if (!splashScreen || !splashCanvas || !window.SPIRIT_ANIMALS || !window.drawSpiritAnimal) return;

    const ctx = splashCanvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    function resizeSplash() {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      splashCanvas.width = Math.round(viewW * dpr);
      splashCanvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeSplash();
    window.addEventListener('resize', resizeSplash);

    const colors = ['#FFFDF7', '#FFD93D', '#5CF2C7', '#FF8CC6', '#64D8FF'];
    const showcaseIds = ['owl', 'butterfly', 'rabbit', 'unicorn', 'wolf', 'dragon', 'cat', 'shark'];
    const showcase = showcaseIds
      .map((id) => window.SPIRIT_ANIMALS.find((a) => a.id === id))
      .filter(Boolean);

    const baseSize = Math.max(26, Math.min(44, Math.min(viewW, viewH) * 0.085));
    const lanes = [0.14, 0.24, 0.34, 0.68, 0.78, 0.87, 0.19, 0.83];

    const flyers = showcase.map((animal, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      const startX = dir === 1 ? -baseSize * 2.2 - i * 38 : viewW + baseSize * 2.2 + i * 38;
      const endX = dir === 1 ? viewW + baseSize * 2.6 : -baseSize * 2.6;
      return {
        animal,
        dir,
        startX,
        endX,
        yFrac: lanes[i % lanes.length],
        amp: 14 + (i % 3) * 8,
        freq: 2.2 + (i % 4) * 0.45,
        phase: i * 1.1,
        size: baseSize * (0.88 + (i % 3) * 0.14),
        color: colors[i % colors.length],
        delay: (i % 4) * 0.08
      };
    });

    const DURATION = 2250; // quick ~2.25s flyby
    const startTime = performance.now();
    let rafId = null;
    let dismissed = false;

    function dismissSplash() {
      if (dismissed) return;
      dismissed = true;
      splashScreen.classList.add('fade-out');
      window.removeEventListener('resize', resizeSplash);
      setTimeout(() => {
        cancelAnimationFrame(rafId);
        splashScreen.classList.add('hidden');
      }, 480);
    }

    splashScreen.addEventListener('click', dismissSplash);

    function drawTrailStar(x, y, r, color, alpha) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.stroke();
      ctx.restore();
    }

    function frame(now) {
      const elapsed = now - startTime;
      const tNorm = elapsed / DURATION;

      ctx.clearRect(0, 0, viewW, viewH);

      flyers.forEach((f) => {
        const localT = (tNorm - f.delay) / (1 - f.delay * 0.65);
        if (localT < -0.05 || localT > 1.15) return;

        const x = f.startX + (f.endX - f.startX) * localT;
        const y = viewH * f.yFrac + Math.sin(localT * Math.PI * f.freq + f.phase) * f.amp;
        const tilt = Math.cos(localT * Math.PI * f.freq + f.phase) * 0.16 * f.dir;

        // Cute trailing chalk sparkles behind each flying stick-figure animal
        drawTrailStar(x - f.dir * f.size * 1.35, y + 6, 5, f.color, 0.72);
        drawTrailStar(x - f.dir * f.size * 2.05, y - 8, 3.5, '#FFD93D', 0.5);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        window.drawSpiritAnimal(
          ctx,
          f.animal,
          { cx: 0, cy: 0, rx: f.size, ry: f.size * 1.15 },
          { color: f.color, progress: 1, baseLineWidth: Math.max(2.2, f.size * 0.075) }
        );
        ctx.restore();
      });

      if (elapsed >= DURATION && !dismissed) {
        dismissSplash();
      }
      if (!splashScreen.classList.contains('hidden')) {
        rafId = requestAnimationFrame(frame);
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  // --- Initialize App ---
  initLanguageDropdown();
  initAnimalPicker();
  applyLanguage(state.lang);
  initPullToRefresh();
  initSplashScreen();
  startCamera();
})();
