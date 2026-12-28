import type { I18nService } from "../i18n";
import { PortfolioChatClient, renderSafeMarkdown } from "../services/chatService";
import { VoiceInputService, type VoiceErrorKind } from "../services/voiceService";
import type { PetMood } from "../types";

export interface AssistantOptions {
  i18n: I18nService;
  onMoodChange: (mood: PetMood, audioLevel?: number) => void;
  onExpandedChange: (expanded: boolean) => void;
  onBackToStudio: () => void;
}

interface ChatEntry {
  role: "user" | "assistant";
  content: string;
}

type OnlineState = "checking" | "online" | "offline" | "auth_failed";

export class Assistant {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private client = new PortfolioChatClient();
  private voice = new VoiceInputService();

  private compactBar!: HTMLElement;
  private compactTitleEl!: HTMLElement;
  private compactOpenBtn!: HTMLButtonElement;

  private fullPanel!: HTMLElement;
  private fullTitleEl!: HTMLElement;
  private closeBtn!: HTMLButtonElement;
  private chatLogEl!: HTMLElement;
  private quickPromptsEl!: HTMLElement;
  private followUpsEl!: HTMLElement;
  private offlinePanelEl!: HTMLElement;
  private offlineNoticeEl!: HTMLElement;
  private recheckBtn!: HTMLButtonElement;
  private statusEl!: HTMLElement;
  private countdownEl!: HTMLElement;
  private voiceFallbackEl!: HTMLElement;
  private voiceHintEl!: HTMLElement;
  private typeInsteadBtn!: HTMLButtonElement;
  private challengeEl!: HTMLElement;
  private formEl!: HTMLFormElement;
  private inputEl!: HTMLInputElement;
  private micBtn!: HTMLButtonElement;
  private sendBtn!: HTMLButtonElement;
  private stopBtn!: HTMLButtonElement;
  private retryBtn!: HTMLButtonElement;
  private clearBtn!: HTMLButtonElement;
  private backLinkBtn!: HTMLButtonElement;

  private expanded = false;
  private activeController: AbortController | null = null;
  private healthController: AbortController | null = null;
  private requestId = 0;
  private healthToken = 0;
  private onlineState: OnlineState = "online";
  private collapseDuringCheck = false;
  private consecutiveNetworkFailures = 0;
  private messages: ChatEntry[] = [];
  private streamingBubble: HTMLElement | null = null;
  private lastQuestion = "";
  private retryQuestion: string | null = null;
  private retryAt = 0;
  private countdownTimer: number | undefined;
  private lastStatusKey = "";
  private lastVoiceError: VoiceErrorKind | null = null;

  constructor(private opts: AssistantOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("section");
    this.el.className = "assistant-dock";
    this.el.setAttribute("aria-labelledby", "assistant-heading");

    if (!this.client.isConfigured) {
      this.el.hidden = true;
    }

    this.renderShell();
    this.bindEvents();
    this.syncLocale();
    if (this.client.isConfigured) {
      // 挂载后异步静默探活，绝不阻塞首屏渲染
      queueMicrotask(() => void this.checkConnection(false));
    }
  }

  get isExpanded(): boolean {
    return this.expanded;
  }

