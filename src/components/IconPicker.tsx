import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { Lang } from "../shared/types";
import { EntityIcon, ICON_PRESETS, isImageIconValue } from "../lib/icons";
import { uploadAdminImage } from "../lib/api";

interface IconPickerProps {
  value: string;
  onChange: (value: string) => void;
  lang: Lang;
  label: string;
}

export const IconPicker: React.FC<IconPickerProps> = ({ value, onChange, lang, label }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadAdminImage(file);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: "var(--label-secondary)" }}>{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              border: "1px solid var(--separator)",
              background: "var(--fill-tertiary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <EntityIcon value={value} size={18} />
          </div>
          <button
            type="button"
            className="swift-btn swift-btn-secondary"
            style={{ height: 30, padding: "0 10px", fontSize: 12.5 }}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={13} />
            <span>
              {uploading
                ? lang === "zh"
                  ? "上传中..."
                  : "Uploading..."
                : lang === "zh"
                  ? "上传自定义图标"
                  : "Upload Icon"}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            style={{ display: "none" }}
            onChange={handleUpload}
          />
        </div>
      </div>

      <input
        type="text"
        className="swift-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          lang === "zh"
            ? "输入图标代号、Emoji 或上传图标 URL"
            : "Enter preset key, Emoji, or uploaded icon URL"
        }
      />

      {error && <span style={{ fontSize: 12, color: "var(--danger)" }}>{error}</span>}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          padding: 8,
          borderRadius: 12,
          background: "var(--fill-tertiary)",
          maxHeight: 112,
          overflowY: "auto",
        }}
      >
        {ICON_PRESETS.map((preset) => {
          const active = !isImageIconValue(value) && value === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              title={lang === "zh" ? preset.labelZh : preset.labelEn}
              onClick={() => onChange(preset.key)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: active ? "1.5px solid var(--tint)" : "1px solid transparent",
                background: active ? "var(--tint-soft)" : "var(--bg-elevated)",
                color: active ? "var(--tint)" : "var(--label-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <preset.component size={16} strokeWidth={1.9} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
