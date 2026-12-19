"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { useTenant } from "@/components/providers/TenantProvider";
import { getMediaUrl } from "@/lib/api/client";
import { AmbientSound } from "./AmbientSound";
import { FestiveBaubles, FestivePlaque } from "./FestiveDecor";
import { FestiveSnow } from "./FestiveSnow";

// Restoran öz musiqisini yükləməyibsə çalınan ümumi trek.
// Fayl public/audio/ altına qoyulanda bura yolunu yazın (məs. "/audio/festive-default.mp3").
const DEFAULT_MUSIC_URL: string | null = null;

/** Tenant branding-də açılmış bayram effektləri (qar, şarlar, lövhə, musiqi). */
export function FestiveEffects() {
  const { branding } = useTenant();
  const locale = useLocale();

  if (!branding) return null;

  const musicUrl = branding.festiveMusic
    ? getMediaUrl(branding.festiveMusicUrl) || DEFAULT_MUSIC_URL
    : null;

  return (
    <>
      {branding.festiveSnow && <FestiveSnow />}
      {branding.festiveBaubles && <FestiveBaubles />}
      {branding.festivePlaque && <FestivePlaque locale={locale} />}
      {musicUrl && <AmbientSound key={musicUrl} src={musicUrl} locale={locale} />}
    </>
  );
}
