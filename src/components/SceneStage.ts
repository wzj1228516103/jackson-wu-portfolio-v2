import type * as ThreeTypes from "three";
import { CORE_LAYERS, PROJECTS } from "../data/portfolioData";
import type { I18nService } from "../i18n";
import type { InteractiveSceneController, SceneMountContext } from "../scenes/sceneContract";
import type { CoreLayerId, PetMood, SceneId, StudioHotspotId } from "../types";

export interface SceneStageOptions {
  i18n: I18nService;
  onStudioHotspot: (id: StudioHotspotId, trigger: HTMLElement | null) => void;
  onCoreLayerSelect: (layer: CoreLayerId) => void;
  onPetChatTrigger: (trigger: HTMLElement | null) => void;
  onVoiceToggle: () => void;
  onBackToStudio: () => void;
  onMotionStateChange?: (paused: boolean, systemReduced: boolean) => void;
}

interface ThreeRuntime {
  THREE: typeof ThreeTypes;
  renderer: ThreeTypes.WebGLRenderer;
  scene: ThreeTypes.Scene;
  camera: ThreeTypes.PerspectiveCamera;
  envTarget: ThreeTypes.WebGLRenderTarget | null;
}

const POSTER_PATHS: Record<SceneId, string> = {
  studio: "/scenes/studio-poster.webp",
  core: "/scenes/core-poster.webp",
  pet: "/scenes/pet-poster.webp",
};

// Re-shot Scene A formal poster (976x905) exact normalized UV anchors
const STUDIO_POSTER_UV: Record<StudioHotspotId, readonly [number, number]> = {
  monitor: [0.5225, 0.4023],
  server: [0.3103, 0.5922],
  coreBox: [0.5668, 0.4789],
  pet: [0.6704, 0.4991],
};

const CORE_SHORT_KEYS: Record<
  CoreLayerId,
  "core.short.lid" | "core.short.heatsink" | "core.short.processor" | "core.short.base"
> = {
  lid: "core.short.lid",
  heatsink: "core.short.heatsink",
  processor: "core.short.processor",
  base: "core.short.base",
};

const HOTSPOT_ICONS: Record<StudioHotspotId, string> = {
  monitor: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  server: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="12" x2="16" y2="12"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/></svg>`,
  coreBox: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z"/><path d="M3 7l9 5 9-5"/><line x1="12" y1="22" x2="12" y2="12"/></svg>`,
  pet: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10V5l4 3h6l4-3v5a7 7 0 0 1-14 0Z"/><circle cx="9.5" cy="12" r="1" fill="currentColor"/><circle cx="14.5" cy="12" r="1" fill="currentColor"/></svg>`,
};

const HOTSPOT_PROJECT_COUNTS: Record<StudioHotspotId, number> = {
  monitor: PROJECTS.filter((p) => p.studioTarget === "monitor").length,
  server: PROJECTS.filter((p) => p.studioTarget === "server").length,
  coreBox: PROJECTS.filter((p) => p.studioTarget === "coreBox").length,
  pet: PROJECTS.filter((p) => p.studioTarget === "pet").length,
};

export class SceneStage {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private canvasHost!: HTMLElement;
  private canvasEl: HTMLCanvasElement | null = null;
  private posterHost!: HTMLElement;
  private posterPicture!: HTMLPictureElement;
  private posterSourceMobAvif!: HTMLSourceElement;
  private posterSourceMobWebp!: HTMLSourceElement;
  private posterSourceDeskAvif!: HTMLSourceElement;
  private posterImg!: HTMLImageElement;
  private posterErrorEl!: HTMLElement;
  private posterRetryBtn!: HTMLButtonElement;
  private loadingEl!: HTMLElement;
  private errorEl!: HTMLElement;
  private errorTextEl!: HTMLElement;
  private retryBtn!: HTMLButtonElement;
  private staticBadgeEl!: HTMLElement;

  // Scene A HUD (4 R3 projected hotspots + polite status)
  private studioHud!: HTMLElement;
  private hotspotLiveEl!: HTMLElement;
  private studioHotspotBtns = new Map<StudioHotspotId, HTMLButtonElement>();
  private lastHotspotSig = "";

  // Scene B HUD
  private coreHud!: HTMLElement;
  private coreLayerButtons = new Map<CoreLayerId, HTMLButtonElement>();

  // Scene C HUD
  private petHud!: HTMLElement;
  private petMoodBadge!: HTMLElement;
  private petMicBtn!: HTMLButtonElement;

  // Bottom Deck (R2 unified action bar below stage)
  private deckStudio!: HTMLElement;
  private deckStudioTitle!: HTMLElement;
  private deckStudioHint!: HTMLElement;
  private deckCore!: HTMLElement;
  private deckCoreTitle!: HTMLElement;
  private deckCoreStack!: HTMLElement;
  private deckCoreSliderRow!: HTMLElement;
  private coreSlider!: HTMLInputElement;
  private coreAssembleLabel!: HTMLElement;
  private coreExplodeLabel!: HTMLElement;
  private coreResetBtn!: HTMLButtonElement;
  private deckPet!: HTMLElement;
  private deckPetStatus!: HTMLElement;
  private petWaveBars: HTMLElement[] = [];
  private talkBtn!: HTMLButtonElement;
  private backBtn!: HTMLButtonElement;

  // Single WebGL pipeline state
  private runtime: ThreeRuntime | null = null;
  private runtimePromise: Promise<ThreeRuntime | null> | null = null;
  private envTargetPromise: Promise<ThreeTypes.Texture | null> | null = null;
  private controller: InteractiveSceneController | null = null;
  private destroyed = false;
  private loadToken = 0;
  private rafId = 0;
  private lastTick = 0;
  private elapsed = 0;
  private transitionProgress = 1;
  private cameraTargetPos = { x: 0, y: 0, z: 0 };
  private cameraStartPos = { x: 0, y: 0, z: 0 };
  private resizeObserver: ResizeObserver | null = null;
  private posterFadeTimer: number | undefined;
  private hudMetrics = {
    hostW: 0,
    hostH: 0,
    canvasRelX: 0,
    canvasRelY: 0,
    canvasW: 0,
    canvasH: 0,
    valid: false,
  };

  // Interactive & fallback state
  private currentScene: SceneId = "studio";
  private studioHighlight: StudioHotspotId | null = null;
  private studioHighlightProjectId: string | null = null;
  private activeStudioFilter: StudioHotspotId | null = null;
  private coreLayer: CoreLayerId = "processor";
  private coreExplode = 0.65;
  private petMood: PetMood = "idle";
  private petAudioLevel = 0;
  private userPaused = false;
  private webglFailed = false;
  private pointer = { x: 0, y: 0 };
  private dragging = false;
  private dragMoved = false;
  private dragStart = { x: 0, y: 0 };
  private lastDrag = { x: 0, y: 0 };

