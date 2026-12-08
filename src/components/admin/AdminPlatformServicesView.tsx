"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiArchive,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiImage,
  FiPlus,
  FiPower,
  FiTrash2,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { minorToInput, parseMinor } from "@/lib/money";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import {
  adminCreateServiceAction,
  adminDeleteOrArchiveServiceAction,
  adminGetServicesAction,
  adminUpdateServiceAction,
} from "@/services/actions/platformServices.action";
import type { Paginated } from "@/services/types/api_interface";
import type {
  PlatformServiceCategory,
  PlatformServiceItem,
  PlatformServicePlacement,
  PlatformServicePricingMode,
} from "@/services/types/platformService_interface";
import {
  formatServicePricingLabel,
  getServiceImageUrl,
  SERVICE_CATEGORIES,
  SERVICE_PLACEMENTS,
  SERVICE_PRICING_MODES,
} from "../platform-services/serviceDisplay.util";

interface ServiceFormState {
  nameEn: string;
  nameAr: string;
  shortDescriptionEn: string;
  shortDescriptionAr: string;
  detailedDescriptionEn: string;
  detailedDescriptionAr: string;
  category: PlatformServiceCategory;
  pricingMode: PlatformServicePricingMode;
  priceMajor: string;
  minPriceMajor: string;
  maxPriceMajor: string;
  estimatedDeliveryEn: string;
  estimatedDeliveryAr: string;
  requirementsEn: string;
  requirementsAr: string;
  contactDeliveryInfoEn: string;
  contactDeliveryInfoAr: string;
  displayPlacements: PlatformServicePlacement[];
  isActive: boolean;
  isPublished: boolean;
  allowQuantity: boolean;
  isFeatured: boolean;
  sortOrder: string;
  removeImage: boolean;
}

const emptyForm = (): ServiceFormState => ({
  nameEn: "",
  nameAr: "",
  shortDescriptionEn: "",
  shortDescriptionAr: "",
  detailedDescriptionEn: "",
  detailedDescriptionAr: "",
  category: "hardware_equipment",
  pricingMode: "custom_quotation",
  priceMajor: "",
  minPriceMajor: "",
  maxPriceMajor: "",
  estimatedDeliveryEn: "",
  estimatedDeliveryAr: "",
  requirementsEn: "",
  requirementsAr: "",
  contactDeliveryInfoEn: "",
  contactDeliveryInfoAr: "",
  displayPlacements: ["owner_services_page", "owner_dashboard"],
  isActive: true,
  isPublished: true,
  allowQuantity: true,
  isFeatured: false,
  sortOrder: "0",
  removeImage: false,
});

