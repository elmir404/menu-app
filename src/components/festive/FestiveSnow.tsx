"use client";

import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  size: number;
  speed: number;
  sway: number;
  phase: number;
  alpha: number;
  spin: number;
  crystal: boolean;
}

const SPRITE = 64;

// Yumşaq açıq-mavi nöqtə — həm açıq, həm tünd fonda seçilir (ağ nöqtə açıq fonda itir).
function makeDotSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = SPRITE;
  const g = c.getContext("2d")!;
  const h = SPRITE / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  grad.addColorStop(0, "rgba(214,228,250,1)");
  grad.addColorStop(0.45, "rgba(184,207,242,0.85)");
  grad.addColorStop(1, "rgba(160,188,232,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE, SPRITE);
  return c;
}

// 6 qollu qar dənəciyi.
function makeCrystalSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = SPRITE;
  const g = c.getContext("2d")!;
  g.translate(SPRITE / 2, SPRITE / 2);
  g.lineCap = "round";
  g.strokeStyle = "rgba(170,200,240,0.95)";
  g.shadowColor = "rgba(110,150,210,0.8)";
  g.shadowBlur = 5;
  for (let arm = 0; arm < 6; arm++) {
    g.save();
    g.rotate((arm * Math.PI) / 3);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -24);
    g.stroke();
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(-7, -17);
    g.moveTo(0, -11);
    g.lineTo(7, -17);
    g.moveTo(0, -18);
    g.lineTo(-4, -22);
    g.moveTo(0, -18);
    g.lineTo(4, -22);
    g.stroke();
    g.restore();
  }
  return c;
}

export function FestiveSnow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const dot = makeDotSprite();
    const crystal = makeCrystalSprite();

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];

    const spawn = (y?: number): Flake => {
      const depth = Math.random();
      const isCrystal = Math.random() < 0.16;
      return {
        x: Math.random() * width,
        y: y ?? Math.random() * height,
        size: 1.2 + depth * depth * 5.5,
        speed: 9 + 26 * depth,
        sway: 6 + 18 * Math.random(),
        phase: Math.random() * Math.PI * 2,
        alpha: isCrystal ? 0.55 + 0.35 * depth : 0.4 + 0.5 * depth,
        spin: isCrystal ? (Math.random() - 0.5) * 0.9 : 0,
        crystal: isCrystal,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(
        Math.min(70, Math.max(28, (width * height) / 16000))
      );
      flakes = Array.from({ length: count }, () => spawn());
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = now / 1000;
      for (const f of flakes) {
        const x = f.x + Math.sin(t / 2.4 + f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        if (f.crystal) {
          const s = 10 + 3.2 * f.size;
          ctx.save();
          ctx.translate(x, f.y);
          ctx.rotate(f.phase + t * f.spin);
          ctx.drawImage(crystal, -s / 2, -s / 2, s, s);
          ctx.restore();
        } else {
          const s = 4 * f.size;
          ctx.drawImage(dot, x - s / 2, f.y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };

    resize();

    if (reducedMotion) {
      draw(0);
      const onStaticResize = () => {
        resize();
        draw(0);
      };
      window.addEventListener("resize", onStaticResize);
      return () => window.removeEventListener("resize", onStaticResize);
    }

    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        if (f.y - f.size * 2 > height) flakes[i] = spawn(-10);
      }
      draw(now);
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onResize = () => {
      resize();
      draw(performance.now());
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="festive-snow" aria-hidden="true" />;
}