  private renderShell(): void {
    this.el.innerHTML = `
      <!-- Collapsed compact bar (visible in A/B when ChatPanel is closed) -->
      <div class="assistant-compact-bar" data-asst-compact>
        <div class="assistant-title-wrap">
          <span class="assistant-pulse-dot" aria-hidden="true"></span>
          <span class="assistant-compact-title" data-asst-compact-title></span>
        </div>
        <button type="button" class="assistant-toggle-btn" data-asst-toggle aria-expanded="false"></button>
      </div>

      <!-- Full-height ChatPanel (occupies right column in Scene C or when opened) -->
      <div class="assistant-full-panel" data-asst-full hidden>
        <header class="assistant-full-head">
          <div class="assistant-title-wrap">
            <span class="assistant-pulse-dot" aria-hidden="true"></span>
            <h2 id="assistant-heading" class="assistant-full-title" data-asst-full-title></h2>
          </div>
          <button type="button" class="assistant-close-btn" data-asst-close>×</button>
        </header>

        <div class="assistant-chat-log" data-asst-log role="log" aria-live="polite" tabindex="0"></div>

        <div class="assistant-offline-panel" data-asst-offline-panel hidden>
          <p class="assistant-offline-notice" data-asst-offline-notice role="status"></p>
          <button type="button" class="assistant-recheck-btn" data-asst-recheck></button>
        </div>

        <div class="assistant-quick-prompts" data-asst-quick></div>
        <div class="assistant-follow-ups" data-asst-follow-ups hidden></div>

        <div class="assistant-feedback">
          <div id="portfolio-v2-turnstile" class="assistant-challenge" data-asst-challenge hidden></div>
          <p class="assistant-status" role="status" data-asst-status></p>
          <p class="assistant-countdown" role="timer" data-asst-countdown></p>
          <div class="assistant-voice-fallback" data-asst-voice-fallback hidden>
            <span data-asst-voice-hint></span>
            <button type="button" class="assistant-inline-btn" data-type-instead></button>
          </div>
        </div>

        <form class="assistant-form" data-asst-form autocomplete="off">
          <button type="button" class="asst-icon-btn asst-mic-btn" data-asst-mic aria-pressed="false">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3"/>
              <path d="M5 10a7 7 0 0 0 14 0"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
            </svg>
          </button>
          <label class="sr-only" for="v2-assistant-input" data-asst-input-label></label>
          <input id="v2-assistant-input" type="text" class="asst-input" maxlength="1500" enterkeyhint="send" autocomplete="off" />
          <button type="button" class="asst-icon-btn" data-asst-clear hidden>×</button>
          <button type="button" class="asst-icon-btn" data-asst-retry hidden>↻</button>
          <button type="button" class="asst-icon-btn asst-stop" data-asst-stop hidden>■</button>
          <button type="submit" class="asst-icon-btn asst-send" data-asst-send disabled>↑</button>
        </form>

        <footer class="assistant-full-foot">
          <button type="button" class="assistant-back-link" data-asst-back></button>
        </footer>
      </div>
    `;

    this.compactBar = this.el.querySelector("[data-asst-compact]")!;
    this.compactTitleEl = this.el.querySelector("[data-asst-compact-title]")!;
    this.compactOpenBtn = this.el.querySelector("[data-asst-toggle]")!;

    this.fullPanel = this.el.querySelector("[data-asst-full]")!;
    this.fullTitleEl = this.el.querySelector("[data-asst-full-title]")!;
    this.closeBtn = this.el.querySelector("[data-asst-close]")!;
    this.chatLogEl = this.el.querySelector("[data-asst-log]")!;
    this.quickPromptsEl = this.el.querySelector("[data-asst-quick]")!;
    this.followUpsEl = this.el.querySelector("[data-asst-follow-ups]")!;
    this.offlinePanelEl = this.el.querySelector("[data-asst-offline-panel]")!;
    this.offlineNoticeEl = this.el.querySelector("[data-asst-offline-notice]")!;
    this.recheckBtn = this.el.querySelector("[data-asst-recheck]")!;
    this.statusEl = this.el.querySelector("[data-asst-status]")!;
    this.countdownEl = this.el.querySelector("[data-asst-countdown]")!;
    this.voiceFallbackEl = this.el.querySelector("[data-asst-voice-fallback]")!;
    this.voiceHintEl = this.el.querySelector("[data-asst-voice-hint]")!;
    this.typeInsteadBtn = this.el.querySelector("[data-type-instead]")!;
    this.challengeEl = this.el.querySelector("[data-asst-challenge]")!;
    this.formEl = this.el.querySelector("[data-asst-form]")!;
    this.inputEl = this.el.querySelector("#v2-assistant-input")!;
    this.micBtn = this.el.querySelector("[data-asst-mic]")!;
    this.sendBtn = this.el.querySelector("[data-asst-send]")!;
    this.stopBtn = this.el.querySelector("[data-asst-stop]")!;
    this.retryBtn = this.el.querySelector("[data-asst-retry]")!;
    this.clearBtn = this.el.querySelector("[data-asst-clear]")!;
    this.backLinkBtn = this.el.querySelector("[data-asst-back]")!;
  }

