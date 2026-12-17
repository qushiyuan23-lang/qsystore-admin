import React from "react";
import { resolveAdminImageUrl } from "./githubStore";
import {
  Camera,
  Car,
  Coffee,
  Cpu,
  Gamepad2,
  Gem,
  Gift,
  Headphones,
  Heart,
  Home,
  Lamp,
  Laptop,
  Monitor,
  Package,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Speaker,
  Star,
  Store,
  Tablet,
  Tag,
  Watch,
  Zap,
} from "lucide-react";

export interface IconPreset {
  key: string;
  labelZh: string;
  labelEn: string;
  component: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}

export const ICON_PRESETS: IconPreset[] = [
  { key: "sparkles", labelZh: "星光", labelEn: "Sparkles", component: Sparkles },
  { key: "store", labelZh: "商店", labelEn: "Store", component: Store },
  { key: "package", labelZh: "商品盒", labelEn: "Package", component: Package },
  { key: "shopping-bag", labelZh: "购物袋", labelEn: "Bag", component: ShoppingBag },
  { key: "tag", labelZh: "标签", labelEn: "Tag", component: Tag },
  { key: "laptop", labelZh: "笔记本", labelEn: "Laptop", component: Laptop },
  { key: "smartphone", labelZh: "手机", labelEn: "Phone", component: Smartphone },
  { key: "tablet", labelZh: "平板", labelEn: "Tablet", component: Tablet },
  { key: "monitor", labelZh: "显示器", labelEn: "Monitor", component: Monitor },
  { key: "cpu", labelZh: "芯片", labelEn: "Chip", component: Cpu },
  { key: "headphones", labelZh: "耳机", labelEn: "Headphones", component: Headphones },
  { key: "speaker", labelZh: "音箱", labelEn: "Speaker", component: Speaker },
  { key: "watch", labelZh: "手表", labelEn: "Watch", component: Watch },
  { key: "camera", labelZh: "相机", labelEn: "Camera", component: Camera },
  { key: "gamepad", labelZh: "游戏", labelEn: "Gaming", component: Gamepad2 },
  { key: "lamp", labelZh: "家居灯", labelEn: "Lamp", component: Lamp },
  { key: "home", labelZh: "家居", labelEn: "Home", component: Home },
  { key: "zap", labelZh: "快充", labelEn: "Power", component: Zap },
  { key: "gem", labelZh: "精品", labelEn: "Gem", component: Gem },
  { key: "shirt", labelZh: "服饰", labelEn: "Apparel", component: Shirt },
  { key: "coffee", labelZh: "饮品", labelEn: "Lifestyle", component: Coffee },
  { key: "gift", labelZh: "礼盒", labelEn: "Gift", component: Gift },
  { key: "car", labelZh: "出行", labelEn: "Auto", component: Car },
  { key: "star", labelZh: "精选", labelEn: "Star", component: Star },
  { key: "heart", labelZh: "心动", labelEn: "Heart", component: Heart },
  { key: "shield", labelZh: "严选", labelEn: "Shield", component: ShieldCheck },
];

const ICON_MAP = new Map(ICON_PRESETS.map((p) => [p.key, p.component]));

export function isImageIconValue(value: string): boolean {
  return (
    value.startsWith("/") ||
    value.startsWith("demo/") ||
    value.startsWith("uploads/") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:")
  );
}

export const EntityIcon: React.FC<{
  value?: string;
  size?: number;
  className?: string;
}> = ({ value = "package", size = 18, className }) => {
  const trimmed = (value || "package").trim();
  if (isImageIconValue(trimmed)) {
    return (
      <img
        src={resolveAdminImageUrl(trimmed)}
        alt=""
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(4, Math.round(size * 0.25)),
          objectFit: "cover",
          display: "inline-block",
          flexShrink: 0,
        }}
      />
    );
  }

  const PresetComponent = ICON_MAP.get(trimmed);
  if (PresetComponent) {
    return <PresetComponent size={size} strokeWidth={1.9} />;
  }

  // Fallback for custom emoji or short text icon entered by admin
  return (
    <span
      className={className}
      style={{
        fontSize: Math.max(13, Math.round(size * 0.9)),
        lineHeight: 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {trimmed.slice(0, 4)}
    </span>
  );
};
