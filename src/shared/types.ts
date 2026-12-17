export type Lang = "zh" | "en";

export type ProductStatus = "in_stock" | "hot" | "new" | "out_of_stock" | "preorder";

export type SortOption = "default" | "price_asc" | "price_desc" | "newest";

export interface ProductSpec {
  key_zh: string;
  key_en: string;
  value_zh: string;
  value_en: string;
}

export interface SiteSettings {
  id: number;
  site_name_zh: string;
  site_name_en: string;
  site_icon: string;
  site_icon_url: string;
  tagline_zh: string;
  tagline_en: string;
  notice_zh: string;
  notice_en: string;
  currency_symbol: string;
  contact_qq: string;
  contact_wechat: string;
  contact_note_zh: string;
  contact_note_en: string;
  contact_qq_qr_url: string;
  contact_qr_url: string;
  updated_at: string;
}

export interface Category {
  id: string;
  parent_id: string | null;
  name_zh: string;
  name_en: string;
  slug: string;
  icon: string;
  sort_order: number;
  is_visible: number;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  name_zh: string;
  name_en: string;
  subtitle_zh: string;
  subtitle_en: string;
  icon: string;
  price: number;
  status: ProductStatus;
  cover_image: string;
  images: string[];
  description_zh: string;
  description_en: string;
  specs: ProductSpec[];
  is_published: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CatalogPayload {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
}
