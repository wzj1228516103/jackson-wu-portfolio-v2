import type { LocaleCode } from "../types";
import { FOLLOW_UP_QUESTIONS, V2_MESSAGES, type V2Messages } from "./v2Messages";

const SUPPORTED_LOCALES: readonly LocaleCode[] = ["zh-CN", "zh-TW", "en", "ja"];

type LegacyDict = Record<string, string>;

const legacyCache = new Map<LocaleCode, LegacyDict>();

async function loadLegacyDict(locale: LocaleCode): Promise<LegacyDict> {
  if (locale === "zh-CN") return {};
  const cached = legacyCache.get(locale);
  if (cached) return cached;
  try {
    let mod: { default: LegacyDict };
    if (locale === "en") {
      mod = (await import("./legacy/en.ts")) as { default: LegacyDict };
    } else if (locale === "zh-TW") {
      mod = (await import("./legacy/zh-TW.ts")) as { default: LegacyDict };
    } else {
      mod = (await import("./legacy/ja.ts")) as { default: LegacyDict };
    }
    legacyCache.set(locale, mod.default);
    return mod.default;
  } catch {
    return {};
  }
}

export class I18nService {
  private current: LocaleCode = "zh-CN";
  private legacy: LegacyDict = {};
  private listeners = new Set<() => void>();

  detectInitialLocale(): LocaleCode {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param && (SUPPORTED_LOCALES as readonly string[]).includes(param)) {
      return param as LocaleCode;
    }
    return "zh-CN";
  }

  get locale(): LocaleCode {
    return this.current;
  }

  async init(): Promise<void> {
    const initial = this.detectInitialLocale();
    await this.setLocale(initial, false);
  }

  async setLocale(next: LocaleCode, updateUrl = true): Promise<void> {
    this.current = next;
    this.legacy = await loadLegacyDict(next);
    document.documentElement.lang = next;
    document.title = this.t("JacksonWu · 后端开发与 AI 应用工程");
    const desc = document.querySelector('meta[name="description"]');
    if (desc) {
      desc.setAttribute(
        "content",
        this.t("JacksonWu的个人简历与项目集，涵盖后端开发、AI 应用工程和小程序开发工程技能套件。")
      );
    }
    if (updateUrl) {
      const url = new URL(window.location.href);
      if (next === "zh-CN") url.searchParams.delete("lang");
      else url.searchParams.set("lang", next);
      window.history.replaceState(window.history.state, "", url.toString());
    }
    for (const fn of this.listeners) fn();
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Translate a V2 structured key */
  msg<K extends keyof V2Messages>(key: K, values?: Record<string, string | number>): string {
    const raw = V2_MESSAGES[this.current][key] ?? V2_MESSAGES["zh-CN"][key];
    return interpolate(raw, values);
  }

  /** Translate an original Chinese content string using the V1 4-language dictionary */
  t(source: string, values?: Record<string, string | number>): string {
    const raw = Object.prototype.hasOwnProperty.call(this.legacy, source)
      ? this.legacy[source]
      : source;
    return interpolate(raw, values);
  }

  followUps(): readonly string[] {
    return FOLLOW_UP_QUESTIONS[this.current];
  }

  localHref(path: string): string {
    if (this.current === "zh-CN") return path;
    const [base, hash] = path.split("#");
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}lang=${this.current}${hash ? `#${hash}` : ""}`;
  }
}

function interpolate(text: string, values?: Record<string, string | number>): string {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
  );
}
