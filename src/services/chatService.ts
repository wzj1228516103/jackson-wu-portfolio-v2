import { Marked, type Token, type Tokens } from "marked";
import { SITE_CONFIG } from "../config/siteConfig";
import type { LocaleCode } from "../types";

export interface ChatTurnCallbacks {
  onStatus: (statusKey: string) => void;
  onDelta: (fullText: string) => void;
  onRateLimitUntil?: (timestampMs: number) => void;
}

export type ChatErrorKind = "recoverable" | "network" | "auth";
export type HealthProbeStatus = "ok" | "recoverable" | "unreachable" | "auth_error";

export interface ChatTurnResult {
  text: string;
  aborted?: boolean;
  errorKey?: string;
  errorKind?: ChatErrorKind;
}

interface TurnstileApi {
  render(selector: string, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    [key: string]: unknown;
  }
}

const TURNSTILE_SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const RETRYABLE_CHALLENGE_ERRORS = new Set(["110600", "200500"]);
const RATE_WINDOW_MS = 60_000;
const MIN_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 300_000;
const VERIFICATION_RETRY_DELAY_MS = 4_000;
const SESSION_BUSY_RETRY_DELAY_MS = 3_000;
const HEALTH_TIMEOUT_MS = 4_000;
const ACCESS_CONNECT_TIMEOUT_MS = 12_000;
const STREAM_CONNECT_TIMEOUT_MS = 15_000;

let scriptAttempt = 0;
let turnstileLoadPromise: Promise<TurnstileApi> | undefined;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window.turnstile?.render === "function") {
    return Promise.resolve(window.turnstile);
  }
  return new Promise((resolve, reject) => {
    const callbackName = `portfolioV2TurnstileReady${++scriptAttempt}`;
    const script = document.createElement("script");
    script.src = `${TURNSTILE_SCRIPT_URL}&onload=${callbackName}`;
    script.async = true;
    let settled = false;

    const finish = (api: TurnstileApi | null, err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete window[callbackName];
      script.onerror = null;
      if (api) resolve(api);
      else {
        script.remove();
        reject(err ?? new Error("Turnstile script load failed"));
      }
    };

    const timer = window.setTimeout(() => finish(null, new Error("Turnstile load timeout")), 20_000);
    window[callbackName] = () => {
      const api = window.turnstile;
      if (typeof api?.render === "function") finish(api);
      else finish(null, new Error("Turnstile API unavailable"));
    };
    script.onerror = () => finish(null, new Error("Turnstile script error"));
    document.head.append(script);
  });
}

