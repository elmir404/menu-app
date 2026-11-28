"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  useMenuItems,
  useDeleteMenuItem,
  useReorderMenuItems,
  useUpdateMenuItemInline,
  useArchivedMenuItems,
  useSetMenuItemsArchived,
} from "@/hooks/use-menu-items";
import { useCategories } from "@/hooks/use-categories";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ZoomableImage } from "@/components/admin/ZoomableImage";
import { BranchScopeSelect } from "@/components/admin/BranchScopeSelect";
import { BulkEditItemsDialog } from "@/components/admin/BulkEditItemsDialog";
import {
  useBranchScope,
  matchesBranchScope,
  scopeToBranchId,
} from "@/contexts/BranchScopeContext";
import { getMediaUrl } from "@/lib/api/client";
import {
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiCheck,
  FiX,
  FiLoader,
  FiArchive,
  FiRotateCcw,
} from "react-icons/fi";
import { GripVertical } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { AdminMenuItem } from "@/types/api";

// Inline qiymət update üçün FormData — bütün məcburi sahələr + branchId saxlanılır,
// fayl göndərilmir (şəkil/video toxunulmur).
function buildPriceUpdateFormData(item: AdminMenuItem, price: number): FormData {
  const fd = new FormData();
  fd.append("currency", item.currency);
  fd.append("azName", item.azName);
  fd.append("enName", item.enName);
  fd.append("ruName", item.ruName);
  fd.append("currencySign", item.currencySign);
  if (item.azDescription) fd.append("azDescription", item.azDescription);
  if (item.enDescription) fd.append("enDescription", item.enDescription);
  if (item.ruDescription) fd.append("ruDescription", item.ruDescription);
  if (item.prepTimeMinutes) fd.append("prepTimeMinutes", item.prepTimeMinutes);
  fd.append("price", price.toFixed(2));
  fd.append("discountPrice", String(item.discountPrice || 0));
  fd.append("menuCategoryId", String(item.menuCategoryId));
  if (item.branchId != null) fd.append("branchId", String(item.branchId));
  return fd;
}

