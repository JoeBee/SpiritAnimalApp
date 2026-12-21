/**
 * Spirit Animal Detector — Share Card, Clipboard, Full-Size Viewer & iOS Install Module
 * Pure vanilla Canvas 2D export (with QR code) + Web Share + ClipboardItem.
 */

(function (global) {
  'use strict';

  const PUBLIC_APP_URL = 'https://joebee.github.io/SpiritAnimalApp/';
  const CANVAS_W = 750;
  const CANVAS_H = 1000;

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
    const sharePreviewImage = document.getElementById('sharePreviewImage');
    const closeShareBtn = document.getElementById('closeShareBtn');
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

    function renderExportCanvas() {
      const state = getState();
      const copy = getAnimalCopy(state.currentAnimal);
      const payload = buildSocialSharePayload(state.currentAnimal, copy);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = CANVAS_W;
      outCanvas.height = CANVAS_H;
      const ctx = outCanvas.getContext('2d');

      // 1) Draw photo + rough-sketched Spirit Animal (with any tilt rotation applied)
      ctx.drawImage(photoBuffer, 0, 0);
      global.drawSpiritAnimal(ctx, state.currentAnimal, state.face, {
        color: state.sketchColor,
        progress: 1
      });

      // 2) Overlay all share text & link pill directly over the bottom of the image
      ctx.save();
      const maxTextW = CANVAS_W - 64;
      const rawLines = payload.messageOnly.split('\n').filter(Boolean);
      const headline = rawLines[0] || `My Spirit Animal is ${state.currentAnimal.emoji} ${copy.title}`;
      const desc = rawLines[1] || copy.description || '';
      const cta = rawLines[2] || '';

      const headlineFont = '900 30px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
      const descFont = '800 22px ui-rounded, "Comic Sans MS", system-ui, sans-serif';
      const ctaFont = '900 22px ui-rounded, "Comic Sans MS", system-ui, sans-serif';

      ctx.font = headlineFont;
      const headlineLines = wrapCanvasText(ctx, headline, maxTextW, 2);
      ctx.font = descFont;
      const descLines = wrapCanvasText(ctx, desc, maxTextW, 2);
      ctx.font = ctaFont;
      const ctaLines = wrapCanvasText(ctx, cta, maxTextW, 1);

      const headlineLH = 36;
      const descLH = 28;
      const ctaLH = 28;
      const pillH = 40;
      const pillGap = 12;
      const bottomPad = 24;

      const textBlockH =
        headlineLines.length * headlineLH +
        (headlineLines.length && descLines.length ? 6 : 0) +
        descLines.length * descLH +
        (ctaLines.length ? 6 + ctaLines.length * ctaLH : 0);
      const totalH = textBlockH + pillGap + pillH;
      const startY = CANVAS_H - bottomPad - totalH;

      // Soft dark bottom gradient scrim so overlaid text stays crisp on any photo
      const scrimTop = Math.max(0, startY - 96);
      const grad = ctx.createLinearGradient(0, scrimTop, 0, CANVAS_H);
      grad.addColorStop(0, 'rgba(18, 12, 46, 0)');
      grad.addColorStop(0.38, 'rgba(18, 12, 46, 0.56)');
      grad.addColorStop(0.75, 'rgba(18, 12, 46, 0.84)');
      grad.addColorStop(1, 'rgba(18, 12, 46, 0.94)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, scrimTop, CANVAS_W, CANVAS_H - scrimTop);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(18, 12, 46, 0.78)';
      ctx.shadowColor = 'rgba(12, 8, 32, 0.85)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;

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

      if (descLines.length) {
        y += headlineLines.length ? 6 : 0;
        ctx.font = descFont;
        ctx.lineWidth = 4;
        ctx.fillStyle = '#FFE58F';
        descLines.forEach((line) => {
          const cy = y + descLH / 2;
          ctx.strokeText(line, CANVAS_W / 2, cy, maxTextW);
          ctx.fillText(line, CANVAS_W / 2, cy, maxTextW);
          y += descLH;
        });
      }

      if (ctaLines.length) {
        y += 6;
        ctx.font = ctaFont;
        ctx.lineWidth = 4;
        ctx.fillStyle = '#A8E6FF';
        ctaLines.forEach((line) => {
          const cy = y + ctaLH / 2;
          ctx.strokeText(line, CANVAS_W / 2, cy, maxTextW);
          ctx.fillText(line, CANVAS_W / 2, cy, maxTextW);
          y += ctaLH;
        });
      }

      // Compact link pill overlaid at the very bottom
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      const shortUrl = payload.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      const urlLabel = `🦄 ${shortUrl}`;
      ctx.font = '900 18px ui-rounded, system-ui, sans-serif';
      const pillW = Math.min(maxTextW, ctx.measureText(urlLabel).width + 36);
      const pillX = (CANVAS_W - pillW) / 2;
      const pillY = CANVAS_H - bottomPad - pillH;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = 'rgba(91, 75, 223, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 253, 247, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FFFDF7';
      ctx.fillText(urlLabel, CANVAS_W / 2, pillY + pillH / 2 + 1, pillW - 20);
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
      if (sharePreviewImage) sharePreviewImage.src = '';
    }

    async function openShareModal() {
      playMagicChime();
      const exp = await preparePendingExport();
      if (!exp) {
        showToast(getDict().toastSaveErr);
        return;
      }
      if (sharePreviewImage) sharePreviewImage.src = exp.dataUrl;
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
