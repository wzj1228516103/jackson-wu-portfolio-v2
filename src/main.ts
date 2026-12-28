import "./styles/main.css";
import { Assistant } from "./components/Assistant";
import { ProfilePanel } from "./components/ProfilePanel";
import { ProjectIndex } from "./components/ProjectIndex";
import { ProjectVideoDialog } from "./components/ProjectVideoDialog";
import { SceneStage } from "./components/SceneStage";
import { SceneSwitcher } from "./components/SceneSwitcher";
import { SiteHeader } from "./components/SiteHeader";
import { resolveCanonicalUrl } from "./config/siteConfig";
import { CORE_LAYERS, PROJECTS } from "./data/portfolioData";
import { I18nService } from "./i18n";
import type { CoreLayerId, ProjectItem, SceneId, StudioHotspotId } from "./types";

async function bootstrap(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) return;

  const i18n = new I18nService();
  await i18n.init();

  // 统一消费 SITE_CONFIG.siteOrigin 同步规范 canonical / og:url
  const canonicalHref = resolveCanonicalUrl(
    window.location.pathname === "/index.html" ? "/" : window.location.pathname
  );
  const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.href = canonicalHref;
  const ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
  if (ogUrlMeta) ogUrlMeta.content = canonicalHref;

  let currentScene: SceneId = "studio";
  let previousNonPetScene: SceneId = "studio";
  let activeProject: ProjectItem = PROJECTS[0];
  let sceneTriggerEl: HTMLElement | null = null;

  const initialSceneParam = new URLSearchParams(window.location.search).get("scene");
  if (initialSceneParam === "core" || initialSceneParam === "pet" || initialSceneParam === "studio") {
    currentScene = initialSceneParam;
  }

  function applySceneAttributes(scene: SceneId): void {
    document.documentElement.dataset.view = scene;
    document.documentElement.dataset.scene = scene;
  }
  applySceneAttributes(currentScene);

  // Video dialog (12 projects + 64s tour)
  const videoDialog = new ProjectVideoDialog({
    i18n,
    onJumpToDetail: (projectId) => {
      profilePanel.scrollToAnchor(`#${projectId}`);
    },
  });
  document.body.appendChild(videoDialog.el);

  // Switch scene while preserving selected project, chat log, input draft, and reading scroll!
  function switchScene(next: SceneId, trigger: HTMLElement | null): void {
    if (next === currentScene) {
      // 同视角重复点击（如重复点「全景」或品牌 Logo）：短路场景重载，仅保留必要的面板收展副作用
      if (next === "pet") {
        assistant.setExpanded(true);
      } else {
        assistant.setExpanded(false);
      }
      return;
    }
    if (next !== "studio" && trigger) {
      sceneTriggerEl = trigger;
    }
    if (next === "pet") {
      previousNonPetScene = currentScene;
    }
    currentScene = next;
    applySceneAttributes(next);
    header.setScene(next);
    switcher.setScene(next);
    void stage.setScene(next);

    // R2: In Scene C (pet), right column switches to full-height ChatPanel;
    // switching back to A/B restores ProfilePanel (scrollTop & active tab) while keeping chat log & draft!
    if (next === "pet") {
      assistant.setExpanded(true);
    } else {
      assistant.setExpanded(false);
    }
  }

  // Scene Switcher (lives in center of R2 SiteHeader)
  const switcher = new SceneSwitcher({
    i18n,
    onSelect: (scene, trigger) => switchScene(scene, trigger),
  });

  // Header
  const header = new SiteHeader({
    i18n,
    switcherEl: switcher.el,
    onBrandClick: () => switchScene("studio", null),
    onOpenTour: (trigger) => videoDialog.openTour(trigger),
    onChangeLocale: (locale) => {
      void i18n.setLocale(locale);
    },
    onToggleMotion: () => {
      const paused = stage.toggleMotionPause();
      header.setMotionPaused(paused, stage.isSystemReducedMotion);
    },
  });

  // Assistant (reuses api.jacksonwu.site + Web Speech API voice input)
  const assistant = new Assistant({
    i18n,
    onMoodChange: (mood, level = 0) => {
      stage.setPetMood(mood, level);
    },
    onExpandedChange: (expanded) => {
      profilePanel.setVisible(!expanded);
      rightCol.classList.toggle("is-chat-open", expanded);
    },
    onBackToStudio: () => {
      switchScene(previousNonPetScene === "pet" ? "studio" : previousNonPetScene, null);
    },
  });

  // Central 3D Scene Stage (single WebGL pipeline + lazy per-scene chunks + R3 Scene A + WebP/AVIF fallback)
  const stage = new SceneStage({
    i18n,
    onStudioHotspot: (id: StudioHotspotId, trigger) => {
      if (trigger) {
        // 热点按钮单击：按 6/3/1/2 切换同组项目筛选，再次点选或点「清除筛选」恢复 12 项
        const nextFilter = projectIndex.toggleStudioTargetFilter(id);
        stage.setActiveStudioFilter(nextFilter);
        stage.setStudioHighlight(nextFilter ?? activeProject.studioTarget, nextFilter ? null : activeProject.id);
        return;
      }
      // 3D 画布直接点击物件：保持既有快捷交互体验
      if (id === "coreBox") {
        switchScene("core", null);
      } else if (id === "pet") {
        switchScene("pet", null);
      } else if (id === "server") {
        profilePanel.scrollToAnchor("#skills");
      } else {
        profilePanel.scrollToAnchor(`#${activeProject.id}`);
      }
    },
    onCoreLayerSelect: (layer: CoreLayerId) => {
      const layerMeta = CORE_LAYERS.find((l) => l.id === layer);
      const matchingProject =
        PROJECTS.find((p) => p.id === layerMeta?.defaultProjectId) ??
        PROJECTS.find((p) => p.coreLayer === layer);
      if (matchingProject) {
        activeProject = matchingProject;
        projectIndex.setSelectedProject(matchingProject.id, true);
      }
    },
    onPetChatTrigger: (trigger) => {
      if (currentScene !== "pet") {
        switchScene("pet", trigger);
      }
      assistant.focusComposer();
    },
    onVoiceToggle: () => {
      assistant.toggleVoiceInput();
    },
    onBackToStudio: () => {
      switchScene("studio", null);
    },
    onMotionStateChange: (paused, systemReduced) => {
      header.setMotionPaused(paused, systemReduced);
    },
  });

  // Left Column: Project Index (12 real projects)
  const projectIndex = new ProjectIndex({
    i18n,
    onSelectProject: (project) => {
      activeProject = project;
      stage.setStudioHighlight(project.studioTarget, project.id);
      stage.setCoreLayer(project.coreLayer);
      if (assistant.isExpanded) {
        assistant.setExpanded(false);
      }
      profilePanel.scrollToAnchor(`#${project.id}`);
    },
    onHoverProject: (project) => {
      if (project) {
        stage.setStudioHighlight(project.studioTarget, project.id);
        if (currentScene === "core") stage.setCoreLayer(project.coreLayer);
      } else {
        const activeFilter = projectIndex.getStudioTargetFilter();
        stage.setStudioHighlight(activeFilter ?? activeProject.studioTarget, activeFilter ? null : activeProject.id);
      }
    },
    onPlayDemo: (project, trigger) => {
      activeProject = project;
      videoDialog.openProject(project, trigger);
    },
    onCountChange: (count) => header.setProjectCount(count),
    onStudioFilterChange: (target) => {
      stage.setActiveStudioFilter(target);
      stage.setStudioHighlight(target ?? activeProject.studioTarget, target ? null : activeProject.id);
    },
  });

  // Right Column: Profile Panel + Assistant
  const profilePanel = new ProfilePanel({
    i18n,
    onPlayProjectDemo: (project, trigger) => videoDialog.openProject(project, trigger),
    onSelectProject: (project) => {
      activeProject = project;
      projectIndex.setSelectedProject(project.id);
      stage.setStudioHighlight(project.studioTarget, project.id);
      stage.setCoreLayer(project.coreLayer);
    },
  });

  // Mobile floating Pet FAB (shown when stage scrolls out of viewport on mobile <=800px)
  const petFab = document.createElement("button");
  petFab.type = "button";
  petFab.id = "pet-fab";
  petFab.className = "pet-floating-fab";
  petFab.hidden = true;
  petFab.innerHTML = `<img src="/scenes/pet-avatar.webp" alt="" width="36" height="36" decoding="async" /><span data-fab-label></span>`;
  petFab.addEventListener("click", () => {
    switchScene("pet", petFab);
    assistant.focusComposer();
    assistant.scrollComposerIntoView();
  });

  let stageIntersecting = true;
  const mobileFabQuery = window.matchMedia("(max-width: 800px)");
  const computeStageIntersecting = (): boolean => {
    const rect = stage.stageBoxEl.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > 24 && rect.top < window.innerHeight;
  };
  const syncPetFabVisibility = () => {
    petFab.hidden = !mobileFabQuery.matches || stageIntersecting;
  };
  mobileFabQuery.addEventListener("change", () => {
    stageIntersecting = computeStageIntersecting();
    syncPetFabVisibility();
  });
  window.addEventListener(
    "scroll",
    () => {
      stageIntersecting = computeStageIntersecting();
      syncPetFabVisibility();
    },
    { passive: true }
  );
  window.addEventListener("resize", () => {
    stageIntersecting = computeStageIntersecting();
    syncPetFabVisibility();
  });

  const fabObserver = new IntersectionObserver(
    ([entry]) => {
      stageIntersecting = entry.isIntersecting;
      syncPetFabVisibility();
    },
    { threshold: 0.08 }
  );

  // Assemble clean R2 layout: 80px Header (Brand | SceneSwitcher | Actions) + 3-column Main (23:51:26)
  const skipLink = document.createElement("a");
  skipLink.className = "skip-link";
  skipLink.href = "#profile";
  skipLink.textContent = i18n.t("跳到简历");

  const mainEl = document.createElement("main");
  mainEl.className = "v2-layout";

  const centerCol = document.createElement("div");
  centerCol.className = "stage-column";
  centerCol.append(stage.el);

  const rightCol = document.createElement("div");
  rightCol.className = "right-column";
  rightCol.append(profilePanel.el, assistant.el);

  mainEl.append(projectIndex.el, centerCol, rightCol);
  root.replaceChildren(skipLink, header.el, mainEl, petFab);
  fabObserver.observe(stage.stageBoxEl);

  function syncFabLocale(): void {
    const label = i18n.msg("assistant.open");
    petFab.querySelector("[data-fab-label]")!.textContent = label;
    petFab.setAttribute("aria-label", label);
  }
  syncFabLocale();

  i18n.onChange(() => {
    skipLink.textContent = i18n.t("跳到简历");
    header.syncLocale();
    switcher.syncLocale();
    stage.syncLocale();
    projectIndex.syncLocale();
    profilePanel.syncLocale();
    assistant.syncLocale();
    videoDialog.syncLocale();
    syncFabLocale();
  });

  // Keyboard Escape: close ChatPanel or return from B/C closeup back to Studio panorama & restore trigger focus
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (document.querySelector("dialog[open]")) return;
    if (assistant.isExpanded && currentScene !== "pet") {
      ev.preventDefault();
      assistant.setExpanded(false);
      return;
    }
    if (currentScene !== "studio") {
      ev.preventDefault();
      const backFocus = sceneTriggerEl;
      sceneTriggerEl = null;
      switchScene("studio", null);
      if (backFocus && backFocus.isConnected) backFocus.focus({ preventScroll: true });
      else switcher.focusTab("studio");
    }
  });

  function syncHash(): void {
    const hash = window.location.hash;
    if (!hash) return;
    if (hash === "#tour") {
      videoDialog.openTour(null);
      return;
    }
    if (hash === "#projects" || hash === "#work") {
      document.getElementById("work")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    const matchedProject = PROJECTS.find((p) => `#${p.id}` === hash);
    if (matchedProject) {
      activeProject = matchedProject;
      projectIndex.setSelectedProject(matchedProject.id);
      stage.setStudioHighlight(matchedProject.studioTarget);
      stage.setCoreLayer(matchedProject.coreLayer);
    }
    profilePanel.scrollToAnchor(hash);
  }

  window.addEventListener("hashchange", syncHash);

  header.setScene(currentScene);
  switcher.setScene(currentScene);
  header.setMotionPaused(stage.isMotionPaused, stage.isSystemReducedMotion);
  stage.setStudioHighlight(activeProject.studioTarget, activeProject.id);
  if (currentScene === "pet") {
    assistant.setExpanded(true);
  }
  await stage.init(currentScene);
  syncHash();
}

void bootstrap();
