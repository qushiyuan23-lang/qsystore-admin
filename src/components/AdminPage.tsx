import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  FolderTree,
  Globe,
  ImagePlus,
  Lock,
  LogOut,
  Package,
  Pencil,
  Plus,
  Save,
  Settings,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  CatalogPayload,
  Category,
  Lang,
  Product,
  ProductSpec,
  ProductStatus,
  SiteSettings,
} from "../shared/types";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminCategory,
  deleteAdminProduct,
  fetchAdminBootstrap,
  fetchAdminSession,
  loginDemoMode,
  loginWithGitHub,
  logoutAdmin,
  updateAdminCategory,
  updateAdminProduct,
  updateAdminSettings,
} from "../lib/api";
import { getActiveConfig, resolveAdminImageUrl } from "../lib/githubStore";
import { EntityIcon } from "../lib/icons";
import { MESSAGES } from "../lib/i18n";
import { IconPicker } from "./IconPicker";

interface AdminPageProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  onBackStorefront: () => void;
  onCatalogUpdated: () => void;
}

type AdminTab = "products" | "categories" | "settings";

interface ProductDraft {
  id?: string;
  category_id: string;
  name_zh: string;
  name_en: string;
  subtitle_zh: string;
  subtitle_en: string;
  icon: string;
  price: string;
  status: ProductStatus;
  cover_image: string;
  images: string[];
  description_zh: string;
  description_en: string;
  specs: ProductSpec[];
  is_published: boolean;
  sort_order: string;
}

interface CategoryDraft {
  id?: string;
  parent_id: string;
  name_zh: string;
  name_en: string;
  icon: string;
  sort_order: string;
  is_visible: boolean;
}

function detectDefaultRepo(): string {
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith(".github.io")) {
    const owner = host.slice(0, -".github.io".length);
    if (owner) return `${owner}/qsystore`;
  }
  return "xiaoqu/qsystore";
}