async function waitForTurnstile(signal: AbortSignal): Promise<TurnstileApi> {
  signal.throwIfAborted();
  turnstileLoadPromise ??= loadTurnstileScript().catch((err) => {
    turnstileLoadPromise = undefined;
    throw err;
  });
  return new Promise<TurnstileApi>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    turnstileLoadPromise!.then(
      (api) => {
        signal.removeEventListener("abort", onAbort);
        resolve(api);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

async function getTurnstileToken(
  container: HTMLElement,
  siteKey: string,
  locale: LocaleCode,
  signal: AbortSignal
): Promise<string> {
  const turnstile = await waitForTurnstile(signal);
  signal.throwIfAborted();
  container.hidden = false;
  let widgetId: string | undefined;
  let deadline: number | undefined;

  try {
    return await new Promise<string>((resolve, reject) => {
      let retried = false;
      let interactive = false;

      const schedule = (delay: number, fn: () => void) => {
        if (deadline !== undefined) clearTimeout(deadline);
        deadline = window.setTimeout(fn, delay);
      };

      const retryBackground = () => {
        if (retried || interactive || !widgetId) {
          reject(new Error("Turnstile timed out"));
          return;
        }
        retried = true;
        schedule(30_000, retryBackground);
        try {
          turnstile.reset(widgetId);
        } catch (err) {
          reject(err);
        }
      };

      const onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      schedule(30_000, retryBackground);

      widgetId = turnstile.render(`#${container.id}`, {
        sitekey: siteKey,
        language: locale.toLowerCase(),
        action: "portfolio_chat",
        appearance: "execute",
        size: (container.parentElement?.clientWidth ?? 320) < 300 ? "compact" : "normal",
        theme: document.documentElement.dataset.scene === "core" ? "light" : "dark",
        retry: "never",
        "response-field": false,
        callback: (token: string) => {
          signal.removeEventListener("abort", onAbort);
          resolve(token);
        },
        "before-interactive-callback": () => {
          interactive = true;
          schedule(90_000, () => reject(new Error("Turnstile interactive timeout")));
        },
        "error-callback": (code: unknown) => {
          const codeStr = String(code);
          if (!retried && !interactive && RETRYABLE_CHALLENGE_ERRORS.has(codeStr)) {
            schedule(1500, retryBackground);
          } else {
            reject(new Error(`Turnstile error ${codeStr}`));
          }
          return true;
        },
        "expired-callback": () => reject(new Error("Turnstile expired")),
        "timeout-callback": () => reject(new Error("Turnstile timeout")),
        "unsupported-callback": () => reject(new Error("Turnstile unsupported")),
      });
    });
  } finally {
    if (deadline !== undefined) clearTimeout(deadline);
    container.hidden = true;
    if (widgetId) {
      try {
        window.turnstile?.remove(widgetId);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

export function retryDelayFromHeader(response: Response, fallbackMs: number): number {
  const raw = response.headers.get("Retry-After")?.trim();
  if (!raw) return fallbackMs;
  if (/^\d+$/.test(raw)) {
    const sec = Number(raw);
    if (Number.isFinite(sec) && sec > 0) {
      return Math.min(MAX_RETRY_DELAY_MS, Math.max(MIN_RETRY_DELAY_MS, sec * 1000));
    }
    return fallbackMs;
  }
  const targetTime = Date.parse(raw);
  if (Number.isFinite(targetTime)) {
    const delta = targetTime - Date.now();
    if (delta > 0) {
      return Math.min(MAX_RETRY_DELAY_MS, Math.max(MIN_RETRY_DELAY_MS, delta));
    }
  }
  return fallbackMs;
}

/**
 * 仅用于建连阶段的独立超时封装：响应头到达后立即清除计时器，
 * 绝不截断后续长时间的 SSE 流式读取。
 */
async function fetchWithConnectTimeout(
  url: string,
  init: Omit<RequestInit, "signal">,
  outerSignal: AbortSignal | undefined,
  timeoutMs: number
): Promise<Response> {
  const connectController = new AbortController();
  const onOuterAbort = () => connectController.abort(outerSignal?.reason);

  if (outerSignal?.aborted) {
    connectController.abort(outerSignal.reason);
  } else {
    outerSignal?.addEventListener("abort", onOuterAbort, { once: true });
  }

  const connectTimer = window.setTimeout(() => {
    connectController.abort(new Error(`Connect timeout after ${timeoutMs}ms`));
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: connectController.signal });
  } finally {
    clearTimeout(connectTimer);
    outerSignal?.removeEventListener("abort", onOuterAbort);
  }
}

async function readSseStream(
  response: Response,
  signal: AbortSignal,
  onEvent: (event: { type?: string; text?: string; code?: string; sessionId?: string }) => void
): Promise<{ text?: string; sessionId?: string }> {
  if (!response.body || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
    throw new Error("Expected text/event-stream");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  if (signal.aborted) {
    onAbort();
  } else {
    signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    while (true) {
      if (signal.aborted) return {};
      const { value, done } = await reader.read();
      if (signal.aborted) return {};
      buffer += decoder.decode(value, { stream: !done });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = frame
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        if (!data) continue;
        const parsed = JSON.parse(data) as { type?: string; text?: string; code?: string; sessionId?: string };
        if (parsed?.type === "done") return parsed;
        if (parsed?.type === "delta" || parsed?.type === "error") onEvent(parsed);
      }
      if (done || buffer.length > 64_000) throw new Error("Incomplete SSE stream");
    }
  } finally {
    signal.removeEventListener("abort", onAbort);
    await reader.cancel().catch(() => {});
  }
}

/**
 * 复用现网 https://api.jacksonwu.site/portfolio-agent/* 的流式问答客户端。
 * 严格容错：HTTP 429/404/503/409 或单次异常绝不隐藏入口；仅探活失败、连续断连或 401/403 由调用层优雅收起表单。
 */
export class PortfolioChatClient {
  private accessToken?: string;
  private accessExpiresAt = 0;
  private sessionId?: string;

  get isConfigured(): boolean {
    return Boolean(SITE_CONFIG.chatEndpoint);
  }

  resetSession(): void {
    this.sessionId = undefined;
  }

  async probeHealth(signal?: AbortSignal): Promise<HealthProbeStatus> {
    if (!SITE_CONFIG.healthEndpoint) return "unreachable";
    try {
      const response = await fetchWithConnectTimeout(
        SITE_CONFIG.healthEndpoint,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          cache: "no-store",
        },
        signal,
        HEALTH_TIMEOUT_MS
      );
      if (response.status === 401 || response.status === 403) {
        return "auth_error";
      }
      if (
        response.status === 429 ||
        response.status === 404 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504
      ) {
        return "recoverable";
      }
      if (!response.ok) {
        return "unreachable";
      }
      const data = (await response.json().catch(() => null)) as { status?: string } | null;
      return data?.status === "ok" ? "ok" : "recoverable";
    } catch {
      return "unreachable";
    }
  }

  async ask(
    question: string,
    locale: LocaleCode,
    challengeContainer: HTMLElement,
    signal: AbortSignal,
    callbacks: ChatTurnCallbacks
  ): Promise<ChatTurnResult> {
    let streamed = "";
    let errorKey = "assistant.unavailable";
    let errorKind: ChatErrorKind = "recoverable";

    try {
      const requireAccess = Boolean(SITE_CONFIG.turnstileSiteKey && SITE_CONFIG.accessEndpoint);
      if (requireAccess && Date.now() >= this.accessExpiresAt) {
        callbacks.onStatus("assistant.verifying");
        errorKey = "assistant.verificationFailed";
        errorKind = "recoverable";
        const challengeToken = await getTurnstileToken(
          challengeContainer,
          SITE_CONFIG.turnstileSiteKey,
          locale,
          signal
        );

        errorKey = "assistant.verificationUnavailable";
        errorKind = "network";
        const payload: Record<string, string> = { challengeToken };
        if (this.accessToken && this.sessionId) {
          payload.accessToken = this.accessToken;
          payload.sessionId = this.sessionId;
        }

        const accessRes = await fetchWithConnectTimeout(
          SITE_CONFIG.accessEndpoint,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
            credentials: "omit",
            redirect: "error",
            referrerPolicy: "no-referrer",
            cache: "no-store",
          },
          signal,
          ACCESS_CONNECT_TIMEOUT_MS
        );

        if (!accessRes.ok) {
          if (accessRes.status === 429) {
            errorKey = "assistant.verificationLimited";
            errorKind = "recoverable";
            callbacks.onRateLimitUntil?.(Date.now() + retryDelayFromHeader(accessRes, RATE_WINDOW_MS));
          } else if (accessRes.status === 401 || accessRes.status === 403) {
            this.accessExpiresAt = 0;
            errorKey = "assistant.verificationRejected";
            errorKind = "auth";
          } else if (accessRes.status === 400) {
            errorKey = "assistant.verificationRejected";
            errorKind = "recoverable";
          } else {
            errorKey = "assistant.verificationUnavailable";
            errorKind = "recoverable";
            if (accessRes.status >= 500) {
              callbacks.onRateLimitUntil?.(Date.now() + retryDelayFromHeader(accessRes, VERIFICATION_RETRY_DELAY_MS));
            }
          }
          throw new Error(`Access rejected: ${accessRes.status}`);
        }

        errorKind = "recoverable";
        const cred = (await accessRes.json()) as {
          accessToken?: string;
          expiresIn?: number;
          continued?: boolean;
        };
        if (typeof cred.accessToken !== "string" || !cred.accessToken || !Number.isSafeInteger(cred.expiresIn)) {
          throw new Error("Invalid visitor credential");
        }
        this.accessToken = cred.accessToken;
        this.accessExpiresAt = Date.now() + Math.max(0, (cred.expiresIn ?? 60) * 1000 - 5000);
        if (cred.continued !== true) this.sessionId = undefined;
      }

      errorKey = "assistant.unavailable";
      errorKind = "network";
      callbacks.onStatus("assistant.waiting");

      const response = await fetchWithConnectTimeout(
        SITE_CONFIG.chatEndpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({
            message: question,
            sessionId: this.sessionId,
            accessToken: this.accessToken,
          }),
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
        },
        signal,
        STREAM_CONNECT_TIMEOUT_MS
      );

      if (!response.ok) {
        if (response.status === 429) {
          errorKind = "recoverable";
          const body = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
          if (body?.error?.code === "daily_limit") {
            errorKey = "assistant.dailyLimit";
          } else {
            errorKey = "assistant.limited";
            callbacks.onRateLimitUntil?.(Date.now() + retryDelayFromHeader(response, RATE_WINDOW_MS));
          }
        } else if (response.status === 409) {
          errorKind = "recoverable";
          const body = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
          errorKey = body?.error?.code === "session_busy" ? "assistant.sessionBusy" : "assistant.unavailable";
          callbacks.onRateLimitUntil?.(Date.now() + retryDelayFromHeader(response, SESSION_BUSY_RETRY_DELAY_MS));
        } else if (response.status === 404) {
          errorKind = "recoverable";
          if (this.sessionId) {
            this.sessionId = undefined;
            errorKey = "assistant.sessionExpired";
          } else {
            errorKey = "assistant.unavailable";
          }
        } else if (response.status === 401 || response.status === 403) {
          this.accessExpiresAt = 0;
          errorKind = "auth";
          errorKey = "assistant.verificationRejected";
        } else {
          errorKind = "recoverable";
          errorKey = "assistant.unavailable";
        }
        throw new Error(`Chat HTTP ${response.status}`);
      }

      errorKind = "recoverable";
      const result = await readSseStream(response, signal, (ev) => {
        if (ev.type === "error") {
          if (ev.code === "daily_limit") errorKey = "assistant.dailyLimit";
          else if (ev.code === "session_busy") errorKey = "assistant.sessionBusy";
          else if (ev.code === "rate_limited" || ev.code === "busy") errorKey = "assistant.limited";
          throw new Error(ev.code ?? "Stream error");
        }
        if (!signal.aborted && typeof ev.text === "string") {
          streamed += ev.text;
          callbacks.onDelta(streamed);
        }
      });

      if (signal.aborted) return { text: streamed, aborted: true };
      const finalText = typeof result.text === "string" && result.text.trim() ? result.text : streamed;
      if (typeof result.sessionId === "string") this.sessionId = result.sessionId;
      if (!finalText.trim()) return { text: "", errorKey: "assistant.unavailable", errorKind: "recoverable" };
      return { text: finalText };
    } catch {
      if (signal.aborted) return { text: streamed, aborted: true };
      return { text: streamed, errorKey, errorKind };
    }
  }
}

// Safe DOM Markdown renderer (uses MIT-licensed marked lexer, zero raw innerHTML injection)
const mdLexer = new Marked({ gfm: true, breaks: true });

const DESTINATIONS: Record<string, { href: string; labelKey: "portfolio" | "resume" }> = {
  "published/index.html": { href: "/", labelKey: "portfolio" },
  "published/resume.html": { href: "/resume.html", labelKey: "resume" },
};

function sanitizeHref(href: string, locale: LocaleCode): string | null {
  if (Object.prototype.hasOwnProperty.call(DESTINATIONS, href)) {
    const dest = DESTINATIONS[href];
    return locale === "zh-CN" ? dest.href : `${dest.href}?lang=${locale}`;
  }
  try {
    const url = new URL(href, window.location.origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function appendTokens(parent: Node, tokens: Token[], locale: LocaleCode): void {
  for (const token of tokens) {
    switch (token.type) {
      case "paragraph": {
        const el = document.createElement("p");
        appendTokens(el, (token as Tokens.Paragraph).tokens ?? [], locale);
        parent.appendChild(el);
        break;
      }
      case "heading": {
        const t = token as Tokens.Heading;
        const el = document.createElement(`h${Math.min(6, Math.max(3, t.depth + 1))}`);
        appendTokens(el, t.tokens ?? [], locale);
        parent.appendChild(el);
        break;
      }
      case "blockquote": {
        const el = document.createElement("blockquote");
        appendTokens(el, (token as Tokens.Blockquote).tokens ?? [], locale);
        parent.appendChild(el);
        break;
      }
      case "list": {
        const t = token as Tokens.List;
        const list = document.createElement(t.ordered ? "ol" : "ul");
        for (const item of t.items) {
          const li = document.createElement("li");
          appendTokens(li, item.tokens ?? [], locale);
          list.appendChild(li);
        }
        parent.appendChild(list);
        break;
      }
      case "table": {
        const t = token as Tokens.Table;
        const wrap = document.createElement("div");
        wrap.className = "chat-table-wrap";
        const table = document.createElement("table");
        if (Array.isArray(t.header) && t.header.length > 0) {
          const thead = document.createElement("thead");
          const tr = document.createElement("tr");
          for (let i = 0; i < t.header.length; i++) {
            const cell = t.header[i];
            const th = document.createElement("th");
            th.scope = "col";
            const align = t.align?.[i];
            if (align === "left" || align === "center" || align === "right") {
              th.style.textAlign = align;
            }
            appendTokens(th, cell.tokens ?? [], locale);
            tr.appendChild(th);
          }
          thead.appendChild(tr);
          table.appendChild(thead);
        }
        if (Array.isArray(t.rows) && t.rows.length > 0) {
          const tbody = document.createElement("tbody");
          for (const row of t.rows) {
            const tr = document.createElement("tr");
            for (let i = 0; i < row.length; i++) {
              const cell = row[i];
              const td = document.createElement("td");
              const align = t.align?.[i];
              if (align === "left" || align === "center" || align === "right") {
                td.style.textAlign = align;
              }
              appendTokens(td, cell.tokens ?? [], locale);
              tr.appendChild(td);
            }
            tbody.appendChild(tr);
          }
          table.appendChild(tbody);
        }
        wrap.appendChild(table);
        parent.appendChild(wrap);
        break;
      }
      case "strong":
      case "em":
      case "del": {
        const el = document.createElement(token.type);
        appendTokens(el, (token as Tokens.Strong).tokens ?? [], locale);
        parent.appendChild(el);
        break;
      }
      case "codespan": {
        const el = document.createElement("code");
        el.textContent = (token as Tokens.Codespan).text;
        parent.appendChild(el);
        break;
      }
      case "code": {
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = (token as Tokens.Code).text;
        pre.appendChild(code);
        parent.appendChild(pre);
        break;
      }
      case "link": {
        const t = token as Tokens.Link;
        const safe = sanitizeHref(t.href, locale);
        if (safe) {
          const a = document.createElement("a");
          a.href = safe;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          appendTokens(a, t.tokens ?? [], locale);
          parent.appendChild(a);
        } else {
          appendTokens(parent, t.tokens ?? [], locale);
        }
        break;
      }
      case "br":
        parent.appendChild(document.createElement("br"));
        break;
      case "space":
      case "html":
        break;
      default: {
        const anyTok = token as { tokens?: Token[]; text?: string };
        if (anyTok.tokens) appendTokens(parent, anyTok.tokens, locale);
        else if (typeof anyTok.text === "string") parent.appendChild(document.createTextNode(anyTok.text));
      }
    }
  }
}

export function renderSafeMarkdown(source: string, locale: LocaleCode): DocumentFragment {
  const fragment = document.createDocumentFragment();
  appendTokens(fragment, mdLexer.lexer(source), locale);
  return fragment;
}
