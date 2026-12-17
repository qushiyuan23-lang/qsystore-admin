import type { CatalogPayload, Category, Product, SiteSettings } from "../shared/types";
import {
  clearActiveConfig,
  getActiveConfig,
  mergeSettings,
  normalizeCategoryPayload,
  normalizeProductPayload,
  readCatalog,
  saveActiveConfig,
  uploadImageAsset,
  verifyGitHubRepoAccess,
  writeCatalog,
} from "./githubStore";

export async function fetchAdminSession(): Promise<{ authenticated: boolean }> {
  return { authenticated: Boolean(getActiveConfig()) };
}

export async function loginWithGitHub(params: {
  repo: string;
  branch: string;
  token: string;
  remember: boolean;
}): Promise<{ authenticated: boolean }> {
  const verified = await verifyGitHubRepoAccess(params.repo, params.branch, params.token);
  saveActiveConfig(
    {
      mode: "github",
      owner: verified.owner,
      repo: verified.repo,
      branch: verified.branch,
      token: params.token.trim(),
    },
    params.remember,
  );
  // Pre-verify catalog read
  await readCatalog();
  return { authenticated: true };
}

export async function loginDemoMode(): Promise<{ authenticated: boolean }> {
  saveActiveConfig(
    {
      mode: "demo",
      owner: "local",
      repo: "qsystore",
      branch: "main",
      token: "demo",
    },
    true,
  );
  await readCatalog();
  return { authenticated: true };
}

export async function logoutAdmin(): Promise<{ authenticated: boolean }> {
  clearActiveConfig();
  return { authenticated: false };
}

export async function fetchAdminBootstrap(): Promise<CatalogPayload> {
  return readCatalog();
}

export async function updateAdminSettings(
  payload: Partial<SiteSettings>,
): Promise<{ settings: SiteSettings }> {
  const catalog = await readCatalog();
  const nextSettings = mergeSettings(catalog.settings, payload);
  await writeCatalog(
    { ...catalog, settings: nextSettings },
    "chore(qsystore-admin): update site settings & contact info",
  );
  return { settings: nextSettings };
}

export async function createAdminCategory(
  payload: Partial<Category>,
): Promise<{ category: Category }> {
  const catalog = await readCatalog();
  const created = normalizeCategoryPayload(payload);
  if (!created.name_zh) throw new Error("Category name_zh is required");
  const nextCategories = [...catalog.categories, created].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  await writeCatalog(
    { ...catalog, categories: nextCategories },
    `chore(qsystore-admin): create category ${created.name_zh}`,
  );
  return { category: created };
}

export async function updateAdminCategory(
  id: string,
  payload: Partial<Category>,
): Promise<{ category: Category }> {
  const catalog = await readCatalog();
  const existing = catalog.categories.find((c) => c.id === id);
  if (!existing) throw new Error("Category not found");
  const updated = normalizeCategoryPayload(payload, existing);
  if (updated.parent_id === id) throw new Error("Category cannot be its own parent");
  const nextCategories = catalog.categories
    .map((c) => (c.id === id ? updated : c))
    .sort((a, b) => a.sort_order - b.sort_order);
  await writeCatalog(
    { ...catalog, categories: nextCategories },
    `chore(qsystore-admin): update category ${updated.name_zh}`,
  );
  return { category: updated };
}

export async function deleteAdminCategory(
  id: string,
  cascadeProducts = false,
): Promise<{ deleted: boolean }> {
  const catalog = await readCatalog();
  const childIds = new Set(catalog.categories.filter((c) => c.parent_id === id).map((c) => c.id));
  const hasProducts = catalog.products.some(
    (p) => p.category_id === id || childIds.has(p.category_id),
  );
  if (hasProducts && !cascadeProducts) {
    throw new Error("该品类下仍有商品，无法直接删除。");
  }
  const nextCategories = catalog.categories.filter((c) => c.id !== id && c.parent_id !== id);
  const nextProducts = cascadeProducts
    ? catalog.products.filter((p) => p.category_id !== id && !childIds.has(p.category_id))
    : catalog.products;
  await writeCatalog(
    { ...catalog, categories: nextCategories, products: nextProducts },
    `chore(qsystore-admin): delete category ${id}`,
  );
  return { deleted: true };
}

export async function createAdminProduct(
  payload: Partial<Product>,
): Promise<{ product: Product }> {
  const catalog = await readCatalog();
  const created = normalizeProductPayload(payload);
  if (!created.name_zh || !created.category_id) {
    throw new Error("Product name_zh and category_id are required");
  }
  const nextProducts = [created, ...catalog.products].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  await writeCatalog(
    { ...catalog, products: nextProducts },
    `chore(qsystore-admin): create product ${created.name_zh}`,
  );
  return { product: created };
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<Product>,
): Promise<{ product: Product }> {
  const catalog = await readCatalog();
  const existing = catalog.products.find((p) => p.id === id);
  if (!existing) throw new Error("Product not found");
  const updated = normalizeProductPayload(payload, existing);
  const nextProducts = catalog.products
    .map((p) => (p.id === id ? updated : p))
    .sort((a, b) => a.sort_order - b.sort_order);
  await writeCatalog(
    { ...catalog, products: nextProducts },
    `chore(qsystore-admin): update product ${updated.name_zh}`,
  );
  return { product: updated };
}

export async function deleteAdminProduct(id: string): Promise<{ deleted: boolean }> {
  const catalog = await readCatalog();
  const nextProducts = catalog.products.filter((p) => p.id !== id);
  await writeCatalog(
    { ...catalog, products: nextProducts },
    `chore(qsystore-admin): delete product ${id}`,
  );
  return { deleted: true };
}

export async function uploadAdminImage(file: File): Promise<{ key: string; url: string }> {
  return uploadImageAsset(file);
}