  private compactQuery = window.matchMedia("(max-width: 800px)");
  private reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private compactViewport = this.compactQuery.matches;
  private reducedMotion = this.reducedQuery.matches;
  private mediaWatchTimer: number | undefined;

  constructor(private opts: SceneStageOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("section");
    this.el.className = "scene-stage-wrap";
    this.el.setAttribute("aria-live", "polite");
    this.renderShell();
    this.bindEvents();
    this.syncLocale();
  }

  private isLowEndOrSaveData(): boolean {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const cores = Number.isFinite(nav.hardwareConcurrency) ? nav.hardwareConcurrency : 8;
    const mem = Number.isFinite(nav.deviceMemory) ? (nav.deviceMemory as number) : 8;
    return cores <= 2 || mem <= 2 || nav.connection?.saveData === true;
  }

  shouldUseStaticMode(): boolean {
    return (
      this.compactViewport ||
      this.reducedMotion ||
      this.userPaused ||
      this.webglFailed ||
      this.isLowEndOrSaveData()
    );
  }

  get isMotionPaused(): boolean {
    return this.userPaused || this.reducedMotion;
  }

  get isSystemReducedMotion(): boolean {
    return this.reducedMotion;
  }

  private renderShell(): void {
    this.el.innerHTML = `
      <div class="scene-stage" data-stage-box>
        <div class="stage-canvas-host" data-canvas-host></div>
        <div class="stage-poster-host" data-poster-host>
          <picture class="stage-poster-picture" data-poster-picture>
            <source data-src-mob-avif media="(max-width: 800px)" type="image/avif" srcset="" />
            <source data-src-mob-webp media="(max-width: 800px)" type="image/webp" srcset="" />
            <source data-src-desk-avif type="image/avif" srcset="" />
            <img class="stage-poster-img" data-poster-img alt="" decoding="async" />
          </picture>
          <div class="stage-poster-error" data-poster-error hidden>
            <button type="button" class="stage-retry-btn" data-poster-retry></button>
          </div>
        </div>

        <div class="stage-loading" data-stage-loading hidden>
          <div class="stage-spinner" aria-hidden="true"></div>
          <span data-loading-text></span>
        </div>

        <div class="stage-error" data-stage-error hidden>
          <p data-error-text></p>
          <button type="button" class="stage-retry-btn" data-retry-btn></button>
        </div>

        <span class="stage-mode-pill" data-static-badge hidden></span>

        <!-- Scene A: 4 R3 Real-Time / Poster-Projected Hotspots (Monitor / CoreBox / Pet / Server) -->
        <div class="stage-hud hud-studio" data-hud-studio>
          <span class="sr-only" aria-live="polite" data-hotspot-live></span>
          ${(["monitor", "coreBox", "pet", "server"] as const)
            .map(
              (id) => `
          <button type="button" class="studio-spot spot-${id}" data-hotspot="${id}" aria-pressed="false">
            <span class="spot-dot" aria-hidden="true">${HOTSPOT_ICONS[id]}</span>
            <span class="spot-tip" data-hs-label="${id}"></span>
          </button>`
            )
            .join("")}
        </div>

        <!-- Scene B: 4 Floating Layer Selectors -->
        <div class="stage-hud hud-core" data-hud-core hidden>
          ${CORE_LAYERS.map(
            (layer) => `
            <button type="button" class="core-layer-tag tag-${layer.id}" data-core-pill="${layer.id}">
              <b>${layer.code}</b>
              <span data-core-short="${layer.id}"></span>
            </button>`
          ).join("")}
        </div>

        <!-- Scene C: Pet Mood Pill & Voice Mic Trigger -->
        <div class="stage-hud hud-pet" data-hud-pet hidden>
          <div class="pet-mood-pill" data-pet-mood-badge>
            <span class="pet-mood-dot" aria-hidden="true"></span>
            <span data-pet-mood-text></span>
          </div>
          <button type="button" class="pet-mic-fab" data-pet-mic aria-pressed="false">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3"/>
              <path d="M5 10a7 7 0 0 0 14 0"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- R2 Action Deck below central stage -->
      <div class="stage-deck">
        <div class="deck-studio" data-deck-studio>
          <span class="deck-studio-title" data-deck-studio-title></span>
          <span class="deck-studio-sep" aria-hidden="true"></span>
          <span class="deck-studio-hint" data-deck-studio-hint></span>
        </div>

        <div class="deck-core" data-deck-core hidden>
          <div class="deck-core-meta">
            <strong data-core-layer-title></strong>
            <small data-core-layer-stack></small>
          </div>
          <div class="deck-core-slider-row" data-core-slider-row>
            <span class="core-slider-edge" data-core-assemble></span>
            <input type="range" class="core-explode-slider" data-core-slider min="0" max="100" step="1" value="65" />
            <span class="core-slider-edge" data-core-explode-label></span>
            <button type="button" class="deck-pill deck-reset-btn" data-core-reset></button>
          </div>
        </div>

        <div class="deck-pet" data-deck-pet hidden>
          <div class="pet-wave-bars" data-pet-wave-bars aria-hidden="true">
            ${Array.from({ length: 12 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}
          </div>
          <span class="deck-pet-status" data-deck-pet-status></span>
          <button type="button" class="deck-pill" data-deck-back></button>
        </div>

        <button type="button" class="deck-pill deck-talk-btn" data-deck-talk>
          <span class="mini-equal" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span data-deck-talk-text></span>
        </button>
      </div>
    `;

    this.canvasHost = this.el.querySelector("[data-canvas-host]")!;
    this.posterHost = this.el.querySelector("[data-poster-host]")!;
    this.posterPicture = this.el.querySelector("[data-poster-picture]")!;
    this.posterSourceMobAvif = this.el.querySelector("[data-src-mob-avif]")!;
    this.posterSourceMobWebp = this.el.querySelector("[data-src-mob-webp]")!;
    this.posterSourceDeskAvif = this.el.querySelector("[data-src-desk-avif]")!;
    this.posterImg = this.el.querySelector("[data-poster-img]")!;
    this.posterErrorEl = this.el.querySelector("[data-poster-error]")!;
    this.posterRetryBtn = this.el.querySelector("[data-poster-retry]")!;
    this.loadingEl = this.el.querySelector("[data-stage-loading]")!;
    this.errorEl = this.el.querySelector("[data-stage-error]")!;
    this.errorTextEl = this.el.querySelector("[data-error-text]")!;
    this.retryBtn = this.el.querySelector("[data-retry-btn]")!;
    this.staticBadgeEl = this.el.querySelector("[data-static-badge]")!;

    this.studioHud = this.el.querySelector("[data-hud-studio]")!;
    this.hotspotLiveEl = this.el.querySelector("[data-hotspot-live]")!;
    for (const id of ["monitor", "coreBox", "pet", "server"] as const) {
      this.studioHotspotBtns.set(id, this.el.querySelector<HTMLButtonElement>(`[data-hotspot="${id}"]`)!);
    }

    this.coreHud = this.el.querySelector("[data-hud-core]")!;
    for (const layer of CORE_LAYERS) {
      this.coreLayerButtons.set(layer.id, this.el.querySelector<HTMLButtonElement>(`[data-core-pill="${layer.id}"]`)!);
    }

    this.petHud = this.el.querySelector("[data-hud-pet]")!;
    this.petMoodBadge = this.el.querySelector("[data-pet-mood-badge]")!;
    this.petMicBtn = this.el.querySelector("[data-pet-mic]")!;

    this.deckStudio = this.el.querySelector("[data-deck-studio]")!;
    this.deckStudioTitle = this.el.querySelector("[data-deck-studio-title]")!;
    this.deckStudioHint = this.el.querySelector("[data-deck-studio-hint]")!;
    this.deckCore = this.el.querySelector("[data-deck-core]")!;
    this.deckCoreTitle = this.el.querySelector("[data-core-layer-title]")!;
    this.deckCoreStack = this.el.querySelector("[data-core-layer-stack]")!;
    this.deckCoreSliderRow = this.el.querySelector("[data-core-slider-row]")!;
    this.coreSlider = this.el.querySelector("[data-core-slider]")!;
    this.coreAssembleLabel = this.el.querySelector("[data-core-assemble]")!;
    this.coreExplodeLabel = this.el.querySelector("[data-core-explode-label]")!;
    this.coreResetBtn = this.el.querySelector("[data-core-reset]")!;
    this.deckPet = this.el.querySelector("[data-deck-pet]")!;
    this.deckPetStatus = this.el.querySelector("[data-deck-pet-status]")!;
    this.petWaveBars = [...this.el.querySelectorAll<HTMLElement>("[data-pet-wave-bars] i")];
    this.talkBtn = this.el.querySelector("[data-deck-talk]")!;
    this.backBtn = this.el.querySelector("[data-deck-back]")!;
  }

