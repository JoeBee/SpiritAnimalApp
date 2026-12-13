/**
 * Spirit Animal Detector — Pure Vanilla ISO/IEC 18004 QR Code Generator
 * Byte-mode encoder for Versions 1–6 (Error Correction Level M, 15% recovery).
 * Zero external dependencies — works 100% offline on Canvas 2D.
 */

(function (global) {
  'use strict';

  // GF(256) exp & log tables for polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const root = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      rem[ecCount - 1] = gfMul(gen[ecCount], factor);
    }
    return rem;
  }

  // ISO/IEC 18004 Table 9 — Versions 1..6, Error Correction Level M
  const VERSION_SPECS = [
    null,
    { size: 21, dataCodewords: 16, blocks: 1, ecPerBlock: 10, align: null },
    { size: 25, dataCodewords: 28, blocks: 1, ecPerBlock: 16, align: 18 },
    { size: 29, dataCodewords: 44, blocks: 1, ecPerBlock: 26, align: 22 },
    { size: 33, dataCodewords: 64, blocks: 2, ecPerBlock: 18, align: 26 },
    { size: 37, dataCodewords: 86, blocks: 2, ecPerBlock: 24, align: 30 },
    { size: 41, dataCodewords: 108, blocks: 4, ecPerBlock: 16, align: 34 }
  ];

  // Compute 15-bit BCH(15,5) format string for EC Level M (00) + mask (0..7)
  function getFormatBits(mask) {
    const data = mask & 0x7; // EC Level M = 00 in bits 4..3
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 4; i >= 0; i--) {
      if (rem & (1 << (i + 10))) {
        rem ^= poly << i;
      }
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(text));
    }
    const encoded = unescape(encodeURIComponent(text));
    const out = [];
    for (let i = 0; i < encoded.length; i++) out.push(encoded.charCodeAt(i));
    return out;
  }

  function encodeDataBits(bytes, spec) {
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Mode indicator: Byte mode = 0100
    pushBits(0b0100, 4);
    // Character count indicator (8 bits for Versions 1..9)
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const totalBits = spec.dataCodewords * 8;
    // Terminator (up to 4 zero bits)
    const termLen = Math.min(4, totalBits - bits.length);
    pushBits(0, termLen);
    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    // Convert to codewords and pad with alternating 0xEC / 0x11
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const padBytes = [0xec, 0x11];
    let p = 0;
    while (codewords.length < spec.dataCodewords) {
      codewords.push(padBytes[p % 2]);
      p++;
    }

    // Split into equal blocks (all V1..V6 Level M versions have uniform block sizes)
    const dataPerBlock = spec.dataCodewords / spec.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = codewords.slice(b * dataPerBlock, (b + 1) * dataPerBlock);
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeEC(slice, spec.ecPerBlock));
    }

    // Interleave data codewords, then EC codewords
    const finalBytes = [];
    for (let i = 0; i < dataPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(ecBlocks[b][i]);
    }

    const outBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let bit = 7; bit >= 0; bit--) {
        outBits.push((finalBytes[i] >>> bit) & 1);
      }
    }
    return outBits;
  }

  function makeMaskFn(mask) {
    switch (mask) {
      case 0: return (r, c) => (r + c) % 2 === 0;
      case 1: return (r) => r % 2 === 0;
      case 2: return (_, c) => c % 3 === 0;
      case 3: return (r, c) => (r + c) % 3 === 0;
      case 4: return (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  }

  function buildMatrix(spec, dataBits, mask) {
    const n = spec.size;
    const mod = Array.from({ length: n }, () => new Uint8Array(n));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

    function setFunc(r, c, val) {
      if (r < 0 || r >= n || c < 0 || c >= n) return;
      mod[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function drawFinder(topR, topC) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = topR + dr;
          const c = topC + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const onBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
          const inOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, !onBorder && (inOuter || inCore));
        }
      }
    }

    // 1) Finder patterns + white separators
    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // 2) Alignment pattern (for V2..V6, single 5x5 pattern at align, align)
    if (spec.align !== null) {
      const ar = spec.align;
      const ac = spec.align;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(ar + dr, ac + dc, dist === 2 || dist === 0);
        }
      }
    }

    // 3) Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // 4) Format info + always-dark module
    const fmt = getFormatBits(mask);
    for (let i = 0; i <= 5; i++) setFunc(8, i, (fmt >>> (14 - i)) & 1);
    setFunc(8, 7, (fmt >>> 8) & 1);
    setFunc(8, 8, (fmt >>> 7) & 1);
    setFunc(7, 8, (fmt >>> 6) & 1);
    for (let i = 0; i <= 5; i++) setFunc(5 - i, 8, (fmt >>> (5 - i)) & 1);

    for (let i = 0; i <= 6; i++) setFunc(n - 1 - i, 8, (fmt >>> (14 - i)) & 1);
    setFunc(n - 8, 8, 1); // Always-dark module
    for (let i = 0; i <= 7; i++) setFunc(8, n - 8 + i, (fmt >>> (7 - i)) & 1);

    // 5) Zig-zag data + EC bit placement with mask applied
    const maskFn = makeMaskFn(mask);
    let bitIdx = 0;
    let upward = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col--; // Skip vertical timing strip
      for (let step = 0; step < n; step++) {
        const r = upward ? n - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (isFunc[r][c]) continue;
          const bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
          mod[r][c] = maskFn(r, c) ? bit ^ 1 : bit;
        }
      }
      upward = !upward;
    }

    return mod;
  }

  // Standard QR penalty score to select the cleanest, most scannable mask pattern
  function penaltyScore(mod) {
    const n = mod.length;
    let score = 0;

    // Rule 1: adjacent runs of 5+ same color
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (mod[r][c] === mod[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (mod[r][c] === mod[r - 1][c]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else {
          run = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) {
          score += 3;
        }
      }
    }

    // Rule 4: dark/light balance near 50%
    let dark = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) dark += mod[r][c];
    }
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;

    return score;
  }

  /**
   * Generate a QR code 2D matrix (array of Uint8Array, 1 = dark, 0 = light)
   * for any URL/string up to ~106 UTF-8 bytes.
   */
  function generateQRMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    let spec = null;
    for (let v = 1; v < VERSION_SPECS.length; v++) {
      // Need 4-bit mode + 8-bit length + 8*bytes.length bits <= dataCodewords * 8
      if (12 + bytes.length * 8 <= VERSION_SPECS[v].dataCodewords * 8) {
        spec = VERSION_SPECS[v];
        break;
      }
    }
    if (!spec) {
      throw new Error('Text too long for QR Version 1-6 Level M');
    }

    const dataBits = encodeDataBits(bytes, spec);
    let bestMod = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = buildMatrix(spec, dataBits, mask);
      const s = penaltyScore(m);
      if (s < bestScore) {
        bestScore = s;
        bestMod = m;
      }
    }
    return bestMod;
  }

  /**
   * Draw a crisp QR code with a guaranteed 4-module white quiet zone onto a Canvas 2D context.
   */
  function drawQRCode(ctx, text, x, y, boxSize, fgColor, bgColor) {
    const matrix = generateQRMatrix(text);
    const n = matrix.length;
    const quiet = 4;
    const totalModules = n + quiet * 2;
    const cell = boxSize / totalModules;

    ctx.save();
    // Crisp white quiet-zone background
    ctx.fillStyle = bgColor || '#FFFFFF';
    ctx.fillRect(x, y, boxSize, boxSize);

    // Dark modules (slight +0.35px overlap avoids subpixel hairline seams on scaled canvases)
    ctx.fillStyle = fgColor || '#1F1A3D';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(
            x + (c + quiet) * cell,
            y + (r + quiet) * cell,
            cell + 0.35,
            cell + 0.35
          );
        }
      }
    }
    ctx.restore();
  }

  global.SPIRIT_QR = {
    generateQRMatrix,
    drawQRCode,
    _getFormatBits: getFormatBits
  };
})(window);
