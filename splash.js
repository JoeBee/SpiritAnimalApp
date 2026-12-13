/**
 * Spirit Animal Detector — Animated Splash Screen Module
 * Flying stick-figure animals + alternating Lion Chomp & Owl Swoop finales.
 * Respects prefers-reduced-motion for accessibility.
 */

(function (global) {
  'use strict';

  function initSplashScreen() {
    const splashScreen = document.getElementById('splashScreen');
    const splashCanvas = document.getElementById('splashCanvas');
    if (!splashScreen || !splashCanvas || !global.SPIRIT_ANIMALS || !global.drawSpiritAnimal) return;

    const splashContent = splashScreen.querySelector('.splash-content');
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    if (reducedMotion) {
      const quickDismiss = () => {
        splashScreen.classList.add('fade-out');
        setTimeout(() => splashScreen.classList.add('hidden'), 150);
      };
      splashScreen.addEventListener('click', quickDismiss);
      setTimeout(quickDismiss, 900);
      return;
    }

    const ctx = splashCanvas.getContext('2d');
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    let viewW = global.innerWidth;
    let viewH = global.innerHeight;

    function resizeSplash() {
      viewW = global.innerWidth;
      viewH = global.innerHeight;
      splashCanvas.width = Math.round(viewW * dpr);
      splashCanvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeSplash();
    global.addEventListener('resize', resizeSplash);

    // Alternate dramatic finale between 'lion' (chomp!) and 'owl' (swoop away!)
    let finaleMode = 'lion';
    try {
      const prev = localStorage.getItem('spiritSplashFinale');
      finaleMode = prev === 'lion' ? 'owl' : 'lion';
      localStorage.setItem('spiritSplashFinale', finaleMode);
    } catch (_) {
      finaleMode = Math.random() < 0.5 ? 'lion' : 'owl';
    }

    const colors = ['#FFFDF7', '#FFD93D', '#5CF2C7', '#FF8CC6', '#64D8FF'];
    const showcaseIds = ['owl', 'butterfly', 'rabbit', 'unicorn', 'wolf', 'dragon', 'cat', 'shark'];
    const showcase = showcaseIds
      .map((id) => global.SPIRIT_ANIMALS.find((a) => a.id === id))
      .filter(Boolean);

    const baseSize = Math.max(24, Math.min(40, Math.min(viewW, viewH) * 0.08));
    const lanes = [0.13, 0.23, 0.32, 0.70, 0.80, 0.88, 0.18, 0.84];

    const flyers = showcase.map((animal, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      const startX = dir === 1 ? -baseSize * 2.2 - i * 34 : viewW + baseSize * 2.2 + i * 34;
      const endX = dir === 1 ? viewW + baseSize * 2.6 : -baseSize * 2.6;
      return {
        animal,
        dir,
        startX,
        endX,
        yFrac: lanes[i % lanes.length],
        amp: 12 + (i % 3) * 7,
        freq: 2.2 + (i % 4) * 0.45,
        phase: i * 1.1,
        size: baseSize * (0.85 + (i % 3) * 0.12),
        color: colors[i % colors.length],
        delay: (i % 4) * 0.07
      };
    });

    const FINALE_START = 1050;
    const IMPACT_TIME = 1580;
    const DURATION = 2580;
    const startTime = performance.now();
    let rafId = null;
    let dismissed = false;
    let burstSpawned = false;
    const particles = [];

    function spawnBurst(cx, cy, count, palette) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 120 + Math.random() * 240;
        particles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 60,
          size: 4 + Math.random() * 6,
          color: palette[i % palette.length],
          born: performance.now(),
          life: 620 + Math.random() * 300,
          isFeather: finaleMode === 'owl' && i % 2 === 0
        });
      }
    }

    function dismissSplash() {
      if (dismissed) return;
      dismissed = true;
      splashScreen.classList.add('fade-out');
      global.removeEventListener('resize', resizeSplash);
      setTimeout(() => {
        cancelAnimationFrame(rafId);
        splashScreen.classList.add('hidden');
      }, 460);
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

    function drawOutline(fn, color, lw) {
      ctx.strokeStyle = 'rgba(24, 16, 56, 0.58)';
      ctx.lineWidth = lw + 5;
      fn();
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      fn();
      ctx.stroke();
    }

    // Dramatic stick-figure chomping Lion head
    function drawChompingLion(x, y, r, jawOpen, elapsed) {
      ctx.save();
      ctx.translate(x, y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const spikes = 16;
      const wobble = Math.sin(elapsed * 0.025) * 0.06;
      drawOutline(() => {
        ctx.beginPath();
        for (let i = 0; i <= spikes * 2; i++) {
          const a = wobble + (i / (spikes * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 1.18 : r * 0.86;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }, '#FFD93D', 5.5);

      [-0.58, 0.58].forEach((side) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.arc(side * r, -0.68 * r, r * 0.22, 0, Math.PI * 2);
        }, '#FFFDF7', 4.5);
      });

      [-0.32, 0.32].forEach((side) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.arc(side * r, -0.22 * r, r * 0.1, 0, Math.PI * 2);
        }, '#FFFDF7', 4);
        drawOutline(() => {
          ctx.beginPath();
          ctx.moveTo((side - Math.sign(side) * 0.18) * r, -0.38 * r);
          ctx.lineTo((side + Math.sign(side) * 0.14) * r, -0.30 * r);
        }, '#FFD93D', 4);
      });

      drawOutline(() => {
        ctx.beginPath();
        ctx.moveTo(-0.16 * r, -0.02 * r);
        ctx.lineTo(0.16 * r, -0.02 * r);
        ctx.lineTo(0, 0.12 * r);
        ctx.closePath();
      }, '#FFFDF7', 4.5);

      const gap = (0.08 + jawOpen * 0.56) * r;
      const mouthW = 0.58 * r;
      const upperY = 0.16 * r;
      const lowerY = upperY + gap;

      drawOutline(() => {
        ctx.beginPath();
        ctx.moveTo(-mouthW, upperY);
        ctx.lineTo(-mouthW * 0.65, upperY);
        ctx.lineTo(-mouthW * 0.48, upperY + 0.22 * r);
        ctx.lineTo(-mouthW * 0.30, upperY);
        ctx.lineTo(mouthW * 0.30, upperY);
        ctx.lineTo(mouthW * 0.48, upperY + 0.22 * r);
        ctx.lineTo(mouthW * 0.65, upperY);
        ctx.lineTo(mouthW, upperY);
      }, '#FFFDF7', 5);

      drawOutline(() => {
        ctx.beginPath();
        ctx.moveTo(-mouthW * 0.92, upperY + gap * 0.35);
        ctx.quadraticCurveTo(0, lowerY + 0.24 * r, mouthW * 0.92, upperY + gap * 0.35);
        ctx.moveTo(-mouthW * 0.42, lowerY);
        ctx.lineTo(-mouthW * 0.30, lowerY - 0.16 * r);
        ctx.lineTo(-mouthW * 0.18, lowerY);
        ctx.moveTo(mouthW * 0.18, lowerY);
        ctx.lineTo(mouthW * 0.30, lowerY - 0.16 * r);
        ctx.lineTo(mouthW * 0.42, lowerY);
      }, '#FFFDF7', 5);

      ctx.restore();
    }

    // Dramatic stick-figure swooping Owl with flapping wings & talons
    function drawSwoopingOwl(x, y, r, flapPhase, tilt, gripping) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const wingLift = Math.sin(flapPhase) * 0.55 * r;
      [-1, 1].forEach((dir) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.moveTo(dir * 0.45 * r, -0.05 * r);
          ctx.quadraticCurveTo(dir * 1.45 * r, -0.65 * r - wingLift, dir * 2.15 * r, -0.15 * r - wingLift * 1.2);
          ctx.lineTo(dir * 1.65 * r, 0.18 * r - wingLift * 0.65);
          ctx.lineTo(dir * 1.85 * r, 0.32 * r - wingLift * 0.4);
          ctx.quadraticCurveTo(dir * 1.15 * r, 0.42 * r - wingLift * 0.2, dir * 0.48 * r, 0.28 * r);
        }, '#FFFDF7', 5);
      });

      drawOutline(() => {
        ctx.beginPath();
        ctx.ellipse(0, 0.05 * r, 0.56 * r, 0.68 * r, 0, 0, Math.PI * 2);
      }, '#FFFDF7', 5);

      [-1, 1].forEach((dir) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.moveTo(dir * 0.16 * r, -0.52 * r);
          ctx.lineTo(dir * 0.62 * r, -0.96 * r);
          ctx.lineTo(dir * 0.48 * r, -0.44 * r);
        }, '#FFD93D', 5);
      });

      [-0.24, 0.24].forEach((side) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.arc(side * r, -0.18 * r, 0.2 * r, 0, Math.PI * 2);
        }, '#FFD93D', 4.5);
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(side * r, -0.18 * r, 0.06 * r, 0, Math.PI * 2);
        ctx.fill();
      });

      drawOutline(() => {
        ctx.beginPath();
        ctx.moveTo(0, -0.08 * r);
        ctx.lineTo(-0.11 * r, 0.06 * r);
        ctx.lineTo(0, 0.2 * r);
        ctx.lineTo(0.11 * r, 0.06 * r);
        ctx.closePath();
      }, '#FFD93D', 4);

      const clawSpread = gripping ? 0.10 : 0.17;
      [-0.24, 0.24].forEach((side) => {
        drawOutline(() => {
          ctx.beginPath();
          ctx.moveTo(side * r, 0.66 * r);
          ctx.lineTo(side * r, 0.96 * r);
          ctx.moveTo(side * r, 0.94 * r);
          ctx.lineTo((side - clawSpread) * r, 1.12 * r);
          ctx.moveTo(side * r, 0.94 * r);
          ctx.lineTo(side * r, 1.16 * r);
          ctx.moveTo(side * r, 0.94 * r);
          ctx.lineTo((side + clawSpread) * r, 1.12 * r);
        }, '#FFD93D', 4.5);
      });

      ctx.restore();
    }

    function drawParticles(now) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const age = now - p.born;
        if (age >= p.life) {
          particles.splice(i, 1);
          continue;
        }
        const dt = age / 1000;
        const alpha = Math.max(0, 1 - age / p.life);
        const px = p.x + p.vx * dt;
        const py = p.y + p.vy * dt + 220 * dt * dt;

        if (p.isFeather) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(dt * 4);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.quadraticCurveTo(0, -p.size * 0.7, p.size, 0);
          ctx.stroke();
          ctx.restore();
        } else {
          drawTrailStar(px, py, p.size, p.color, alpha);
        }
      }
    }

    function frame(now) {
      const elapsed = now - startTime;
      const tNorm = elapsed / DURATION;

      ctx.clearRect(0, 0, viewW, viewH);

      flyers.forEach((f) => {
        const localT = (tNorm - f.delay) / (0.85 - f.delay * 0.5);
        if (localT < -0.05 || localT > 1.15) return;

        const x = f.startX + (f.endX - f.startX) * localT;
        const y = viewH * f.yFrac + Math.sin(localT * Math.PI * f.freq + f.phase) * f.amp;
        const tilt = Math.cos(localT * Math.PI * f.freq + f.phase) * 0.16 * f.dir;

        drawTrailStar(x - f.dir * f.size * 1.35, y + 6, 5, f.color, 0.72);
        drawTrailStar(x - f.dir * f.size * 2.05, y - 8, 3.5, '#FFD93D', 0.5);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        global.drawSpiritAnimal(
          ctx,
          f.animal,
          { cx: 0, cy: 0, rx: f.size, ry: f.size * 1.15 },
          { color: f.color, progress: 1, baseLineWidth: Math.max(2.2, f.size * 0.075) }
        );
        ctx.restore();
      });

      if (elapsed >= FINALE_START) {
        const cx = viewW * 0.5;
        const cy = viewH * 0.5;
        const heroR = Math.max(66, Math.min(115, Math.min(viewW, viewH) * 0.22));

        if (finaleMode === 'lion') {
          if (elapsed < IMPACT_TIME) {
            const p = (elapsed - FINALE_START) / (IMPACT_TIME - FINALE_START);
            const easeIn = p * p;
            const lx = -heroR * 1.8 + (cx + heroR * 1.8) * easeIn;
            const ly = cy + Math.sin(p * Math.PI) * -18;
            drawChompingLion(lx, ly, heroR, Math.min(1, p * 1.35), elapsed);

            if (splashContent && p > 0.65) {
              const shake = Math.sin(elapsed * 0.09) * 6;
              splashContent.style.transform = `translate(${shake}px, 0) scale(${1 + (p - 0.65) * 0.12})`;
            }
          } else {
            if (!burstSpawned) {
              burstSpawned = true;
              spawnBurst(cx, cy, 24, ['#FFD93D', '#FFFDF7', '#FF8CC6', '#5CF2C7']);
            }
            const pAfter = Math.min(1, (elapsed - IMPACT_TIME) / (DURATION - IMPACT_TIME));
            const snapT = Math.min(1, (elapsed - IMPACT_TIME) / 140);
            const jawOpen = Math.max(0.02, 1 - snapT * 0.98);

            if (splashContent) {
              if (snapT < 1) {
                const sy = Math.max(0.05, 1 - snapT * 0.95);
                const sx = 1 + snapT * 0.15 - snapT * snapT * 0.7;
                splashContent.style.transform = `scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;
                splashContent.style.opacity = String(Math.max(0, 1 - snapT * 1.25));
              } else {
                splashContent.style.opacity = '0';
                splashContent.style.transform = 'scale(0)';
              }
            }

            const exitP = Math.max(0, (pAfter - 0.16) / 0.84);
            const lx = cx + exitP * exitP * (viewW * 0.7 + heroR * 2.2);
            const ly = cy - Math.sin(Math.min(1, pAfter * 2.5) * Math.PI) * 26;
            drawChompingLion(lx, ly, heroR * (1 + Math.sin(snapT * Math.PI) * 0.12), jawOpen, elapsed);
          }
        } else {
          const boxH = splashContent ? splashContent.offsetHeight : 110;
          const grabY = cy - boxH * 0.5 - heroR * 0.88;

          if (elapsed < IMPACT_TIME) {
            const p = (elapsed - FINALE_START) / (IMPACT_TIME - FINALE_START);
            const ease = 1 - Math.pow(1 - p, 2);
            const ox = -heroR * 2.2 + (cx + heroR * 2.2) * ease;
            const oy = -heroR * 1.4 + (grabY + heroR * 1.4) * ease;
            drawSwoopingOwl(ox, oy, heroR * 0.9, elapsed * 0.024, (1 - ease) * 0.32, false);
          } else {
            if (!burstSpawned) {
              burstSpawned = true;
              spawnBurst(cx, cy - boxH * 0.4, 20, ['#FFFDF7', '#FFD93D', '#64D8FF']);
            }
            const pAfter = Math.min(1, (elapsed - IMPACT_TIME) / (DURATION - IMPACT_TIME));
            const lift = pAfter * pAfter;
            const dx = lift * (viewW * 0.78 + heroR * 2.4);
            const dy = -lift * (viewH * 0.72 + heroR * 2.2);
            const ox = cx + dx;
            const oy = grabY + dy;

            if (splashContent) {
              const sway = Math.sin(pAfter * Math.PI * 3) * 6;
              const boxScale = Math.max(0.55, 1 - pAfter * 0.35);
              splashContent.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${(-14 * Math.min(1, pAfter * 2) + sway).toFixed(1)}deg) scale(${boxScale.toFixed(2)})`;
              splashContent.style.opacity = String(Math.max(0, 1 - Math.max(0, pAfter - 0.65) * 3));
            }

            drawSwoopingOwl(ox, oy, heroR * 0.9, elapsed * 0.032, -0.26 * Math.min(1, pAfter * 2.2), true);
          }
        }
      }

      drawParticles(now);

      if (elapsed >= DURATION && !dismissed) {
        dismissSplash();
      }
      if (!splashScreen.classList.contains('hidden')) {
        rafId = requestAnimationFrame(frame);
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  global.SPIRIT_SPLASH = { init: initSplashScreen };
})(window);
