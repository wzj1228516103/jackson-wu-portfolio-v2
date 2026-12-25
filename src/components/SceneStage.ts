import type * as ThreeTypes from "three";
import { CORE_LAYERS } from "../data/portfolioData";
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
}

const POSTER_PATHS: Record<SceneId, string> = {
  studio: "/scenes/studio-poster.webp",
  core: "/scenes/core-poster.webp",
  pet: "/scenes/pet-poster.webp",
};

const CORE_SHORT_KEYS: Record<CoreLayerId, "core.short.lid" | "core.short.heatsink" | "core.short.processor" | "core.short.base"> = {
  lid: "core.short.lid",
  heatsink: "core.short.heatsink",
  processor: "core.short.processor",
  base: "core.short.base",
};

export class SceneStage {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private canvasHost!: HTMLElement;
  private canvasEl: HTMLCanvasElement | null = null;
  private posterImg!: HTMLImageElement;
  private posterHost!: HTMLElement;
  private loadingEl!: HTMLElement;
  private errorEl!: HTMLElement;
  private errorTextEl!: HTMLElement;
  private retryBtn!: HTMLButtonElement;
  private staticBadgeEl!: HTMLElement;

  // Scene A HUD (4 R2 hotspots)
  private studioHud!: HTMLElement;
  private studioHotspotBtns = new Map<StudioHotspotId, HTMLButtonElement>();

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

  // Interactive & fallback state
  private currentScene: SceneId = "studio";
  private studioHighlight: StudioHotspotId | null = null;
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
          <img class="stage-poster-img" data-poster-img alt="" decoding="async" />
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

        <!-- Scene A: 4 R2 Hotspots (Monitor / CoreBox / Pet / Server) -->
        <div class="stage-hud hud-studio" data-hud-studio>
          <button type="button" class="studio-spot spot-monitor" data-hotspot="monitor">
            <span class="spot-dot" aria-hidden="true">+</span>
            <span class="spot-tip" data-hs-label="monitor"></span>
          </button>
          <button type="button" class="studio-spot spot-coreBox" data-hotspot="coreBox">
            <span class="spot-dot" aria-hidden="true">+</span>
            <span class="spot-tip" data-hs-label="coreBox"></span>
          </button>
          <button type="button" class="studio-spot spot-pet" data-hotspot="pet">
            <span class="spot-dot" aria-hidden="true">+</span>
            <span class="spot-tip" data-hs-label="pet"></span>
          </button>
          <button type="button" class="studio-spot spot-server" data-hotspot="server">
            <span class="spot-dot" aria-hidden="true">+</span>
            <span class="spot-tip" data-hs-label="server"></span>
          </button>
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
    this.posterImg = this.el.querySelector("[data-poster-img]")!;
    this.loadingEl = this.el.querySelector("[data-stage-loading]")!;
    this.errorEl = this.el.querySelector("[data-stage-error]")!;
    this.errorTextEl = this.el.querySelector("[data-error-text]")!;
    this.retryBtn = this.el.querySelector("[data-retry-btn]")!;
    this.staticBadgeEl = this.el.querySelector("[data-static-badge]")!;

    this.studioHud = this.el.querySelector("[data-hud-studio]")!;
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
      this.webglFailed = false;
      this.errorEl.hidden = true;
      void this.syncModeAndMount();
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
    this.resizeObserver.observe(this.canvasHost);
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

