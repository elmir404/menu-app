"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VolumeX } from "lucide-react";

const PREF_KEY = "menu-sound";
const TARGET_VOLUME = 0.3;
const START_EVENTS = ["pointerdown", "keydown", "touchend", "click"] as const;

const LABELS: Record<string, { on: string; off: string }> = {
  az: { on: "Musiqini aç", off: "Musiqini söndür" },
  en: { on: "Turn music on", off: "Turn music off" },
  ru: { on: "Включить музыку", off: "Выключить музыку" },
};

function readPref(): string | null {
  try {
    return window.localStorage.getItem(PREF_KEY);
  } catch {
    return null;
  }
}

function writePref(value: "on" | "off") {
  try {
    window.localStorage.setItem(PREF_KEY, value);
  } catch {
    // private mode və s. — seçim sadəcə yadda qalmır
  }
}

/**
 * Fon musiqisi. Brauzerlər səsli autoplay-i bloklayır, ona görə musiqi
 * istifadəçinin səhifədəki ilk toxunuşunda başlayır. Söndürmə seçimi
 * localStorage-da qalır.
 */
export function AmbientSound({ src, locale }: { src: string; locale: string }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wantedRef = useRef(false);
  const playingRef = useRef(false);
  const attemptRef = useRef(0);
  const fadeRef = useRef<number>(0);

  // iOS Safari audio.volume-u nəzərə almır — orada fade sadəcə təsirsizdir.
  const fadeTo = useCallback((target: number, seconds: number, done?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    window.clearInterval(fadeRef.current);
    const from = audio.volume;
    const steps = Math.max(1, Math.round((seconds * 1000) / 50));
    let step = 0;
    fadeRef.current = window.setInterval(() => {
      step++;
      audio.volume = Math.min(1, Math.max(0, from + ((target - from) * step) / steps));
      if (step >= steps) {
        window.clearInterval(fadeRef.current);
        done?.();
      }
    }, 50);
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio(src);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;
      audioRef.current = audio;
    }
    wantedRef.current = true;
    // Hər cəhdin öz nömrəsi var: mobil toxunuşda pointerdown (icazəsiz, rədd olunur)
    // və touchend/click (icazəli) ardıcıl gəlir. Gec rədd olunan köhnə cəhd
    // sonrakı uğurlu cəhdin vəziyyətini sıfırlamamalıdır.
    const attempt = ++attemptRef.current;
    try {
      await audio.play();
      if (!wantedRef.current) {
        // Bu arada istifadəçi söndürüb.
        audio.pause();
        return false;
      }
      playingRef.current = true;
      fadeTo(TARGET_VOLUME, 2.5);
      setPlaying(true);
      return true;
    } catch {
      if (attempt === attemptRef.current && !playingRef.current) {
        wantedRef.current = false;
        setPlaying(false);
      }
      return false;
    }
  }, [src, fadeTo]);

  const stop = useCallback(() => {
    wantedRef.current = false;
    playingRef.current = false;
    setPlaying(false);
    fadeTo(0, 0.6, () => {
      if (!wantedRef.current) audioRef.current?.pause();
    });
  }, [fadeTo]);

  // İlk istifadəçi toxunuşunda başlat (əgər əvvəl söndürülməyibsə).
  useEffect(() => {
    if (readPref() === "off") return;
    const detach = () =>
      START_EVENTS.forEach((e) => window.removeEventListener(e, onGesture, true));
    const onGesture = () => {
      if (playingRef.current || readPref() === "off") {
        detach();
        return;
      }
      // play() hadisənin içində sinxron çağırılmalıdır ki, brauzer onu toxunuşa bağlasın.
      // Mobil brauzerlər touch pointerdown-u icazə saymır — uğur alana qədər hər
      // hadisədə yenidən cəhd edirik (əvvəlki cəhd hələ bitməsə belə).
      void start().then((ok) => {
        if (ok) detach();
      });
    };
    START_EVENTS.forEach((e) =>
      window.addEventListener(e, onGesture, { capture: true, passive: true })
    );
    return detach;
  }, [start]);

  // Tab gizlənəndə pauza, qayıdanda davam.
  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio || !wantedRef.current) return;
      if (document.hidden) {
        audio.pause();
      } else {
        audio.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(
    () => () => {
      window.clearInterval(fadeRef.current);
      audioRef.current?.pause();
      audioRef.current = null;
    },
    []
  );

  const labels = LABELS[locale] ?? LABELS.en;
  const label = playing ? labels.off : labels.on;

  return (
    <button
      type="button"
      className="festive-sound"
      aria-pressed={playing}
      aria-label={label}
      title={label}
      data-playing={playing ? "" : undefined}
      onClick={() => {
        if (playing) {
          writePref("off");
          stop();
        } else {
          writePref("on");
          void start();
        }
      }}
    >
      {playing ? (
        <span className="festive-sound-bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : (
        <VolumeX size={18} aria-hidden="true" />
      )}
    </button>
  );
}
