"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useAddBranding, useBranding } from "@/hooks/use-branding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { getMediaUrl } from "@/lib/api/client";

const MUSIC_MAX_BYTES = 10 * 1024 * 1024;
const MUSIC_EXTENSIONS = [".mp3", ".m4a", ".ogg"];

const FESTIVE_TOGGLES = [
  { name: "festiveSnow", label: "Qar dənəcikləri" },
  { name: "festiveBaubles", label: "Şar bəzəkləri (yuxarı künclər)" },
  { name: "festivePlaque", label: "\"Yeni iliniz mübarək\" lövhəsi" },
  { name: "festiveMusic", label: "Fon musiqisi" },
] as const;

const schema = z.object({
  primaryColor: z.string().min(1),
  secondaryColor: z.string().min(1),
  backgroundColor: z.string().min(1),
  textColor: z.string().min(1),
  description: z.string().optional(),
  website: z.string().optional(),
  logoUrl: z.string().optional(),
  backgroundImageUrl: z.string().optional(),
  defaultMenuView: z.enum(["grid", "list"]).optional(),
  categoryDescriptionColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Format: #RRGGBB")
    .optional()
    .or(z.literal("")),
  categoryDescriptionFontSize: z
    .string()
    .regex(/^\d+$/, "Rəqəm daxil edin")
    .optional()
    .or(z.literal("")),
  announcementAz: z.string().optional(),
  announcementEn: z.string().optional(),
  announcementRu: z.string().optional(),
  announcementFontSize: z
    .string()
    .regex(/^\d+$/, "Rəqəm daxil edin")
    .optional()
    .or(z.literal("")),
  festiveSnow: z.boolean().optional(),
  festiveBaubles: z.boolean().optional(),
  festivePlaque: z.boolean().optional(),
  festiveMusic: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

export default function BrandingPage() {
  const { data: session } = useSession();
  const addMutation = useAddBranding();
  const { data: existingBranding } = useBranding();
  const [logoFiles, setLogoFiles] = useState<File[]>([]);
  const [bgFiles, setBgFiles] = useState<File[]>([]);
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [removeMusic, setRemoveMusic] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      primaryColor: "#000000",
      secondaryColor: "#FFFFFF",
      backgroundColor: "#FFFFFF",
      textColor: "#000000",
      defaultMenuView: "grid",
    },
  });

  // Mövcud branding gələndə formu doldur ki, save mövcud dəyərləri sıfırlamasın
  useEffect(() => {
    if (!existingBranding) return;
    reset({
      primaryColor: existingBranding.primaryColor || "#000000",
      secondaryColor: existingBranding.secondaryColor || "#FFFFFF",
      backgroundColor: existingBranding.backgroundColor || "#FFFFFF",
      textColor: existingBranding.textColor || "#000000",
      description: existingBranding.description ?? "",
      website: existingBranding.website ?? "",
      logoUrl: "",
      backgroundImageUrl: "",
      defaultMenuView: existingBranding.defaultMenuView ?? "grid",
      categoryDescriptionColor: existingBranding.categoryDescriptionColor ?? "",
      categoryDescriptionFontSize:
        existingBranding.categoryDescriptionFontSize != null
          ? String(existingBranding.categoryDescriptionFontSize)
          : "",
      announcementAz: existingBranding.announcementAz ?? "",
      announcementEn: existingBranding.announcementEn ?? "",
      announcementRu: existingBranding.announcementRu ?? "",
      announcementFontSize:
        existingBranding.announcementFontSize != null
          ? String(existingBranding.announcementFontSize)
          : "",
      festiveSnow: existingBranding.festiveSnow ?? false,
      festiveBaubles: existingBranding.festiveBaubles ?? false,
      festivePlaque: existingBranding.festivePlaque ?? false,
      festiveMusic: existingBranding.festiveMusic ?? false,
    });
    setMusicFile(null);
    setRemoveMusic(false);
  }, [existingBranding, reset]);

  const onSubmit = async (formData: FormData) => {
    const tenantId = session?.tenantId;
    if (!tenantId) {
      toast.error("Tenant tapılmadı");
      return;
    }

    const fd = new FormData();
    fd.append("tenantId", String(tenantId));
    fd.append("primaryColor", formData.primaryColor);
    fd.append("secondaryColor", formData.secondaryColor);
    fd.append("backgroundColor", formData.backgroundColor || "#FFFFFF");
    fd.append("textColor", formData.textColor || "#000000");
    if (formData.description) fd.append("description", formData.description);
    if (formData.website) fd.append("website", formData.website);
    if (formData.defaultMenuView) {
      fd.append("defaultMenuView", formData.defaultMenuView);
    }
    if (formData.categoryDescriptionColor) {
      fd.append("categoryDescriptionColor", formData.categoryDescriptionColor);
    }
    if (formData.categoryDescriptionFontSize) {
      fd.append(
        "categoryDescriptionFontSize",
        formData.categoryDescriptionFontSize
      );
    }

    fd.append("updateAnnouncement", "true");
    fd.append("announcementAz", formData.announcementAz ?? "");
    fd.append("announcementEn", formData.announcementEn ?? "");
    fd.append("announcementRu", formData.announcementRu ?? "");
    fd.append("announcementFontSize", formData.announcementFontSize || "0");

    fd.append("updateFestive", "true");
    fd.append("festiveSnow", String(!!formData.festiveSnow));
    fd.append("festiveBaubles", String(!!formData.festiveBaubles));
    fd.append("festivePlaque", String(!!formData.festivePlaque));
    fd.append("festiveMusic", String(!!formData.festiveMusic));
    if (musicFile) {
      fd.append("festiveMusicFile", musicFile);
    } else if (removeMusic) {
      fd.append("removeFestiveMusic", "true");
    }

    if (logoFiles[0]) {
      fd.append("logoFile", logoFiles[0]);
    } else if (formData.logoUrl) {
      fd.append("logoUrl", formData.logoUrl);
    }

    if (bgFiles[0]) {
      fd.append("backgroundImageFile", bgFiles[0]);
    } else if (formData.backgroundImageUrl) {
      fd.append("backgroundImageUrl", formData.backgroundImageUrl);
    }

    try {
      await addMutation.mutateAsync(fd);
      toast.success("Branding yeniləndi");
    } catch {
      toast.error("Xəta baş verdi");
    }
  };

  const onMusicPicked = (file: File | null) => {
    if (!file) {
      setMusicFile(null);
      return;
    }
    const name = file.name.toLowerCase();
    if (!MUSIC_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      toast.error("Yalnız .mp3, .m4a və ya .ogg faylı yükləyin");
      return;
    }
    if (file.size > MUSIC_MAX_BYTES) {
      toast.error("Musiqi faylı 10 MB-dan böyük ola bilməz");
      return;
    }
    setMusicFile(file);
    setRemoveMusic(false);
  };

  const savedMusicUrl =
    !removeMusic && existingBranding?.festiveMusicUrl
      ? getMediaUrl(existingBranding.festiveMusicUrl)
      : "";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-stone-900">Branding</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Rənglər</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Əsas rəng (Primary)</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...register("primaryColor")}
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input {...register("primaryColor")} placeholder="#000000" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>İkinci rəng (Secondary)</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...register("secondaryColor")}
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input {...register("secondaryColor")} placeholder="#FFFFFF" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Arxa fon rəngi</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...register("backgroundColor")}
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input {...register("backgroundColor")} placeholder="#FFFFFF" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Mətn rəngi</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...register("textColor")}
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input {...register("textColor")} placeholder="#000000" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ümumi məlumat</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Təsvir</Label>
              <Textarea
                {...register("description")}
                placeholder="Restoranınız haqqında qısa məlumat"
              />
            </div>
            <div className="space-y-2">
              <Label>Veb-sayt</Label>
              <Input
                {...register("website")}
                placeholder="https://example.com"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Görünüş parametrləri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 sm:max-w-xs">
              <Label>Menyu default görünüşü</Label>
              <select
                {...register("defaultMenuView")}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="grid">Şəbəkə (Grid)</option>
                <option value="list">Siyahı (List)</option>
              </select>
              <p className="text-xs text-stone-500">
                Bütün filiallar üçün ümumi ayar. Filial öz ayarını Filial səhifəsindən qoyanda o
                üstünlük təşkil edir.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Kateqoriya təsviri rəngi (default)</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={watch("categoryDescriptionColor") || "#78716c"}
                    onChange={(e) =>
                      setValue("categoryDescriptionColor", e.target.value, {
                        shouldDirty: true,
                      })
                    }
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input
                    {...register("categoryDescriptionColor")}
                    placeholder="Boş = standart"
                  />
                </div>
                {errors.categoryDescriptionColor && (
                  <p className="text-xs text-red-600">
                    {errors.categoryDescriptionColor.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Kateqoriya təsviri yazı ölçüsü (px)</Label>
                <Input
                  type="number"
                  min={10}
                  max={40}
                  {...register("categoryDescriptionFontSize")}
                  placeholder="14"
                />
                {errors.categoryDescriptionFontSize && (
                  <p className="text-xs text-red-600">
                    {errors.categoryDescriptionFontSize.message}
                  </p>
                )}
              </div>
              <p className="text-xs text-stone-500 sm:col-span-2">
                Public menyuda kateqoriya adının altındakı təsvirin stili. Kateqoriya
                səviyyəsində qoyulan stil bu ayarı üstələyir.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Elan (menyu səhifəsinin yuxarısında)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>AZ</Label>
                <Textarea
                  {...register("announcementAz")}
                  placeholder="məs. 10% servis haqqı"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>EN</Label>
                <Textarea
                  {...register("announcementEn")}
                  placeholder="e.g. 10% service charge"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>RU</Label>
                <Textarea
                  {...register("announcementRu")}
                  placeholder="например 10% сервисный сбор"
                  rows={3}
                />
              </div>
            </div>
            <div className="space-y-2 sm:max-w-xs">
              <Label>Elan şrift ölçüsü (px)</Label>
              <Input
                type="number"
                min={10}
                max={40}
                {...register("announcementFontSize")}
                placeholder="məs. 14"
              />
              {errors.announcementFontSize && (
                <p className="text-xs text-red-600">
                  {errors.announcementFontSize.message}
                </p>
              )}
            </div>
            <p className="text-xs text-stone-500">
              Bütün menyu üçün ümumi elan (10–40 px, boş = standart). Filialın öz elanı varsa
              həmin filialda o göstərilir.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bayram effektləri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {FESTIVE_TOGGLES.map((t) => (
                <label
                  key={t.name}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-input px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    {...register(t.name)}
                    className="h-4 w-4 cursor-pointer accent-stone-900"
                  />
                  {t.label}
                </label>
              ))}
            </div>

            <div className="space-y-2">
              <Label>Musiqi faylı (.mp3, .m4a, .ogg — maks. 10 MB)</Label>
              <Input
                key={musicFile ? "picked" : "empty"}
                type="file"
                accept=".mp3,.m4a,.ogg,audio/mpeg,audio/mp4,audio/ogg"
                onChange={(e) => onMusicPicked(e.target.files?.[0] ?? null)}
              />
              {musicFile ? (
                <div className="flex items-center gap-3 text-xs text-stone-600">
                  <span className="truncate">Yeni fayl: {musicFile.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMusicFile(null)}
                  >
                    Ləğv et
                  </Button>
                </div>
              ) : savedMusicUrl ? (
                <div className="flex flex-wrap items-center gap-3">
                  <audio controls preload="none" src={savedMusicUrl} className="h-10" />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRemoveMusic(true)}
                  >
                    Sil
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  {removeMusic
                    ? "Musiqi faylı \"Saxla\" basanda silinəcək."
                    : "Musiqi faylı yüklənməyib."}
                </p>
              )}
            </div>

            <p className="text-xs text-stone-500">
              Effektlər bütün filialların public menyusunda görünür; dəyişiklik ~1 dəqiqəyə
              yayılır. Brauzerlər səsi avtomatik başlatmağa icazə vermir — musiqi müştərinin
              səhifədəki ilk toxunuşunda başlayır və səs düyməsi ilə söndürülə bilir. Sakit,
              fon üçün uyğun trek yükləyin.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Logo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ImageUpload files={logoFiles} onChange={setLogoFiles} maxFiles={1} />
            <div className="text-center text-xs text-stone-400">və ya</div>
            <div className="space-y-2">
              <Label>Logo URL</Label>
              <Input {...register("logoUrl")} placeholder="https://..." />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Arxa fon şəkli</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ImageUpload files={bgFiles} onChange={setBgFiles} maxFiles={1} />
            <div className="text-center text-xs text-stone-400">və ya</div>
            <div className="space-y-2">
              <Label>Arxa fon URL</Label>
              <Input
                {...register("backgroundImageUrl")}
                placeholder="https://..."
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={addMutation.isPending}>
          {addMutation.isPending ? "Saxlanılır..." : "Saxla"}
        </Button>
      </form>
    </div>
  );
}
