import type { CSSProperties } from "react";
import type { Locale } from "@/i18n/config";

type BaubleColor = "gold" | "ember" | "ivory";

const BAUBLES: {
  side: "start" | "end";
  at: number;
  len: number;
  r: number;
  color: BaubleColor;
  delay: number;
}[] = [
  { side: "start", at: 10, len: 118, r: 11, color: "gold", delay: 0 },
  { side: "start", at: 30, len: 168, r: 8, color: "ember", delay: 0.9 },
  { side: "start", at: 46, len: 96, r: 6, color: "ivory", delay: 1.7 },
  { side: "end", at: 12, len: 150, r: 11, color: "ember", delay: 0.4 },
  { side: "end", at: 32, len: 104, r: 8, color: "gold", delay: 1.3 },
  { side: "end", at: 48, len: 182, r: 6, color: "gold", delay: 2.1 },
];

export function FestiveBaubles() {
  return (
    <div className="festive-baubles" aria-hidden="true">
      {BAUBLES.map((b, i) => (
        <span
          key={i}
          className={`festive-bauble festive-bauble-${b.color}`}
          style={
            {
              [b.side === "start" ? "insetInlineStart" : "insetInlineEnd"]:
                `${b.at}px`,
              "--len": `${b.len}px`,
              "--r": `${b.r}px`,
              animationDelay: `${-b.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

const GREETING: Record<Locale, string> = {
  az: "Yeni iliniz mübarək",
  en: "Happy New Year",
  ru: "С Новым годом",
};

export function FestivePlaque({ locale }: { locale: Locale }) {
  // Dekabrda gələn ili təbrik edirik, yanvardan etibarən cari ili.
  const now = new Date();
  const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

  return (
    <div className="festive-plaque" aria-hidden="true">
      <span className="festive-plaque-cord" />
      <span className="festive-plaque-face">
        <span>✦</span>
        {GREETING[locale] ?? GREETING.en} <b suppressHydrationWarning>{year}</b>
        <span>✦</span>
      </span>
    </div>
  );
}