export const AdminPage: React.FC<AdminPageProps> = ({
  lang,
  onChangeLang,
  onBackStorefront,
  onCatalogUpdated,
}) => {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [ghRepo, setGhRepo] = useState(detectDefaultRepo);
  const [ghBranch, setGhBranch] = useState("main");
  const [ghToken, setGhToken] = useState("");
  const [rememberLogin, setRememberLogin] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [data, setData] = useState<CatalogPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [tab, setTab] = useState<AdminTab>("products");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Settings Form State
  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQrCount, setUploadingQrCount] = useState(0);
  const qqQrInputRef = useRef<HTMLInputElement | null>(null);
  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const productImgInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);

  // Modals
  const [productDraft, setProductDraft] = useState<ProductDraft | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), type === "err" ? 6000 : 4000);
  };

  const loadAdminData = async () => {
    setLoadingData(true);
    try {
      const payload = await fetchAdminBootstrap();
      setData(payload);
      setSettingsForm(payload.settings);
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchAdminSession()
      .then((res) => {
        if (!active) return;
        setAuthenticated(res.authenticated);
        if (res.authenticated) {
          void loadAdminData();
        }
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      await loginWithGitHub({
        repo: ghRepo,
        branch: ghBranch,
        token: ghToken,
        remember: rememberLogin,
      });
      setAuthenticated(true);
      await loadAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleDemoLogin = async () => {
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      await loginDemoMode();
      setAuthenticated(true);
      await loadAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to start demo mode");
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin().catch(() => undefined);
    setAuthenticated(false);
    setData(null);
  };

  const parentCategories = useMemo(
    () => (data?.categories ?? []).filter((c) => !c.parent_id),
    [data?.categories],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    (data?.categories ?? []).forEach((c) => map.set(c.id, c));
    return map;
  }, [data?.categories]);

  const openNewProduct = () => {
    const defaultCat = data?.categories[0]?.id ?? "";
    setProductDraft({
      category_id: defaultCat,
      name_zh: "",
      name_en: "",
      subtitle_zh: "",
      subtitle_en: "",
      icon: "package",
      price: "0",
      status: "in_stock",
      cover_image: "",
      images: [],
      description_zh: "",
      description_en: "",
      specs: [{ key_zh: "规格", key_en: "Spec", value_zh: "", value_en: "" }],
      is_published: true,
      sort_order: "0",
    });
  };

  const openEditProduct = (p: Product) => {
    setProductDraft({
      id: p.id,
      category_id: p.category_id,
      name_zh: p.name_zh,
      name_en: p.name_en,
      subtitle_zh: p.subtitle_zh,
      subtitle_en: p.subtitle_en,
      icon: p.icon || "package",
      price: String(p.price),
      status: p.status,
      cover_image: p.cover_image,
      images: p.images,
      description_zh: p.description_zh,
      description_en: p.description_en,
      specs: p.specs.length > 0 ? p.specs : [],
      is_published: p.is_published === 1,
      sort_order: String(p.sort_order),
    });
  };

  const handleUploadProductImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !productDraft) return;
    setUploadingImages(true);
    try {
      const { uploadAdminImage } = await import("../lib/api");
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadAdminImage(file);
        uploadedUrls.push(res.url);
      }
      setProductDraft((prev) => {
        if (!prev) return prev;
        const merged = Array.from(new Set([...prev.images, ...uploadedUrls]));
        return {
          ...prev,
          images: merged,
          cover_image: prev.cover_image || merged[0] || "",
        };
      });
      showToast("ok", lang === "zh" ? "图片上传成功" : "Images uploaded");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingImages(false);
      if (productImgInputRef.current) productImgInputRef.current.value = "";
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productDraft) return;
    setSavingProduct(true);
    try {
      const cleanSpecs = productDraft.specs.filter(
        (s) => s.key_zh.trim() || s.key_en.trim() || s.value_zh.trim() || s.value_en.trim(),
      );
      const payload = {
        category_id: productDraft.category_id,
        name_zh: productDraft.name_zh.trim(),
        name_en: productDraft.name_en.trim() || productDraft.name_zh.trim(),
        subtitle_zh: productDraft.subtitle_zh.trim(),
        subtitle_en: productDraft.subtitle_en.trim(),
        icon: productDraft.icon.trim() || "package",
        price: Number(productDraft.price) || 0,
        status: productDraft.status,
        cover_image: productDraft.cover_image || productDraft.images[0] || "",
        images: productDraft.images,
        description_zh: productDraft.description_zh,
        description_en: productDraft.description_en,
        specs: cleanSpecs,
        is_published: productDraft.is_published ? 1 : 0,
        sort_order: Number(productDraft.sort_order) || 0,
      };
      if (productDraft.id) {
        await updateAdminProduct(productDraft.id, payload);
      } else {
        await createAdminProduct(payload);
      }
      setProductDraft(null);
      await loadAdminData();
      onCatalogUpdated();
      showToast(
        "ok",
        lang === "zh"
          ? getActiveConfig()?.mode === "github"
            ? "商品已提交到 GitHub，约 45 秒后自动同步到客户端"
            : "商品已保存"
          : "Product saved",
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductPublish = async (p: Product) => {
    try {
      await updateAdminProduct(p.id, { is_published: p.is_published === 1 ? 0 : 1 });
      await loadAdminData();
      onCatalogUpdated();
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Failed");
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(lang === "zh" ? `确认删除商品「${p.name_zh}」吗？` : `Delete "${p.name_en}"?`)) {
      return;
    }
    try {
      await deleteAdminProduct(p.id);
      await loadAdminData();
      onCatalogUpdated();
      showToast("ok", lang === "zh" ? "商品已删除" : "Product deleted");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Delete failed");
    }
  };

  const openNewCategory = () => {
    setCategoryDraft({
      parent_id: "",
      name_zh: "",
      name_en: "",
      icon: "tag",
      sort_order: "0",
      is_visible: true,
    });
  };

  const openEditCategory = (cat: Category) => {
    setCategoryDraft({
      id: cat.id,
      parent_id: cat.parent_id || "",
      name_zh: cat.name_zh,
      name_en: cat.name_en,
      icon: cat.icon || "tag",
      sort_order: String(cat.sort_order),
      is_visible: cat.is_visible === 1,
    });
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryDraft) return;
    setSavingCategory(true);
    try {
      const payload = {
        parent_id: categoryDraft.parent_id || null,
        name_zh: categoryDraft.name_zh.trim(),
        name_en: categoryDraft.name_en.trim() || categoryDraft.name_zh.trim(),
        icon: categoryDraft.icon.trim() || "tag",
        sort_order: Number(categoryDraft.sort_order) || 0,
        is_visible: categoryDraft.is_visible ? 1 : 0,
      };
      if (categoryDraft.id) {
        await updateAdminCategory(categoryDraft.id, payload);
      } else {
        await createAdminCategory(payload);
      }
      setCategoryDraft(null);
      await loadAdminData();
      onCatalogUpdated();
      showToast("ok", lang === "zh" ? "品类已保存" : "Category saved");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    const childIds = new Set(
      (data?.categories ?? []).filter((c) => c.parent_id === cat.id).map((c) => c.id),
    );
    const affectedCount = (data?.products ?? []).filter(
      (p) => p.category_id === cat.id || childIds.has(p.category_id),
    ).length;

    const confirmMsg =
      affectedCount > 0
        ? lang === "zh"
          ? `品类「${cat.name_zh}」下目前还有 ${affectedCount} 件商品。\n\n点击「确定」将连同这些商品（及下属子分类）一并删除；如果想保留商品，请先点「取消」去「商品」栏修改它们的所属分类。`
          : `Category "${cat.name_en}" still contains ${affectedCount} product(s). Delete the category and those products together?`
        : lang === "zh"
          ? `确认删除品类「${cat.name_zh}」吗？`
          : `Delete "${cat.name_en}"?`;

    if (!window.confirm(confirmMsg)) {
      return;
    }
    try {
      await deleteAdminCategory(cat.id, affectedCount > 0);
      await loadAdminData();
      onCatalogUpdated();
      showToast("ok", lang === "zh" ? "品类已删除" : "Category deleted");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleUploadQr = async (
    target: "qq" | "wechat",
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQrCount((c) => c + 1);
    try {
      const { uploadAdminImage } = await import("../lib/api");
      const { url } = await uploadAdminImage(file);
      if (target === "qq") {
        setSettingsForm((prev) => (prev ? { ...prev, contact_qq_qr_url: url } : prev));
        showToast("ok", lang === "zh" ? "QQ 二维码已上传，请点击保存设置" : "QQ QR uploaded, click Save");
      } else {
        setSettingsForm((prev) => (prev ? { ...prev, contact_qr_url: url } : prev));
        showToast("ok", lang === "zh" ? "微信二维码已上传，请点击保存设置" : "WeChat QR uploaded, click Save");
      }
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingQrCount((c) => Math.max(0, c - 1));
      if (target === "qq" && qqQrInputRef.current) qqQrInputRef.current.value = "";
      if (target === "wechat" && qrInputRef.current) qrInputRef.current.value = "";
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const res = await updateAdminSettings(settingsForm);
      setSettingsForm(res.settings);
      await loadAdminData();
      onCatalogUpdated();
      showToast(
        "ok",
        lang === "zh"
          ? getActiveConfig()?.mode === "github"
            ? "设置已提交到 GitHub，约 45-60 秒后同步到客户端（请届时刷新客户端页面）"
            : "站点与联系方式设置已更新"
          : "Settings saved",
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingSettings(false);
    }
  };

  if (checkingSession) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "var(--label-secondary)" }}>
        {lang === "zh" ? "正在验证管理员权限..." : "Checking session..."}
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <div
          className="swift-list-group"
          style={{ width: "100%", maxWidth: 400, padding: 28, borderRadius: 24 }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: "var(--tint-soft)",
                color: "var(--tint)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Lock size={22} />
            </div>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 700 }}>
              {lang === "zh" ? "qsystore-admin 商家管理后台" : "qsystore-admin Portal"}
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--label-secondary)", lineHeight: 1.5 }}>
              {lang === "zh"
                ? "连接客户端 GitHub 仓库后，每次保存商品、图标或联系方式都会自动同步提交并发布上线。"
                : "Connect your client GitHub repository to manage products, icons, and private contact info."}
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 11 }}>
            <input
              type="text"
              className="swift-input"
              placeholder={lang === "zh" ? "客户端 GitHub 仓库（如 用户名/qsystore）" : "Client repo (owner/repo)"}
              value={ghRepo}
              onChange={(e) => setGhRepo(e.target.value)}
              required
            />
            <input
              type="text"
              className="swift-input"
              placeholder={lang === "zh" ? "分支名（默认 main）" : "Branch (default: main)"}
              value={ghBranch}
              onChange={(e) => setGhBranch(e.target.value)}
              required
            />
            <input
              type="password"
              className="swift-input"
              placeholder={lang === "zh" ? "GitHub Token (需 Contents 读写权限)" : "GitHub Personal Access Token"}
              value={ghToken}
              onChange={(e) => setGhToken(e.target.value)}
              required
            />
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--label-secondary)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={rememberLogin}
                onChange={(e) => setRememberLogin(e.target.checked)}
              />
              <span>{lang === "zh" ? "记住仓库与 Token 在本浏览器" : "Remember credentials on this browser"}</span>
            </label>
            {authError && (
              <div style={{ fontSize: 13, color: "var(--danger)" }}>{authError}</div>
            )}
            <button
              type="submit"
              className="swift-btn swift-btn-primary"
              style={{ height: 42, fontSize: 15, fontWeight: 600 }}
              disabled={submittingAuth}
            >
              {submittingAuth
                ? lang === "zh"
                  ? "连接验证中..."
                  : "Connecting..."
                : lang === "zh"
                  ? "连接 GitHub 仓库进入后台"
                  : "Connect & Sign In"}
            </button>
          </form>

          <button
            type="button"
            className="swift-btn swift-btn-tinted"
            style={{ width: "100%", marginTop: 10, height: 38, fontSize: 13.5 }}
            onClick={handleDemoLogin}
            disabled={submittingAuth}
          >
            {lang === "zh" ? "本地演示模式（无需 Token 试用）" : "Local Demo Mode (No Token)"}
          </button>

          <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
            <button
              type="button"
              className="swift-btn swift-btn-secondary"
              style={{ height: 32, fontSize: 12.5 }}
              onClick={() => onChangeLang(lang === "zh" ? "en" : "zh")}
            >
              <Globe size={14} />
              <span>{lang === "zh" ? "EN" : "中文"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header className="swift-navbar">
        <div
          className="swift-container"
          style={{
            minHeight: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            paddingTop: 8,
            paddingBottom: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="swift-btn swift-btn-secondary"
              onClick={onBackStorefront}
            >
              <ArrowLeft size={15} />
              <span>{lang === "zh" ? "打开客户端网站" : "Open Storefront"}</span>
            </button>
            <span style={{ fontWeight: 700, fontSize: 16 }}>
              {lang === "zh" ? "qsystore-admin" : "qsystore-admin"}
            </span>
            {getActiveConfig() && (
              <span
                style={{
                  fontSize: 11.5,
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "var(--fill-secondary)",
                  color: "var(--label-secondary)",
                }}
              >
                {getActiveConfig()?.mode === "github"
                  ? `GitHub: ${getActiveConfig()?.owner}/${getActiveConfig()?.repo}`
                  : lang === "zh"
                    ? "本地演示模式"
                    : "Demo Mode"}
              </span>
            )}
          </div>

          <div className="swift-segmented">
            <button
              type="button"
              className={tab === "products" ? "active" : ""}
              onClick={() => setTab("products")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Package size={14} />
                {lang === "zh" ? "商品" : "Products"}
              </span>
            </button>
            <button
              type="button"
              className={tab === "categories" ? "active" : ""}
              onClick={() => setTab("categories")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <FolderTree size={14} />
                {lang === "zh" ? "品类" : "Categories"}
              </span>
            </button>
            <button
              type="button"
              className={tab === "settings" ? "active" : ""}
              onClick={() => setTab("settings")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Settings size={14} />
                {lang === "zh" ? "站点与联系" : "Settings"}
              </span>
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="swift-btn swift-btn-secondary"
              onClick={() => onChangeLang(lang === "zh" ? "en" : "zh")}
            >
              <Globe size={14} />
              <span>{lang === "zh" ? "EN" : "中文"}</span>
            </button>
            <button type="button" className="swift-btn swift-btn-danger" onClick={handleLogout}>
              <LogOut size={14} />
              <span>{lang === "zh" ? "退出" : "Logout"}</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div
          style={{
            position: "fixed",
            top: 76,
            right: 24,
            zIndex: 80,
            padding: "11px 16px",
            borderRadius: 14,
            background: toast.type === "ok" ? "var(--label-primary)" : "var(--danger)",
            color: toast.type === "ok" ? "var(--bg-elevated)" : "#ffffff",
            fontSize: 13.5,
            fontWeight: 600,
            boxShadow: "var(--shadow-sheet)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {toast.type === "ok" && <Check size={15} />}
          <span>{toast.text}</span>
        </div>
      )}

      <main className="swift-container" style={{ flex: 1, paddingTop: 24, paddingBottom: 48 }}>
        {loadingData || !data ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--label-secondary)" }}>
            {lang === "zh" ? "加载后台数据中..." : "Loading admin data..."}
          </div>
        ) : tab === "products" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {lang === "zh" ? "商品管理（可修改名称、图标、价格与图片）" : "Products Management"}
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--label-secondary)" }}>
                  {lang === "zh"
                    ? `共 ${data.products.length} 件商品；点击「编辑」即可修改商品名称、图标及全部信息。`
                    : `${data.products.length} products total.`}
                </p>
              </div>
              <button type="button" className="swift-btn swift-btn-primary" onClick={openNewProduct}>
                <Plus size={16} />
                <span>{lang === "zh" ? "上架新商品" : "New Product"}</span>
              </button>
            </div>

            <div className="swift-list-group">
              {data.products.map((p) => {
                const cat = categoryMap.get(p.category_id);
                return (
                  <div
                    key={p.id}
                    className="swift-list-row"
                    style={{ flexWrap: "wrap", alignItems: "center" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flex: "1 1 260px", minWidth: 0 }}>
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 12,
                          overflow: "hidden",
                          background: "var(--bg-secondary)",
                          border: "1px solid var(--separator)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {p.cover_image ? (
                          <img
                            src={resolveAdminImageUrl(p.cover_image)}
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <EntityIcon value={p.icon} size={20} />
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <EntityIcon value={p.icon} size={15} />
                          <span style={{ fontWeight: 600 }}>{p.name_zh}</span>
                          <span style={{ fontSize: 12, color: "var(--label-secondary)" }}>
                            ({p.name_en})
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--label-secondary)", marginTop: 2 }}>
                          {cat ? (lang === "zh" ? cat.name_zh : cat.name_en) : p.category_id} ·{" "}
                          <strong className="tabular-nums" style={{ color: "var(--label-primary)" }}>
                            {data.settings.currency_symbol}
                            {p.price}
                          </strong>{" "}
                          · {MESSAGES[lang].statuses[p.status]}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button
                        type="button"
                        className={`swift-btn ${p.is_published === 1 ? "swift-btn-tinted" : "swift-btn-secondary"}`}
                        style={{ height: 32, padding: "0 11px", fontSize: 12.5 }}
                        onClick={() => handleToggleProductPublish(p)}
                      >
                        {p.is_published === 1 ? <Eye size={14} /> : <EyeOff size={14} />}
                        <span>
                          {p.is_published === 1
                            ? lang === "zh"
                              ? "展示中"
                              : "Published"
                            : lang === "zh"
                              ? "已隐藏"
                              : "Hidden"}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="swift-btn swift-btn-secondary"
                        style={{ height: 32, padding: "0 11px", fontSize: 12.5 }}
                        onClick={() => openEditProduct(p)}
                      >
                        <Pencil size={13} />
                        <span>{lang === "zh" ? "编辑" : "Edit"}</span>
                      </button>
                      <button
                        type="button"
                        className="swift-btn swift-btn-danger swift-btn-icon"
                        style={{ width: 32, height: 32 }}
                        onClick={() => handleDeleteProduct(p)}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : tab === "categories" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {lang === "zh" ? "多级品类与图标管理" : "Categories & Icons"}
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--label-secondary)" }}>
                  {lang === "zh"
                    ? "支持一级大类与二级子类，可自定义每个品类的图标。"
                    : "Manage Level 1 and Level 2 categories with custom icons."}
                </p>
              </div>
              <button type="button" className="swift-btn swift-btn-primary" onClick={openNewCategory}>
                <Plus size={16} />
                <span>{lang === "zh" ? "新建品类" : "New Category"}</span>
              </button>
            </div>

            <div className="swift-list-group">
              {parentCategories.map((parent) => {
                const children = data.categories.filter((c) => c.parent_id === parent.id);
                return (
                  <React.Fragment key={parent.id}>
                    <div className="swift-list-row" style={{ background: "var(--fill-tertiary)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <EntityIcon value={parent.icon} size={18} />
                        <div>
                          <span style={{ fontWeight: 700 }}>{parent.name_zh}</span>{" "}
                          <span style={{ fontSize: 12.5, color: "var(--label-secondary)" }}>
                            / {parent.name_en}
                          </span>
                          {parent.is_visible === 0 && (
                            <span style={{ marginLeft: 8, fontSize: 11.5, color: "var(--danger)" }}>
                              [{lang === "zh" ? "已隐藏" : "Hidden"}]
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          className="swift-btn swift-btn-secondary"
                          style={{ height: 30, padding: "0 10px", fontSize: 12.5 }}
                          onClick={() => openEditCategory(parent)}
                        >
                          <Pencil size={13} />
                          <span>{lang === "zh" ? "编辑" : "Edit"}</span>
                        </button>
                        <button
                          type="button"
                          className="swift-btn swift-btn-danger swift-btn-icon"
                          style={{ width: 30, height: 30 }}
                          onClick={() => handleDeleteCategory(parent)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {children.map((sub) => (
                      <div className="swift-list-row" key={sub.id} style={{ paddingLeft: 38 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                          <span style={{ color: "var(--label-tertiary)" }}>↳</span>
                          <EntityIcon value={sub.icon} size={16} />
                          <span>
                            {sub.name_zh}{" "}
                            <span style={{ fontSize: 12, color: "var(--label-secondary)" }}>
                              / {sub.name_en}
                            </span>
                          </span>
                          {sub.is_visible === 0 && (
                            <span style={{ fontSize: 11.5, color: "var(--danger)" }}>
                              [{lang === "zh" ? "已隐藏" : "Hidden"}]
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <button
                            type="button"
                            className="swift-btn swift-btn-secondary"
                            style={{ height: 30, padding: "0 10px", fontSize: 12.5 }}
                            onClick={() => openEditCategory(sub)}
                          >
                            <Pencil size={13} />
                            <span>{lang === "zh" ? "编辑" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            className="swift-btn swift-btn-danger swift-btn-icon"
                            style={{ width: 30, height: 30 }}
                            onClick={() => handleDeleteCategory(sub)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ) : (
          settingsForm && (
            <form
              onSubmit={handleSaveSettings}
              style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 820 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                    {lang === "zh" ? "网站名称、图标与私人联系方式" : "Branding & Private Contact"}
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--label-secondary)" }}>
                    {lang === "zh"
                      ? "此处仅管理员可见可改，顾客前台无法编辑任何内容。"
                      : "Admin-only configuration. Storefront visitors cannot alter these fields."}
                  </p>
                </div>
                <button
                  type="submit"
                  className="swift-btn swift-btn-primary"
                  disabled={savingSettings || uploadingQrCount > 0}
                >
                  <Save size={15} />
                  <span>
                    {uploadingQrCount > 0
                      ? lang === "zh"
                        ? "二维码上传中..."
                        : "Uploading QR..."
                      : savingSettings
                        ? lang === "zh"
                          ? "保存中..."
                          : "Saving..."
                        : lang === "zh"
                          ? "保存设置"
                          : "Save Settings"}
                  </span>
                </button>
              </div>

              <div className="swift-list-group" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>网站中文名称（建议含 qsystore）</span>
                    <input
                      className="swift-input"
                      value={settingsForm.site_name_zh}
                      onChange={(e) => setSettingsForm({ ...settingsForm, site_name_zh: e.target.value })}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>Site English Name</span>
                    <input
                      className="swift-input"
                      value={settingsForm.site_name_en}
                      onChange={(e) => setSettingsForm({ ...settingsForm, site_name_en: e.target.value })}
                    />
                  </label>
                </div>

                <IconPicker
                  lang={lang}
                  label={lang === "zh" ? "网站主图标 / Logo（支持预设或上传图片）" : "Site Logo / Icon"}
                  value={settingsForm.site_icon_url || settingsForm.site_icon}
                  onChange={(val) => {
                    if (val.startsWith("/") || val.startsWith("http") || val.startsWith("uploads/")) {
                      setSettingsForm((prev) => (prev ? { ...prev, site_icon_url: val } : prev));
                    } else {
                      setSettingsForm((prev) => (prev ? { ...prev, site_icon: val, site_icon_url: "" } : prev));
                    }
                  }}
                />

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>副标题（中文）</span>
                    <input
                      className="swift-input"
                      value={settingsForm.tagline_zh}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tagline_zh: e.target.value })}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>Tagline (English)</span>
                    <input
                      className="swift-input"
                      value={settingsForm.tagline_en}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tagline_en: e.target.value })}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, maxWidth: 200 }}>
                  <span style={{ color: "var(--label-secondary)" }}>
                    {lang === "zh" ? "货币符号（如 ¥ / $ / €）" : "Currency Symbol"}
                  </span>
                  <input
                    className="swift-input"
                    value={settingsForm.currency_symbol}
                    onChange={(e) => setSettingsForm({ ...settingsForm, currency_symbol: e.target.value })}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>
                    {lang === "zh" ? "顶部醒目「不提供购买服务」提示语（中文）" : "No-Purchase Notice (ZH)"}
                  </span>
                  <textarea
                    rows={2}
                    className="swift-textarea"
                    value={settingsForm.notice_zh}
                    onChange={(e) => setSettingsForm({ ...settingsForm, notice_zh: e.target.value })}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>No-Purchase Notice (English)</span>
                  <textarea
                    rows={2}
                    className="swift-textarea"
                    value={settingsForm.notice_en}
                    onChange={(e) => setSettingsForm({ ...settingsForm, notice_en: e.target.value })}
                  />
                </label>
              </div>

              <div className="swift-list-group" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                  {lang === "zh" ? "私人联系方式（QQ 第一位，微信第二位）" : "Private Contact Details"}
                </h3>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>1. QQ 号</span>
                    <input
                      className="swift-input"
                      placeholder="请输入 QQ 号"
                      value={settingsForm.contact_qq}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contact_qq: e.target.value })}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>2. 微信号 / WeChat</span>
                    <input
                      className="swift-input"
                      placeholder="请输入微信号"
                      value={settingsForm.contact_wechat}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contact_wechat: e.target.value })}
                    />
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>联系备注（中文）</span>
                    <input
                      className="swift-input"
                      value={settingsForm.contact_note_zh}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contact_note_zh: e.target.value })}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <span style={{ color: "var(--label-secondary)" }}>Contact Note (EN)</span>
                    <input
                      className="swift-input"
                      value={settingsForm.contact_note_en}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contact_note_en: e.target.value })}
                    />
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                  {/* 1. QQ QR Code */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: 12,
                      borderRadius: 14,
                      background: "var(--fill-tertiary)",
                    }}
                  >
                    {settingsForm.contact_qq_qr_url ? (
                      <img
                        src={resolveAdminImageUrl(settingsForm.contact_qq_qr_url)}
                        alt="QQ QR"
                        style={{
                          width: 68,
                          height: 68,
                          objectFit: "contain",
                          borderRadius: 10,
                          border: "1px solid var(--separator)",
                          background: "#ffffff",
                          padding: 4,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 68,
                          height: 68,
                          borderRadius: 10,
                          border: "1px dashed var(--separator)",
                          display: "grid",
                          placeItems: "center",
                          fontSize: 11,
                          color: "var(--label-tertiary)",
                          flexShrink: 0,
                        }}
                      >
                        QQ 二维码
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: "var(--label-secondary)" }}>
                        {lang === "zh" ? "1. QQ 联系二维码" : "1. QQ QR Code"}
                      </span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          className="swift-input"
                          placeholder="上传或填写图片路径"
                          value={settingsForm.contact_qq_qr_url}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, contact_qq_qr_url: e.target.value })
                          }
                        />
                        <button
                          type="button"
                          className="swift-btn swift-btn-secondary"
                          onClick={() => qqQrInputRef.current?.click()}
                        >
                          <Upload size={14} />
                          <span>{lang === "zh" ? "上传" : "Upload"}</span>
                        </button>
                        <input
                          ref={qqQrInputRef}
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={(e) => void handleUploadQr("qq", e)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. WeChat QR Code */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: 12,
                      borderRadius: 14,
                      background: "var(--fill-tertiary)",
                    }}
                  >
                    {settingsForm.contact_qr_url ? (
                      <img
                        src={resolveAdminImageUrl(settingsForm.contact_qr_url)}
                        alt="WeChat QR"
                        style={{
                          width: 68,
                          height: 68,
                          objectFit: "contain",
                          borderRadius: 10,
                          border: "1px solid var(--separator)",
                          background: "#ffffff",
                          padding: 4,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 68,
                          height: 68,
                          borderRadius: 10,
                          border: "1px dashed var(--separator)",
                          display: "grid",
                          placeItems: "center",
                          fontSize: 11,
                          color: "var(--label-tertiary)",
                          flexShrink: 0,
                        }}
                      >
                        微信二维码
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: "var(--label-secondary)" }}>
                        {lang === "zh" ? "2. 微信联系二维码" : "2. WeChat QR Code"}
                      </span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          className="swift-input"
                          placeholder="上传或填写图片路径"
                          value={settingsForm.contact_qr_url}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, contact_qr_url: e.target.value })
                          }
                        />
                        <button
                          type="button"
                          className="swift-btn swift-btn-secondary"
                          onClick={() => qrInputRef.current?.click()}
                        >
                          <Upload size={14} />
                          <span>{lang === "zh" ? "上传" : "Upload"}</span>
                        </button>
                        <input
                          ref={qrInputRef}
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={(e) => void handleUploadQr("wechat", e)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )
        )}
      </main>

      {/* Product Editor Sheet */}
      {productDraft && (
        <div
          className="swift-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductDraft(null);
          }}
        >
          <form className="swift-sheet" onSubmit={handleSaveProduct}>
            <div className="swift-sheet-header">
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                {productDraft.id
                  ? lang === "zh"
                    ? "编辑商品（含名称与图标）"
                    : "Edit Product"
                  : lang === "zh"
                    ? "上架新商品"
                    : "New Product"}
              </div>
              <button
                type="button"
                className="swift-btn swift-btn-secondary swift-btn-icon"
                onClick={() => setProductDraft(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="swift-sheet-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>商品名称（中文）*</span>
                  <input
                    required
                    className="swift-input"
                    value={productDraft.name_zh}
                    onChange={(e) => setProductDraft({ ...productDraft, name_zh: e.target.value })}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>Product Name (EN)</span>
                  <input
                    className="swift-input"
                    value={productDraft.name_en}
                    onChange={(e) => setProductDraft({ ...productDraft, name_en: e.target.value })}
                  />
                </label>
              </div>

              <IconPicker
                lang={lang}
                label={lang === "zh" ? "商品专属图标（支持预设图标 / Emoji / 上传自定义图标）" : "Product Icon"}
                value={productDraft.icon}
                onChange={(val) => setProductDraft({ ...productDraft, icon: val })}
              />

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>所属品类 *</span>
                  <select
                    required
                    className="swift-select"
                    value={productDraft.category_id}
                    onChange={(e) => setProductDraft({ ...productDraft, category_id: e.target.value })}
                  >
                    {(data?.categories ?? []).map((cat) => {
                      const parent = cat.parent_id ? categoryMap.get(cat.parent_id) : null;
                      const label = parent ? `${parent.name_zh} / ${cat.name_zh}` : cat.name_zh;
                      return (
                        <option key={cat.id} value={cat.id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>展示价格 *</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    className="swift-input tabular-nums"
                    value={productDraft.price}
                    onChange={(e) => setProductDraft({ ...productDraft, price: e.target.value })}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>状态标签</span>
                  <select
                    className="swift-select"
                    value={productDraft.status}
                    onChange={(e) =>
                      setProductDraft({ ...productDraft, status: e.target.value as ProductStatus })
                    }
                  >
                    <option value="in_stock">{MESSAGES[lang].statuses.in_stock}</option>
                    <option value="hot">{MESSAGES[lang].statuses.hot}</option>
                    <option value="new">{MESSAGES[lang].statuses.new}</option>
                    <option value="preorder">{MESSAGES[lang].statuses.preorder}</option>
                    <option value="out_of_stock">{MESSAGES[lang].statuses.out_of_stock}</option>
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>排序权重</span>
                  <input
                    type="number"
                    className="swift-input"
                    value={productDraft.sort_order}
                    onChange={(e) => setProductDraft({ ...productDraft, sort_order: e.target.value })}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>一句话卖点（中文）</span>
                  <input
                    className="swift-input"
                    value={productDraft.subtitle_zh}
                    onChange={(e) => setProductDraft({ ...productDraft, subtitle_zh: e.target.value })}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>Subtitle (EN)</span>
                  <input
                    className="swift-input"
                    value={productDraft.subtitle_en}
                    onChange={(e) => setProductDraft({ ...productDraft, subtitle_en: e.target.value })}
                  />
                </label>
              </div>

              {/* Multi-image uploader */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: "var(--label-secondary)" }}>
                    {lang === "zh" ? "商品图片（主图 + 详情多图）" : "Product Images"}
                  </span>
                  <button
                    type="button"
                    className="swift-btn swift-btn-tinted"
                    style={{ height: 32, padding: "0 12px", fontSize: 12.5 }}
                    disabled={uploadingImages}
                    onClick={() => productImgInputRef.current?.click()}
                  >
                    <ImagePlus size={14} />
                    <span>
                      {uploadingImages
                        ? lang === "zh"
                          ? "上传中..."
                          : "Uploading..."
                        : lang === "zh"
                          ? "上传图片"
                          : "Upload Images"}
                    </span>
                  </button>
                  <input
                    ref={productImgInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={handleUploadProductImages}
                  />
                </div>

                {productDraft.images.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {productDraft.images.map((url) => {
                      const isCover = productDraft.cover_image === url;
                      return (
                        <div
                          key={url}
                          style={{
                            position: "relative",
                            width: 96,
                            height: 76,
                            borderRadius: 12,
                            overflow: "hidden",
                            border: isCover ? "2px solid var(--tint)" : "1px solid var(--separator)",
                          }}
                        >
                          <img src={resolveAdminImageUrl(url)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <button
                            type="button"
                            onClick={() => setProductDraft({ ...productDraft, cover_image: url })}
                            title={lang === "zh" ? "设为封面" : "Set Cover"}
                            style={{
                              position: "absolute",
                              bottom: 4,
                              left: 4,
                              border: "none",
                              borderRadius: 6,
                              padding: "2px 6px",
                              fontSize: 10,
                              fontWeight: 600,
                              background: isCover ? "var(--tint)" : "rgba(0,0,0,0.65)",
                              color: "#fff",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 2,
                            }}
                          >
                            <Star size={10} />
                            {isCover ? (lang === "zh" ? "封面" : "Cover") : lang === "zh" ? "设封面" : "Set"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextImgs = productDraft.images.filter((i) => i !== url);
                              setProductDraft({
                                ...productDraft,
                                images: nextImgs,
                                cover_image:
                                  productDraft.cover_image === url ? (nextImgs[0] ?? "") : productDraft.cover_image,
                              });
                            }}
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              width: 20,
                              height: 20,
                              border: "none",
                              borderRadius: 999,
                              background: "rgba(0,0,0,0.65)",
                              color: "#fff",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                            }}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>详细描述（中文）</span>
                  <textarea
                    rows={3}
                    className="swift-textarea"
                    value={productDraft.description_zh}
                    onChange={(e) => setProductDraft({ ...productDraft, description_zh: e.target.value })}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                  <span style={{ color: "var(--label-secondary)" }}>Description (EN)</span>
                  <textarea
                    rows={3}
                    className="swift-textarea"
                    value={productDraft.description_en}
                    onChange={(e) => setProductDraft({ ...productDraft, description_en: e.target.value })}
                  />
                </label>
              </div>

              {/* Specs Builder */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: "var(--label-secondary)" }}>
                    {lang === "zh" ? "规格参数表" : "Specifications"}
                  </span>
                  <button
                    type="button"
                    className="swift-btn swift-btn-secondary"
                    style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                    onClick={() =>
                      setProductDraft({
                        ...productDraft,
                        specs: [
                          ...productDraft.specs,
                          { key_zh: "", key_en: "", value_zh: "", value_en: "" },
                        ],
                      })
                    }
                  >
                    <Plus size={13} />
                    <span>{lang === "zh" ? "添加参数" : "Add Spec"}</span>
                  </button>
                </div>

                {productDraft.specs.map((spec, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr 1fr 1fr auto",
                      gap: 6,
                      alignItems: "center",
                    }}
                  >
                    <input
                      className="swift-input"
                      placeholder="参数名(中)"
                      value={spec.key_zh}
                      onChange={(e) => {
                        const next = [...productDraft.specs];
                        next[idx] = { ...spec, key_zh: e.target.value };
                        setProductDraft({ ...productDraft, specs: next });
                      }}
                    />
                    <input
                      className="swift-input"
                      placeholder="Key(EN)"
                      value={spec.key_en}
                      onChange={(e) => {
                        const next = [...productDraft.specs];
                        next[idx] = { ...spec, key_en: e.target.value };
                        setProductDraft({ ...productDraft, specs: next });
                      }}
                    />
                    <input
                      className="swift-input"
                      placeholder="参数值(中)"
                      value={spec.value_zh}
                      onChange={(e) => {
                        const next = [...productDraft.specs];
                        next[idx] = { ...spec, value_zh: e.target.value };
                        setProductDraft({ ...productDraft, specs: next });
                      }}
                    />
                    <input
                      className="swift-input"
                      placeholder="Value(EN)"
                      value={spec.value_en}
                      onChange={(e) => {
                        const next = [...productDraft.specs];
                        next[idx] = { ...spec, value_en: e.target.value };
                        setProductDraft({ ...productDraft, specs: next });
                      }}
                    />
                    <button
                      type="button"
                      className="swift-btn swift-btn-danger swift-btn-icon"
                      style={{ width: 32, height: 32 }}
                      onClick={() =>
                        setProductDraft({
                          ...productDraft,
                          specs: productDraft.specs.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={productDraft.is_published}
                  onChange={(e) => setProductDraft({ ...productDraft, is_published: e.target.checked })}
                />
                <span>{lang === "zh" ? "立即上架到前台展示" : "Publish to storefront"}</span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8 }}>
                <button
                  type="button"
                  className="swift-btn swift-btn-secondary"
                  onClick={() => setProductDraft(null)}
                >
                  {lang === "zh" ? "取消" : "Cancel"}
                </button>
                <button type="submit" className="swift-btn swift-btn-primary" disabled={savingProduct}>
                  <Save size={15} />
                  <span>{savingProduct ? (lang === "zh" ? "保存中..." : "Saving...") : (lang === "zh" ? "保存商品" : "Save Product")}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Category Editor Sheet */}
      {categoryDraft && (
        <div
          className="swift-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCategoryDraft(null);
          }}
        >
          <form className="swift-sheet swift-sheet-sm" onSubmit={handleSaveCategory}>
            <div className="swift-sheet-header">
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                {categoryDraft.id
                  ? lang === "zh"
                    ? "编辑品类"
                    : "Edit Category"
                  : lang === "zh"
                    ? "新建品类"
                    : "New Category"}
              </div>
              <button
                type="button"
                className="swift-btn swift-btn-secondary swift-btn-icon"
                onClick={() => setCategoryDraft(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="swift-sheet-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                <span style={{ color: "var(--label-secondary)" }}>上级分类（留空为一级大类）</span>
                <select
                  className="swift-select"
                  value={categoryDraft.parent_id}
                  onChange={(e) => setCategoryDraft({ ...categoryDraft, parent_id: e.target.value })}
                >
                  <option value="">{lang === "zh" ? "无（设为一级大类）" : "None (Level 1)"}</option>
                  {parentCategories
                    .filter((p) => p.id !== categoryDraft.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name_zh} ({p.name_en})
                      </option>
                    ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                <span style={{ color: "var(--label-secondary)" }}>品类中文名 *</span>
                <input
                  required
                  className="swift-input"
                  value={categoryDraft.name_zh}
                  onChange={(e) => setCategoryDraft({ ...categoryDraft, name_zh: e.target.value })}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                <span style={{ color: "var(--label-secondary)" }}>Category Name (EN)</span>
                <input
                  className="swift-input"
                  value={categoryDraft.name_en}
                  onChange={(e) => setCategoryDraft({ ...categoryDraft, name_en: e.target.value })}
                />
              </label>

              <IconPicker
                lang={lang}
                label={lang === "zh" ? "品类图标" : "Category Icon"}
                value={categoryDraft.icon}
                onChange={(val) => setCategoryDraft({ ...categoryDraft, icon: val })}
              />

              <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
                <span style={{ color: "var(--label-secondary)" }}>排序权重</span>
                <input
                  type="number"
                  className="swift-input"
                  value={categoryDraft.sort_order}
                  onChange={(e) => setCategoryDraft({ ...categoryDraft, sort_order: e.target.value })}
                />
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={categoryDraft.is_visible}
                  onChange={(e) => setCategoryDraft({ ...categoryDraft, is_visible: e.target.checked })}
                />
                <span>{lang === "zh" ? "在前台显示此品类" : "Visible on storefront"}</span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  className="swift-btn swift-btn-secondary"
                  onClick={() => setCategoryDraft(null)}
                >
                  {lang === "zh" ? "取消" : "Cancel"}
                </button>
                <button type="submit" className="swift-btn swift-btn-primary" disabled={savingCategory}>
                  <Save size={15} />
                  <span>{savingCategory ? (lang === "zh" ? "保存中..." : "Saving...") : (lang === "zh" ? "保存品类" : "Save")}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