  setStudioHighlight(target: StudioHotspotId | null): void {
    this.studioHighlight = target;
    for (const [id, btn] of this.studioHotspotBtns) {
      btn.classList.toggle("is-highlighted", id === target);
    }
    if (this.currentScene === "studio") {
      this.controller?.setHighlightedTarget?.(target);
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
    this.studioHud.hidden = this.currentScene !== "studio";
    this.coreHud.hidden = this.currentScene !== "core";
    this.petHud.hidden = this.currentScene !== "pet";

    this.deckStudio.hidden = this.currentScene !== "studio";
    this.deckCore.hidden = this.currentScene !== "core";
    this.deckPet.hidden = this.currentScene !== "pet";
    this.talkBtn.hidden = this.currentScene === "pet";

    this.updateCoreHudLabels();
    this.setPetMood(this.petMood, this.petAudioLevel);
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

  private updatePosterSource(): void {
    const src = POSTER_PATHS[this.currentScene];
    if (this.posterImg.getAttribute("src") !== src) {
      this.posterImg.src = src;
    }
    this.posterImg.alt = this.i18n.msg(`scene.${this.currentScene}` as "scene.studio");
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

    if (useStatic) {
      this.stopLoop();
      this.disposeActiveScene();
      this.canvasHost.hidden = true;
      this.posterHost.hidden = false;
      this.loadingEl.hidden = true;
      box.dataset.sceneReady = `${this.currentScene}:static`;
      return;
    }

    box.dataset.sceneReady = `${this.currentScene}:loading`;
    this.posterHost.hidden = false;
    this.canvasHost.hidden = false;
    this.errorEl.hidden = true;
    this.loadingEl.hidden = false;

    try {
      const runtime = await this.ensureSingleWebGLRuntime(token);
      if (!runtime || token !== this.loadToken || this.shouldUseStaticMode()) return;

      let sceneModule: { createScene: (ctx: SceneMountContext) => InteractiveSceneController };
      if (this.currentScene === "studio") {
        sceneModule = await import("../scenes/studioScene");
      } else if (this.currentScene === "core") {
        sceneModule = await import("../scenes/coreScene");
      } else {
        sceneModule = await import("../scenes/petScene");
      }

      if (token !== this.loadToken || this.shouldUseStaticMode()) return;

      this.disposeActiveScene();

      const width = Math.max(300, this.canvasHost.clientWidth || 680);
      const height = Math.max(300, this.canvasHost.clientHeight || 560);
      runtime.renderer.setSize(width, height, false);

      const ctrl = sceneModule.createScene({
        scene: runtime.scene,
        camera: runtime.camera,
        renderer: runtime.renderer,
        width,
        height,
        onStudioHotspot: (id) => this.opts.onStudioHotspot(id, null),
        onCoreLayerSelect: (layer) => {
          this.setCoreLayer(layer);
          this.opts.onCoreLayerSelect(layer);
        },
        onPetInteract: () => this.opts.onPetChatTrigger(null),
      });

      this.controller = ctrl;

      // Setup smooth 520ms interruptible camera ease-in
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

      if (this.currentScene === "studio" && this.studioHighlight) {
        ctrl.setHighlightedTarget?.(this.studioHighlight);
      } else if (this.currentScene === "core") {
        ctrl.setExplode?.(this.coreExplode);
        ctrl.setHighlightedTarget?.(this.coreLayer);
      } else if (this.currentScene === "pet") {
        ctrl.setPetMood?.(this.petMood, this.petAudioLevel);
      }

      ctrl.update(0.016, this.elapsed, this.pointer);
      runtime.renderer.render(runtime.scene, runtime.camera);
      this.loadingEl.hidden = true;
      this.posterHost.hidden = true;
      box.dataset.sceneReady = `${this.currentScene}:webgl`;

      if (!document.hidden) {
        this.startLoop();
      }
    } catch {
      if (token !== this.loadToken) return;
      this.webglFailed = true;
      this.stopLoop();
      this.disposeActiveScene();
      this.deckCoreSliderRow.hidden = true;
      this.loadingEl.hidden = true;
      this.canvasHost.hidden = true;
      this.posterHost.hidden = false;
      this.errorEl.hidden = false;
      box.dataset.sceneReady = `${this.currentScene}:error`;
    }
  }

  private async ensureSingleWebGLRuntime(expectedToken: number): Promise<ThreeRuntime | null> {
    if (this.runtime) return this.runtime;
    if (this.runtimePromise) return this.runtimePromise;

    this.runtimePromise = (async () => {
      const THREE = await import("three");
      if (this.destroyed || this.shouldUseStaticMode()) {
        return null;
      }
      if (this.runtime) return this.runtime;

      const canvas = document.createElement("canvas");
      canvas.className = "stage-webgl-canvas";
      canvas.setAttribute("aria-hidden", "true");

      canvas.addEventListener("webglcontextlost", (ev) => {
        ev.preventDefault();
        this.stopLoop();
        this.webglFailed = true;
        this.deckCoreSliderRow.hidden = true;
        this.canvasHost.hidden = true;
        this.posterHost.hidden = false;
        this.errorEl.hidden = false;
        this.stageBoxEl.dataset.sceneReady = `${this.currentScene}:error`;
      });

      canvas.addEventListener("webglcontextrestored", () => {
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

      this.canvasHost.replaceChildren(canvas);
      this.canvasEl = canvas;
      this.runtime = { THREE, renderer, scene, camera };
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
      if (this.shouldUseStaticMode() || document.hidden || !this.runtime || !this.controller) {
        this.rafId = 0;
        return;
      }
      const dt = Math.min((now - this.lastTick) / 1000, 0.05);
      this.lastTick = now;
      this.elapsed += dt;

      if (this.transitionProgress < 1) {
        this.transitionProgress = Math.min(1, this.transitionProgress + dt / 0.52);
        const ease = 1 - Math.pow(1 - this.transitionProgress, 3);
        this.runtime.camera.position.set(
          this.cameraStartPos.x + (this.cameraTargetPos.x - this.cameraStartPos.x) * ease,
          this.cameraStartPos.y + (this.cameraTargetPos.y - this.cameraStartPos.y) * ease,
          this.cameraStartPos.z + (this.cameraTargetPos.z - this.cameraStartPos.z) * ease
        );
      }

      this.controller.update(dt, this.elapsed, this.pointer);
      this.runtime.renderer.render(this.runtime.scene, this.runtime.camera);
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
    if (!this.runtime || !this.controller || this.canvasHost.hidden) return;
    const width = Math.max(200, this.canvasHost.clientWidth);
    const height = Math.max(200, this.canvasHost.clientHeight);
    this.runtime.renderer.setSize(width, height, false);
    this.controller.resize(width, height);
    if (this.rafId === 0 && !this.shouldUseStaticMode()) {
      this.runtime.renderer.render(this.runtime.scene, this.runtime.camera);
    }
  }

  syncLocale(): void {
    this.el.setAttribute("aria-label", this.i18n.msg("scene.stageLabel"));
    this.el.querySelector("[data-loading-text]")!.textContent = this.i18n.msg("scene.loading");
    this.errorTextEl.textContent = this.i18n.msg("scene.error");
    this.retryBtn.textContent = this.i18n.msg("scene.retry");
    this.staticBadgeEl.textContent = this.i18n.msg("scene.staticMode");

    this.deckStudioTitle.textContent = this.i18n.msg("scene.studioSubtitle");
    this.deckStudioHint.textContent = this.i18n.msg("scene.dragHint");
    this.el.querySelector("[data-deck-talk-text]")!.textContent = this.i18n.msg("assistant.open");
    this.backBtn.textContent = `← ${this.i18n.msg("scene.back")}`;

    for (const id of ["monitor", "coreBox", "pet", "server"] as const) {
      const label = this.i18n.msg(`scene.hotspot.${id}` as const);
      const btn = this.studioHotspotBtns.get(id)!;
      btn.setAttribute("aria-label", label);
      btn.querySelector(`[data-hs-label="${id}"]`)!.textContent = label;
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
    this.updateCoreHudLabels();
    this.setPetMood(this.petMood, this.petAudioLevel);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.mediaWatchTimer !== undefined) {
      clearInterval(this.mediaWatchTimer);
      this.mediaWatchTimer = undefined;
    }
    this.stopLoop();
    this.disposeActiveScene();
    this.resizeObserver?.disconnect();
    this.runtimePromise = null;
    if (this.runtime) {
      this.runtime.renderer.dispose();
      this.runtime = null;
    }
    this.canvasEl?.remove();
  }
}
