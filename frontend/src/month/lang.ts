import i18next from "i18next";
import uz from "../locales/uz-Latn.json";
import ru from "../locales/ru.json";
import en from "../locales/en.json";
import type { Field, Task } from "./plan";
export const langs = ["uz-Latn", "ru", "en"];
const old =
  localStorage.getItem("suvpilot-language") ||
  localStorage.getItem("i18nextLng") ||
  "";
export const initialLang =
  langs.find((l) => old.toLowerCase().startsWith(l.slice(0, 2))) || langs[0];
const i18n = i18next.createInstance();
void i18n.init({
  lng: initialLang,
  initImmediate: false,
  fallbackLng: false,
  keySeparator: false,
  resources: {
    "uz-Latn": { translation: uz },
    ru: { translation: ru },
    en: { translation: en },
  },
});
export const t = (key: string) => i18n.t(key) as string;
export function setLocale(lang: string) {
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  localStorage.setItem("suvpilot-language", lang);
}
export const fmt = (n: number) =>
  n.toLocaleString(i18n.language, { maximumFractionDigits: 4 });
export const vol = (n: number) => fmt(n) + " " + t("m3");
export const label = (f: Field) => f.name || t(f.demo || "farm");
export const product = (e: Task) =>
  e.product && e.product !== "other" ? t(e.product) : e.name;
export const dateText = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" },
) =>
  new Intl.DateTimeFormat(i18n.language, {
    ...options,
    timeZone: "Asia/Tashkent",
  }).format(new Date(date + "T07:00:00Z"));
export const week = () =>
  Array.from({ length: 7 }, (_, i) =>
    dateText("2026-06-0" + (i + 1), { weekday: "short" }),
  );
export function number(data: FormData, key: string) {
  return Number(
    String(data.get(key) ?? "")
      .replace(/\s/g, "")
      .replace(",", "."),
  );
}
