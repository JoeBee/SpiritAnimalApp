/**
 * Spirit Animal Detector — Core Vanilla App Controller
 * Camera capture, optional 3-2-1 countdown, face/tilt gestures, spoken animal names,
 * persistent preferences, pull-to-refresh, and PWA install wiring.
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
    ry: CANVAS_H * 0.245,
    angle: 0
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
  const timerToggleBtn = document.getElementById('timerToggleBtn');
  const timerBadgeLabel = document.getElementById('timerBadgeLabel');
  const countdownOverlay = document.getElementById('countdownOverlay');
  const countdownNumber = document.getElementById('countdownNumber');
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

  const expandImageBtn = document.getElementById('expandImageBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const tiltLeftBtn = document.getElementById('tiltLeftBtn');
  const tiltRightBtn = document.getElementById('tiltRightBtn');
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
  const headerLanguageSelect = document.getElementById('headerLanguageSelect');
  const colorDots = Array.from(document.querySelectorAll('.color-dot'));

  // Translatable label references
  const appTitleEl = document.getElementById('appTitle');
  const installLabelEl = document.getElementById('installLabel');
  const guideBubbleEl = document.getElementById('guideBubble');
  const snapLabelEl = document.getElementById('snapLabel');
  const useCameraLabelEl = document.getElementById('useCameraLabel');
  const pickPhotoLabelEl = document.getElementById('pickPhotoLabel');
  const newPhotoLabelEl = document.getElementById('newPhotoLabel');
  const savePicLabelEl = document.getElementById('savePicLabel');
  const shareModalTitle = document.getElementById('shareModalTitle');
  const sharePhotoLabel = document.getElementById('sharePhotoLabel');
  const copyShareLabel = document.getElementById('copyShareLabel');
  const fullscreenCopyLabel = document.getElementById('fullscreenCopyLabel');
  const downloadPhotoLabel = document.getElementById('downloadPhotoLabel');
  const copyLinkTextBtn = document.getElementById('copyLinkTextBtn');
  const iosInstallTitle = document.getElementById('iosInstallTitle');
  const iosStep1 = document.getElementById('iosStep1');
  const iosStep2 = document.getElementById('iosStep2');
  const iosInstallDoneBtn = document.getElementById('iosInstallDoneBtn');

  // Offscreen canvas storing the clean captured photo (without lines)
  const photoBuffer = document.createElement('canvas');
  photoBuffer.width = CANVAS_W;
  photoBuffer.height = CANVAS_H;
  const photoCtx = photoBuffer.getContext('2d');

  // Safe localStorage helpers
  function loadPref(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function savePref(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (_) {}
  }

  // Application State (restores saved mute & chalk color preferences)
  const validColors = colorDots.map((d) => d.dataset.color);
  const savedColor = loadPref('spiritAnimalColor', '#FFFDF7');

  const state = {
    stream: null,
    facingMode: 'environment',
    activeDeviceId: null,
    isMirrored: false,
    isSwitchingCamera: false,
    timerEnabled: loadPref('spiritAnimalTimer', '0') === '1',
    countdownTimerId: null,
    soundEnabled: loadPref('spiritAnimalSound', '1') !== '0',
    deferredInstallPrompt: null,
    isIosInstallable: false,
    lang: 'en',
    fallbackKind: 'default',
    currentAnimal: window.SPIRIT_ANIMALS[0],
    sketchColor: validColors.includes(savedColor) ? savedColor : '#FFFDF7',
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
    const saved = loadPref('spiritAnimalLang', '');
    if (saved && all[saved]) return saved;
    const raw = (navigator.language || 'en').toLowerCase();
    if ((raw === 'zh-tw' || raw === 'zh-hk' || raw === 'zh-mo' || raw.includes('hant')) && all['zh-TW']) {
      return 'zh-TW';
    }
    if (raw.startsWith('fil') && all.tl) return 'tl';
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

  function updateTimerUI() {
    const d = getDict();
    if (timerToggleBtn) {
      timerToggleBtn.classList.toggle('active', state.timerEnabled);
      timerToggleBtn.setAttribute('aria-pressed', String(state.timerEnabled));
    }
    if (timerBadgeLabel) {
      timerBadgeLabel.textContent = state.timerEnabled ? d.timer3s : d.timerOff;
    }
  }

  function updateSoundUI() {
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    soundBtn.setAttribute('aria-label', state.soundEnabled ? 'Sound on' : 'Sound off');
  }

  function updateColorUI() {
    colorDots.forEach((d) => {
      const isMe = d.dataset.color === state.sketchColor;
      d.classList.toggle('active', isMe);
      d.setAttribute('aria-checked', String(isMe));
    });
  }

  function applyLanguage(langCode) {
    const all = window.SPIRIT_TRANSLATIONS || {};
    state.lang = all[langCode] ? langCode : 'en';
    document.documentElement.lang = state.lang;
    savePref('spiritAnimalLang', state.lang);

    if (headerLanguageSelect && headerLanguageSelect.value !== state.lang) {
      headerLanguageSelect.value = state.lang;
    }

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
    if (iosInstallTitle) iosInstallTitle.textContent = `📲 ${d.iosInstallTitle}`;
    if (iosStep1) iosStep1.textContent = d.iosStep1;
    if (iosStep2) iosStep2.textContent = d.iosStep2;
    if (iosInstallDoneBtn) iosInstallDoneBtn.textContent = d.iosGotIt;
    if (photosBtnLabel) photosBtnLabel.textContent = d.photosBtn;
    if (flipCameraLabel) flipCameraLabel.textContent = d.flipCamera;
    updateCameraModeUI();
    updateTimerUI();
    updateFallbackTexts();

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
    if (!headerLanguageSelect) return;
    const all = window.SPIRIT_TRANSLATIONS || {};
    state.lang = detectInitialLanguage();
    headerLanguageSelect.innerHTML = '';
    Object.keys(all).forEach((code) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = all[code].label;
      headerLanguageSelect.appendChild(opt);
    });
    headerLanguageSelect.value = state.lang;
    headerLanguageSelect.addEventListener('change', () => {
      playPop();
      applyLanguage(headerLanguageSelect.value);
    });
  }

  // --- Audio & Spoken Animal Names (for pre-readers) ---
  let speechDelayTimer = null;

  function stopSpeech() {
    clearTimeout(speechDelayTimer);
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function speakAnimalName(animal) {
    if (!state.soundEnabled || !animal || !('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
      return;
    }
    stopSpeech();
    const copy = getAnimalCopy(animal);
    const d = getDict();
    // Speak cheerfully right after the animal's sound effect finishes
    speechDelayTimer = setTimeout(() => {
      if (!state.soundEnabled) return;
      try {
        const utter = new window.SpeechSynthesisUtterance(copy.title);
        utter.lang = d.speechLang || state.lang || 'en-US';
        utter.rate = 0.96;
        utter.pitch = 1.15;
        utter.volume = 0.95;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      } catch (_) {}
    }, 820);
  }

  function playShutterSound() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) window.SPIRIT_SOUNDS.playShutter();
  }

  function playMagicChime() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) window.SPIRIT_SOUNDS.playMagicChime();
  }

  function playPop() {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) window.SPIRIT_SOUNDS.playPop();
  }

  function playCountdownBeep(isFinal) {
    if (state.soundEnabled && window.SPIRIT_SOUNDS) window.SPIRIT_SOUNDS.playCountdownBeep(isFinal);
  }

  function playCurrentAnimalSound(animal) {
    if (!state.soundEnabled || !animal) return;
    if (window.SPIRIT_SOUNDS) window.SPIRIT_SOUNDS.playAnimalSound(animal.id);
    speakAnimalName(animal);
  }

  // --- Toast Helper ---
  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
  }

  // --- Camera Handling ---
  function updateCameraModeUI() {
    const d = getDict();
    const isRear = state.facingMode === 'environment';
    if (cameraModeIcon) cameraModeIcon.textContent = isRear ? '📷' : '🤳';
    if (cameraModeLabel) cameraModeLabel.textContent = isRear ? d.camBack : d.camFront;
  }

  function cancelCountdown() {
    if (state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    if (countdownOverlay) countdownOverlay.classList.add('hidden');
  }

  function stopCamera() {
    cancelCountdown();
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
    if (timerToggleBtn) timerToggleBtn.classList.add('hidden');
  }

  function hideCameraFallback() {
    cameraFallback.classList.add('hidden');
    faceGuide.classList.remove('hidden');
    if (cameraModeBtn) cameraModeBtn.classList.remove('hidden');
    if (timerToggleBtn) timerToggleBtn.classList.remove('hidden');
  }

  async function openStreamForMode(desiredMode, previousDeviceId) {
    const baseDims = { width: { ideal: 1080 }, height: { ideal: 1440 } };

    try {
      return await navigator.mediaDevices.getUserMedia({
        video: Object.assign({ facingMode: { exact: desiredMode } }, baseDims),
        audio: false
      });
    } catch (err) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) throw err;
    }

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

    if (isFlip) {
      await new Promise((r) => setTimeout(r, 120));
    }

    try {
      const stream = await openStreamForMode(state.facingMode, prevDeviceId);
      state.stream = stream;

      const track = stream.getVideoTracks()[0];
      const settings = track && track.getSettings ? track.getSettings() : {};
      const newDeviceId = settings.deviceId || null;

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
            ry: box.height * 0.56,
            angle: 0
          };
          state.baseFace = detected;
          state.face = { ...detected };
        }
      }
    } catch (_) {}
  }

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

  async function captureNow() {
    cancelCountdown();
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

  function startCountdownCapture() {
    let remaining = 3;
    countdownOverlay.classList.remove('hidden');

    function tick() {
      if (!state.stream) {
        cancelCountdown();
        return;
      }
      if (remaining <= 0) {
        captureNow();
        return;
      }
      countdownNumber.textContent = String(remaining);
      countdownNumber.style.animation = 'none';
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = '';
      playCountdownBeep(remaining === 1);
      remaining--;
      state.countdownTimerId = setTimeout(tick, 900);
    }

    tick();
  }

  async function handleSnap() {
    if (!state.stream || video.readyState < 2) {
      await startCamera();
      return;
    }
    // Tapping SNAP while counting down cancels the countdown cleanly
    if (state.countdownTimerId) {
      cancelCountdown();
      playPop();
      return;
    }
    if (state.timerEnabled) {
      startCountdownCapture();
    } else {
      await captureNow();
    }
  }

  function handlePhotoFile(file) {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(objUrl);
      playShutterSound();
      drawCoverToPhotoBuffer(img, img.naturalWidth, img.naturalHeight, false);
      stopCamera();
      await enterResultView();
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      showToast(getDict().toastPhotoErr);
    };
    img.src = objUrl;
  }

  async function enterResultView() {
    await autoFitFaceIfSupported();
    state.hasMovedLines = false;
    dragHint.classList.remove('fade-out');

    cameraView.classList.add('hidden');
    resultView.classList.remove('hidden');

    selectAnimal(pickRandomAnimal(false), true);
  }

  function returnToCamera() {
    cancelAnimationFrame(state.animId);
    stopSpeech();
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
    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    if (reducedMotion) {
      state.animProgress = 1;
      renderFrame(1);
      return;
    }

    const duration = 1050;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / duration);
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

    animalBanner.style.animation = 'none';
    void animalBanner.offsetWidth;
    animalBanner.style.animation = '';

    const chips = animalPicker.querySelectorAll('.animal-chip');
    chips.forEach((chip) => {
      const active = chip.dataset.id === a.id;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
      if (active) chip.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  function selectAnimal(animal, withSound) {
    state.currentAnimal = animal;
    updateAnimalUI();
    if (withSound) playCurrentAnimalSound(animal);
    animateSketchReveal();
  }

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
      btn.addEventListener('click', () => selectAnimal(animal, true));
      animalPicker.appendChild(btn);
    });
  }

  // --- Share, Copy, Full-Size Card & iOS Install Controller (from share.js) ---
  const shareCtrl = window.SPIRIT_SHARE.create({
    photoBuffer,
    getState: () => state,
    getDict,
    getAnimalCopy,
    playPop,
    playMagicChime,
    showToast
  });

  // --- Drag, Pinch-to-Zoom & Two-Finger Twist Rotation on Result Canvas ---
  const activePointers = new Map();
  let dragStart = null;
  let pinchStart = null;
  let topLeftTapStart = null;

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
    state.face.angle = Math.max(-1.05, Math.min(1.05, state.face.angle || 0));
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
      pinchStart = {
        dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        angle: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x),
        faceAngle: state.face.angle || 0,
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
      const curAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const scale = dist / pinchStart.dist;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      state.face.rx = pinchStart.rx * scale;
      state.face.ry = pinchStart.ry * scale;
      state.face.cx = pinchStart.cx + (midX - pinchStart.midX);
      state.face.cy = pinchStart.cy + (midY - pinchStart.midY);
      state.face.angle = pinchStart.faceAngle + (curAngle - pinchStart.angle);
      clampFace();
      hideDragHintOnce();
      renderFrame(1);
    }
  });

  function clearPointer(e) {
    const wasTopLeftTap = Boolean(
      e.type === 'pointerup' && topLeftTapStart && topLeftTapStart.id === e.pointerId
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
      shareCtrl.openFullscreenCard();
    }
  }

  resultCanvas.addEventListener('pointerup', clearPointer);
  resultCanvas.addEventListener('pointercancel', clearPointer);

  // Fit Toolbar Buttons (Zoom, Tilt Left/Right, Center Reset)
  function scaleFace(factor) {
    playPop();
    state.face.rx *= factor;
    state.face.ry *= factor;
    clampFace();
    hideDragHintOnce();
    renderFrame(1);
  }

  function tiltFace(deltaDeg) {
    playPop();
    state.face.angle = (state.face.angle || 0) + (deltaDeg * Math.PI) / 180;
    clampFace();
    hideDragHintOnce();
    renderFrame(1);
  }

  if (expandImageBtn) {
    expandImageBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      shareCtrl.openFullscreenCard();
    });
  }

  zoomInBtn.addEventListener('click', () => scaleFace(1.1));
  zoomOutBtn.addEventListener('click', () => scaleFace(0.9));
  if (tiltLeftBtn) tiltLeftBtn.addEventListener('click', () => tiltFace(-8));
  if (tiltRightBtn) tiltRightBtn.addEventListener('click', () => tiltFace(8));
  resetFitBtn.addEventListener('click', () => {
    playPop();
    state.face = { ...state.baseFace, angle: 0 };
    renderFrame(1);
    showToast(getDict().toastCentered);
  });

  // --- Persisted Chalk Color Picker ---
  colorDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      playPop();
      state.sketchColor = dot.dataset.color;
      savePref('spiritAnimalColor', state.sketchColor);
      updateColorUI();
      renderFrame(1);
    });
  });

  // --- Wire Main Buttons ---
  snapBtn.addEventListener('click', handleSnap);
  flipCameraBtn.addEventListener('click', handleFlipCamera);
  if (cameraModeBtn) cameraModeBtn.addEventListener('click', handleFlipCamera);

  if (timerToggleBtn) {
    timerToggleBtn.addEventListener('click', () => {
      playPop();
      state.timerEnabled = !state.timerEnabled;
      savePref('spiritAnimalTimer', state.timerEnabled ? '1' : '0');
      updateTimerUI();
    });
  }

  retryCameraBtn.addEventListener('click', () => { playPop(); startCamera(); });

  photoUploadInput.addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  });

  photoUploadFallback.addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  });

  surpriseBtn.addEventListener('click', () => selectAnimal(pickRandomAnimal(true), true));
  if (animalSoundBtn) animalSoundBtn.addEventListener('click', () => playCurrentAnimalSound(state.currentAnimal));
  retakeBtn.addEventListener('click', () => { playPop(); returnToCamera(); });
  saveBtn.addEventListener('click', () => shareCtrl.openShareModal());

  soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    savePref('spiritAnimalSound', state.soundEnabled ? '1' : '0');
    updateSoundUI();
    if (state.soundEnabled) playPop();
    else stopSpeech();
  });

  // --- PWA Install Prompt (Android Chrome + iPhone/iPad Safari Hint) ---
  function detectIosSafariInstallable() {
    const ua = navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = Boolean(window.navigator.standalone) ||
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    return isIos && !isStandalone;
  }

  state.isIosInstallable = detectIosSafariInstallable();
  if (state.isIosInstallable) {
    installBtn.classList.remove('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    playPop();
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      const result = await state.deferredInstallPrompt.userChoice;
      if (result.outcome === 'accepted') showToast(getDict().toastInstalled);
      state.deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    } else if (state.isIosInstallable) {
      shareCtrl.openIosInstallModal();
    }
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
      if (e.target && e.target.closest && e.target.closest('#resultCanvas')) return;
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

  // --- Initialize App ---
  initLanguageDropdown();
  initAnimalPicker();
  updateSoundUI();
  updateColorUI();
  applyLanguage(state.lang);
  initPullToRefresh();
  if (window.SPIRIT_SPLASH) window.SPIRIT_SPLASH.init();
  startCamera();
})();
