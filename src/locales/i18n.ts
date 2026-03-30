import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

import ptBR from "./pt-BR.json";
import en from "./en.json";

const LANGUAGE_KEY = "fitflow_language";

const resources = {
  "pt-BR": { translation: ptBR },
  en: { translation: en },
};

function resolveLanguage(tag: string): string {
  if (resources[tag as keyof typeof resources]) return tag;
  if (tag.startsWith("pt")) return "pt-BR";
  return "en";
}

const deviceLanguage = resolveLanguage(getLocales()[0]?.languageTag ?? "pt-BR");

i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage,
  fallbackLng: "en",
  defaultNS: "translation",
  interpolation: {
    escapeValue: false,
  },
  compatibilityJSON: "v4",
});

// Restore user's saved language preference (overrides device language)
AsyncStorage.getItem(LANGUAGE_KEY).then((saved) => {
  if (saved && saved !== i18n.language) {
    i18n.changeLanguage(saved);
  }
});

export default i18n;