export default function AdminPlatformServicesView() {
  const { t, locale } = useT();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(false);
  const [services, setServices] = useState<Paginated<PlatformServiceItem>>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });

  const [modalMode, setModalMode] = useState<"create" | PlatformServiceItem | null>(
    null,
  );
  const [form, setForm] = useState<ServiceFormState>(emptyForm());
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGetServicesAction({
        page,
        limit: 20,
        search: search.trim() || undefined,
        category: categoryFilter || undefined,
        includeArchived: includeArchived ? "true" : "false",
      });
      if (res.ok && res.data?.data) {
        setServices(res.data.data);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, includeArchived]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) void loadServices();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadServices]);

  const openCreate = () => {
    setForm(emptyForm());
    setImageFile(null);
    setModalMode("create");
  };

  const openEdit = (svc: PlatformServiceItem) => {
    setForm({
      nameEn: svc.nameEn,
      nameAr: svc.nameAr,
      shortDescriptionEn: svc.shortDescriptionEn,
      shortDescriptionAr: svc.shortDescriptionAr,
      detailedDescriptionEn: svc.detailedDescriptionEn || "",
      detailedDescriptionAr: svc.detailedDescriptionAr || "",
      category: svc.category,
      pricingMode: svc.pricingMode,
      priceMajor: svc.priceMinor != null ? minorToInput(svc.priceMinor) : "",
      minPriceMajor:
        svc.minPriceMinor != null ? minorToInput(svc.minPriceMinor) : "",
      maxPriceMajor:
        svc.maxPriceMinor != null ? minorToInput(svc.maxPriceMinor) : "",
      estimatedDeliveryEn: svc.estimatedDeliveryEn || "",
      estimatedDeliveryAr: svc.estimatedDeliveryAr || "",
      requirementsEn: svc.requirementsEn || "",
      requirementsAr: svc.requirementsAr || "",
      contactDeliveryInfoEn: svc.contactDeliveryInfoEn || "",
      contactDeliveryInfoAr: svc.contactDeliveryInfoAr || "",
      displayPlacements: svc.displayPlacements ?? [],
      isActive: svc.isActive !== false,
      isPublished: Boolean(svc.isPublished),
      allowQuantity: svc.allowQuantity !== false,
      isFeatured: Boolean(svc.isFeatured),
      sortOrder: String(svc.sortOrder ?? 0),
      removeImage: false,
    });
    setImageFile(null);
    setModalMode(svc);
  };

  const togglePlacement = (p: PlatformServicePlacement) => {
    setForm((prev) => ({
      ...prev,
      displayPlacements: prev.displayPlacements.includes(p)
        ? prev.displayPlacements.filter((x) => x !== p)
        : [...prev.displayPlacements, p],
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    if (
      form.nameEn.trim().length < 2 ||
      form.nameAr.trim().length < 2 ||
      form.shortDescriptionEn.trim().length < 3 ||
      form.shortDescriptionAr.trim().length < 3
    ) {
      notify.error(t("services.requiredFieldsError"));
      return;
    }

    const fd = new FormData();
    fd.append("nameEn", form.nameEn.trim());
    fd.append("nameAr", form.nameAr.trim());
    fd.append("shortDescriptionEn", form.shortDescriptionEn.trim());
    fd.append("shortDescriptionAr", form.shortDescriptionAr.trim());
    fd.append("detailedDescriptionEn", form.detailedDescriptionEn.trim());
    fd.append("detailedDescriptionAr", form.detailedDescriptionAr.trim());
    fd.append("category", form.category);
    fd.append("pricingMode", form.pricingMode);

    if (form.pricingMode === "fixed" || form.pricingMode === "starting_from") {
      const minor = parseMinor(form.priceMajor);
      if (minor === null) {
        notify.error(t("services.invalidPriceError"));
        return;
      }
      fd.append("priceMinor", String(minor));
    } else if (form.pricingMode === "price_range") {
      const minM = parseMinor(form.minPriceMajor);
      const maxM = parseMinor(form.maxPriceMajor);
      if (minM === null || maxM === null || maxM < minM) {
        notify.error(t("services.invalidPriceRangeError"));
        return;
      }
      fd.append("minPriceMinor", String(minM));
      fd.append("maxPriceMinor", String(maxM));
    }

    fd.append("estimatedDeliveryEn", form.estimatedDeliveryEn.trim());
    fd.append("estimatedDeliveryAr", form.estimatedDeliveryAr.trim());
    fd.append("requirementsEn", form.requirementsEn.trim());
    fd.append("requirementsAr", form.requirementsAr.trim());
    fd.append("contactDeliveryInfoEn", form.contactDeliveryInfoEn.trim());
    fd.append("contactDeliveryInfoAr", form.contactDeliveryInfoAr.trim());
    fd.append("displayPlacements", JSON.stringify(form.displayPlacements));
    fd.append("isActive", String(form.isActive));
    fd.append("isPublished", String(form.isPublished));
    fd.append("allowQuantity", String(form.allowQuantity));
    fd.append("isFeatured", String(form.isFeatured));
    fd.append("sortOrder", String(Number(form.sortOrder) || 0));
    if (form.removeImage && modalMode !== "create") {
      fd.append("removeImage", "true");
    }
    if (imageFile) {
      fd.append("image", imageFile);
    }

    setSaving(true);
    try {
      const res =
        modalMode === "create"
          ? await adminCreateServiceAction(fd)
          : modalMode
            ? await adminUpdateServiceAction(modalMode._id, fd)
            : null;
      if (!res) return;
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(
        modalMode === "create" ? t("app.createdSuccess") : t("app.savedSuccess"),
      );
      setModalMode(null);
      await loadServices();
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (
    svc: PlatformServiceItem,
    field: "isActive" | "isPublished",
  ) => {
    const fd = new FormData();
    fd.append(field, String(!svc[field]));
    const res = await adminUpdateServiceAction(svc._id, fd);
    if (!res.ok) {
      notify.apiError(res.error);
      return;
    }
    notify.success(t("app.savedSuccess"));
    await loadServices();
  };

  const handleDeleteOrArchive = async (svc: PlatformServiceItem) => {
    const hasRefs = (svc.requestsCount ?? 0) > 0;
    const confirmed = await confirmDialog({
      title: hasRefs ? t("services.archiveConfirmTitle") : t("services.deleteConfirmTitle"),
      text: hasRefs ? t("services.archiveConfirmText") : t("services.deleteConfirmText"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!confirmed) return;
    const res = await adminDeleteOrArchiveServiceAction(svc._id);
    if (!res.ok) {
      notify.apiError(res.error);
      return;
    }
    notify.success(
      res.data.data.action === "archived"
        ? t("services.archivedSuccess")
        : t("services.deletedSuccess"),
    );
    await loadServices();
  };

  const columns: Column<PlatformServiceItem>[] = [
    {
      key: "service",
      header: t("services.serviceName"),
      cell: (s) => {
        const imgUrl = getServiceImageUrl(s.imageFileId, "admin");
        return (
          <div className="flex items-center gap-2.5">
            {imgUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imgUrl}
                alt={s.nameEn}
                className="size-10 shrink-0 rounded-lg border object-cover"
              />
            ) : (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                <FiImage className="size-4" />
              </span>
            )}
            <div className="min-w-0">
              <div className="truncate font-bold text-foreground">
                {locale === "ar" ? s.nameAr : s.nameEn}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {locale === "ar" ? s.nameEn : s.nameAr}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "category",
      header: t("services.category"),
      cell: (s) => (
        <span className="text-xs">{t(`services.cat.${s.category}`)}</span>
      ),
    },
    {
      key: "pricing",
      header: t("services.pricing"),
      cell: (s) => (
        <span className="text-xs font-semibold">
          {formatServicePricingLabel(s, t, locale)}
        </span>
      ),
    },
    {
      key: "placements",
      header: t("services.placements"),
      cell: (s) => (
        <div className="flex max-w-[220px] flex-wrap gap-1">
          {(s.displayPlacements ?? []).map((p) => (
            <span
              key={p}
              className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
            >
              {t(`services.placeShort.${p}`)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (s) => (
        <div className="flex flex-wrap items-center gap-1">
          {s.isArchived ? (
            <StatusBadge value="archived" />
          ) : (
            <>
              <StatusBadge
                value={s.isActive ? "active" : "inactive"}
              />
              <StatusBadge
                value={s.isPublished ? "approved" : "draft"}
                label={
                  s.isPublished
                    ? t("services.published")
                    : t("services.unpublished")
                }
              />
            </>
          )}
        </div>
      ),
    },
    {
      key: "requests",
      header: t("services.requestsCount"),
      cell: (s) => <span className="num font-semibold">{s.requestsCount ?? 0}</span>,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => (
        <div className="flex items-center justify-end gap-1">
          {!s.isArchived && (
            <>
              <AppButton
                size="sm"
                variant="ghost"
                title={s.isPublished ? t("services.unpublish") : t("services.publish")}
                onClick={() => void quickToggle(s, "isPublished")}
              >
                {s.isPublished ? (
                  <FiEye className="size-3.5 text-emerald-600" />
                ) : (
                  <FiEyeOff className="size-3.5 text-muted-foreground" />
                )}
              </AppButton>
              <AppButton
                size="sm"
                variant="ghost"
                title={s.isActive ? t("services.deactivate") : t("services.activate")}
                onClick={() => void quickToggle(s, "isActive")}
              >
                <FiPower
                  className={`size-3.5 ${s.isActive ? "text-teal-600" : "text-muted-foreground"}`}
                />
              </AppButton>
            </>
          )}
          <AppButton
            size="sm"
            variant="ghost"
            title={t("app.edit")}
            onClick={() => openEdit(s)}
          >
            <FiEdit2 className="size-3.5" />
          </AppButton>
          {!s.isArchived && (
            <AppButton
              size="sm"
              variant="ghost"
              title={(s.requestsCount ?? 0) > 0 ? t("services.archiveBtn") : t("app.delete")}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => void handleDeleteOrArchive(s)}
            >
              {(s.requestsCount ?? 0) > 0 ? (
                <FiArchive className="size-3.5" />
              ) : (
                <FiTrash2 className="size-3.5" />
              )}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder={t("services.searchPlaceholder")}
          />
          <select
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="">{t("services.allCategories")}</option>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`services.cat.${c}`)}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setPage(1);
                setIncludeArchived(e.target.checked);
              }}
              className="accent-main-color"
            />
            {t("services.showArchived")}
          </label>
        </div>

        <AppButton size="sm" onClick={openCreate}>
          <FiPlus className="size-4" />
          {t("services.createService")}
        </AppButton>
      </div>

      <DataTable
        columns={columns}
        rows={services.data}
        rowKey={(r) => r._id}
        loading={loading}
        storageKey="admin-platform-services"
      />
      <TablePagination meta={services.meta} onPage={setPage} />

      <Modal
        open={!!modalMode}
        onClose={() => setModalMode(null)}
        title={
          modalMode === "create"
            ? t("services.createService")
            : t("services.editService")
        }
        size="lg"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.nameEn")} *
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.nameAr")} *
              </label>
              <input
                type="text"
                dir="rtl"
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.shortDescEn")} *
              </label>
              <textarea
                rows={2}
                dir="ltr"
                value={form.shortDescriptionEn}
                onChange={(e) =>
                  setForm({ ...form, shortDescriptionEn: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.shortDescAr")} *
              </label>
              <textarea
                rows={2}
                dir="rtl"
                value={form.shortDescriptionAr}
                onChange={(e) =>
                  setForm({ ...form, shortDescriptionAr: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.detailedDescEn")}
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={form.detailedDescriptionEn}
                onChange={(e) =>
                  setForm({ ...form, detailedDescriptionEn: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.detailedDescAr")}
              </label>
              <textarea
                rows={3}
                dir="rtl"
                value={form.detailedDescriptionAr}
                onChange={(e) =>
                  setForm({ ...form, detailedDescriptionAr: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.category")} *
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as PlatformServiceCategory,
                  })
                }
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`services.cat.${c}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.pricingMode")} *
              </label>
              <select
                value={form.pricingMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pricingMode: e.target.value as PlatformServicePricingMode,
                  })
                }
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {SERVICE_PRICING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(`services.pricingMode.${m}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.sortOrder")}
              </label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          {(form.pricingMode === "fixed" ||
            form.pricingMode === "starting_from") && (
            <div className="max-w-xs">
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.priceLabel")} (EGP) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                value={form.priceMajor}
                onChange={(e) => setForm({ ...form, priceMajor: e.target.value })}
                className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          )}

          {form.pricingMode === "price_range" && (
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <div>
                <label className="mb-1 block font-medium text-muted-foreground">
                  {t("services.minPrice")} (EGP) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  dir="ltr"
                  value={form.minPriceMajor}
                  onChange={(e) =>
                    setForm({ ...form, minPriceMajor: e.target.value })
                  }
                  className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-muted-foreground">
                  {t("services.maxPrice")} (EGP) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  dir="ltr"
                  value={form.maxPriceMajor}
                  onChange={(e) =>
                    setForm({ ...form, maxPriceMajor: e.target.value })
                  }
                  className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.estimatedDeliveryEn")}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.estimatedDeliveryEn}
                onChange={(e) =>
                  setForm({ ...form, estimatedDeliveryEn: e.target.value })
                }
                placeholder="e.g. 2–5 business days"
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.estimatedDeliveryAr")}
              </label>
              <input
                type="text"
                dir="rtl"
                value={form.estimatedDeliveryAr}
                onChange={(e) =>
                  setForm({ ...form, estimatedDeliveryAr: e.target.value })
                }
                placeholder="مثال: خلال 2 إلى 5 أيام عمل"
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.requirementsEn")}
              </label>
              <textarea
                rows={2}
                dir="ltr"
                value={form.requirementsEn}
                onChange={(e) =>
                  setForm({ ...form, requirementsEn: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.requirementsAr")}
              </label>
              <textarea
                rows={2}
                dir="rtl"
                value={form.requirementsAr}
                onChange={(e) =>
                  setForm({ ...form, requirementsAr: e.target.value })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.contactInfoEn")}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.contactDeliveryInfoEn}
                onChange={(e) =>
                  setForm({ ...form, contactDeliveryInfoEn: e.target.value })
                }
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-muted-foreground">
                {t("services.contactInfoAr")}
              </label>
              <input
                type="text"
                dir="rtl"
                value={form.contactDeliveryInfoAr}
                onChange={(e) =>
                  setForm({ ...form, contactDeliveryInfoAr: e.target.value })
                }
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl border bg-muted/20 p-3">
            <div className="mb-2 font-semibold text-foreground">
              {t("services.displayPlacementsTitle")}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SERVICE_PLACEMENTS.map((p) => (
                <label key={p} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.displayPlacements.includes(p)}
                    onChange={() => togglePlacement(p)}
                    className="accent-main-color"
                  />
                  <span>{t(`services.place.${p}`)}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="accent-main-color"
              />
              <span>{t("status.active")}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm({ ...form, isPublished: e.target.checked })
                }
                className="accent-main-color"
              />
              <span>{t("services.published")}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowQuantity}
                onChange={(e) =>
                  setForm({ ...form, allowQuantity: e.target.checked })
                }
                className="accent-main-color"
              />
              <span>{t("services.allowQuantity")}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({ ...form, isFeatured: e.target.checked })
                }
                className="accent-main-color"
              />
              <span>{t("services.featured")}</span>
            </label>
          </div>

          <div className="rounded-xl border border-dashed p-3">
            <label className="mb-1 block font-medium text-muted-foreground">
              {t("services.uploadBanner")} (JPEG / PNG / WEBP, max 5MB)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              className="text-xs"
            />
            {modalMode &&
              modalMode !== "create" &&
              modalMode.imageFileId &&
              !imageFile && (
                <label className="mt-2 flex items-center gap-1.5 text-destructive cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.removeImage}
                    onChange={(e) =>
                      setForm({ ...form, removeImage: e.target.checked })
                    }
                  />
                  <span>{t("services.removeCurrentImage")}</span>
                </label>
              )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <AppButton variant="outline" onClick={() => setModalMode(null)}>
              {t("app.cancel")}
            </AppButton>
            <AppButton loading={saving} onClick={handleSave}>
              {t("app.save")}
            </AppButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
