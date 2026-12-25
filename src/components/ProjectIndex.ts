import { PROJECTS } from "../data/portfolioData";
import type { I18nService } from "../i18n";
import type { ProjectCategory, ProjectItem, StudioHotspotId } from "../types";

export interface ProjectIndexOptions {
  i18n: I18nService;
  onSelectProject: (project: ProjectItem) => void;
  onHoverProject: (project: ProjectItem | null) => void;
  onPlayDemo: (project: ProjectItem, trigger: HTMLElement) => void;
  onCountChange: (count: number) => void;
  onStudioFilterChange?: (target: StudioHotspotId | null) => void;
}

const CATEGORIES: readonly { id: ProjectCategory; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "ai", label: "AI 应用" },
  { id: "backend", label: "后端架构" },
  { id: "tools", label: "开源工具" },
  { id: "knowledge", label: "知识工程" },
  { id: "vision", label: "视觉推理" },
];

export class ProjectIndex {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private titleEl!: HTMLElement;
  private filtersEl!: HTMLElement;
  private searchInput!: HTMLInputElement;
  private statusEl!: HTMLElement;
  private listEl!: HTMLElement;
  private emptyEl!: HTMLElement;
  private emptyTextEl!: HTMLElement;
  private clearFilterBtn!: HTMLButtonElement;
  private cardMap = new Map<string, HTMLElement>();
  private filterButtons = new Map<ProjectCategory, HTMLButtonElement>();
  private stars: Record<string, number> = {};

  private activeCategory: ProjectCategory = "all";
  private activeStudioTarget: StudioHotspotId | null = null;
  private searchQuery = "";
  private activeProjectId: string = PROJECTS[0].id;
  private studioFilterBarEl!: HTMLElement;
  private studioFilterTextEl!: HTMLElement;
  private studioFilterClearBtn!: HTMLButtonElement;

  constructor(private opts: ProjectIndexOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("section");
    this.el.className = "project-index";
    this.el.id = "work";
    this.el.setAttribute("aria-labelledby", "work-title");
    this.renderShell();
    this.syncLocale();
    void this.loadStars();
  }

  private renderShell(): void {
    this.el.innerHTML = `
      <div class="project-index-head">
        <h2 class="section-label" id="work-title" data-work-title></h2>
        <span class="project-index-total" data-index-total>12</span>
      </div>
      <div class="project-search-wrap">
        <input type="search" class="project-search-input" data-project-search autocomplete="off" />
      </div>
      <div class="project-filters" role="group" data-project-filters></div>
      <div class="project-studio-filter-bar" data-studio-filter-bar hidden>
        <span data-studio-filter-text></span>
        <button type="button" class="studio-filter-clear-btn" data-studio-filter-clear></button>
      </div>
      <p id="filter-status" class="sr-only" role="status" aria-live="polite" data-filter-status></p>
      <div class="project-scroll" role="region" tabindex="0" data-project-scroll>
        <div class="project-list" data-project-list></div>
        <div class="project-empty" data-project-empty hidden>
          <p data-empty-text></p>
          <button type="button" class="clear-filter-btn" data-clear-filter></button>
        </div>
      </div>
    `;

    this.titleEl = this.el.querySelector("[data-work-title]")!;
    this.filtersEl = this.el.querySelector("[data-project-filters]")!;
    this.searchInput = this.el.querySelector("[data-project-search]")!;
    this.statusEl = this.el.querySelector("[data-filter-status]")!;
    this.listEl = this.el.querySelector("[data-project-list]")!;
    this.emptyEl = this.el.querySelector("[data-project-empty]")!;
    this.emptyTextEl = this.el.querySelector("[data-empty-text]")!;
    this.clearFilterBtn = this.el.querySelector("[data-clear-filter]")!;
    this.studioFilterBarEl = this.el.querySelector("[data-studio-filter-bar]")!;
    this.studioFilterTextEl = this.el.querySelector("[data-studio-filter-text]")!;
    this.studioFilterClearBtn = this.el.querySelector("[data-studio-filter-clear]")!;

    this.studioFilterClearBtn.addEventListener("click", () => {
      this.setStudioTargetFilter(null);
    });

    for (const cat of CATEGORIES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-chip";
      btn.dataset.filter = cat.id;
      btn.setAttribute("aria-pressed", String(cat.id === "all"));
      btn.addEventListener("click", () => {
        this.activeCategory = cat.id;
        this.applyFilters();
      });
      this.filterButtons.set(cat.id, btn);
      this.filtersEl.appendChild(btn);
    }

    this.searchInput.addEventListener("input", () => {
      this.searchQuery = this.searchInput.value.trim().toLowerCase();
      this.applyFilters();
    });

    this.clearFilterBtn.addEventListener("click", () => {
      this.clearFilters();
      this.searchInput.focus({ preventScroll: true });
    });

    for (const project of PROJECTS) {
      const card = this.createCard(project);
      this.cardMap.set(project.id, card);
      this.listEl.appendChild(card);
    }

    this.setSelectedProject(this.activeProjectId);
  }