  private bindEvents(): void {
    this.compactOpenBtn.addEventListener("click", () => this.setExpanded(true, true));
    this.closeBtn.addEventListener("click", () => this.setExpanded(false));
    this.backLinkBtn.addEventListener("click", () => {
      this.setExpanded(false);
      this.opts.onBackToStudio();
    });

    this.inputEl.addEventListener("input", () => {
      if (this.lastVoiceError) this.clearVoiceHint();
      this.syncButtons();
    });

    this.formEl.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const q = this.inputEl.value.trim();
      if (!q || this.activeController || Date.now() < this.retryAt) return;
      this.inputEl.value = "";
      void this.submitQuestion(q);
    });

    this.stopBtn.addEventListener("click", () => {
      this.activeController?.abort();
    });

    this.retryBtn.addEventListener("click", () => {
      if (!this.retryQuestion || this.activeController || Date.now() < this.retryAt) return;
      void this.submitQuestion(this.retryQuestion, true);
    });

    this.recheckBtn.addEventListener("click", () => {
      void this.checkConnection(true);
    });

    this.clearBtn.addEventListener("click", () => this.clearConversation());
    this.micBtn.addEventListener("click", () => this.toggleVoiceInput());

    this.typeInsteadBtn.addEventListener("click", () => {
      this.clearVoiceHint();
      this.inputEl.focus({ preventScroll: true });
    });
  }

  private get isFormCollapsed(): boolean {
    return (
      this.onlineState === "offline" ||
      this.onlineState === "auth_failed" ||
      (this.onlineState === "checking" && this.collapseDuringCheck)
    );
  }

  private syncOnlineStateUi(): void {
    const collapsed = this.isFormCollapsed;
    const checking = this.onlineState === "checking";
    this.el.dataset.onlineState = this.onlineState;
    this.formEl.hidden = collapsed;
    this.quickPromptsEl.hidden = collapsed;
    if (collapsed) {
      this.followUpsEl.hidden = true;
    }
    this.offlinePanelEl.hidden = !collapsed && !checking;
    this.recheckBtn.disabled = checking;

    if (checking) {
      this.offlineNoticeEl.textContent = this.i18n.msg("assistant.rechecking");
      this.recheckBtn.textContent = this.i18n.msg("assistant.rechecking");
    } else if (this.onlineState === "auth_failed") {
      this.offlineNoticeEl.textContent = this.i18n.msg("assistant.authFailedNotice");
      this.recheckBtn.textContent = this.i18n.msg("assistant.recheck");
    } else if (this.onlineState === "offline") {
      this.offlineNoticeEl.textContent = this.i18n.msg("assistant.offlineNotice");
      this.recheckBtn.textContent = this.i18n.msg("assistant.recheck");
    }

    this.compactTitleEl.textContent = collapsed
      ? `${this.i18n.msg("assistant.online")} · ${this.i18n.msg("assistant.offlineBadge")}`
      : this.i18n.msg("assistant.online");
  }

  async checkConnection(userInitiated = false): Promise<void> {
    if (!this.client.isConfigured) return;
    if (!userInitiated && this.activeController) return;
    this.healthController?.abort();
    const controller = new AbortController();
    this.healthController = controller;
    const token = ++this.healthToken;

    if (userInitiated) {
      this.collapseDuringCheck =
        this.onlineState === "offline" || this.onlineState === "auth_failed" || this.collapseDuringCheck;
      this.onlineState = "checking";
      this.syncOnlineStateUi();
    }

    let status = await this.client.probeHealth(controller.signal);
    if (token !== this.healthToken || controller.signal.aborted || this.activeController) return;

    // 启动静默探活遇到单次网络瞬断/超时时重试 1 次，确认持续不可达后再折叠表单
    if (!userInitiated && status === "unreachable") {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 350);
        controller.signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
      if (token !== this.healthToken || controller.signal.aborted || this.activeController) return;
      status = await this.client.probeHealth(controller.signal);
      if (token !== this.healthToken || controller.signal.aborted || this.activeController) return;
    }

    this.healthController = null;

    if (status === "ok" || status === "recoverable") {
      this.consecutiveNetworkFailures = 0;
      this.collapseDuringCheck = false;
      this.onlineState = "online";
      this.syncOnlineStateUi();
      this.syncButtons();
      if (userInitiated && this.expanded) {
        this.inputEl.focus({ preventScroll: true });
      }
    } else if (status === "auth_error") {
      this.collapseDuringCheck = true;
      this.onlineState = "auth_failed";
      this.syncOnlineStateUi();
    } else {
      this.collapseDuringCheck = true;
      this.onlineState = "offline";
      this.syncOnlineStateUi();
    }
  }

  setExpanded(open: boolean, focusInput = false): void {
    const changed = this.expanded !== open;
    this.expanded = open;
    this.compactBar.hidden = open;
    this.fullPanel.hidden = !open;
    this.el.classList.toggle("is-expanded", open);
    this.compactOpenBtn.setAttribute("aria-expanded", String(open));
    if (changed) {
      this.opts.onExpandedChange(open);
    }
    if (open && focusInput && !this.isFormCollapsed) {
      this.inputEl.focus({ preventScroll: true });
    }
  }

  focusComposer(): void {
    this.setExpanded(true, true);
  }

  scrollComposerIntoView(): void {
    const target = this.isFormCollapsed ? this.offlinePanelEl : this.formEl;
    if (!target || target.hidden) return;
    target.scrollIntoView({ block: "center" });
  }

  toggleVoiceInput(): void {
    this.setExpanded(true);
    if (this.isFormCollapsed) return;
    if (this.voice.isListening) {
      this.voice.stop();
      this.opts.onMoodChange("idle", 0);
      this.syncVoiceUi(false);
      return;
    }
    this.clearVoiceHint();
    void this.voice.start(this.i18n.locale, {
      onStart: () => {
        this.syncVoiceUi(true);
        this.opts.onMoodChange("listening", 0.25);
      },
      onInterim: (text) => {
        this.inputEl.value = text;
        this.syncButtons();
      },
      onFinal: (text) => {
        const clean = text.trim();
        this.inputEl.value = "";
        this.syncButtons();
        this.syncVoiceUi(false);
        this.opts.onMoodChange("idle", 0);
        if (clean) {
          void this.submitQuestion(clean);
        }
      },
      onLevel: (rms) => {
        this.opts.onMoodChange("listening", rms);
      },
      onStop: () => {
        this.syncVoiceUi(false);
        if (!this.activeController) this.opts.onMoodChange("idle", 0);
      },
      onError: (kind) => {
        this.lastVoiceError = kind;
        this.syncVoiceUi(false);
        this.showVoiceHint(kind);
        this.opts.onMoodChange("idle", 0);
      },
    });
  }

  private syncVoiceUi(listening: boolean): void {
    this.micBtn.classList.toggle("is-listening", listening);
    this.micBtn.setAttribute("aria-pressed", String(listening));
    this.micBtn.setAttribute("aria-label", this.i18n.msg(listening ? "pet.micStop" : "pet.micStart"));
  }

  private showVoiceHint(kind: VoiceErrorKind): void {
    const msgKey =
      kind === "unsupported"
        ? "pet.voiceUnsupported"
        : kind === "denied"
          ? "pet.voiceDenied"
          : kind === "no-device"
            ? "pet.voiceNoDevice"
            : "pet.voiceError";
    this.voiceHintEl.textContent = this.i18n.msg(msgKey);
    this.voiceFallbackEl.hidden = false;
  }

  private clearVoiceHint(): void {
    this.lastVoiceError = null;
    this.voiceFallbackEl.hidden = true;
    this.voiceHintEl.textContent = "";
  }

  private pauseUntil(timestamp: number): void {
    if (timestamp <= this.retryAt || timestamp <= Date.now()) return;
    this.retryAt = timestamp;
    if (this.countdownTimer !== undefined) clearTimeout(this.countdownTimer);
    this.updateCountdown();
  }

  private updateCountdown(): void {
    const remaining = this.retryAt - Date.now();
    if (remaining > 0) {
      const seconds = Math.ceil(remaining / 1000);
      this.countdownEl.textContent = this.i18n.msg("assistant.retryCountdown", { seconds });
      this.countdownTimer = window.setTimeout(() => this.updateCountdown(), Math.min(1000, remaining));
    } else {
      this.countdownEl.textContent = "";
    }
    this.syncButtons();
  }

  private syncButtons(): void {
    const busy = Boolean(this.activeController);
    const cooling = Date.now() < this.retryAt;
    const hasDraft = Boolean(this.inputEl.value.trim());

    this.sendBtn.hidden = busy;
    this.sendBtn.disabled = busy || cooling || !hasDraft;
    this.stopBtn.hidden = !busy;
    this.retryBtn.hidden = busy || !this.retryQuestion || hasDraft;
    this.retryBtn.disabled = cooling;
    this.clearBtn.hidden = this.messages.length === 0 && !this.lastStatusKey;
  }

  private renderChatLog(): void {
    this.chatLogEl.replaceChildren();

    // Welcome bubble
    const welcome = document.createElement("div");
    welcome.className = "chat-msg chat-msg-bot";
    welcome.textContent = this.i18n.msg("assistant.prompt");
    this.chatLogEl.appendChild(welcome);

    for (const msg of this.messages) {
      const bubble = document.createElement("div");
      bubble.className = msg.role === "user" ? "chat-msg chat-msg-user" : "chat-msg chat-msg-bot";
      if (msg.role === "user") bubble.textContent = msg.content;
      else bubble.replaceChildren(renderSafeMarkdown(msg.content, this.i18n.locale));
      this.chatLogEl.appendChild(bubble);
    }

    this.chatLogEl.scrollTop = this.chatLogEl.scrollHeight;
  }

  private async submitQuestion(question: string, isRetry = false): Promise<void> {
    if (this.activeController || Date.now() < this.retryAt || this.isFormCollapsed) return;
    // 中止在途启动探活并递增 token，杜绝探活回调在流式回答中途隐藏表单或停止按钮
    this.healthToken += 1;
    this.healthController?.abort();
    this.healthController = null;

    this.setExpanded(true);
    this.voice.stop();
    this.syncVoiceUi(false);

    const controller = new AbortController();
    const reqId = ++this.requestId;
    this.activeController = controller;
    this.lastQuestion = question;
    this.retryQuestion = null;
    this.lastStatusKey = "assistant.waiting";
    this.statusEl.textContent = this.i18n.msg("assistant.waiting");
    this.followUpsEl.hidden = true;
    this.opts.onMoodChange("thinking", 0.15);

    const lastEntry = this.messages[this.messages.length - 1];
    const skipDuplicateUserBubble = isRetry && lastEntry?.role === "user" && lastEntry.content === question;
    if (!skipDuplicateUserBubble) {
      this.messages.push({ role: "user", content: question });
    }
    this.renderChatLog();

    const botBubble = document.createElement("div");
    botBubble.className = "chat-msg chat-msg-bot is-streaming";
    botBubble.textContent = this.i18n.msg("assistant.waiting");
    this.chatLogEl.appendChild(botBubble);
    this.streamingBubble = botBubble;
    this.chatLogEl.scrollTop = this.chatLogEl.scrollHeight;
    this.syncButtons();

    const result = await this.client.ask(
      question,
      this.i18n.locale,
      this.challengeEl,
      controller.signal,
      {
        onStatus: (key) => {
          if (reqId !== this.requestId || this.activeController !== controller) return;
          this.lastStatusKey = key;
          this.statusEl.textContent = this.i18n.msg(key as "assistant.waiting");
        },
        onDelta: (text) => {
          if (reqId !== this.requestId || this.activeController !== controller) return;
          botBubble.classList.remove("is-streaming");
          botBubble.replaceChildren(renderSafeMarkdown(text, this.i18n.locale));
          this.chatLogEl.scrollTop = this.chatLogEl.scrollHeight;
          this.opts.onMoodChange("speaking", 0.65);
        },
        onRateLimitUntil: (ts) => {
          if (reqId !== this.requestId || this.activeController !== controller) return;
          this.pauseUntil(ts);
        },
      }
    );

    if (reqId !== this.requestId || this.activeController !== controller) {
      return;
    }

    this.activeController = null;
    this.streamingBubble = null;

    if (result.aborted) {
      this.retryQuestion = question;
      this.lastStatusKey = "assistant.stopped";
      this.statusEl.textContent = this.i18n.msg("assistant.stopped");
      if (result.text.trim()) {
        this.messages.push({ role: "assistant", content: result.text });
      }
      this.renderChatLog();
      this.opts.onMoodChange("idle", 0);
    } else if (result.errorKey) {
      this.retryQuestion = question;
      this.lastStatusKey = result.errorKey;
      this.statusEl.textContent = this.i18n.msg(result.errorKey as "assistant.unavailable");
      if (result.text.trim()) {
        this.messages.push({ role: "assistant", content: result.text });
      }
      this.renderChatLog();

      if (result.errorKind === "auth") {
        // 401/403 鉴权失效：优雅收起线上提问表单并保留 3D 桌宠与重检入口
        this.consecutiveNetworkFailures = 0;
        this.onlineState = "auth_failed";
        this.syncOnlineStateUi();
        this.opts.onMoodChange("idle", 0);
      } else if (result.errorKind === "network") {
        this.consecutiveNetworkFailures += 1;
        if (this.consecutiveNetworkFailures >= 2) {
          // 连续 2 次不可恢复网络断连：优雅收起线上提问表单
          this.onlineState = "offline";
          this.syncOnlineStateUi();
          this.opts.onMoodChange("idle", 0);
        } else {
          this.opts.onMoodChange("error", 0);
        }
      } else {
        // 429 / 404 / 503 / 5xx / 409 session_busy：绝不隐藏 AI 入口，保留重试
        this.consecutiveNetworkFailures = 0;
        this.opts.onMoodChange("error", 0);
      }
    } else {
      this.consecutiveNetworkFailures = 0;
      this.onlineState = "online";
      this.syncOnlineStateUi();
      this.lastStatusKey = "";
      this.statusEl.textContent = "";
      this.messages.push({ role: "assistant", content: result.text });
      this.renderChatLog();
      this.renderFollowUps(question);
      this.opts.onMoodChange("idle", 0);
    }

    this.syncButtons();
  }

  private renderFollowUps(asked: string): void {
    const all = this.i18n.followUps();
    const filtered = all.filter((q) => q !== asked).slice(0, 3);
    if (!filtered.length) {
      this.followUpsEl.hidden = true;
      return;
    }
    this.followUpsEl.replaceChildren();
    const label = document.createElement("span");
    label.className = "follow-ups-label";
    label.textContent = this.i18n.msg("assistant.followUpLabel");
    this.followUpsEl.appendChild(label);

    for (const q of filtered) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "follow-up-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => {
        if (!this.activeController && Date.now() >= this.retryAt) {
          void this.submitQuestion(q);
        }
      });
      this.followUpsEl.appendChild(btn);
    }
    this.followUpsEl.hidden = false;
  }

  private renderQuickPrompts(): void {
    const wrap = this.el.querySelector<HTMLElement>("[data-asst-quick]")!;
    wrap.replaceChildren();
    for (const q of this.i18n.followUps().slice(0, 3)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quick-prompt-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => {
        if (!this.activeController && Date.now() >= this.retryAt) {
          void this.submitQuestion(q);
        }
      });
      wrap.appendChild(btn);
    }
  }

  clearConversation(): void {
    this.requestId += 1;
    this.activeController?.abort();
    this.activeController = null;
    this.streamingBubble = null;
    this.client.resetSession();
    this.retryQuestion = null;
    this.messages = [];
    this.lastStatusKey = "";
    this.statusEl.textContent = "";
    this.followUpsEl.hidden = true;
    this.renderChatLog();
    this.opts.onMoodChange("idle", 0);
    this.syncButtons();
  }

  syncLocale(): void {
    this.syncOnlineStateUi();
    this.compactOpenBtn.textContent = this.i18n.msg("assistant.open");
    this.fullTitleEl.textContent = this.i18n.msg("assistant.title");
    this.closeBtn.setAttribute("aria-label", this.i18n.msg("assistant.collapse"));
    this.backLinkBtn.textContent = `← ${this.i18n.msg("scene.back")}`;
    this.inputEl.placeholder = this.i18n.msg("assistant.prompt");
    this.el.querySelector("[data-asst-input-label]")!.textContent = this.i18n.msg("assistant.prompt");
    this.chatLogEl.setAttribute("aria-label", this.i18n.msg("assistant.answer"));
    this.sendBtn.setAttribute("aria-label", this.i18n.msg("assistant.send"));
    this.stopBtn.setAttribute("aria-label", this.i18n.msg("assistant.stop"));
    this.retryBtn.setAttribute("aria-label", this.i18n.msg("assistant.retry"));
    this.clearBtn.setAttribute("aria-label", this.i18n.msg("assistant.clear"));
    this.typeInsteadBtn.textContent = this.i18n.msg("assistant.typeInstead");
    this.syncVoiceUi(this.voice.isListening);
    if (this.lastStatusKey) {
      this.statusEl.textContent = this.i18n.msg(this.lastStatusKey as "assistant.waiting");
    }
    if (this.lastVoiceError) {
      this.showVoiceHint(this.lastVoiceError);
    }
    if (!this.streamingBubble) {
      this.renderChatLog();
    }
    this.renderQuickPrompts();
    if (this.lastQuestion && !this.followUpsEl.hidden) {
      this.renderFollowUps(this.lastQuestion);
    }
  }

  destroy(): void {
    this.voice.stop();
    this.requestId += 1;
    this.healthToken += 1;
    this.activeController?.abort();
    this.healthController?.abort();
    if (this.countdownTimer !== undefined) clearTimeout(this.countdownTimer);
  }
}