function SortableRow({
  item,
  thumb,
  categoryName,
  branchName,
  onDelete,
  onSavePrice,
  saving,
  draggable,
  selected,
  onToggleSelect,
  archived,
  onSetArchived,
  archiving,
}: {
  item: AdminMenuItem;
  thumb: string | null;
  categoryName: string;
  branchName: string;
  onDelete: (id: number) => void;
  onSavePrice: (item: AdminMenuItem, price: number) => void;
  saving: boolean;
  draggable: boolean;
  selected: boolean;
  onToggleSelect: (id: number) => void;
  /** Arxiv görünüşü: qiymət/redaktə bağlı, "Bərpa et" düyməsi. */
  archived: boolean;
  onSetArchived: (ids: number[], archived: boolean) => void;
  archiving: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled: !draggable });
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState("");

  const startEdit = () => {
    setPriceDraft(String(item.price));
    setEditingPrice(true);
  };
  const cancelEdit = () => setEditingPrice(false);
  const commitEdit = () => {
    const p = parseFloat(priceDraft.replace(",", "."));
    if (!Number.isFinite(p) || p <= 0 || p === item.price) {
      setEditingPrice(false);
      return;
    }
    onSavePrice(item, p);
    setEditingPrice(false);
  };
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    background: isDragging ? "#f5f5f4" : undefined,
  };
  return (
    <TableRow ref={setNodeRef} style={style}>
      <TableCell className="w-8" onPointerDown={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          className="size-4 accent-stone-900"
          checked={selected}
          onChange={() => onToggleSelect(item.id)}
        />
      </TableCell>
      <TableCell
        className={`w-10 touch-none ${draggable ? "cursor-grab" : "cursor-not-allowed"}`}
        {...(draggable ? attributes : {})}
        {...(draggable ? listeners : {})}
      >
        <GripVertical
          className={`size-4 ${draggable ? "text-stone-400" : "text-stone-200"}`}
        />
      </TableCell>
      <TableCell>
        {thumb ? (
          <ZoomableImage
            src={thumb}
            alt={item.azName}
            className="h-10 w-10 rounded object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded bg-stone-100 text-xs text-stone-400">
            N/A
          </div>
        )}
      </TableCell>
      <TableCell className="font-medium">{item.azName}</TableCell>
      <TableCell>
        {archived ? (
          <span className="px-1 text-stone-500">
            {item.currencySign}
            {item.price}
          </span>
        ) : editingPrice ? (
          <div
            className="flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Input
              autoFocus
              type="number"
              step="0.01"
              min="0"
              value={priceDraft}
              disabled={saving}
              onChange={(e) => setPriceDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitEdit();
                if (e.key === "Escape") cancelEdit();
              }}
              className="h-8 w-24"
            />
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={commitEdit}
              title="Saxla"
            >
              {saving ? (
                <FiLoader className="animate-spin text-stone-500" />
              ) : (
                <FiCheck className="text-emerald-600" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={cancelEdit}
              title="Ləğv et"
            >
              <FiX className="text-stone-400" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            className="rounded px-1 py-0.5 text-left hover:bg-stone-100"
            title="Qiyməti dəyiş"
          >
            {item.currencySign}
            {item.price}
            {item.discountPrice > 0 && (
              <span className="ml-1 text-xs text-emerald-600">
                → {item.currencySign}
                {item.discountPrice}
              </span>
            )}
          </button>
        )}
      </TableCell>
      <TableCell>{categoryName}</TableCell>
      <TableCell>
        <span className="inline-flex rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
          {branchName}
        </span>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          {archived ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={archiving}
              onClick={() => onSetArchived([item.id], false)}
              title="Bərpa et"
              aria-label="Bərpa et"
            >
              <FiRotateCcw className="text-emerald-600" />
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild title="Yenilə">
                <Link href={`/admin/menu/items/${item.id}`}>
                  <FiEdit2 className="text-stone-600" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={archiving}
                onClick={() => onSetArchived([item.id], true)}
                title="Arxivə göndər"
                aria-label="Arxivə göndər"
              >
                <FiArchive className="text-stone-600" />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(item.id)}
            title="Sil"
            aria-label="Sil"
          >
            <FiTrash2 className="text-red-500" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

const CATEGORY_FILTER_KEY = "admin.itemCategoryFilter";

export default function MenuItemsPage() {
  const { data: session } = useSession();
  // Tenant claim olmayan (superadmin) hesabda parametrsiz sorğular 400 qaytarır.
  const { data: activeItems, isLoading: activeLoading } = useMenuItems(
    session?.tenantId || undefined
  );
  // Görünüş: aktiv menyu və ya arxiv. Arxiv yalnız açılanda yüklənir.
  const [view, setView] = useState<"active" | "archive">("active");
  const isArchive = view === "archive";
  const { data: archivedItems, isLoading: archiveLoading } = useArchivedMenuItems(
    session?.tenantId || undefined,
    isArchive
  );
  const menuItems = isArchive ? archivedItems : activeItems;
  const isLoading = isArchive ? archiveLoading : activeLoading;
  const archiveMutation = useSetMenuItemsArchived();
  const { data: categories } = useCategories(session?.tenantId || undefined);
  const deleteMutation = useDeleteMenuItem();
  const reorderMutation = useReorderMenuItems();
  const inlinePriceMutation = useUpdateMenuItemInline();
  const { scope, setScope, locked } = useBranchScope();
  const [savingPriceId, setSavingPriceId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>(() => {
    if (typeof window === "undefined") return "all";
    return window.localStorage.getItem(CATEGORY_FILTER_KEY) || "all";
  });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  // Toplu redaktə seçimi
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const toggleSelect = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const tenantId = session?.tenantId ?? 0;

  const tenantCategories = useMemo(
    () =>
      (categories ?? []).filter((c) => {
        if (!tenantId || tenantId === 0) return true;
        return c.tenantId === tenantId;
      }),
    [categories, tenantId]
  );
  const tenantCategoryIds = useMemo(
    () => new Set(tenantCategories.map((c) => c.id)),
    [tenantCategories]
  );

  // Kateqoriya filter dropdownu: filial-spesifik kateqoriyalar (branchId===scope, yeni
  // yaradılan boş kateqoriya da daxil) + həmin filialda item-i olan Ümumi kateqoriyalar.
  // "Hamısı" scope-da bütün kateqoriyalar.
  const scopedCategories = useMemo(() => {
    if (scope === "all") return tenantCategories;
    const usedIds = new Set<number>();
    for (const item of menuItems ?? []) {
      if (tenantCategoryIds.size > 0 && !tenantCategoryIds.has(item.menuCategoryId))
        continue;
      if (matchesBranchScope(item.branchId, scope)) usedIds.add(item.menuCategoryId);
    }
    return tenantCategories.filter(
      (c) =>
        (typeof scope === "number" && c.branchId === scope) ||
        (c.branchId == null && (scope === "none" || usedIds.has(c.id)))
    );
  }, [tenantCategories, tenantCategoryIds, menuItems, scope]);

  // catId → normallaşdırılmış ad (ad üzrə qruplaşma/filtr üçün)
  const catNameById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of tenantCategories) m.set(c.id, (c.azName ?? "").trim().toLowerCase());
    return m;
  }, [tenantCategories]);

  // Filter dropdownu ad üzrə dedupe (Ümumi/branchId==null üstün) — eyni ad bir dəfə (məs. Şorbalar 1 dəfə)
  const dedupedScopedCategories = useMemo(() => {
    const byName = new Map<string, (typeof scopedCategories)[number]>();
    for (const c of scopedCategories) {
      const key = (c.azName ?? "").trim().toLowerCase();
      const cur = byName.get(key);
      if (!cur || (cur.branchId != null && c.branchId == null)) byName.set(key, c);
    }
    return [...byName.values()];
  }, [scopedCategories]);

  // Kateqoriya filtrini persist et (naviqasiyadan sonra qalsın)
  useEffect(() => {
    try {
      window.localStorage.setItem(CATEGORY_FILTER_KEY, categoryFilter);
    } catch {
      /* localStorage əlçatan deyil */
    }
  }, [categoryFilter]);

  // Filial dəyişəndə seçili kateqoriya artıq scope-da yoxdursa filteri sıfırla
  useEffect(() => {
    if (
      categoryFilter !== "all" &&
      !scopedCategories.some((c) => String(c.id) === categoryFilter)
    ) {
      setCategoryFilter("all");
    }
  }, [scopedCategories, categoryFilter]);

  const filtered = useMemo(
    () =>
      (menuItems ?? [])
        .filter((item) =>
          isArchive || tenantCategoryIds.size === 0
            ? true
            : tenantCategoryIds.has(item.menuCategoryId)
        )
        .filter((item) => matchesBranchScope(item.branchId, scope))
        .filter(
          (item) =>
            item.azName.toLowerCase().includes(search.toLowerCase()) ||
            item.enName.toLowerCase().includes(search.toLowerCase())
        )
        .filter((item) => {
          if (categoryFilter === "all") return true;
          // Ad üzrə uyğunluq — eyni adlı bütün filial kateqoriyaları qruplanır
          const selName = catNameById.get(Number(categoryFilter));
          if (selName == null) return item.menuCategoryId === Number(categoryFilter);
          return catNameById.get(item.menuCategoryId) === selName;
        }),
    [menuItems, tenantCategoryIds, scope, search, categoryFilter, catNameById, isArchive]
  );

  useEffect(() => {
    setItems(filtered);
  }, [filtered]);

  // Pagination: yüzlərlə sortable sətrin birdən renderi səhifəni dondururdu.
  const PAGE_SIZE = 50;
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  useEffect(() => {
    setPage(1); // filtr/axtarış dəyişəndə birinci səhifəyə qayıt
  }, [search, scope, categoryFilter, view]);
  useEffect(() => {
    setSelectedIds(new Set()); // seçim görünüşlər arasında daşınmır
  }, [view]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  const pagedItems = useMemo(
    () => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [items, page]
  );

  // Drag yalnız tək kateqoriya VƏ tək filial scope seçildikdə aktiv (qarışıq
  // kateqoriya/filial üzrə cross-reorder backend tərəfindən qadağandır).
  const dragEnabled = !isArchive && categoryFilter !== "all" && scope !== "all";
  const activeCategoryId = dragEnabled ? Number(categoryFilter) : null;

  const getCategoryName = (categoryId: number) => {
    const cat = tenantCategories.find((c) => c.id === categoryId);
    return cat?.azName || "-";
  };

  const getBranchName = (item: AdminMenuItem) => item.branchName ?? "Ümumi";

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await deleteMutation.mutateAsync(deleteId);
      toast.success("Menyu itemi silindi");
      setDeleteId(null);
    } catch {
      toast.error("Xəta baş verdi");
    }
  };

  const handleSetArchived = async (ids: number[], archived: boolean) => {
    if (ids.length === 0) return;
    try {
      const message = await archiveMutation.mutateAsync({ tenantId, ids, archived });
      toast.success(
        message || (archived ? "Arxivə göndərildi" : "Bərpa olundu")
      );
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } catch (err) {
      const serverMessage = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(serverMessage || "Xəta baş verdi");
    }
  };

  const handleSavePrice = async (item: AdminMenuItem, price: number) => {
    setSavingPriceId(item.id);
    try {
      await inlinePriceMutation.mutateAsync({
        id: item.id,
        formData: buildPriceUpdateFormData(item, price),
      });
      toast.success("Qiymət yeniləndi");
    } catch {
      toast.error("Qiymət yenilənmədi");
    } finally {
      setSavingPriceId(null);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || activeCategoryId === null) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(items, oldIndex, newIndex);
    setItems(next);
    try {
      await reorderMutation.mutateAsync({
        tenantId,
        branchId: scopeToBranchId(scope),
        menuCategoryId: activeCategoryId,
        items: next.map((i, idx) => ({ id: i.id, sortOrder: idx })),
      });
      toast.success("Sıralama yeniləndi");
    } catch {
      toast.error("Sıralama yenilənmədi");
      setItems(filtered);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-stone-900">Menyu itemləri</h1>
        <Button asChild className={isArchive ? "hidden" : undefined}>
          <Link href="/admin/menu/items/new">
            <FiPlus className="mr-2" />
            Yeni item
          </Link>
        </Button>
      </div>

      <div className="inline-flex rounded-lg border border-stone-200 p-0.5">
        {(
          [
            ["active", "Aktiv"],
            ["archive", "Arxiv"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            aria-pressed={view === key}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              view === key
                ? "bg-stone-900 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isArchive && (
        <p className="text-sm text-stone-500">
          Arxivdəki itemlər menyuda görünmür. İstədiyiniz vaxt bərpa edə bilərsiniz.
        </p>
      )}

      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-stone-50 px-4 py-2">
          <span className="text-sm font-medium text-stone-700">
            {selectedIds.size} seçildi
          </span>
          {!isArchive && (
            <Button size="sm" onClick={() => setBulkOpen(true)}>
              Toplu redaktə
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={archiveMutation.isPending}
            onClick={() => handleSetArchived([...selectedIds], !isArchive)}
          >
            {isArchive ? (
              <FiRotateCcw className="mr-2" />
            ) : (
              <FiArchive className="mr-2" />
            )}
            {isArchive ? "Bərpa et" : "Arxivə göndər"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
            Təmizlə
          </Button>
        </div>
      )}

      <BulkEditItemsDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        items={(activeItems ?? []).filter((i) => selectedIds.has(i.id))}
        categories={scopedCategories}
        onSuccess={() => setSelectedIds(new Set())}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Axtar..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <BranchScopeSelect
          value={scope}
          onChange={setScope}
          includeAll
          disabled={locked}
        />
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Kateqoriya" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Hamısı (sıralama deaktiv)</SelectItem>
            {dedupedScopedCategories.map((cat) => (
              <SelectItem key={cat.id} value={String(cat.id)}>
                {cat.azName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!dragEnabled && !isArchive && (
          <p className="self-center text-xs text-stone-500">
            Sıralamaq üçün bir kateqoriya seç
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input
                    type="checkbox"
                    className="size-4 accent-stone-900"
                    checked={items.length > 0 && selectedIds.size === items.length}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.size === items.length
                          ? new Set()
                          : new Set(items.map((i) => i.id))
                      )
                    }
                    title="Hamısını seç (filtrlənmiş)"
                  />
                </TableHead>
                <TableHead className="w-10"></TableHead>
                <TableHead>Şəkil</TableHead>
                <TableHead>Ad (AZ)</TableHead>
                <TableHead>Qiymət</TableHead>
                <TableHead>Kateqoriya</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead className="text-right">Əməliyyat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-stone-500">
                    {isArchive ? "Arxiv boşdur" : "Item tapılmadı"}
                  </TableCell>
                </TableRow>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={pagedItems.map((i) => i.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {pagedItems.map((item) => {
                      const thumb = item.menuItemImages?.[0]?.path
                        ? getMediaUrl(item.menuItemImages[0].path)
                        : null;
                      return (
                        <SortableRow
                          key={item.id}
                          item={item}
                          thumb={thumb}
                          categoryName={getCategoryName(item.menuCategoryId)}
                          branchName={getBranchName(item)}
                          onDelete={setDeleteId}
                          onSavePrice={handleSavePrice}
                          saving={savingPriceId === item.id}
                          draggable={dragEnabled}
                          selected={selectedIds.has(item.id)}
                          onToggleSelect={toggleSelect}
                          archived={isArchive}
                          onSetArchived={handleSetArchived}
                          archiving={archiveMutation.isPending}
                        />
                      );
                    })}
                  </SortableContext>
                </DndContext>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            ‹ Əvvəlki
          </Button>
          <span className="text-sm text-stone-600">
            Səhifə {page} / {pageCount} (cəmi {items.length} item)
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => setPage((p) => p + 1)}
          >
            Növbəti ›
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Menyu itemini sil"
        description={
          isArchive
            ? "Bu item arxivdən silinəcək və paneldən bərpa etmək mümkün olmayacaq."
            : "Silinən itemi paneldən bərpa etmək mümkün deyil. Müvəqqəti gizlətmək üçün arxivə göndərin."
        }
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
