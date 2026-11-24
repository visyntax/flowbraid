import { createInstance } from "i18next";
import { type PropsWithChildren, useMemo } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import type { Locale } from "./locales";
import { resources } from "./resources";

export function LocaleProvider({ locale, children }: PropsWithChildren<{ locale: Locale }>) {
  const instance = useMemo(() => {
    const i18n = createInstance();
    void i18n.use(initReactI18next).init({
      lng: locale,
      fallbackLng: "en",
      resources,
      initAsync: false,
      interpolation: { escapeValue: false },
    });
    return i18n;
  }, [locale]);

  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}
