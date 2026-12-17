import { useEffect, useState } from "react";
import type { Lang } from "./shared/types";
import { AdminPage } from "./components/AdminPage";
import { getClientSiteUrl } from "./lib/githubStore";

export function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = window.localStorage.getItem("qsystore_admin_lang");
    return saved === "en" ? "en" : "zh";
  });

  useEffect(() => {
    window.localStorage.setItem("qsystore_admin_lang", lang);
  }, [lang]);

  return (
    <AdminPage
      lang={lang}
      onChangeLang={setLang}
      onBackStorefront={() => {
        window.open(getClientSiteUrl(), "_blank", "noopener,noreferrer");
      }}
      onCatalogUpdated={() => undefined}
    />
  );
}

export default App;