  private createCard(project: ProjectItem): HTMLElement {
    const article = document.createElement("article");
    article.className = "project-card";
    article.dataset.projectId = project.id;
    article.dataset.category = project.categories.join(" ");

    const artHtml = project.coverImg
      ? `<img src="${project.coverImg}" alt="" loading="lazy" decoding="async" />`
      : `<div class="project-art-graphic art-${project.artKind}">
          <span class="art-note">${project.artNote}</span>
          <span class="art-word">${project.artWord}</span>
         </div>`;

    article.innerHTML = `
      <a class="project-card-main" href="#${project.id}" data-card-select>
        <div class="project-thumb" aria-hidden="true">${artHtml}</div>
        <div class="project-card-body">
          <div class="project-card-top">
            <span class="project-idx">${project.index}</span>
            <strong class="project-title" data-p-title></strong>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </div>
          <p class="project-stack" data-p-stack></p>
          <span class="project-stars" data-p-stars hidden></span>
        </div>
      </a>
      <button type="button" class="project-play-btn" data-card-play>
        <span aria-hidden="true">▶</span>
      </button>
    `;

    const selectLink = article.querySelector<HTMLAnchorElement>("[data-card-select]")!;
    const playBtn = article.querySelector<HTMLButtonElement>("[data-card-play]")!;

    selectLink.addEventListener("click", (ev) => {
      ev.preventDefault();
      this.setSelectedProject(project.id);
      this.opts.onSelectProject(project);
    });
    selectLink.addEventListener("pointerenter", () => this.opts.onHoverProject(project));
    selectLink.addEventListener("focus", () => this.opts.onHoverProject(project));
    article.addEventListener("pointerleave", () => this.opts.onHoverProject(null));

    playBtn.addEventListener("click", () => {
      this.setSelectedProject(project.id);
      this.opts.onPlayDemo(project, playBtn);
    });

    return article;
  }

  clearFilters(): void {
    this.activeCategory = "all";
    const hadStudioTarget = this.activeStudioTarget !== null;
    this.activeStudioTarget = null;
    this.searchQuery = "";
    this.searchInput.value = "";
    this.applyFilters();
    if (hadStudioTarget) this.opts.onStudioFilterChange?.(null);
  }

  getStudioTargetFilter(): StudioHotspotId | null {
    return this.activeStudioTarget;
  }

  setStudioTargetFilter(target: StudioHotspotId | null): void {
    if (this.activeStudioTarget === target) return;
    this.activeStudioTarget = target;
    if (target) {
      this.activeCategory = "all";
    }
    this.applyFilters();
    this.opts.onStudioFilterChange?.(this.activeStudioTarget);
  }

  toggleStudioTargetFilter(target: StudioHotspotId): StudioHotspotId | null {
    const next = this.activeStudioTarget === target ? null : target;
    this.setStudioTargetFilter(next);
    return next;
  }

