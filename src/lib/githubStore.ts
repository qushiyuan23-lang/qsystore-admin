import type { CatalogPayload, Category, Product, ProductSpec, ProductStatus, SiteSettings } from "../shared/types";

export interface GitHubConfig {
  mode: "github" | "demo";
  owner: string;
  repo: string;
  branch: string;
  token: string;
}

const CONFIG_STORAGE_KEY = "qsystore_admin_gh_config_v1";
const DEMO_CATALOG_KEY = "qsystore_admin_demo_catalog_v1";
const CATALOG_PATH = "public/data/catalog.json";

let memoryConfig: GitHubConfig | null = null;
let cachedCatalogSha: string | null = null;

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeBase64Bytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function getActiveConfig(): GitHubConfig | null {
  if (memoryConfig) return memoryConfig;
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GitHubConfig;
    if (parsed && (parsed.mode === "demo" || (parsed.owner && parsed.repo && parsed.token))) {
      memoryConfig = parsed;
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveActiveConfig(config: GitHubConfig, persistToDevice: boolean): void {
  memoryConfig = config;
  cachedCatalogSha = null;
  try {
    if (persistToDevice) {
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } else {
      window.localStorage.removeItem(CONFIG_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearActiveConfig(): void {
  memoryConfig = null;
  cachedCatalogSha = null;
  try {
    window.localStorage.removeItem(CONFIG_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function resolveAdminImageUrl(url: string | undefined | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, "");
  const cfg = getActiveConfig();
  if (cfg && cfg.mode === "github" && clean.startsWith("uploads/")) {
    return `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/public/${clean}`;
  }
  const base = import.meta.env.BASE_URL || "/";
  return base.endsWith("/") ? `${base}${clean}` : `${base}/${clean}`;
}

export function getClientSiteUrl(): string {
  const cfg = getActiveConfig();
  if (cfg && cfg.mode === "github") {
    if (cfg.repo.toLowerCase() === `${cfg.owner.toLowerCase()}.github.io`) {
      return `https://${cfg.owner}.github.io/`;
    }
    return `https://${cfg.owner}.github.io/${cfg.repo}/`;
  }
  return import.meta.env.VITE_CLIENT_URL || "http://localhost:5173/";
}

async function githubFetch<T>(
  cfg: GitHubConfig,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${cfg.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data.message === "string" ? data.message : `GitHub API error (${res.status})`;
    throw new Error(`${msg} [${res.status}]`);
  }
  return data as T;
}

async function loadSeedFallback(): Promise<CatalogPayload> {
  const url = `${import.meta.env.BASE_URL || "/"}data/catalog.json`;
  const res = await fetch(url);
  if (res.ok) {
    return (await res.json()) as CatalogPayload;
  }
  const now = new Date().toISOString();
  return {
    settings: {
      id: 1,
      site_name_zh: "qsystore · xiaoqu的ai小铺",
      site_name_en: "qsystore · xiaoqu's AI Shop",
      site_icon: "sparkles",
      site_icon_url: "",
      tagline_zh: "全品类商品与实时价格陈列目录",
      tagline_en: "Curated multi-category catalog & live pricing",
      notice_zh:
        "重要提示：本网站仅提供商品与价格展示，不提供任何在线购买或支付服务；如需购买，请通过页面私人联系方式联系下单。",
      notice_en:
        "Important Notice: Showcase & pricing only. Online purchasing and payment are NOT available. Please contact us privately to purchase.",
      currency_symbol: "¥",
      contact_qq: "",
      contact_wechat: "qsystore_service",
      contact_note_zh: "工作时间 09:30 - 22:00，添加 QQ 或微信时请备注商品名称。",
      contact_note_en: "Available 09:30 - 22:00 (UTC+8). Mention the product name when messaging.",
      contact_qq_qr_url: "",
      contact_qr_url: "demo/contact-qr.svg",
      updated_at: now,
    },
    categories: [],
    products: [],
  };
}

export async function verifyGitHubRepoAccess(
  repoFullName: string,
  branch: string,
  token: string,
): Promise<{ owner: string; repo: string; branch: string }> {
  const parts = repoFullName.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error("请输入正确的仓库格式，例如：xiaoqu/qsystore");
  }
  const [owner, repo] = parts;
  const cleanBranch = branch.trim() || "main";
  const cfg: GitHubConfig = {
    mode: "github",
    owner,
    repo,
    branch: cleanBranch,
    token: token.trim(),
  };

  const repoInfo = await githubFetch<{ permissions?: { push?: boolean }; default_branch?: string }>(
    cfg,
    `/repos/${owner}/${repo}`,
  );
  if (repoInfo.permissions && repoInfo.permissions.push === false) {
    throw new Error("该 Token 没有此仓库的写入（Contents: Read & Write）权限");
  }
  return { owner, repo, branch: cleanBranch };
}

function normalizeLoadedCatalog(raw: CatalogPayload): CatalogPayload {
  return {
    ...raw,
    settings: {
      ...raw.settings,
      contact_qq: raw.settings.contact_qq ?? "",
      contact_wechat: raw.settings.contact_wechat ?? "",
      contact_qq_qr_url: raw.settings.contact_qq_qr_url ?? "",
      contact_qr_url: raw.settings.contact_qr_url ?? "",
    },
  };
}

export async function readCatalog(): Promise<CatalogPayload> {
  const cfg = getActiveConfig();
  if (!cfg) throw new Error("Not authenticated");

  if (cfg.mode === "demo") {
    try {
      const raw = window.localStorage.getItem(DEMO_CATALOG_KEY);
      if (raw) return normalizeLoadedCatalog(JSON.parse(raw) as CatalogPayload);
    } catch {
      // ignore
    }
    const seed = normalizeLoadedCatalog(await loadSeedFallback());
    window.localStorage.setItem(DEMO_CATALOG_KEY, JSON.stringify(seed));
    return seed;
  }

  try {
    const fileRes = await githubFetch<{ content: string; sha: string }>(
      cfg,
      `/repos/${cfg.owner}/${cfg.repo}/contents/${CATALOG_PATH}?ref=${encodeURIComponent(cfg.branch)}`,
    );
    cachedCatalogSha = fileRes.sha;
    return normalizeLoadedCatalog(JSON.parse(decodeBase64Utf8(fileRes.content)) as CatalogPayload);
  } catch (err) {
    if (err instanceof Error && err.message.includes("404")) {
      cachedCatalogSha = null;
      return normalizeLoadedCatalog(await loadSeedFallback());
    }
    throw err;
  }
}

export async function writeCatalog(
  nextCatalog: CatalogPayload,
  commitMessage: string,
): Promise<CatalogPayload> {
  const cfg = getActiveConfig();
  if (!cfg) throw new Error("Not authenticated");

  if (cfg.mode === "demo") {
    window.localStorage.setItem(DEMO_CATALOG_KEY, JSON.stringify(nextCatalog));
    return nextCatalog;
  }

  const fetchLatestSha = async (): Promise<string | null> => {
    try {
      const existing = await githubFetch<{ sha: string }>(
        cfg,
        `/repos/${cfg.owner}/${cfg.repo}/contents/${CATALOG_PATH}?ref=${encodeURIComponent(cfg.branch)}`,
      );
      return existing.sha;
    } catch {
      return null;
    }
  };

  if (!cachedCatalogSha) {
    cachedCatalogSha = await fetchLatestSha();
  }

  const content = encodeBase64Utf8(JSON.stringify(nextCatalog, null, 2) + "\n");
  const doPut = (sha: string | null) =>
    githubFetch<{ content: { sha: string } }>(
      cfg,
      `/repos/${cfg.owner}/${cfg.repo}/contents/${CATALOG_PATH}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: commitMessage,
          content,
          branch: cfg.branch,
          ...(sha ? { sha } : {}),
        }),
      },
    );

  try {
    const putRes = await doPut(cachedCatalogSha);
    cachedCatalogSha = putRes.content.sha;
  } catch (err) {
    if (err instanceof Error && err.message.includes("[409]")) {
      const freshSha = await fetchLatestSha();
      const retryRes = await doPut(freshSha);
      cachedCatalogSha = retryRes.content.sha;
    } else {
      throw err;
    }
  }
  return nextCatalog;
}

export async function uploadImageAsset(file: File): Promise<{ key: string; url: string }> {
  const cfg = getActiveConfig();
  if (!cfg) throw new Error("Not authenticated");

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("图片大小不能超过 5MB");
  }

  const extMap: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
  };
  const ext = extMap[file.type];
  if (!ext) {
    throw new Error("仅支持 PNG、JPG、WebP、GIF 或 SVG 图片格式");
  }

  if (cfg.mode === "demo") {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
    return { key: `demo-upload-${Date.now()}.${ext}`, url: dataUrl };
  }

  const datePrefix = new Date().toISOString().slice(0, 7);
  const relPath = `uploads/${datePrefix}/${crypto.randomUUID()}.${ext}`;
  const repoPath = `public/${relPath}`;
  const buffer = await file.arrayBuffer();

  await githubFetch(cfg, `/repos/${cfg.owner}/${cfg.repo}/contents/${repoPath}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `chore(qsystore-admin): upload ${relPath}`,
      content: encodeBase64Bytes(buffer),
      branch: cfg.branch,
    }),
  });

  return { key: relPath, url: relPath };
}

export function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `item-${crypto.randomUUID().slice(0, 8)}`;
}

export function normalizeProductPayload(
  payload: Partial<Product>,
  existing?: Product,
): Product {
  const now = new Date().toISOString();
  const validStatuses: ReadonlySet<string> = new Set([
    "in_stock",
    "hot",
    "new",
    "out_of_stock",
    "preorder",
  ]);
  const rawStatus = String(payload.status ?? existing?.status ?? "in_stock");
  const status: ProductStatus = validStatuses.has(rawStatus)
    ? (rawStatus as ProductStatus)
    : "in_stock";

  const images = Array.isArray(payload.images)
    ? payload.images.map(String).filter(Boolean)
    : existing?.images ?? [];
  const cover =
    payload.cover_image !== undefined
      ? String(payload.cover_image).trim() || (images[0] ?? "")
      : existing?.cover_image || (images[0] ?? "");

  return {
    id: existing?.id ?? `prod-${crypto.randomUUID().slice(0, 10)}`,
    category_id: String(payload.category_id ?? existing?.category_id ?? "").trim(),
    name_zh: String(payload.name_zh ?? existing?.name_zh ?? "").trim(),
    name_en:
      String(payload.name_en ?? existing?.name_en ?? "").trim() ||
      String(payload.name_zh ?? existing?.name_zh ?? "").trim(),
    subtitle_zh: String(payload.subtitle_zh ?? existing?.subtitle_zh ?? "").trim(),
    subtitle_en: String(payload.subtitle_en ?? existing?.subtitle_en ?? "").trim(),
    icon: String(payload.icon ?? existing?.icon ?? "package").trim() || "package",
    price:
      payload.price !== undefined
        ? Math.max(0, Number(payload.price) || 0)
        : existing?.price ?? 0,
    status,
    cover_image: cover,
    images: images.length > 0 ? images : cover ? [cover] : [],
    description_zh: String(payload.description_zh ?? existing?.description_zh ?? "").trim(),
    description_en: String(payload.description_en ?? existing?.description_en ?? "").trim(),
    specs: Array.isArray(payload.specs) ? (payload.specs as ProductSpec[]) : existing?.specs ?? [],
    is_published:
      payload.is_published !== undefined
        ? payload.is_published
          ? 1
          : 0
        : existing?.is_published ?? 1,
    sort_order:
      payload.sort_order !== undefined
        ? Number(payload.sort_order) || 0
        : existing?.sort_order ?? 0,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
}

export function normalizeCategoryPayload(
  payload: Partial<Category>,
  existing?: Category,
): Category {
  const now = new Date().toISOString();
  const nameZh = String(payload.name_zh ?? existing?.name_zh ?? "").trim();
  const nameEn = String(payload.name_en ?? existing?.name_en ?? "").trim() || nameZh;
  return {
    id: existing?.id ?? `cat-${crypto.randomUUID().slice(0, 10)}`,
    parent_id:
      payload.parent_id !== undefined
        ? payload.parent_id
          ? String(payload.parent_id).trim()
          : null
        : existing?.parent_id ?? null,
    name_zh: nameZh,
    name_en: nameEn,
    slug: existing?.slug ?? slugify(nameEn),
    icon: String(payload.icon ?? existing?.icon ?? "tag").trim() || "tag",
    sort_order:
      payload.sort_order !== undefined
        ? Number(payload.sort_order) || 0
        : existing?.sort_order ?? 0,
    is_visible:
      payload.is_visible !== undefined
        ? payload.is_visible
          ? 1
          : 0
        : existing?.is_visible ?? 1,
    created_at: existing?.created_at ?? now,
  };
}

export function mergeSettings(
  current: SiteSettings,
  patch: Partial<SiteSettings>,
): SiteSettings {
  return {
    id: current.id,
    site_name_zh: String(patch.site_name_zh ?? current.site_name_zh).trim() || current.site_name_zh,
    site_name_en: String(patch.site_name_en ?? current.site_name_en).trim() || current.site_name_en,
    site_icon: String(patch.site_icon ?? current.site_icon).trim() || "sparkles",
    site_icon_url: String(patch.site_icon_url ?? current.site_icon_url).trim(),
    tagline_zh: String(patch.tagline_zh ?? current.tagline_zh).trim(),
    tagline_en: String(patch.tagline_en ?? current.tagline_en).trim(),
    notice_zh: String(patch.notice_zh ?? current.notice_zh).trim() || current.notice_zh,
    notice_en: String(patch.notice_en ?? current.notice_en).trim() || current.notice_en,
    currency_symbol:
      String(patch.currency_symbol ?? current.currency_symbol).trim() || current.currency_symbol,
    contact_qq: String(patch.contact_qq ?? current.contact_qq ?? "").trim(),
    contact_wechat: String(patch.contact_wechat ?? current.contact_wechat ?? "").trim(),
    contact_note_zh: String(patch.contact_note_zh ?? current.contact_note_zh).trim(),
    contact_note_en: String(patch.contact_note_en ?? current.contact_note_en).trim(),
    contact_qq_qr_url: String(patch.contact_qq_qr_url ?? current.contact_qq_qr_url ?? "").trim(),
    contact_qr_url: String(patch.contact_qr_url ?? current.contact_qr_url ?? "").trim(),
    updated_at: new Date().toISOString(),
  };
}
