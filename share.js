/**
 * Spirit Animal Detector — Share Card, Clipboard, Full-Size Viewer & iOS Install Module
 * Pure vanilla Canvas 2D export (with QR code) + Web Share + ClipboardItem.
 */

(function (global) {
  'use strict';

  const PUBLIC_APP_URL = 'https://joebee.github.io/SpiritAnimalApp/';
  const CANVAS_W = 750;
  const CANVAS_H = 1000;
  const FOOTER_H = 216;

  function getShareUrl() {
    const loc = global.location;
    if (!loc || loc.protocol === 'file:' || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(loc.hostname)) {
      return PUBLIC_APP_URL;
    }
    const cleanPath = (loc.pathname || '/').replace(/\/index\.html$/i, '/');
    return `${loc.origin}${cleanPath}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (ctx.measureText(clean).width <= maxWidth) return [clean];

    const words = clean.split(/\s+/);
    if (words.length <= 1) return [clean];

    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth || lines.length >= maxLines - 1) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  async function tryCopyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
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

  async function tryCopyImageCard(blob, payload, dataUrl) {
    if (navigator.clipboard && navigator.clipboard.write && typeof global.ClipboardItem === 'function') {
      if (dataUrl && payload) {
        try {
          const safeMsgHtml = escapeHtml(payload.messageOnly).replace(/\n/g, '<br>\n');
          const safeUrl = escapeHtml(payload.url);
          const html = `<p>${safeMsgHtml}<br>\n<a href="${safeUrl}">${safeUrl}</a></p><img src="${dataUrl}" alt="${escapeHtml(payload.title)}">`;
          const htmlBlob = new Blob([html], { type: 'text/html' });
          await navigator.clipboard.write([
            new global.ClipboardItem({
              'image/png': Promise.resolve(blob),
              'text/html': Promise.resolve(htmlBlob)
            })
          ]);
          return 'image+html';
        } catch (_) {}
      }

      try {
        await navigator.clipboard.write([
          new global.ClipboardItem({ 'image/png': Promise.resolve(blob) })
        ]);
        return 'image';
      } catch (_) {}

      try {
        await navigator.clipboard.write([
          new global.ClipboardItem({ 'image/png': blob })
        ]);
        return 'image';
      } catch (_) {}
    }

    const ok = await tryCopyText((payload && payload.text) || '');
    return ok ? 'text' : false;
  }

  function createShareController(deps) {
    const {
      photoBuffer,
      getState,
      getDict,
      getAnimalCopy,
      playPop,
      playMagicChime,
      showToast
    } = deps;

    const shareModal = document.getElementById('shareModal');
    const closeShareBtn = document.getElementById('closeShareBtn');
    const sharePhotoBtn = document.getElementById('sharePhotoBtn');
    const copyShareBtn = document.getElementById('copyShareBtn');
    const downloadPhotoBtn = document.getElementById('downloadPhotoBtn');
    const copyLinkTextBtn = document.getElementById('copyLinkTextBtn');

    const fullscreenModal = document.getElementById('fullscreenModal');
    const fullscreenImage = document.getElementById('fullscreenImage');
    const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
    const fullscreenCopyBtn = document.getElementById('fullscreenCopyBtn');

    const iosInstallModal = document.getElementById('iosInstallModal');
    const closeIosInstallBtn = document.getElementById('closeIosInstallBtn');
    const iosInstallDoneBtn = document.getElementById('iosInstallDoneBtn');

    let pendingExport = null;
    let pendingExportPromise = null;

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

    function roundRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.arcTo(x + w, y, x + w, y + r, r);
      ctx.lineTo(x + w, y + h - r);
      ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      ctx.lineTo(x + r, y + h);
      ctx.arcTo(x, y + h, x, y + h - r, r);
      ctx.lineTo(x, y + r);
      ctx.arcTo(x, y, x + r, y, r);
      ctx.closePath();
    }

    // Pastel rainbow footer with faded, scattered animal doodles (kid-friendly but calm)
    function drawRainbowFooterBackground(ctx, currentAnimal) {
      const top = CANVAS_H;

      // 1) Soft pastel rainbow wash, left to right
      const wash = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
      wash.addColorStop(0, '#FFB3C7');
      wash.addColorStop(0.2, '#FFCF99');
      wash.addColorStop(0.4, '#FFEC85');
      wash.addColorStop(0.6, '#B8EDB0');
      wash.addColorStop(0.8, '#A9D8FF');
      wash.addColorStop(1, '#CDB8FF');
      ctx.fillStyle = wash;
      ctx.fillRect(0, top, CANVAS_W, FOOTER_H);

      // 2) Bold rainbow stripe along the top edge
      const stripe = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
      ['#FF6B6B', '#FFA94D', '#FFD93D', '#4CD97B', '#56CCF2', '#6C5CE7', '#C56CF0'].forEach((c, i, arr) => {
        stripe.addColorStop(i / (arr.length - 1), c);
      });
      ctx.fillStyle = stripe;
      ctx.fillRect(0, top, CANVAS_W, 8);

      // 3) Faded animal doodles scattered across the footer (fixed layout so it looks tidy)
      const list = (global.SPIRIT_ANIMALS || []).map((a) => a.emoji);
      const emojis = list.length ? list : ['🦉', '🐰', '🦊', '🐼', '🦁', '🦄', '🐸', '🦋'];
      const startIdx = Math.max(0, emojis.indexOf(currentAnimal && currentAnimal.emoji));
      const spots = [
        [30, 40, 40, -0.25], [118, 168, 34, 0.2], [210, 52, 30, 0.3], [300, 180, 38, -0.15],
        [392, 44, 34, -0.3], [470, 170, 30, 0.25], [545, 34, 28, 0.1], [610, 192, 32, -0.2],
        [700, 40, 36, 0.3], [722, 150, 30, -0.1], [160, 104, 26, -0.35], [440, 108, 26, 0.35]
      ];
      ctx.save();
      ctx.globalAlpha = 0.38;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      spots.forEach(([x, y, size, rot], i) => {
        ctx.save();
        ctx.translate(x, top + y);
        ctx.rotate(rot);
        ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.fillText(emojis[(startIdx + i) % emojis.length], 0, 0);
        ctx.restore();
      });
      ctx.restore();
    }

    function renderExportCanvas() {
      const state = getState();
      const copy = getAnimalCopy(state.currentAnimal);
      const payload = buildSocialSharePayload(state.currentAnimal, copy);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = CANVAS_W;
      outCanvas.height = CANVAS_H + FOOTER_H;
      const ctx = outCanvas.getContext('2d');

      // 1) Draw photo + rough-sketched Spirit Animal (with any tilt rotation applied)
      ctx.drawImage(photoBuffer, 0, 0);
      global.drawSpiritAnimal(ctx, state.currentAnimal, state.face, {
        color: state.sketchColor,
        progress: 1
      });

      // 2) Draw storybook share card footer (multi-line message + clean link pill + QR code)
      ctx.save();
      drawRainbowFooterBackground(ctx, state.currentAnimal);

      const hasQR = Boolean(global.SPIRIT_QR && global.SPIRIT_QR.drawQRCode);
      const qrBoxSize = 172;
      const qrX = CANVAS_W - qrBoxSize - 20;
      const qrY = CANVAS_H + 8 + Math.round((FOOTER_H - 8 - qrBoxSize) / 2);

      const textCenterX = hasQR ? Math.round((qrX - 12) / 2) : CANVAS_W / 2;
      const textMaxW = hasQR ? qrX - 36 : CANVAS_W - 48;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      // Text sits directly on the rainbow; a thick white halo keeps every letter easy to read
      function haloText(text, y, font, color, halo) {
        if (!text) return;
        ctx.font = font;
        ctx.lineWidth = halo;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeText(text, textCenterX, y, textMaxW);
        ctx.fillStyle = color;
        ctx.fillText(text, textCenterX, y, textMaxW);
      }

      const rawLines = payload.messageOnly.split('\n').filter(Boolean);
      haloText(rawLines[0], CANVAS_H + 42, '900 24px ui-rounded, "Comic Sans MS", system-ui, sans-serif', '#2A2356', 7);
      haloText(rawLines[1], CANVAS_H + 78, '800 19px ui-rounded, "Comic Sans MS", system-ui, sans-serif', '#3E3770', 6);
      haloText(rawLines[2], CANVAS_H + 114, '900 20px ui-rounded, "Comic Sans MS", system-ui, sans-serif', '#4834D4', 6);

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

      if (hasQR) {
        try {
          // White backing card keeps the QR code scannable on the colorful footer
          ctx.save();
          ctx.fillStyle = '#FFFFFF';
          roundRectPath(ctx, qrX - 6, qrY - 6, qrBoxSize + 12, qrBoxSize + 12, 14);
          ctx.fill();
          ctx.restore();
          global.SPIRIT_QR.drawQRCode(ctx, payload.url, qrX, qrY, qrBoxSize, '#1F1A3D', '#FFFFFF');
          ctx.strokeStyle = '#E5DCFF';
          ctx.lineWidth = 3;
          ctx.strokeRect(qrX, qrY, qrBoxSize, qrBoxSize);
        } catch (_) {}
      }
      ctx.restore();

      return { outCanvas, copy, payload };
    }

    function renderFullscreenCanvas() {
      const state = getState();
      const copy = getAnimalCopy(state.currentAnimal);
      const payload = buildSocialSharePayload(state.currentAnimal, copy);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = CANVAS_W;
      outCanvas.height = CANVAS_H;
      const ctx = outCanvas.getContext('2d');

      // 1) Draw photo + rough-sketched Spirit Animal (no share footer / QR / URL)
      ctx.drawImage(photoBuffer, 0, 0);
      global.drawSpiritAnimal(ctx, state.currentAnimal, state.face, {
        color: state.sketchColor,
        progress: 1
      });

      // 2) Overlay only the Spirit Animal headline & description directly over the image
      const rawLines = payload.messageOnly.split('\n').filter(Boolean);
      const headline = rawLines[0] || `My Spirit Animal is ${state.currentAnimal.emoji} ${copy.title}`;
      const description = copy.description || '';

      ctx.save();
      const maxTextW = CANVAS_W - 64;
      const headlineFont = '900 32px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
      const descFont = '800 24px ui-rounded, "Comic Sans MS", system-ui, sans-serif';

      ctx.font = headlineFont;
      const headlineLines = wrapCanvasText(ctx, headline, maxTextW, 2);
      ctx.font = descFont;
      const descLines = wrapCanvasText(ctx, description, maxTextW, 2);

      const headlineLH = 40;
      const descLH = 32;
      const gap = headlineLines.length && descLines.length ? 10 : 0;
      const bottomPad = 32;
      const totalH = headlineLines.length * headlineLH + gap + descLines.length * descLH;
      const startY = CANVAS_H - bottomPad - totalH;

      // Soft dark bottom gradient scrim so overlaid text stays crisp on any photo
      const scrimTop = Math.max(0, Math.min(CANVAS_H - 220, startY - 88));
      const grad = ctx.createLinearGradient(0, scrimTop, 0, CANVAS_H);
      grad.addColorStop(0, 'rgba(18, 12, 46, 0)');
      grad.addColorStop(0.4, 'rgba(18, 12, 46, 0.56)');
      grad.addColorStop(0.8, 'rgba(18, 12, 46, 0.84)');
      grad.addColorStop(1, 'rgba(18, 12, 46, 0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, scrimTop, CANVAS_W, CANVAS_H - scrimTop);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(18, 12, 46, 0.72)';
      ctx.shadowColor = 'rgba(12, 8, 32, 0.85)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;

      let y = startY;
      ctx.font = headlineFont;
      ctx.lineWidth = 5;
      ctx.fillStyle = '#FFFDF7';
      headlineLines.forEach((line) => {
        const cy = y + headlineLH / 2;
        ctx.strokeText(line, CANVAS_W / 2, cy, maxTextW);
        ctx.fillText(line, CANVAS_W / 2, cy, maxTextW);
        y += headlineLH;
      });

      y += gap;
      ctx.font = descFont;
      ctx.lineWidth = 4;
      ctx.fillStyle = '#FFE58F';
      descLines.forEach((line) => {
        const cy = y + descLH / 2;
        ctx.strokeText(line, CANVAS_W / 2, cy, maxTextW);
        ctx.fillText(line, CANVAS_W / 2, cy, maxTextW);
        y += descLH;
      });

      ctx.restore();
      return outCanvas;
    }

    async function preparePendingExport() {
      const state = getState();
      const { outCanvas, payload } = renderExportCanvas();
      const filename = `spirit-animal-${state.currentAnimal.id}.png`;
      const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
      if (!blob) return null;
      const file = new File([blob], filename, { type: 'image/png' });
      const dataUrl = outCanvas.toDataURL('image/png');
      pendingExport = { blob, file, dataUrl, filename, payload };
      return pendingExport;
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

    function closeShareModal() {
      if (shareModal) shareModal.classList.add('hidden');
    }

    async function openShareModal() {
      playMagicChime();
      const exp = await preparePendingExport();
      if (!exp) {
        showToast(getDict().toastSaveErr);
        return;
      }
      if (shareModal) shareModal.classList.remove('hidden');
      tryCopyImageCard(exp.blob, exp.payload, exp.dataUrl);
    }

    // Full-size viewer shows the photo + sketch with overlaid animal title & description only,
    // while Copy still prepares and copies the full share card (with footer, link, and QR code).
    async function openFullscreenCard() {
      if (!fullscreenModal || !fullscreenImage) return;
      playPop();
      pendingExport = null;
      const previewCanvas = renderFullscreenCanvas();
      fullscreenImage.src = previewCanvas.toDataURL('image/png');
      fullscreenModal.classList.remove('hidden');
      pendingExportPromise = preparePendingExport();
      await pendingExportPromise;
    }

    function closeFullscreenCard() {
      if (fullscreenModal) fullscreenModal.classList.add('hidden');
      if (fullscreenImage) fullscreenImage.src = '';
    }

    function openIosInstallModal() {
      if (iosInstallModal) iosInstallModal.classList.remove('hidden');
    }

    function closeIosInstallModal() {
      if (iosInstallModal) iosInstallModal.classList.add('hidden');
    }

    // Wire Share Modal
    if (closeShareBtn) closeShareBtn.addEventListener('click', () => { playPop(); closeShareModal(); });
    if (shareModal) shareModal.addEventListener('click', (e) => { if (e.target === shareModal) closeShareModal(); });

    if (sharePhotoBtn) {
      sharePhotoBtn.addEventListener('click', async () => {
        if (!pendingExport) return;
        const d = getDict();
        const caption = pendingExport.payload.text;

        tryCopyImageCard(pendingExport.blob, pendingExport.payload, pendingExport.dataUrl);

        if (navigator.share) {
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

        const copied = await tryCopyImageCard(pendingExport.blob, pendingExport.payload, pendingExport.dataUrl);
        if (copied) showToast(d.toastCopied);
        else downloadPendingPhoto(false);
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
        const copied = pendingExport ? await tryCopyText(pendingExport.payload.text) : false;
        downloadPendingPhoto(copied);
      });
    }

    if (copyLinkTextBtn) {
      copyLinkTextBtn.addEventListener('click', async () => {
        if (!pendingExport) return;
        playPop();
        const ok = await tryCopyText(pendingExport.payload.text);
        if (ok) showToast(getDict().toastCopied);
      });
    }

    // Wire Full-Size Viewer
    if (closeFullscreenBtn) closeFullscreenBtn.addEventListener('click', () => { playPop(); closeFullscreenCard(); });
    if (fullscreenModal) {
      fullscreenModal.addEventListener('click', (e) => {
        if (e.target === fullscreenModal || e.target === fullscreenImage) closeFullscreenCard();
      });
    }
    if (fullscreenCopyBtn) {
      fullscreenCopyBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        playPop();
        const exp = pendingExport || (pendingExportPromise && (await pendingExportPromise)) || (await preparePendingExport());
        if (!exp) return;
        const result = await tryCopyImageCard(exp.blob, exp.payload, exp.dataUrl);
        if (result) showToast(getDict().toastCopied);
      });
    }

    // Wire iOS Safari Install Hint Modal
    if (closeIosInstallBtn) closeIosInstallBtn.addEventListener('click', () => { playPop(); closeIosInstallModal(); });
    if (iosInstallDoneBtn) iosInstallDoneBtn.addEventListener('click', () => { playPop(); closeIosInstallModal(); });
    if (iosInstallModal) iosInstallModal.addEventListener('click', (e) => { if (e.target === iosInstallModal) closeIosInstallModal(); });

    global.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (fullscreenModal && !fullscreenModal.classList.contains('hidden')) closeFullscreenCard();
      if (shareModal && !shareModal.classList.contains('hidden')) closeShareModal();
      if (iosInstallModal && !iosInstallModal.classList.contains('hidden')) closeIosInstallModal();
    });

    return {
      openShareModal,
      openFullscreenCard,
      openIosInstallModal
    };
  }

  global.SPIRIT_SHARE = {
    create: createShareController
  };
})(window);