  private bindEvents(): void {
    for (const [id, btn] of this.studioHotspotBtns) {
      btn.addEventListener("click", () => this.opts.onStudioHotspot(id, btn));
      btn.addEventListener("pointerenter", () => this.setStudioHighlight(id));
      btn.addEventListener("focus", () => this.setStudioHighlight(id));
      btn.addEventListener("pointerleave", () => {
        if (!this.activeStudioFilter) this.setStudioHighlight(null);
      });
    }

    for (const [id, btn] of this.coreLayerButtons) {
      btn.addEventListener("click", () => {
        this.setCoreLayer(id);
        this.opts.onCoreLayerSelect(id);
      });
    }

    this.coreSlider.addEventListener("input", () => {
      const val = Number(this.coreSlider.value) / 100;
      this.coreExplode = val;
      this.controller?.setExplode?.(val);
    });

    this.coreResetBtn.addEventListener("click", () => {
      this.coreExplode = 0;
      this.coreSlider.value = "0";
      this.controller?.resetView?.();
    });

    this.petMicBtn.addEventListener("click", () => this.opts.onVoiceToggle());
    this.talkBtn.addEventListener("click", () => this.opts.onPetChatTrigger(this.talkBtn));
    this.backBtn.addEventListener("click", () => this.opts.onBackToStudio());

    this.retryBtn.addEventListener("click", () => {
      // 真实 webglcontextlost 后绝不复用坏上下文，先彻底销毁旧 runtime 再重建全新 canvas/renderer
      if (this.isRuntimeContextLost()) {
        this.destroyWebGLRuntime();
      }
      this.webglFailed = false;
      this.errorEl.hidden = true;
      void this.syncModeAndMount();
    });

    this.posterImg.addEventListener("load", () => {
      this.posterErrorEl.hidden = true;
      this.measureStageLayout();
      this.updateStudioHotspots(true);
    });
    this.posterImg.addEventListener("error", () => {
      this.posterErrorEl.hidden = false;
    });
    this.posterRetryBtn.addEventListener("click", () => {
      this.posterErrorEl.hidden = true;
      this.updatePosterSource(true);
    });

    // Drag / tap on WebGL canvas (touch-action: pan-y preserves mobile vertical scrolling)
    this.canvasHost.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      this.dragging = true;
      this.dragMoved = false;
      this.dragStart = { x: ev.clientX, y: ev.clientY };
      this.lastDrag = { x: ev.clientX, y: ev.clientY };
      this.canvasHost.setPointerCapture?.(ev.pointerId);
    });

    this.canvasHost.addEventListener("pointermove", (ev) => {
      const rect = this.canvasHost.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
      }
      if (!this.dragging) return;
      const dx = ev.clientX - this.lastDrag.x;
      const dy = ev.clientY - this.lastDrag.y;
      this.lastDrag = { x: ev.clientX, y: ev.clientY };
      if (Math.hypot(ev.clientX - this.dragStart.x, ev.clientY - this.dragStart.y) > 5) {
        this.dragMoved = true;
      }
      this.controller?.onPointerDrag?.(dx, dy);
    });

    const endDrag = (ev: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (!this.dragMoved && this.controller?.onPointerTap) {
        const rect = this.canvasHost.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
          this.controller.onPointerTap(ndcX, ndcY);
        }
      }
    };
    this.canvasHost.addEventListener("pointerup", endDrag);
    this.canvasHost.addEventListener("pointercancel", () => {
      this.dragging = false;
    });

    this.reducedQuery.addEventListener("change", (ev) => {
      this.applyMediaState(this.compactViewport, ev.matches);
    });
    this.compactQuery.addEventListener("change", (ev) => {
      this.applyMediaState(ev.matches, this.reducedMotion);
    });
    // 兜底同步：部分 Chromium/Electron 环境下 CDP emulateMedia 不派发 MediaQueryList change，
    // 在非 rAF 的低频定时器中对账（rAF 内严禁读取 .matches），确保开启/关闭均可靠切换并恢复。
    this.mediaWatchTimer = window.setInterval(() => {
      if (!document.hidden) this.reconcileMediaQueries();
    }, 300);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stopLoop();
      else {
        this.reconcileMediaQueries();
        if (!this.shouldUseStaticMode() && this.controller) this.startLoop();
      }
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.stageBoxEl);
  }

  private reconcileMediaQueries(): void {
    this.applyMediaState(this.compactQuery.matches, this.reducedQuery.matches);
  }

  private applyMediaState(nextCompact: boolean, nextReduced: boolean): void {
    const reducedChanged = nextReduced !== this.reducedMotion;
    const compactChanged = nextCompact !== this.compactViewport;
    if (!reducedChanged && !compactChanged) return;
    this.compactViewport = nextCompact;
    this.reducedMotion = nextReduced;
    if (reducedChanged) {
      this.opts.onMotionStateChange?.(this.isMotionPaused, this.reducedMotion);
    }
    void this.syncModeAndMount();
  }

  get stageBoxEl(): HTMLElement {
    return this.el.querySelector<HTMLElement>("[data-stage-box]")!;
  }

  async init(initialScene: SceneId = "studio"): Promise<void> {
    this.currentScene = initialScene;
    this.updateSceneHuds();
    this.updatePosterSource();
    this.opts.onMotionStateChange?.(this.isMotionPaused, this.reducedMotion);
    await this.syncModeAndMount();
  }

  async setScene(scene: SceneId): Promise<void> {
    const expectedReady = this.webglFailed
      ? `${scene}:error`
      : `${scene}:${this.shouldUseStaticMode() ? "static" : "webgl"}`;
    if (
      this.currentScene === scene &&
      this.stageBoxEl.dataset.sceneReady === expectedReady &&
      !this.isRuntimeContextLost()
    ) {
      return;
    }
    this.currentScene = scene;
    this.updateSceneHuds();
    this.updatePosterSource();
    await this.syncModeAndMount();
  }

  toggleMotionPause(): boolean {
    if (this.reducedMotion) {
      this.opts.onMotionStateChange?.(this.isMotionPaused, this.reducedMotion);
      return this.isMotionPaused;
    }
    this.userPaused = !this.userPaused;
    this.opts.onMotionStateChange?.(this.isMotionPaused, this.reducedMotion);
    this.setPetMood(this.petMood, this.petAudioLevel);
    void this.syncModeAndMount();
    return this.isMotionPaused;
  }

  setStudioHighlight(target: StudioHotspotId | null, projectId: string | null = null): void {
    this.studioHighlight = target;
    this.studioHighlightProjectId = projectId;
    for (const [id, btn] of this.studioHotspotBtns) {
      btn.classList.toggle("is-highlighted", id === target);
    }
    if (this.currentScene === "studio") {
      this.controller?.setHighlightedTarget?.(target, projectId);
    }
  }

  setActiveStudioFilter(target: StudioHotspotId | null): void {
    this.activeStudioFilter = target;
    for (const [id, btn] of this.studioHotspotBtns) {
      const pressed = id === target;
      btn.setAttribute("aria-pressed", String(pressed));
      btn.classList.toggle("is-pressed", pressed);
    }
    if (target) {
      const objLabel = this.i18n.msg(`studio.object.${target}` as const);
      this.hotspotLiveEl.textContent = this.i18n.msg("studio.hotspot.projects", {
        object: objLabel,
        count: HOTSPOT_PROJECT_COUNTS[target],
      });
    } else {
      this.hotspotLiveEl.textContent = this.i18n.t("正在展示 {count} 个项目", { count: PROJECTS.length });
    }
  }

  setCoreLayer(layer: CoreLayerId): void {
    this.coreLayer = layer;
    this.updateCoreHudLabels();
    if (this.currentScene === "core") {
      this.controller?.setHighlightedTarget?.(layer);
    }
  }

  setPetMood(mood: PetMood, audioLevel = 0): void {
    this.petMood = mood;
    this.petAudioLevel = audioLevel;
    this.petMoodBadge.dataset.mood = mood;
    const label = this.i18n.msg(`pet.mood.${mood}` as const);
    this.petMoodBadge.querySelector("[data-pet-mood-text]")!.textContent = label;
    this.deckPetStatus.textContent = label;
    this.petMicBtn.setAttribute("aria-pressed", String(mood === "listening"));
    this.petMicBtn.setAttribute("aria-label", this.i18n.msg(mood === "listening" ? "pet.micStop" : "pet.micStart"));
    this.petMicBtn.classList.toggle("is-listening", mood === "listening");

    const waveActive = (mood === "listening" || mood === "speaking") && !this.isMotionPaused;
    this.deckPet.classList.toggle("is-wave-active", waveActive);
    for (let i = 0; i < this.petWaveBars.length; i++) {
      const bar = this.petWaveBars[i];
      if (mood === "listening" && audioLevel > 0.02) {
        const env = Math.sin((i / this.petWaveBars.length) * Math.PI);
        bar.style.setProperty("--bar-scale", String(((24 + Math.min(1, audioLevel * 1.4) * env * 76) / 100).toFixed(2)));
      } else {
        bar.style.removeProperty("--bar-scale");
      }
    }

    if (this.currentScene === "pet") {
      this.controller?.setPetMood?.(mood, audioLevel);
    }
  }

  private updateSceneHuds(): void {
    const isStudio = this.currentScene === "studio";
    this.studioHud.hidden = !isStudio;
    for (const btn of this.studioHotspotBtns.values()) {
      btn.tabIndex = isStudio ? 0 : -1;
    }
    this.coreHud.hidden = this.currentScene !== "core";
    this.petHud.hidden = this.currentScene !== "pet";

    this.deckStudio.hidden = !isStudio;
    this.deckCore.hidden = this.currentScene !== "core";
    this.deckPet.hidden = this.currentScene !== "pet";
    this.talkBtn.hidden = this.currentScene === "pet";

    this.updateCoreHudLabels();
    this.setPetMood(this.petMood, this.petAudioLevel);
    if (isStudio) {
      this.measureStageLayout();
      this.updateStudioHotspots(true);
    }
  }

  private updateCoreHudLabels(): void {
    const meta = CORE_LAYERS.find((l) => l.id === this.coreLayer) ?? CORE_LAYERS[2];
    this.deckCoreTitle.textContent = this.i18n.msg(meta.titleKey as "core.layer.processor");
    this.deckCoreStack.textContent = this.i18n.msg(meta.stackKey as "core.stack.processor");
    for (const [id, btn] of this.coreLayerButtons) {
      btn.classList.toggle("is-active", id === this.coreLayer);
      btn.setAttribute("aria-pressed", String(id === this.coreLayer));
    }
  }

  private updatePosterSource(forceReload = false): void {
    const bust = forceReload ? `?r=${Date.now()}` : "";
    const isStudio = this.currentScene === "studio";
    this.posterPicture.dataset.posterScene = this.currentScene;

    if (isStudio) {
      const mobAvif = `/scenes/studio-poster-640.avif${bust}`;
      const mobWebp = `/scenes/studio-poster-640.webp${bust}`;
      const deskAvif = `/scenes/studio-poster.avif${bust}`;
      const deskWebp = `/scenes/studio-poster.webp${bust}`;
      if (this.posterSourceMobAvif.srcset !== mobAvif) this.posterSourceMobAvif.srcset = mobAvif;
      if (this.posterSourceMobWebp.srcset !== mobWebp) this.posterSourceMobWebp.srcset = mobWebp;
      if (this.posterSourceDeskAvif.srcset !== deskAvif) this.posterSourceDeskAvif.srcset = deskAvif;
      if (this.posterImg.getAttribute("src") !== deskWebp) this.posterImg.src = deskWebp;
      this.posterImg.alt = this.i18n.msg("studio.poster.alt");
    } else {
      const src = `${POSTER_PATHS[this.currentScene]}${bust}`;
      this.posterSourceMobAvif.srcset = "";
      this.posterSourceMobWebp.srcset = "";
      this.posterSourceDeskAvif.srcset = "";
      if (this.posterImg.getAttribute("src") !== src) this.posterImg.src = src;
      this.posterImg.alt = this.i18n.msg(`scene.${this.currentScene}` as "scene.core");
    }
  }

  /**
   * 最小位移 AABB 避让算法：确保 4 个 >=44x44 热区按钮在任意宽度（320–1440）
   * 与任意投影角度下均严格互不重叠，同时保持与三维锚点最近距离。
   */
  private separateHotspots(
    positions: { id: StudioHotspotId; x: number; y: number; visible: boolean }[],
    W: number,
    H: number
  ): void {
    const minDx = 48;
    const minDy = 46;
    const padX = 24;
    const padY = 24;
    const active = positions.filter((p) => p.visible);

    for (let iter = 0; iter < 8; iter++) {
      let moved = false;
      for (let i = 0; i < active.length; i++) {
        for (let j = i + 1; j < active.length; j++) {
          const a = active[i];
          const b = active[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const overlapX = minDx - Math.abs(dx);
          const overlapY = minDy - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            moved = true;
            if (overlapY <= overlapX) {
              const dir = dy === 0 ? (a.id === "monitor" ? 1 : -1) : Math.sign(dy);
              const shift = overlapY * 0.52;
              a.y = Math.max(padY, Math.min(H - padY, a.y - dir * shift));
              b.y = Math.max(padY, Math.min(H - padY, b.y + dir * shift));
            } else {
              const dir = dx === 0 ? 1 : Math.sign(dx);
              const shift = overlapX * 0.52;
              a.x = Math.max(padX, Math.min(W - padX, a.x - dir * shift));
              b.x = Math.max(padX, Math.min(W - padX, b.x + dir * shift));
            }
          }
        }
      }
      if (!moved) break;
    }
  }

  /**
   * 仅在布局/尺寸/视口/切场景/揭示画布事件中读取一次 DOM 几何，
   * 彻底消除 requestAnimationFrame 内的 getBoundingClientRect 强制同步重排。
   */
  private measureStageLayout(): void {
    const hostRect = this.studioHud.getBoundingClientRect();
    if (hostRect.width <= 0 || hostRect.height <= 0) {
      this.hudMetrics.valid = false;
      return;
    }
    this.hudMetrics.hostW = hostRect.width;
    this.hudMetrics.hostH = hostRect.height;
    if (this.canvasEl && !this.canvasHost.hidden) {
      const cRect = this.canvasEl.getBoundingClientRect();
      this.hudMetrics.canvasRelX = cRect.left - hostRect.left;
      this.hudMetrics.canvasRelY = cRect.top - hostRect.top;
      this.hudMetrics.canvasW = cRect.width;
      this.hudMetrics.canvasH = cRect.height;
    } else {
      this.hudMetrics.canvasRelX = 0;
      this.hudMetrics.canvasRelY = 0;
      this.hudMetrics.canvasW = hostRect.width;
      this.hudMetrics.canvasH = hostRect.height;
    }
    this.hudMetrics.valid = true;
  }

  /**
   * 定位 Scene A 四个热点：
   * - 实时 WebGL 模式：按 R3-handoff 投影算法基于缓存几何映射到 canvas CSS 矩形（rAF 内零重排，translate3d 更新）；
   * - 静态海报模式：按 object-fit: contain 实绘矩形反算，并在窄宽下应用避让偏移确保零重叠且 >=44x44。
   */
  private updateStudioHotspots(force = false): void {
    if (this.currentScene !== "studio") return;
    if (!this.hudMetrics.valid) return;
    const W = this.hudMetrics.hostW;
    const H = this.hudMetrics.hostH;
    if (W <= 0 || H <= 0) return;

    const webglActive = !this.canvasHost.hidden && this.canvasEl && this.controller?.getProjectedAnchors;
    if (webglActive) {
      const projected = this.controller!.getProjectedAnchors!();
      if (!projected) return;
      const cw = this.hudMetrics.canvasW;
      const ch = this.hudMetrics.canvasH;
      if (cw <= 0 || ch <= 0) return;

      const positions: { id: StudioHotspotId; x: number; y: number; visible: boolean }[] = [];
      for (const id of ["monitor", "server", "coreBox", "pet"] as const) {
        const a = projected[id];
        const x = this.hudMetrics.canvasRelX + a.u * cw;
        const y = this.hudMetrics.canvasRelY + a.v * ch;
        positions.push({ id, x, y, visible: a.visible });
      }
      this.separateHotspots(positions, W, H);

      const sigParts = positions.map(
        (p) => `${p.id}:${Math.round(p.x * 4)},${Math.round(p.y * 4)},${p.visible ? 1 : 0}`
      );
      const sig = `gl|${sigParts.join(";")}`;
      if (!force && sig === this.lastHotspotSig) return;
      this.lastHotspotSig = sig;

      for (const p of positions) {
        const btn = this.studioHotspotBtns.get(p.id)!;
        btn.hidden = !p.visible;
        btn.tabIndex = p.visible ? 0 : -1;
        if (p.visible) {
          btn.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }
      return;
    }

    // Static poster mode: compute exact object-fit: contain painted box
    const iw = this.posterImg.naturalWidth || 976;
    const ih = this.posterImg.naturalHeight || 905;
    const s = Math.min(W / iw, H / ih);
    const drawW = iw * s;
    const drawH = ih * s;
    const offX = (W - drawW) / 2;
    const offY = (H - drawH) / 2;

    // R3 narrow-width collision-avoidance offsets (CSS px)
    const offsets: Record<StudioHotspotId, readonly [number, number]> =
      drawW < 530
        ? { monitor: [0, -21], coreBox: [-6, 11], pet: [18, 11], server: [0, 0] }
        : drawW <= 619
          ? { monitor: [0, -9], coreBox: [-4, 5], pet: [7, 5], server: [0, 0] }
          : { monitor: [0, 0], coreBox: [0, 0], pet: [0, 0], server: [0, 0] };

    const positions: { id: StudioHotspotId; x: number; y: number; visible: boolean }[] = [];
    for (const id of ["monitor", "server", "coreBox", "pet"] as const) {
      const [u, v] = STUDIO_POSTER_UV[id];
      const [dx, dy] = offsets[id];
      const rawX = offX + u * drawW + dx;
      const rawY = offY + v * drawH + dy;
      const x = Math.max(24, Math.min(W - 24, rawX));
      const y = Math.max(24, Math.min(H - 24, rawY));
      positions.push({ id, x, y, visible: true });
    }
    this.separateHotspots(positions, W, H);

    const sigParts = positions.map((p) => `${p.id}:${Math.round(p.x * 4)},${Math.round(p.y * 4)}`);
    const sig = `st|${Math.round(W)}x${Math.round(H)}|${sigParts.join(";")}`;
    if (!force && sig === this.lastHotspotSig) return;
    this.lastHotspotSig = sig;

    for (const p of positions) {
      const btn = this.studioHotspotBtns.get(p.id)!;
      btn.hidden = false;
      btn.tabIndex = 0;
      btn.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  private revealWebGLCanvas(): void {
    if (this.posterFadeTimer !== undefined) {
      clearTimeout(this.posterFadeTimer);
      this.posterFadeTimer = undefined;
    }
    this.loadingEl.hidden = true;
    this.posterHost.classList.add("is-faded");
    this.posterFadeTimer = window.setTimeout(() => {
      if (!this.shouldUseStaticMode() && !this.webglFailed && !this.isRuntimeContextLost()) {
        this.posterHost.hidden = true;
      }
      this.posterFadeTimer = undefined;
    }, 190);
    this.measureStageLayout();
    this.updateStudioHotspots(true);
  }

  private showPosterHost(): void {
    if (this.posterFadeTimer !== undefined) {
      clearTimeout(this.posterFadeTimer);
      this.posterFadeTimer = undefined;
    }
    this.posterHost.hidden = false;
    this.posterHost.classList.remove("is-faded");
  }

  private isRuntimeContextLost(): boolean {
    if (!this.runtime) return false;
    try {
      return this.runtime.renderer.getContext().isContextLost();
    } catch {
      return true;
    }
  }

  private destroyWebGLRuntime(): void {
    this.stopLoop();
    this.disposeActiveScene();
    this.disposeSharedEnv();
    this.runtimePromise = null;
    if (this.runtime) {
      try {
        this.runtime.renderer.dispose();
      } catch {
        // Ignore teardown errors on lost context
      }
      this.runtime = null;
    }
    if (this.canvasEl) {
      this.canvasEl.remove();
      this.canvasEl = null;
    }
    this.canvasHost.replaceChildren();
  }

  private async syncModeAndMount(): Promise<void> {
    const token = ++this.loadToken;
    const useStatic = this.shouldUseStaticMode();
    const box = this.stageBoxEl;

    this.staticBadgeEl.hidden = !useStatic || this.webglFailed;
    this.staticBadgeEl.textContent = this.i18n.msg("scene.staticMode");
    this.deckCoreSliderRow.hidden = useStatic;
    this.updatePosterSource();
    this.setPetMood(this.petMood, this.petAudioLevel);

    // 严格门禁：移动端 / 减动效 / 低性能 / 暂停 / WebGL 失败必须在任何动态 import() 之前退出！
    if (useStatic) {
      this.stopLoop();
      this.disposeActiveScene();
      this.disposeSharedEnv();
      this.canvasHost.hidden = true;
      this.showPosterHost();
      this.loadingEl.hidden = true;
      this.errorEl.hidden = !this.webglFailed;
      box.dataset.sceneReady = this.webglFailed ? `${this.currentScene}:error` : `${this.currentScene}:static`;
      this.measureStageLayout();
      this.updateStudioHotspots(true);
      return;
    }

    box.dataset.sceneReady = `${this.currentScene}:loading`;
    this.showPosterHost();
    this.canvasHost.hidden = false;
    this.errorEl.hidden = true;
    this.loadingEl.hidden = false;

    try {
      const runtime = await this.ensureSingleWebGLRuntime(token);
      if (!runtime || token !== this.loadToken || this.shouldUseStaticMode()) return;
      if (runtime.renderer.getContext().isContextLost()) {
        throw new Error("WebGL context lost before mount");
      }

      let sceneModule: { createScene: (ctx: SceneMountContext) => InteractiveSceneController };
      let envTexture: ThreeTypes.Texture | null = null;
      if (this.currentScene === "studio") {
        // Scene A reuses single shared PMREM RoomEnvironment per WebGL context
        const [mod, envTex] = await Promise.all([
          import("../scenes/studioScene"),
          this.ensureSharedEnvTexture(runtime),
        ]);
        if (!envTex) {
          if (token !== this.loadToken || this.shouldUseStaticMode()) return;
          throw new Error("Shared PMREM environment unavailable");
        }
        sceneModule = mod;
        envTexture = envTex;
      } else if (this.currentScene === "core") {
        sceneModule = await import("../scenes/coreScene");
      } else {
        sceneModule = await import("../scenes/petScene");
      }

      if (token !== this.loadToken || this.shouldUseStaticMode()) return;
      if (runtime.renderer.getContext().isContextLost()) {
        throw new Error("WebGL context lost after module import");
      }

      this.disposeActiveScene();

      // Ensure B/C always start with clean exposure & zero warm env bleed
      if (this.currentScene !== "studio") {
        runtime.scene.environment = null;
        runtime.scene.environmentIntensity = 1;
        runtime.renderer.toneMappingExposure = 1.08;
        runtime.renderer.shadowMap.enabled = false;
      }

      const width = Math.max(300, this.canvasHost.clientWidth || 680);
      const height = Math.max(300, this.canvasHost.clientHeight || 560);
      runtime.renderer.setSize(width, height, false);

      const isAsyncStudio = this.currentScene === "studio";
      const ctrl = sceneModule.createScene({
        scene: runtime.scene,
        camera: runtime.camera,
        renderer: runtime.renderer,
        width,
        height,
        getSharedEnvTexture: () => envTexture!,
        onSceneAssetsReady: () => {
          if (token !== this.loadToken || this.shouldUseStaticMode()) return;
          if (runtime.renderer.getContext().isContextLost()) {
            this.enterWebGLErrorState();
            return;
          }
          this.revealWebGLCanvas();
          box.dataset.sceneReady = `${this.currentScene}:webgl`;
        },
        onSceneAssetsError: () => {
          if (token !== this.loadToken) return;
          this.enterWebGLErrorState();
        },
        onStudioHotspot: (id) => this.opts.onStudioHotspot(id, null),
        onCoreLayerSelect: (layer) => {
          this.setCoreLayer(layer);
          this.opts.onCoreLayerSelect(layer);
        },
        onPetInteract: () => this.opts.onPetChatTrigger(null),
      });

      this.controller = ctrl;

      // Setup smooth 520ms interruptible camera ease-in for Perspective B/C scenes
      if (!ctrl.getActiveCamera) {
        this.cameraTargetPos = {
          x: runtime.camera.position.x,
          y: runtime.camera.position.y,
          z: runtime.camera.position.z,
        };
        this.cameraStartPos = {
          x: runtime.camera.position.x * 1.14,
          y: runtime.camera.position.y * 1.1,
          z: runtime.camera.position.z * 1.14,
        };
        this.transitionProgress = 0;
      } else {
        this.transitionProgress = 1;
      }

      if (this.currentScene === "studio" && this.studioHighlight) {
        ctrl.setHighlightedTarget?.(this.studioHighlight, this.studioHighlightProjectId);
      } else if (this.currentScene === "core") {
        ctrl.setExplode?.(this.coreExplode);
        ctrl.setHighlightedTarget?.(this.coreLayer);
      } else if (this.currentScene === "pet") {
        ctrl.setPetMood?.(this.petMood, this.petAudioLevel);
      }

      ctrl.update(0.016, this.elapsed, this.pointer);
      const activeCam = ctrl.getActiveCamera?.() ?? runtime.camera;
      runtime.renderer.render(runtime.scene, activeCam);
      if (runtime.renderer.getContext().isContextLost()) {
        throw new Error("WebGL context lost after first frame render");
      }

      this.measureStageLayout();
      if (!isAsyncStudio) {
        this.revealWebGLCanvas();
        box.dataset.sceneReady = `${this.currentScene}:webgl`;
      } else {
        this.updateStudioHotspots(true);
      }

      if (!document.hidden) {
        this.startLoop();
      }
    } catch {
      if (token !== this.loadToken) return;
      if (this.isRuntimeContextLost()) {
        this.destroyWebGLRuntime();
      }
      this.enterWebGLErrorState();
    }
  }

  private enterWebGLErrorState(): void {
    this.webglFailed = true;
    this.stopLoop();
    this.disposeActiveScene();
    this.disposeSharedEnv();
    this.deckCoreSliderRow.hidden = true;
    this.loadingEl.hidden = true;
    this.canvasHost.hidden = true;
    this.showPosterHost();
    this.errorEl.hidden = false;
    this.stageBoxEl.dataset.sceneReady = `${this.currentScene}:error`;
    this.measureStageLayout();
    this.updateStudioHotspots(true);
  }

  private async ensureSharedEnvTexture(runtime: ThreeRuntime): Promise<ThreeTypes.Texture | null> {
    if (runtime.envTarget && !runtime.renderer.getContext().isContextLost()) {
      return runtime.envTarget.texture;
    }
    if (this.envTargetPromise) return this.envTargetPromise;

    const pending = (async () => {
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (
        this.destroyed ||
        this.shouldUseStaticMode() ||
        this.webglFailed ||
        this.runtime !== runtime ||
        runtime.renderer.getContext().isContextLost()
      ) {
        return null;
      }
      if (runtime.envTarget) return runtime.envTarget.texture;

      let pmrem: ThreeTypes.PMREMGenerator | null = null;
      let roomEnv: InstanceType<typeof RoomEnvironment> | null = null;
      let target: ThreeTypes.WebGLRenderTarget | null = null;
      try {
        pmrem = new runtime.THREE.PMREMGenerator(runtime.renderer);
        roomEnv = new RoomEnvironment();
        target = pmrem.fromScene(roomEnv, 0.04);
      } finally {
        try {
          roomEnv?.dispose();
        } finally {
          pmrem?.dispose();
        }
      }

      const contextLost = (() => {
        try {
          return runtime.renderer.getContext().isContextLost();
        } catch {
          return true;
        }
      })();
      if (
        this.destroyed ||
        this.shouldUseStaticMode() ||
        this.webglFailed ||
        this.runtime !== runtime ||
        contextLost
      ) {
        target.dispose();
        return null;
      }
      runtime.envTarget = target;
      return target.texture;
    })()
      .then((tex) => {
        if (this.envTargetPromise === pending && !tex) {
          this.envTargetPromise = null;
        }
        return tex;
      })
      .catch((err) => {
        if (this.envTargetPromise === pending) {
          this.envTargetPromise = null;
        }
        throw err;
      });

    this.envTargetPromise = pending;
    return pending;
  }

  private disposeSharedEnv(): void {
    this.envTargetPromise = null;
    if (this.runtime?.envTarget) {
      this.runtime.scene.environment = null;
      this.runtime.envTarget.dispose();
      this.runtime.envTarget = null;
    }
  }

  private async ensureSingleWebGLRuntime(expectedToken: number): Promise<ThreeRuntime | null> {
    if (this.runtime) {
      if (!this.isRuntimeContextLost()) return this.runtime;
      this.destroyWebGLRuntime();
    }
    if (this.runtimePromise) return this.runtimePromise;

    this.runtimePromise = (async () => {
      const THREE = await import("three");
      if (this.destroyed || this.shouldUseStaticMode()) {
        return null;
      }
      if (this.runtime && !this.isRuntimeContextLost()) return this.runtime;

      const canvas = document.createElement("canvas");
      canvas.className = "stage-webgl-canvas";
      canvas.setAttribute("aria-hidden", "true");

      canvas.addEventListener("webglcontextlost", (ev) => {
        ev.preventDefault();
        if (this.canvasEl !== canvas) return;
        this.enterWebGLErrorState();
      });

      canvas.addEventListener("webglcontextrestored", () => {
        if (this.canvasEl !== canvas) return;
        this.webglFailed = false;
        this.errorEl.hidden = true;
        void this.syncModeAndMount();
      });

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
      if (renderer.getContext().isContextLost()) {
        renderer.dispose();
        canvas.remove();
        throw new Error("Created WebGL context is already lost");
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

      this.canvasHost.replaceChildren(canvas);
      this.canvasEl = canvas;
      this.runtime = { THREE, renderer, scene, camera, envTarget: null };
      return this.runtime;
    })()
      .then((rt) => {
        if (!rt) this.runtimePromise = null;
        return rt;
      })
      .catch((err) => {
        this.runtimePromise = null;
        throw err;
      });

    const rt = await this.runtimePromise;
    if (expectedToken !== this.loadToken || this.shouldUseStaticMode()) {
      return null;
    }
    if (rt && rt.renderer.getContext().isContextLost()) {
      this.destroyWebGLRuntime();
      throw new Error("WebGL runtime context lost after creation");
    }
    return rt;
  }

  private disposeActiveScene(): void {
    if (this.controller) {
      this.controller.dispose();
      this.controller = null;
    }
    this.runtime?.renderer.renderLists.dispose();
  }

  private startLoop(): void {
    if (this.rafId !== 0 || !this.runtime || !this.controller) return;
    this.lastTick = performance.now();
    const tick = (now: number) => {
      if (
        this.shouldUseStaticMode() ||
        document.hidden ||
        !this.runtime ||
        !this.controller ||
        this.isRuntimeContextLost()
      ) {
        this.rafId = 0;
        return;
      }
      const dt = Math.min((now - this.lastTick) / 1000, 0.08);
      this.lastTick = now;
      this.elapsed += dt;

      if (!this.controller.getActiveCamera && this.transitionProgress < 1) {
        this.transitionProgress = Math.min(1, this.transitionProgress + dt / 0.52);
        const ease = 1 - Math.pow(1 - this.transitionProgress, 3);
        this.runtime.camera.position.set(
          this.cameraStartPos.x + (this.cameraTargetPos.x - this.cameraStartPos.x) * ease,
          this.cameraStartPos.y + (this.cameraTargetPos.y - this.cameraStartPos.y) * ease,
          this.cameraStartPos.z + (this.cameraTargetPos.z - this.cameraStartPos.z) * ease
        );
      }

      this.controller.update(dt, this.elapsed, this.pointer);
      const activeCam = this.controller.getActiveCamera?.() ?? this.runtime.camera;
      this.runtime.renderer.render(this.runtime.scene, activeCam);
      if (this.currentScene === "studio") {
        this.updateStudioHotspots(false);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== 0) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private handleResize(): void {
    if (this.runtime && this.controller && !this.canvasHost.hidden && !this.isRuntimeContextLost()) {
      const width = Math.max(200, this.canvasHost.clientWidth);
      const height = Math.max(200, this.canvasHost.clientHeight);
      this.runtime.renderer.setSize(width, height, false);
      this.controller.resize(width, height);
      if (this.rafId === 0 && !this.shouldUseStaticMode()) {
        const activeCam = this.controller.getActiveCamera?.() ?? this.runtime.camera;
        this.runtime.renderer.render(this.runtime.scene, activeCam);
      }
    }
    this.measureStageLayout();
    if (this.currentScene === "studio") {
      this.updateStudioHotspots(true);
    }
  }

  syncLocale(): void {
    this.el.setAttribute("aria-label", this.i18n.msg("scene.stageLabel"));
    this.el.querySelector("[data-loading-text]")!.textContent = this.i18n.msg("scene.loading");
    this.errorTextEl.textContent = this.i18n.msg("scene.error");
    this.retryBtn.textContent = this.i18n.msg("scene.retry");
    this.posterRetryBtn.textContent = this.i18n.msg("studio.poster.retry");
    this.staticBadgeEl.textContent = this.i18n.msg("scene.staticMode");

    this.deckStudioTitle.textContent = this.i18n.msg("scene.studioSubtitle");
    this.deckStudioHint.textContent = this.i18n.msg("scene.dragHint");
    this.el.querySelector("[data-deck-talk-text]")!.textContent = this.i18n.msg("assistant.open");
    this.backBtn.textContent = `← ${this.i18n.msg("scene.back")}`;

    for (const id of ["monitor", "coreBox", "pet", "server"] as const) {
      const objLabel = this.i18n.msg(`studio.object.${id}` as const);
      const ariaLabel = this.i18n.msg("studio.hotspot.projects", {
        object: objLabel,
        count: HOTSPOT_PROJECT_COUNTS[id],
      });
      const btn = this.studioHotspotBtns.get(id)!;
      btn.setAttribute("aria-label", ariaLabel);
      btn.querySelector(`[data-hs-label="${id}"]`)!.textContent = `${objLabel} (${HOTSPOT_PROJECT_COUNTS[id]})`;
    }

    for (const layer of CORE_LAYERS) {
      const btn = this.coreLayerButtons.get(layer.id)!;
      const shortText = this.i18n.msg(CORE_SHORT_KEYS[layer.id]);
      btn.querySelector(`[data-core-short="${layer.id}"]`)!.textContent = shortText;
      btn.setAttribute("aria-label", this.i18n.msg(layer.titleKey as "core.layer.lid"));
    }

    this.coreAssembleLabel.textContent = this.i18n.msg("scene.assemble");
    this.coreExplodeLabel.textContent = this.i18n.msg("scene.explode");
    this.coreSlider.setAttribute("aria-label", this.i18n.msg("scene.explode"));
    this.coreResetBtn.textContent = this.i18n.msg("scene.reset");
    this.updatePosterSource();
    this.updateCoreHudLabels();
    this.setPetMood(this.petMood, this.petAudioLevel);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.mediaWatchTimer !== undefined) {
      clearInterval(this.mediaWatchTimer);
      this.mediaWatchTimer = undefined;
    }
    if (this.posterFadeTimer !== undefined) {
      clearTimeout(this.posterFadeTimer);
      this.posterFadeTimer = undefined;
    }
    this.resizeObserver?.disconnect();
    this.destroyWebGLRuntime();
  }
}