  setSelectedProject(projectId: string, scrollIntoView = false): void {
    this.activeProjectId = projectId;
    for (const [id, card] of this.cardMap) {
      const active = id === projectId;
      card.classList.toggle("is-selected", active);
      const link = card.querySelector("[data-card-select]");
      if (active) link?.setAttribute("aria-current", "true");
      else link?.removeAttribute("aria-current");
      if (active && scrollIntoView && !card.hidden && window.matchMedia("(min-width: 1050px)").matches) {
        card.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }

  private applyFilters(): void {
    for (const [catId, btn] of this.filterButtons) {
      btn.setAttribute("aria-pressed", String(catId === this.activeCategory));
      btn.classList.toggle("is-active", catId === this.activeCategory);
    }

    let visibleCount = 0;
    for (const project of PROJECTS) {
      const card = this.cardMap.get(project.id)!;
      const catMatch = this.activeCategory === "all" || project.categories.includes(this.activeCategory);
      const targetMatch = !this.activeStudioTarget || project.studioTarget === this.activeStudioTarget;
      const translatedTitle = this.i18n.t(project.title).toLowerCase();
      const translatedStack = this.i18n.t(project.stack).toLowerCase();
      const qMatch =
        !this.searchQuery ||
        project.title.toLowerCase().includes(this.searchQuery) ||
        project.stack.toLowerCase().includes(this.searchQuery) ||
        translatedTitle.includes(this.searchQuery) ||
        translatedStack.includes(this.searchQuery) ||
        project.id.includes(this.searchQuery);

      const visible = catMatch && targetMatch && qMatch;
      card.hidden = !visible;
      if (visible) visibleCount++;
    }

    if (this.activeStudioTarget) {
      const objLabel = this.i18n.msg(`studio.object.${this.activeStudioTarget}` as const);
      this.studioFilterTextEl.textContent = this.i18n.msg("studio.hotspot.projects", {
        object: objLabel,
        count: visibleCount,
      });
      this.studioFilterBarEl.hidden = false;
    } else {
      this.studioFilterBarEl.hidden = true;
    }

    this.emptyEl.hidden = visibleCount > 0;
    const totalEl = this.el.querySelector("[data-index-total]");
    if (totalEl) totalEl.textContent = String(visibleCount).padStart(2, "0");

    const msg = this.activeStudioTarget
      ? this.i18n.msg("studio.hotspot.projects", {
          object: this.i18n.msg(`studio.object.${this.activeStudioTarget}` as const),
          count: visibleCount,
        })
      : this.i18n.t("正在展示 {count} 个项目", { count: visibleCount });
    this.statusEl.textContent = msg;
    this.opts.onCountChange(visibleCount);
  }

  private async loadStars(): Promise<void> {
    try {
      const res = await fetch("/project-stars.json", { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const data = (await res.json()) as Record<string, number>;
      if (data && typeof data === "object") {
        this.stars = data;
        this.renderStars();
      }
    } catch {
      // Optional enhancement
    }
  }

  private renderStars(): void {
    const fmt = new Intl.NumberFormat(this.i18n.locale);
    for (const project of PROJECTS) {
      if (!project.githubRepo) continue;
      const total = this.stars[project.githubRepo];
      const badge = this.cardMap.get(project.id)?.querySelector<HTMLElement>("[data-p-stars]");
      if (!badge) continue;
      if (!Number.isSafeInteger(total) || total < 0) {
        badge.hidden = true;
        continue;
      }
      const formatted = fmt.format(total);
      badge.textContent = `★ ${formatted}`;
      badge.setAttribute("aria-label", this.i18n.t("GitHub 星标数：{count}", { count: formatted }));
      badge.hidden = false;
    }
  }

  syncLocale(): void {
    this.titleEl.textContent = this.i18n.t("[ 项目 ]");
    this.filtersEl.setAttribute("aria-label", this.i18n.t("筛选项目"));
    this.searchInput.placeholder = this.i18n.msg("filter.searchPlaceholder");
    this.searchInput.setAttribute("aria-label", this.i18n.msg("filter.searchLabel"));
    this.el.querySelector("[data-project-scroll]")?.setAttribute("aria-label", this.i18n.t("项目卡片"));
    this.emptyTextEl.textContent = this.i18n.msg("filter.empty");
    this.clearFilterBtn.textContent = this.i18n.msg("filter.clear");
    this.studioFilterClearBtn.textContent = this.i18n.msg("studio.hotspot.clear");

    for (const cat of CATEGORIES) {
      this.filterButtons.get(cat.id)!.textContent = this.i18n.t(cat.label);
    }

    for (const project of PROJECTS) {
      const card = this.cardMap.get(project.id)!;
      card.querySelector("[data-p-title]")!.textContent = this.i18n.t(project.title);
      card.querySelector("[data-p-stack]")!.textContent = this.i18n.t(project.stack);
      const playBtn = card.querySelector<HTMLButtonElement>("[data-card-play]")!;
      const label = `${this.i18n.msg("project.watchDemo")}: ${this.i18n.t(project.title)}`;
      playBtn.setAttribute("aria-label", label);
      playBtn.title = this.i18n.msg("project.watchDemo");
    }

    this.renderStars();
    this.applyFilters();
  }
}
