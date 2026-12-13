/**
 * Spirit Animal Snap — Procedural Rough-Sketch Animal Overlay Engine
 * Pure vanilla Canvas 2D — zero dependencies, zero AI required.
 *
 * All animal strokes are defined relative to a normalized face oval:
 *   x(nx) = cx + nx * rx
 *   y(ny) = cy + ny * ry
 * where (cx, cy) is the center of the face and (rx, ry) are its half-width & half-height.
 */

(function (global) {
  'use strict';

  // Deterministic pseudo-random generator so hand-drawn wobble stays steady while dragging
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Helper to map normalized face coordinates to canvas pixel coordinates
  function mapPoints(face, rawPoints) {
    return rawPoints.map(([nx, ny]) => [
      face.cx + nx * face.rx,
      face.cy + ny * face.ry
    ]);
  }

  // Mirror a list of normalized [nx, ny] points horizontally across nx = 0
  function mirror(rawPoints) {
    return rawPoints.map(([nx, ny]) => [-nx, ny]);
  }

  // Build an elliptical arc as a polyline in normalized coordinates
  function arcPoints(nx, ny, rrx, rry, startAngle, endAngle, steps) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / steps;
      pts.push([nx + Math.cos(a) * rrx, ny + Math.sin(a) * rry]);
    }
    return pts;
  }

  // Build a cute 4-point sparkle star in normalized coordinates
  function sparkleStrokes(face, nx, ny, size) {
    const s = size;
    return [
      { points: mapPoints(face, [[nx - s, ny], [nx + s, ny]]), width: 0.7, passes: 2, jitter: 1.5 },
      { points: mapPoints(face, [[nx, ny - s * 1.15], [nx, ny + s * 1.15]]), width: 0.7, passes: 2, jitter: 1.5 }
    ];
  }

  // Push a stroke (and optionally its horizontal mirror)
  function addSym(list, face, rawPts, opts) {
    const base = Object.assign({ width: 1.0, passes: 2, jitter: 3.2 }, opts);
    list.push(Object.assign({}, base, { points: mapPoints(face, rawPts) }));
    list.push(Object.assign({}, base, { points: mapPoints(face, mirror(rawPts)) }));
  }

  function addOne(list, face, rawPts, opts) {
    const base = Object.assign({ width: 1.0, passes: 2, jitter: 3.2 }, opts);
    list.push(Object.assign({}, base, { points: mapPoints(face, rawPts) }));
  }

  const SPIRIT_ANIMALS = [
    {
      id: 'owl',
      name: 'Owl',
      title: 'Wise Owl!',
      emoji: '🦉',
      description: 'Super sharp eyes and big bright ideas!',
      seed: 101,
      buildStrokes(face) {
        const s = [];
        // Sweeping feathered brow & ear tufts
        addSym(s, face, [
          [-0.08, -0.34],
          [-0.36, -0.66],
          [-0.78, -1.04],
          [-1.14, -1.36],
          [-0.98, -0.84],
          [-0.86, -0.46]
        ], { width: 1.25, passes: 3, jitter: 3.5 });

        // Extra feather flicks inside ear tufts
        addSym(s, face, [[-0.64, -0.88], [-0.96, -1.16]], { width: 0.85, passes: 2 });
        addSym(s, face, [[-0.78, -0.70], [-1.06, -0.92]], { width: 0.8, passes: 2 });

        // Big sketchy round owl-eye rings
        const leftRing = arcPoints(-0.42, -0.14, 0.37, 0.29, -Math.PI * 0.65, Math.PI * 1.4, 20);
        addSym(s, face, leftRing, { width: 1.15, passes: 2, jitter: 3.0 });

        // Little feather dashes fanning around outer edge of owl eyes
        for (let i = 0; i < 4; i++) {
          const angle = Math.PI * (0.72 + i * 0.2);
          const x1 = -0.42 + Math.cos(angle) * 0.41;
          const y1 = -0.14 + Math.sin(angle) * 0.32;
          const x2 = -0.42 + Math.cos(angle) * 0.56;
          const y2 = -0.14 + Math.sin(angle) * 0.44;
          addSym(s, face, [[x1, y1], [x2, y2]], { width: 0.72, passes: 1, jitter: 2.0 });
        }

        // Cute diamond/triangle owl beak right over nose
        addOne(s, face, [
          [0, -0.02],
          [-0.18, 0.14],
          [0, 0.36],
          [0.18, 0.14],
          [0, -0.02]
        ], { width: 1.2, passes: 2, jitter: 2.4 });
        addOne(s, face, [[0, 0.04], [0, 0.28]], { width: 0.75, passes: 2, jitter: 1.5 });

        // Soft scalloped feathers along jawline / chest
        const scallops = [
          [-0.72, 0.78], [-0.52, 0.96], [-0.34, 0.84],
          [-0.18, 1.06], [0, 0.94], [0.18, 1.06],
          [0.34, 0.84], [0.52, 0.96], [0.72, 0.78]
        ];
        addOne(s, face, scallops, { width: 0.95, passes: 2, jitter: 3.0 });

        // Sparkles near ear tufts
        s.push(...sparkleStrokes(face, -1.22, -1.10, 0.12));
        s.push(...sparkleStrokes(face, 1.20, -1.16, 0.10));
        return s;
      }
    },

    {
      id: 'rabbit',
      name: 'Rabbit',
      title: 'Speedy Rabbit!',
      emoji: '🐰',
      description: 'Bouncy, quick, and full of joyful energy!',
      seed: 202,
      buildStrokes(face) {
        const s = [];
        // Left tall perky bunny ear
        addOne(s, face, [
          [-0.58, -0.84],
          [-0.78, -1.36],
          [-0.76, -1.86],
          [-0.56, -2.06],
          [-0.36, -1.88],
          [-0.24, -1.36],
          [-0.22, -0.94]
        ], { width: 1.25, passes: 3, jitter: 3.5 });

        // Left inner ear line
        addOne(s, face, [
          [-0.50, -1.04],
          [-0.60, -1.48],
          [-0.54, -1.78],
          [-0.42, -1.50],
          [-0.36, -1.08]
        ], { width: 0.8, passes: 2, jitter: 2.2 });

        // Right playfully bent / floppy bunny ear
        addOne(s, face, [
          [0.22, -0.94],
          [0.32, -1.42],
          [0.54, -1.94],
          [0.86, -1.88],
          [1.08, -1.50],
          [0.90, -1.38],
          [0.64, -1.52],
          [0.56, -0.84]
        ], { width: 1.25, passes: 3, jitter: 3.5 });

        // Right inner ear accent
        addOne(s, face, [
          [0.38, -1.08],
          [0.48, -1.48],
          [0.64, -1.68],
          [0.82, -1.56]
        ], { width: 0.8, passes: 2, jitter: 2.2 });

        // Cute twitchy triangle bunny nose
        addOne(s, face, [
          [-0.15, 0.08],
          [0.15, 0.08],
          [0, 0.22],
          [-0.15, 0.08]
        ], { width: 1.1, passes: 2, jitter: 2.2 });

        // Bunny upper lip 'w' smile
        addOne(s, face, [
          [0, 0.22],
          [0, 0.34],
          [-0.16, 0.42],
          [-0.30, 0.36]
        ], { width: 0.95, passes: 2, jitter: 2.0 });
        addOne(s, face, [
          [0, 0.34],
          [0.16, 0.42],
          [0.30, 0.36]
        ], { width: 0.95, passes: 2, jitter: 2.0 });

        // Two adorable buck teeth right over the mouth
        addOne(s, face, [
          [-0.15, 0.40],
          [-0.15, 0.62],
          [-0.01, 0.62],
          [-0.01, 0.40]
        ], { width: 1.05, passes: 2, jitter: 1.8 });
        addOne(s, face, [
          [0.01, 0.40],
          [0.01, 0.62],
          [0.15, 0.62],
          [0.15, 0.40]
        ], { width: 1.05, passes: 2, jitter: 1.8 });

        // Long bouncy whiskers on both cheeks
        addSym(s, face, [[-0.56, 0.14], [-1.02, 0.04], [-1.38, 0.02]], { width: 0.9, passes: 2 });
        addSym(s, face, [[-0.58, 0.26], [-1.06, 0.26], [-1.42, 0.30]], { width: 0.9, passes: 2 });
        addSym(s, face, [[-0.52, 0.38], [-0.98, 0.48], [-1.30, 0.56]], { width: 0.9, passes: 2 });

        // Cute sparkle near floppy ear
        s.push(...sparkleStrokes(face, -1.04, -1.62, 0.12));
        s.push(...sparkleStrokes(face, 1.18, -1.26, 0.11));
        return s;
      }
    },

    {
      id: 'wolf',
      name: 'Wolf',
      title: 'Brave Wolf!',
      emoji: '🐺',
      description: 'Loyal, fearless, and leader of the pack!',
      seed: 303,
      buildStrokes(face) {
        const s = [];
        // Sharp pointed wolf ears extending from the head
        addSym(s, face, [
          [-0.86, -0.62],
          [-1.02, -1.16],
          [-0.94, -1.64],
          [-0.52, -1.28],
          [-0.24, -0.94]
        ], { width: 1.3, passes: 3, jitter: 3.5 });

        // Jagged inner ear fur tufts
        addSym(s, face, [
          [-0.78, -0.84],
          [-0.84, -1.32],
          [-0.56, -1.06]
        ], { width: 0.85, passes: 2, jitter: 2.2 });

        // Bold wolf eyebrows
        addSym(s, face, [
          [-0.76, -0.34],
          [-0.44, -0.44],
          [-0.14, -0.28]
        ], { width: 1.15, passes: 2, jitter: 2.4 });

        // Spiky wolf cheek fur ruffs
        addSym(s, face, [
          [-0.96, -0.14],
          [-1.34, 0.04],
          [-1.08, 0.22],
          [-1.38, 0.42],
          [-1.04, 0.56],
          [-0.82, 0.82]
        ], { width: 1.15, passes: 2, jitter: 3.4 });

        // Wolf snout / nose mark
        addOne(s, face, [
          [-0.22, 0.08],
          [0.22, 0.08],
          [0.14, 0.22],
          [0, 0.28],
          [-0.14, 0.22],
          [-0.22, 0.08]
        ], { width: 1.15, passes: 2, jitter: 2.2 });
        addOne(s, face, [[0, 0.28], [0, 0.42]], { width: 0.9, passes: 2, jitter: 1.6 });

        // Playful wolf mouth + SHARP FANGS!
        addOne(s, face, [
          [-0.52, 0.42],
          [-0.36, 0.46],
          [-0.28, 0.72],
          [-0.17, 0.46],
          [0, 0.44],
          [0.17, 0.46],
          [0.28, 0.72],
          [0.36, 0.46],
          [0.52, 0.42]
        ], { width: 1.2, passes: 2, jitter: 2.0 });

        // Snappy lower wolf teeth hints
        addOne(s, face, [
          [-0.16, 0.66],
          [-0.10, 0.56],
          [-0.04, 0.66],
          [0.04, 0.66],
          [0.10, 0.56],
          [0.16, 0.66]
        ], { width: 0.85, passes: 2, jitter: 1.6 });

        // Forehead tuft lines
        addOne(s, face, [[-0.14, -0.96], [0, -1.16], [0.14, -0.96]], { width: 0.95, passes: 2 });

        s.push(...sparkleStrokes(face, -1.24, -1.36, 0.11));
        s.push(...sparkleStrokes(face, 1.24, -1.36, 0.11));
        return s;
      }
    },

    {
      id: 'fox',
      name: 'Fox',
      title: 'Clever Fox!',
      emoji: '🦊',
      description: 'Quick thinker with a playful spark!',
      seed: 404,
      buildStrokes(face) {
        const s = [];
        // Extra-large wide pointed fox ears
        addSym(s, face, [
          [-0.90, -0.58],
          [-1.22, -1.58],
          [-0.64, -1.28],
          [-0.24, -0.94]
        ], { width: 1.28, passes: 3, jitter: 3.4 });

        // Inner ear outline + fuzzy tuft
        addSym(s, face, [
          [-0.84, -0.82],
          [-1.02, -1.34],
          [-0.56, -1.04]
        ], { width: 0.82, passes: 2, jitter: 2.2 });

        // Sweeping horizontal fox cheek fur
        addSym(s, face, [
          [-0.94, 0.04],
          [-1.48, 0.18],
          [-1.14, 0.34],
          [-1.38, 0.52],
          [-0.88, 0.72]
        ], { width: 1.15, passes: 2, jitter: 3.2 });

        // Sleek upturned fox eye corner flicks
        addSym(s, face, [[-0.62, -0.14], [-0.84, -0.26]], { width: 0.95, passes: 2, jitter: 1.8 });

        // Dainty fox nose & mischievous grin with tiny fangs
        addOne(s, face, [
          [-0.16, 0.10],
          [0.16, 0.10],
          [0, 0.25],
          [-0.16, 0.10]
        ], { width: 1.15, passes: 2, jitter: 2.0 });

        addOne(s, face, [
          [-0.44, 0.42],
          [-0.26, 0.48],
          [-0.20, 0.62],
          [-0.13, 0.48],
          [0, 0.44],
          [0.13, 0.48],
          [0.20, 0.62],
          [0.26, 0.48],
          [0.44, 0.42]
        ], { width: 1.05, passes: 2, jitter: 1.8 });

        // Light fox whiskers
        addSym(s, face, [[-0.54, 0.22], [-1.06, 0.18]], { width: 0.8, passes: 2 });
        addSym(s, face, [[-0.52, 0.34], [-1.02, 0.40]], { width: 0.8, passes: 2 });

        s.push(...sparkleStrokes(face, 1.32, -1.32, 0.11));
        return s;
      }
    },

    {
      id: 'cat',
      name: 'Cat',
      title: 'Curious Cat!',
      emoji: '🐱',
      description: 'Sneaky, graceful, and loves exploring!',
      seed: 505,
      buildStrokes(face) {
        const s = [];
        // Neat pointed kitty ears perched high
        addSym(s, face, [
          [-0.82, -0.72],
          [-0.88, -1.52],
          [-0.26, -0.96]
        ], { width: 1.25, passes: 3, jitter: 3.0 });

        // Cute inner ear triangles
        addSym(s, face, [
          [-0.72, -0.88],
          [-0.76, -1.28],
          [-0.42, -0.98]
        ], { width: 0.8, passes: 2, jitter: 2.0 });

        // Cute forehead tabby stripes
        addOne(s, face, [[0, -0.96], [0, -0.76]], { width: 0.85, passes: 2 });
        addSym(s, face, [[-0.18, -0.92], [-0.14, -0.76]], { width: 0.8, passes: 2 });

        // Playful winged cat-eye flicks
        addSym(s, face, [[-0.64, -0.12], [-0.86, -0.22]], { width: 0.95, passes: 2, jitter: 1.6 });

        // Tiny kitty nose
        addOne(s, face, [
          [-0.13, 0.10],
          [0.13, 0.10],
          [0, 0.21],
          [-0.13, 0.10]
        ], { width: 1.05, passes: 2, jitter: 1.8 });

        // Classic curly ':3' kitty mouth
        addOne(s, face, [
          [-0.36, 0.38],
          [-0.22, 0.48],
          [-0.08, 0.44],
          [0, 0.34],
          [0.08, 0.44],
          [0.22, 0.48],
          [0.36, 0.38]
        ], { width: 1.05, passes: 2, jitter: 2.0 });
        addOne(s, face, [[0, 0.21], [0, 0.34]], { width: 0.85, passes: 2 });

        // Three sweeping whiskers on each cheek
        addSym(s, face, [[-0.56, 0.16], [-1.02, 0.06], [-1.36, 0.04]], { width: 0.88, passes: 2 });
        addSym(s, face, [[-0.58, 0.28], [-1.04, 0.28], [-1.40, 0.32]], { width: 0.88, passes: 2 });
        addSym(s, face, [[-0.52, 0.40], [-0.94, 0.48], [-1.26, 0.58]], { width: 0.88, passes: 2 });

        s.push(...sparkleStrokes(face, -1.10, -1.32, 0.11));
        s.push(...sparkleStrokes(face, 1.12, -1.26, 0.10));
        return s;
      }
    },

    {
      id: 'lion',
      name: 'Lion',
      title: 'Mighty Lion!',
      emoji: '🦁',
      description: 'Big brave heart and the loudest roar!',
      seed: 606,
      buildStrokes(face) {
        const s = [];

        // Big wild spiky mane ringing all around the face!
        const spikes = 18;
        const manePts = [];
        for (let i = 0; i <= spikes * 2; i++) {
          const angle = -Math.PI * 0.5 + (i / (spikes * 2)) * Math.PI * 2;
          const isOuter = i % 2 === 0;
          const radX = isOuter ? 1.54 : 1.18;
          const radY = isOuter ? 1.44 : 1.10;
          manePts.push([Math.cos(angle) * radX, Math.sin(angle) * radY]);
        }
        // Split mane into two big sweeping strokes for a fun animation
        const half = Math.floor(manePts.length / 2);
        addOne(s, face, manePts.slice(0, half + 1), { width: 1.25, passes: 2, jitter: 4.0 });
        addOne(s, face, manePts.slice(half), { width: 1.25, passes: 2, jitter: 4.0 });

        // Cute round lion ears tucked into the top of the mane
        const leftEar = arcPoints(-0.76, -0.96, 0.28, 0.24, Math.PI * 0.65, Math.PI * 2.15, 12);
        addSym(s, face, leftEar, { width: 1.15, passes: 2, jitter: 2.5 });

        // Broad royal lion nose
        addOne(s, face, [
          [-0.24, 0.06],
          [0.24, 0.06],
          [0.16, 0.22],
          [0, 0.28],
          [-0.16, 0.22],
          [-0.24, 0.06]
        ], { width: 1.2, passes: 2, jitter: 2.2 });

        // Roaring smile + two mighty little fangs
        addOne(s, face, [
          [-0.44, 0.42],
          [-0.28, 0.46],
          [-0.22, 0.66],
          [-0.14, 0.46],
          [0, 0.42],
          [0.14, 0.46],
          [0.22, 0.66],
          [0.28, 0.46],
          [0.44, 0.42]
        ], { width: 1.15, passes: 2, jitter: 2.0 });
        addOne(s, face, [[0, 0.28], [0, 0.42]], { width: 0.9, passes: 2 });

        // Whiskers
        addSym(s, face, [[-0.50, 0.24], [-1.02, 0.20]], { width: 0.85, passes: 2 });
        addSym(s, face, [[-0.48, 0.36], [-0.98, 0.42]], { width: 0.85, passes: 2 });

        s.push(...sparkleStrokes(face, 0, -1.64, 0.13));
        return s;
      }
    },

    {
      id: 'bear',
      name: 'Bear',
      title: 'Cuddly Bear!',
      emoji: '🐻',
      description: 'Strong, cozy, and gives the best hugs!',
      seed: 707,
      buildStrokes(face) {
        const s = [];
        // Big round bear ears perched high
        const outerEar = arcPoints(-0.76, -0.96, 0.34, 0.30, Math.PI * 0.55, Math.PI * 2.15, 14);
        const innerEar = arcPoints(-0.76, -0.96, 0.18, 0.16, Math.PI * 0.65, Math.PI * 2.05, 10);
        addSym(s, face, outerEar, { width: 1.25, passes: 3, jitter: 3.0 });
        addSym(s, face, innerEar, { width: 0.82, passes: 2, jitter: 2.0 });

        // Fluffy cheek curves
        addSym(s, face, [
          [-0.96, 0.06],
          [-1.18, 0.26],
          [-1.08, 0.54],
          [-0.84, 0.76]
        ], { width: 1.0, passes: 2, jitter: 3.0 });

        // Cozy round muzzle oval outline & big nose
        const snout = arcPoints(0, 0.28, 0.38, 0.26, 0, Math.PI * 2, 18);
        addOne(s, face, snout, { width: 0.9, passes: 2, jitter: 2.4 });
        const nose = arcPoints(0, 0.14, 0.18, 0.11, 0, Math.PI * 2, 12);
        addOne(s, face, nose, { width: 1.2, passes: 2, jitter: 1.8 });

        // Friendly bear smile
        addOne(s, face, [[0, 0.25], [0, 0.38]], { width: 0.95, passes: 2 });
        addOne(s, face, [[-0.24, 0.38], [-0.10, 0.45], [0, 0.38], [0.10, 0.45], [0.24, 0.38]], { width: 1.0, passes: 2 });

        s.push(...sparkleStrokes(face, -1.18, -1.16, 0.11));
        return s;
      }
    },

    {
      id: 'deer',
      name: 'Deer',
      title: 'Gentle Deer!',
      emoji: '🦌',
      description: 'Kind-hearted, swift, and loves nature!',
      seed: 808,
      buildStrokes(face) {
        const s = [];
        // Majestic branching antlers rising above the head
        addSym(s, face, [
          [-0.28, -0.96],
          [-0.44, -1.32],
          [-0.78, -1.64],
          [-1.06, -1.92]
        ], { width: 1.25, passes: 3, jitter: 2.8 });
        // Antler branches
        addSym(s, face, [[-0.46, -1.34], [-0.36, -1.74]], { width: 1.0, passes: 2 });
        addSym(s, face, [[-0.74, -1.60], [-0.66, -1.96]], { width: 0.95, passes: 2 });
        addSym(s, face, [[-0.64, -1.50], [-1.06, -1.54]], { width: 0.9, passes: 2 });

        // Leaf-shaped deer ears sticking out to the sides
        addSym(s, face, [
          [-0.86, -0.58],
          [-1.34, -0.78],
          [-1.46, -0.54],
          [-1.16, -0.36],
          [-0.88, -0.44]
        ], { width: 1.1, passes: 2, jitter: 2.6 });

        // Cute deer nose & smile
        addOne(s, face, [[-0.14, 0.12], [0.14, 0.12], [0, 0.25], [-0.14, 0.12]], { width: 1.1, passes: 2 });
        addOne(s, face, [[-0.26, 0.42], [0, 0.48], [0.26, 0.42]], { width: 0.9, passes: 2 });

        // Playful fawn spots on cheeks
        addSym(s, face, arcPoints(-0.74, 0.16, 0.07, 0.05, 0, Math.PI * 2, 8), { width: 0.8, passes: 1 });
        addSym(s, face, arcPoints(-0.88, 0.30, 0.06, 0.045, 0, Math.PI * 2, 8), { width: 0.8, passes: 1 });
        addSym(s, face, arcPoints(-0.68, 0.36, 0.05, 0.04, 0, Math.PI * 2, 8), { width: 0.8, passes: 1 });

        s.push(...sparkleStrokes(face, 0, -1.58, 0.12));
        return s;
      }
    },

    {
      id: 'tiger',
      name: 'Tiger',
      title: 'Fierce Tiger!',
      emoji: '🐯',
      description: 'Bold, bouncy, and unstoppable!',
      seed: 909,
      buildStrokes(face) {
        const s = [];
        // Round tiger ears
        addSym(s, face, arcPoints(-0.78, -0.92, 0.30, 0.26, Math.PI * 0.55, Math.PI * 2.1, 12), { width: 1.25, passes: 3 });

        // Classic tiger forehead stripes
        addOne(s, face, [[0, -1.04], [0, -0.68]], { width: 1.1, passes: 2 });
        addOne(s, face, [[-0.30, -0.84], [0, -0.78], [0.30, -0.84]], { width: 1.0, passes: 2 });
        addOne(s, face, [[-0.24, -0.68], [0, -0.62], [0.24, -0.68]], { width: 0.95, passes: 2 });

        // Bold triple cheek stripes on both sides
        addSym(s, face, [[-1.16, -0.02], [-0.74, 0.04]], { width: 1.15, passes: 2 });
        addSym(s, face, [[-1.24, 0.18], [-0.78, 0.20]], { width: 1.15, passes: 2 });
        addSym(s, face, [[-1.12, 0.38], [-0.72, 0.34]], { width: 1.15, passes: 2 });

        // Broad tiger nose + sharp fangs
        addOne(s, face, [[-0.22, 0.08], [0.22, 0.08], [0, 0.26], [-0.22, 0.08]], { width: 1.15, passes: 2 });
        addOne(s, face, [
          [-0.46, 0.42], [-0.30, 0.46], [-0.24, 0.70], [-0.15, 0.46],
          [0, 0.42], [0.15, 0.46], [0.24, 0.70], [0.30, 0.46], [0.46, 0.42]
        ], { width: 1.15, passes: 2 });

        // Whiskers
        addSym(s, face, [[-0.54, 0.28], [-1.36, 0.26]], { width: 0.85, passes: 2 });
        addSym(s, face, [[-0.50, 0.40], [-1.26, 0.48]], { width: 0.85, passes: 2 });
        return s;
      }
    },

    {
      id: 'panda',
      name: 'Panda',
      title: 'Chill Panda!',
      emoji: '🐼',
      description: 'Sweet, silly, and loves snacks and naps!',
      seed: 1010,
      buildStrokes(face) {
        const s = [];
        // Big round panda ears with sketchy cross-scribble inside
        addSym(s, face, arcPoints(-0.78, -0.94, 0.34, 0.30, Math.PI * 0.5, Math.PI * 2.15, 14), { width: 1.3, passes: 3 });
        addSym(s, face, [[-0.96, -0.96], [-0.64, -1.10], [-0.90, -0.82], [-0.58, -0.96]], { width: 0.85, passes: 1 });

        // Iconic tilted oval panda eye patches
        const leftPatch = [];
        for (let i = 0; i <= 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const px = Math.cos(a) * 0.34;
          const py = Math.sin(a) * 0.24;
          // Tilt slightly outward
          const rot = -0.25;
          leftPatch.push([
            -0.42 + px * Math.cos(rot) - py * Math.sin(rot),
            -0.14 + px * Math.sin(rot) + py * Math.cos(rot)
          ]);
        }
        addSym(s, face, leftPatch, { width: 1.2, passes: 3, jitter: 2.6 });

        // Cute panda nose & smile
        addOne(s, face, [[-0.16, 0.12], [0.16, 0.12], [0, 0.24], [-0.16, 0.12]], { width: 1.15, passes: 2 });
        addOne(s, face, [[0, 0.24], [0, 0.36]], { width: 0.9, passes: 2 });
        addOne(s, face, [[-0.26, 0.38], [-0.12, 0.46], [0, 0.36], [0.12, 0.46], [0.26, 0.38]], { width: 1.0, passes: 2 });

        s.push(...sparkleStrokes(face, 1.16, -1.16, 0.11));
        return s;
      }
    },

    {
      id: 'frog',
      name: 'Frog',
      title: 'Bouncy Frog!',
      emoji: '🐸',
      description: 'Super cheerful and ready to leap high!',
      seed: 1111,
      buildStrokes(face) {
        const s = [];
        // Two big goofy frog eye-bumps perched on top of the head
        addSym(s, face, arcPoints(-0.56, -1.04, 0.36, 0.32, Math.PI * 0.72, Math.PI * 2.28, 16), { width: 1.3, passes: 3 });
        // Big cartoon pupils inside the top frog eyes
        addSym(s, face, arcPoints(-0.54, -1.04, 0.13, 0.12, 0, Math.PI * 2, 10), { width: 1.1, passes: 2 });
        // Connecting forehead curve between the frog eyes
        addOne(s, face, [[-0.24, -0.96], [0, -0.90], [0.24, -0.96]], { width: 1.15, passes: 2 });

        // Cute tiny frog nostrils
        addSym(s, face, [[-0.10, 0.08], [-0.08, 0.14]], { width: 1.0, passes: 2 });

        // Huge happy cheek-to-cheek frog smile!
        addOne(s, face, [
          [-0.84, 0.34],
          [-0.46, 0.54],
          [0, 0.60],
          [0.46, 0.54],
          [0.84, 0.34]
        ], { width: 1.25, passes: 2, jitter: 2.5 });

        // Rosy swirl cheeks
        addSym(s, face, arcPoints(-0.84, 0.18, 0.14, 0.10, 0, Math.PI * 1.85, 10), { width: 0.85, passes: 2 });

        s.push(...sparkleStrokes(face, 0, -1.46, 0.12));
        return s;
      }
    },

    {
      id: 'puppy',
      name: 'Puppy',
      title: 'Playful Puppy!',
      emoji: '🐶',
      description: 'Friendly, loyal, and always ready to play!',
      seed: 1212,
      buildStrokes(face) {
        const s = [];
        // Big soft floppy puppy ears hanging down both sides of the face
        addSym(s, face, [
          [-0.78, -0.82],
          [-1.16, -0.58],
          [-1.34, -0.06],
          [-1.30, 0.44],
          [-1.08, 0.62],
          [-0.92, 0.38],
          [-0.96, -0.18],
          [-0.86, -0.56]
        ], { width: 1.28, passes: 3, jitter: 3.4 });

        // Cute playful eye-spot patch on one eye only!
        addOne(s, face, arcPoints(-0.42, -0.14, 0.38, 0.30, 0, Math.PI * 2, 18), { width: 1.05, passes: 2, jitter: 2.8 });

        // Big boopable puppy nose
        addOne(s, face, arcPoints(0, 0.14, 0.20, 0.13, 0, Math.PI * 2, 12), { width: 1.25, passes: 2 });
        addOne(s, face, [[0, 0.27], [0, 0.40]], { width: 0.95, passes: 2 });

        // Happy puppy grin + silly tongue sticking out!
        addOne(s, face, [[-0.36, 0.38], [-0.18, 0.48], [0, 0.40], [0.18, 0.48], [0.36, 0.38]], { width: 1.05, passes: 2 });
        addOne(s, face, [
          [-0.12, 0.46],
          [-0.14, 0.72],
          [0, 0.80],
          [0.14, 0.72],
          [0.12, 0.46]
        ], { width: 1.05, passes: 2 });
        addOne(s, face, [[0, 0.48], [0, 0.68]], { width: 0.75, passes: 1 });

        s.push(...sparkleStrokes(face, 1.22, -0.96, 0.11));
        return s;
      }
    },

    {
      id: 'dragon',
      name: 'Dragon',
      title: 'Magic Dragon!',
      emoji: '🐉',
      description: 'Mighty imagination and fiery courage!',
      seed: 1313,
      buildStrokes(face) {
        const s = [];
        // Swept-back curved dragon horns
        addSym(s, face, [
          [-0.58, -0.88],
          [-0.84, -1.32],
          [-1.22, -1.66],
          [-1.12, -1.24],
          [-0.86, -0.78]
        ], { width: 1.3, passes: 3, jitter: 3.0 });
        // Horn ridges
        addSym(s, face, [[-0.68, -1.08], [-0.90, -1.04]], { width: 0.8, passes: 1 });
        addSym(s, face, [[-0.86, -1.34], [-1.06, -1.28]], { width: 0.8, passes: 1 });

        // Spiky crest spikes along top of forehead
        addOne(s, face, [
          [-0.34, -0.96], [-0.22, -1.22], [-0.10, -1.00],
          [0, -1.32], [0.10, -1.00], [0.22, -1.22], [0.34, -0.96]
        ], { width: 1.1, passes: 2 });

        // Fierce dragon brows & spiky cheek scales
        addSym(s, face, [[-0.80, -0.34], [-0.42, -0.44], [-0.12, -0.26]], { width: 1.15, passes: 2 });
        addSym(s, face, [[-0.96, -0.02], [-1.30, 0.12], [-1.06, 0.28], [-1.32, 0.46], [-0.92, 0.64]], { width: 1.05, passes: 2 });

        // Dragon nostrils + sharp fangs + cute flame/smoke puff!
        addSym(s, face, [[-0.14, 0.12], [-0.08, 0.20]], { width: 1.0, passes: 2 });
        addOne(s, face, [
          [-0.48, 0.42], [-0.30, 0.46], [-0.22, 0.70], [-0.14, 0.46],
          [0, 0.44], [0.14, 0.46], [0.22, 0.70], [0.30, 0.46], [0.48, 0.42]
        ], { width: 1.18, passes: 2 });

        // Swirly puff of dragon fire/smoke to the side of the mouth
        addOne(s, face, [
          [0.56, 0.46], [0.84, 0.34], [1.06, 0.44], [1.24, 0.28], [1.10, 0.56], [0.82, 0.58]
        ], { width: 0.9, passes: 2, jitter: 2.5 });

        s.push(...sparkleStrokes(face, 0, -1.56, 0.12));
        return s;
      }
    },

    {
      id: 'unicorn',
      name: 'Unicorn',
      title: 'Sparkle Unicorn!',
      emoji: '🦄',
      description: 'Magical, dreamy, and one of a kind!',
      seed: 1414,
      buildStrokes(face) {
        const s = [];
        // Tall magical spiral horn rising right from the forehead
        addOne(s, face, [
          [-0.22, -0.94],
          [0, -2.02],
          [0.22, -0.94]
        ], { width: 1.3, passes: 3, jitter: 2.4 });
        // Diagonal spiral stripes up the horn
        addOne(s, face, [[-0.17, -1.14], [0.15, -1.24]], { width: 0.85, passes: 2 });
        addOne(s, face, [[-0.12, -1.38], [0.11, -1.48]], { width: 0.85, passes: 2 });
        addOne(s, face, [[-0.08, -1.62], [0.06, -1.70]], { width: 0.85, passes: 2 });

        // Perky unicorn ears framing the horn
        addSym(s, face, [
          [-0.84, -0.68],
          [-0.94, -1.38],
          [-0.44, -0.96]
        ], { width: 1.18, passes: 2, jitter: 2.8 });

        // Flowing wavy mane tuft sweeping across the brow
        addOne(s, face, [
          [-0.56, -0.92],
          [-0.24, -0.76],
          [0.28, -0.82],
          [0.64, -0.68]
        ], { width: 1.0, passes: 2, jitter: 2.6 });

        // Cute eyelashes & gentle smile
        addSym(s, face, [[-0.66, -0.16], [-0.88, -0.26]], { width: 0.9, passes: 2 });
        addSym(s, face, [[-0.68, -0.06], [-0.88, -0.10]], { width: 0.85, passes: 2 });

        // Extra magic sparkles!
        s.push(...sparkleStrokes(face, -0.56, -1.72, 0.14));
        s.push(...sparkleStrokes(face, 0.58, -1.66, 0.13));
        s.push(...sparkleStrokes(face, -1.18, -0.92, 0.11));
        s.push(...sparkleStrokes(face, 1.18, -0.88, 0.11));
        return s;
      }
    },

    {
      id: 'elephant',
      name: 'Elephant',
      title: 'Wise Elephant!',
      emoji: '🐘',
      description: 'Big ears, big memory, and a huge heart!',
      seed: 1515,
      buildStrokes(face) {
        const s = [];
        // Giant flapping elephant ears fanning wide on both sides!
        addSym(s, face, [
          [-0.78, -0.86],
          [-1.34, -0.92],
          [-1.64, -0.44],
          [-1.66, 0.18],
          [-1.40, 0.62],
          [-1.02, 0.54],
          [-0.86, 0.24]
        ], { width: 1.3, passes: 3, jitter: 3.6 });

        // Inner ear wrinkle lines
        addSym(s, face, [[-1.12, -0.44], [-1.36, -0.26], [-1.34, 0.14]], { width: 0.8, passes: 2 });

        // Playful curving elephant trunk looping down and out from the nose!
        addOne(s, face, [
          [-0.18, 0.04],
          [-0.22, 0.44],
          [-0.12, 0.82],
          [0.16, 1.06],
          [0.44, 0.96],
          [0.46, 0.78],
          [0.24, 0.82],
          [0.14, 0.42],
          [0.18, 0.04]
        ], { width: 1.2, passes: 2, jitter: 2.6 });

        // Cute trunk wrinkle lines
        addOne(s, face, [[-0.14, 0.34], [0.10, 0.34]], { width: 0.75, passes: 1 });
        addOne(s, face, [[-0.12, 0.54], [0.12, 0.50]], { width: 0.75, passes: 1 });

        // Two cute curved baby tusks
        addSym(s, face, [[-0.24, 0.36], [-0.52, 0.54], [-0.62, 0.40], [-0.30, 0.28]], { width: 0.95, passes: 2 });

        s.push(...sparkleStrokes(face, 0.66, 0.84, 0.11));
        return s;
      }
    },

    {
      id: 'shark',
      name: 'Shark',
      title: 'Cool Shark!',
      emoji: '🦈',
      description: 'Fearless swimmer who always keeps moving!',
      seed: 1616,
      buildStrokes(face) {
        const s = [];
        // Iconic tall curved dorsal shark fin rising from the top of the head
        addOne(s, face, [
          [-0.44, -0.94],
          [-0.18, -1.58],
          [0.22, -1.96],
          [0.14, -1.42],
          [0.36, -0.94]
        ], { width: 1.35, passes: 3, jitter: 3.0 });

        // Three classic diagonal gill slits on each cheek
        addSym(s, face, [[-1.08, -0.02], [-0.88, 0.16]], { width: 1.05, passes: 2 });
        addSym(s, face, [[-1.12, 0.16], [-0.92, 0.34]], { width: 1.05, passes: 2 });
        addSym(s, face, [[-1.06, 0.34], [-0.86, 0.52]], { width: 1.05, passes: 2 });

        // Big zigzag toothy shark grin!
        addOne(s, face, [[-0.64, 0.38], [0, 0.46], [0.64, 0.38]], { width: 1.15, passes: 2 });
        addOne(s, face, [
          [-0.56, 0.40], [-0.46, 0.62], [-0.34, 0.44],
          [-0.22, 0.68], [-0.10, 0.46], [0, 0.68],
          [0.10, 0.46], [0.22, 0.68], [0.34, 0.44],
          [0.46, 0.62], [0.56, 0.40]
        ], { width: 1.05, passes: 2, jitter: 1.8 });

        // Little water splash bubbles near fin
        addOne(s, face, arcPoints(-0.66, -1.52, 0.08, 0.06, 0, Math.PI * 2, 10), { width: 0.85, passes: 2 });
        addOne(s, face, arcPoints(0.62, -1.42, 0.09, 0.07, 0, Math.PI * 2, 10), { width: 0.85, passes: 2 });
        return s;
      }
    },

    {
      id: 'koala',
      name: 'Koala',
      title: 'Cozy Koala!',
      emoji: '🐨',
      description: 'Peaceful, snuggly, and loves climbing high!',
      seed: 1717,
      buildStrokes(face) {
        const s = [];
        // Huge fluffy scalloped koala ears on the upper sides
        addSym(s, face, [
          [-0.78, -0.78],
          [-1.18, -1.04],
          [-1.48, -0.78],
          [-1.42, -0.52],
          [-1.54, -0.26],
          [-1.30, -0.02],
          [-0.94, -0.10]
        ], { width: 1.3, passes: 3, jitter: 3.4 });

        // Fluffy inner ear zigzags
        addSym(s, face, [[-0.96, -0.62], [-1.18, -0.54], [-1.06, -0.36], [-1.22, -0.24]], { width: 0.85, passes: 2 });

        // Signature big vertical oval koala nose!
        addOne(s, face, arcPoints(0, 0.14, 0.22, 0.26, 0, Math.PI * 2, 16), { width: 1.3, passes: 3, jitter: 2.2 });

        // Sweet gentle koala smile
        addOne(s, face, [[-0.24, 0.48], [0, 0.56], [0.24, 0.48]], { width: 1.0, passes: 2 });

        s.push(...sparkleStrokes(face, 0, -1.16, 0.11));
        return s;
      }
    },

    {
      id: 'butterfly',
      name: 'Butterfly',
      title: 'Bright Butterfly!',
      emoji: '🦋',
      description: 'Creative, colorful, and ready to soar!',
      seed: 1818,
      buildStrokes(face) {
        const s = [];
        // Curly spiral antennae springing from the forehead
        addSym(s, face, [
          [-0.16, -0.92],
          [-0.36, -1.42],
          [-0.64, -1.72],
          [-0.86, -1.62],
          [-0.82, -1.44],
          [-0.66, -1.48]
        ], { width: 1.1, passes: 2, jitter: 2.4 });

        // Big graceful upper butterfly wing framing each eye & temple
        addSym(s, face, [
          [-0.24, -0.22],
          [-0.68, -0.68],
          [-1.34, -0.78],
          [-1.56, -0.34],
          [-1.38, 0.10],
          [-0.84, 0.10]
        ], { width: 1.25, passes: 3, jitter: 3.0 });

        // Lower butterfly wing loop beside each cheek
        addSym(s, face, [
          [-0.92, 0.12],
          [-1.42, 0.24],
          [-1.34, 0.64],
          [-0.92, 0.68],
          [-0.68, 0.34]
        ], { width: 1.1, passes: 2, jitter: 2.8 });

        // Decorative wing circles
        addSym(s, face, arcPoints(-1.14, -0.32, 0.16, 0.14, 0, Math.PI * 2, 12), { width: 0.85, passes: 2 });
        addSym(s, face, arcPoints(-1.08, 0.42, 0.11, 0.09, 0, Math.PI * 2, 10), { width: 0.8, passes: 2 });

        s.push(...sparkleStrokes(face, 0, -1.36, 0.12));
        s.push(...sparkleStrokes(face, -1.46, -0.92, 0.10));
        s.push(...sparkleStrokes(face, 1.46, -0.92, 0.10));
        return s;
      }
    }
  ];

  // Compute total length of a polyline
  function polylineLength(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dy = pts[i][1] - pts[i - 1][1];
      total += Math.hypot(dx, dy);
    }
    return total;
  }

  // Clip a polyline to fraction t in [0, 1] of its total length
  function slicePolyline(pts, t) {
    if (t >= 1 || pts.length < 2) return pts;
    if (t <= 0) return [];
    const target = polylineLength(pts) * t;
    const out = [pts[0]];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const seg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (acc + seg >= target) {
        const remain = seg > 0 ? (target - acc) / seg : 0;
        out.push([
          p0[0] + (p1[0] - p0[0]) * remain,
          p0[1] + (p1[1] - p0[1]) * remain
        ]);
        break;
      }
      acc += seg;
      out.push(p1);
    }
    return out;
  }

  // Draw one smooth quadratic-interpolated pass with hand-drawn jitter
  function traceSketchPass(ctx, pts, jitter, rand) {
    if (pts.length < 2) return;
    const jPts = pts.map(([x, y], idx) => {
      const edgeScale = idx === 0 || idx === pts.length - 1 ? 0.55 : 1;
      return [
        x + (rand() - 0.5) * 2 * jitter * edgeScale,
        y + (rand() - 0.5) * 2 * jitter * edgeScale
      ];
    });

    ctx.beginPath();
    ctx.moveTo(jPts[0][0], jPts[0][1]);
    if (jPts.length === 2) {
      ctx.lineTo(jPts[1][0], jPts[1][1]);
    } else {
      for (let i = 1; i < jPts.length - 1; i++) {
        const mx = (jPts[i][0] + jPts[i + 1][0]) * 0.5;
        const my = (jPts[i][1] + jPts[i + 1][1]) * 0.5;
        ctx.quadraticCurveTo(jPts[i][0], jPts[i][1], mx, my);
      }
      const last = jPts[jPts.length - 1];
      ctx.lineTo(last[0], last[1]);
    }
    ctx.stroke();
  }

  /**
   * Render a Spirit Animal sketch onto a Canvas 2D context.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} animal - Entry from SPIRIT_ANIMALS
   * @param {Object} face - { cx, cy, rx, ry } in canvas pixels
   * @param {Object} opts - { color, progress (0..1), baseLineWidth }
   */
  function drawSpiritAnimal(ctx, animal, face, opts) {
    const color = (opts && opts.color) || '#FFFDF7';
    const progress = opts && typeof opts.progress === 'number' ? Math.max(0, Math.min(1, opts.progress)) : 1;
    const baseLineWidth = (opts && opts.baseLineWidth) || Math.max(4, face.rx * 0.042);

    const strokes = animal.buildStrokes(face);
    if (!strokes.length || progress <= 0) return;

    // Weight animation progress by stroke length so long and short strokes draw at natural speed
    const lengths = strokes.map((st) => Math.max(12, polylineLength(st.points)));
    const totalLength = lengths.reduce((a, b) => a + b, 0);
    let drawBudget = totalLength * progress;

    ctx.save();
    if (face.angle) {
      ctx.translate(face.cx, face.cy);
      ctx.rotate(face.angle);
      ctx.translate(-face.cx, -face.cy);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const scaleFactor = face.rx / 185;

    for (let i = 0; i < strokes.length; i++) {
      if (drawBudget <= 0) break;
      const st = strokes[i];
      const len = lengths[i];
      const frac = Math.min(1, drawBudget / len);
      drawBudget -= len;

      const pts = slicePolyline(st.points, frac);
      if (pts.length < 2) continue;

      const lw = baseLineWidth * (st.width || 1);
      const jitter = (st.jitter || 3) * Math.max(0.6, scaleFactor);
      const rand = mulberry32(animal.seed * 997 + i * 131);

      // 1) Soft dark halo pass so rough chalk lines pop on BOTH light & dark photos
      ctx.strokeStyle = 'rgba(24, 16, 56, 0.52)';
      ctx.lineWidth = lw + Math.max(4, baseLineWidth * 0.7);
      traceSketchPass(ctx, pts, jitter * 0.45, rand);

      // 2) Main hand-drawn rough sketch passes
      const passes = st.passes || 2;
      for (let p = 0; p < passes; p++) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = p === 0 ? 0.96 : 0.62;
        ctx.lineWidth = p === 0 ? lw : lw * 0.68;
        traceSketchPass(ctx, pts, p === 0 ? jitter * 0.75 : jitter * 1.25, rand);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  global.SPIRIT_ANIMALS = SPIRIT_ANIMALS;
  global.drawSpiritAnimal = drawSpiritAnimal;
})(window);
