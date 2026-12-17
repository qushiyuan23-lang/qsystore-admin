import type { Lang, ProductStatus, SortOption } from "../shared/types";

export const MESSAGES = {
  zh: {
    allCategories: "全部商品",
    searchPlaceholder: "搜索商品名称、关键词或规格...",
    minPrice: "最低价",
    maxPrice: "最高价",
    sortDefault: "默认排序",
    sortPriceAsc: "价格从低到高",
    sortPriceDesc: "价格从高到低",
    sortNewest: "最新上架",
    resetFilters: "重置筛选",
    itemsFound: (count: number) => `共 ${count} 件展示商品`,
    emptyTitle: "暂无匹配的商品",
    emptyDesc: "尝试切换品类、清空搜索关键词或放宽价格区间。",
    noPurchaseBadge: "仅展示 · 不提供在线购买",
    contactToBuy: "联系私人购买",
    viewContact: "查看私人联系方式",
    productSpecs: "规格参数",
    productDescription: "商品详情",
    noSpecs: "暂无补充规格参数",
    referencePrice: "展示参考价",
    contactSheetTitle: "私人联系方式",
    contactSheetSubtitle: "本网站不提供在线下单与支付服务，请通过以下私人渠道联系咨询与购买：",
    wechatLabel: "微信号",
    phoneLabel: "联系电话",
    emailLabel: "联系邮箱",
    copy: "复制",
    copied: "已复制",
    scanQr: "微信扫码联系",
    themeAuto: "自动",
    themeLight: "浅色",
    themeDark: "深色",
    adminEntry: "商家管理",
    readOnlyFooter: "展示平台仅陈列商品与价格，访客无法修改任何页面内容。",
    statuses: {
      in_stock: "现货",
      hot: "热销",
      new: "新品",
      preorder: "预售",
      out_of_stock: "缺货",
    } as Record<ProductStatus, string>,
  },
  en: {
    allCategories: "All Items",
    searchPlaceholder: "Search product names, keywords, or specs...",
    minPrice: "Min",
    maxPrice: "Max",
    sortDefault: "Featured",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    sortNewest: "Newest",
    resetFilters: "Reset",
    itemsFound: (count: number) => `${count} ${count === 1 ? "item" : "items"} shown`,
    emptyTitle: "No matching products",
    emptyDesc: "Try switching categories, clearing your search, or adjusting the price range.",
    noPurchaseBadge: "Showcase Only · No Online Purchase",
    contactToBuy: "Private Contact to Buy",
    viewContact: "Private Contact",
    productSpecs: "Specifications",
    productDescription: "Overview",
    noSpecs: "No additional specifications listed",
    referencePrice: "Display Price",
    contactSheetTitle: "Private Contact",
    contactSheetSubtitle:
      "Online checkout and payment are NOT available on this site. Please reach out privately to purchase:",
    wechatLabel: "WeChat ID",
    phoneLabel: "Phone",
    emailLabel: "Email",
    copy: "Copy",
    copied: "Copied",
    scanQr: "Scan QR Code",
    themeAuto: "Auto",
    themeLight: "Light",
    themeDark: "Dark",
    adminEntry: "Admin",
    readOnlyFooter: "Read-only customer catalog. Visitors cannot edit products or store branding.",
    statuses: {
      in_stock: "In Stock",
      hot: "Hot",
      new: "New",
      preorder: "Pre-order",
      out_of_stock: "Out of Stock",
    } as Record<ProductStatus, string>,
  },
};

export function getSortLabel(lang: Lang, sort: SortOption): string {
  const m = MESSAGES[lang];
  switch (sort) {
    case "price_asc":
      return m.sortPriceAsc;
    case "price_desc":
      return m.sortPriceDesc;
    case "newest":
      return m.sortNewest;
    default:
      return m.sortDefault;
  }
}
