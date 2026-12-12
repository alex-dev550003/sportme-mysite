"use client";

import { ReactNode } from "react";
import { I18nProvider } from "./app/i18n";
import { CookieConsent } from "./components/CookieConsent";
import type { LanguageKey } from "./app/languages";

export function Providers({ children, initialLanguage, visitorCountry }: { children: ReactNode; initialLanguage: LanguageKey; visitorCountry: string | null }) {
  return (
    <I18nProvider initialLanguage={initialLanguage} visitorCountry={visitorCountry}>
      {children}
      <CookieConsent />
    </I18nProvider>
  );
}

