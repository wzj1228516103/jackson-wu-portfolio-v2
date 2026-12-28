import type { I18nService } from "../i18n";
import type { LocaleCode, SceneId } from "../types";

export interface SiteHeaderOptions {
  i18n: I18nService;
  switcherEl: HTMLElement;
  onBrandClick: () => void;
  onOpenTour: (trigger: HTMLElement) => void;
  onChangeLocale: (locale: LocaleCode) => void;
  onToggleMotion: () => void;
}

export class SiteHeader {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private tourTextEl!: HTMLElement;
  private resumeLinkEl!: HTMLAnchorElement;
  private localeSelectEl!: HTMLSelectElement;
  private countBadgeEl!: HTMLElement;
  private motionBtnEl!: HTMLButtonElement;
  private motionTextEl!: HTMLElement;
  private mobileMenuBtnEl!: HTMLButtonElement;
  private actionsDrawerEl!: HTMLElement;
  private brandBtnEl!: HTMLButtonElement;
  private motionPaused = false;
  private systemReduced = false;
  private projectCount = 12;
  private mobileMenuOpen = false;

  constructor(private opts: SiteHeaderOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("header");
    this.el.className = "site-header";
    this.renderShell();
    this.syncLocale();
  }

  private renderShell(): void {
    this.el.innerHTML = `
      <button type="button" class="brand-link" data-brand-btn>
        <svg class="brand-jw-svg" viewBox="0 0 54 30" aria-hidden="true">
          <path d="M2 19h6l2 4h3L22 3h7L17 29H6ZM28 12l3-7 4 13L46 3h8L35 29h-4Z"/>
        </svg>
        <span class="brand-name">JacksonWu</span>
      </button>
      <div class="header-center" data-header-center></div>
      <div class="header-right">
        <div class="header-actions" data-header-actions>
          <button type="button" class="header-btn header-tour" data-tour-btn>
            <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.8v12.4L14 8z" fill="currentColor"/></svg>
            <span data-tour-text></span>
            <time datetime="PT1M4S">1:04</time>
          </button>
          <select class="header-select" data-locale-select>
            <option value="zh-CN" lang="zh-CN">简体中文</option>
            <option value="en" lang="en">English</option>
            <option value="zh-TW" lang="zh-TW">繁體中文</option>
            <option value="ja" lang="ja">日本語</option>
          </select>
          <a class="header-btn header-resume" href="/resume.html" data-resume-link>
            <span data-resume-text></span>
            <span aria-hidden="true">↗</span>
          </a>
          <span class="header-counter" id="project-count" data-count-badge>12</span>
        </div>
        <button type="button" class="header-icon-btn header-motion-btn" id="motion-toggle" data-motion-btn aria-pressed="false">
          <span class="motion-icon" data-motion-icon aria-hidden="true"></span>
          <span class="motion-label" data-motion-text></span>
        </button>
        <button type="button" class="header-icon-btn header-menu-btn" data-menu-btn aria-expanded="false" aria-controls="mobile-header-drawer">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <line x1="3" y1="5" x2="17" y2="5"/><line x1="3" y1="10" x2="17" y2="10"/><line x1="3" y1="15" x2="17" y2="15"/>
          </svg>
        </button>
      </div>
    `;

    this.el.querySelector("[data-header-center]")!.appendChild(this.opts.switcherEl);
    this.brandBtnEl = this.el.querySelector("[data-brand-btn]")!;
    this.tourTextEl = this.el.querySelector("[data-tour-text]")!;
    this.resumeLinkEl = this.el.querySelector("[data-resume-link]")!;
    this.localeSelectEl = this.el.querySelector("[data-locale-select]")!;
    this.countBadgeEl = this.el.querySelector("[data-count-badge]")!;
    this.motionBtnEl = this.el.querySelector("[data-motion-btn]")!;
    this.motionTextEl = this.el.querySelector("[data-motion-text]")!;
    this.mobileMenuBtnEl = this.el.querySelector("[data-menu-btn]")!;
    this.actionsDrawerEl = this.el.querySelector("[data-header-actions]")!;
    this.actionsDrawerEl.id = "mobile-header-drawer";

    this.brandBtnEl.addEventListener("click", () => {
      this.closeMobileMenu();
      this.opts.onBrandClick();
    });

    const tourBtn = this.el.querySelector<HTMLButtonElement>("[data-tour-btn]")!;
    tourBtn.addEventListener("click", () => {
      this.closeMobileMenu();
      this.opts.onOpenTour(tourBtn);
    });

    this.localeSelectEl.addEventListener("change", () => {
      this.opts.onChangeLocale(this.localeSelectEl.value as LocaleCode);
      this.closeMobileMenu();
    });

    this.motionBtnEl.addEventListener("click", () => {
      this.opts.onToggleMotion();
    });

    this.mobileMenuBtnEl.addEventListener("click", () => {
      this.mobileMenuOpen = !this.mobileMenuOpen;
      this.actionsDrawerEl.classList.toggle("is-open", this.mobileMenuOpen);
      this.mobileMenuBtnEl.setAttribute("aria-expanded", String(this.mobileMenuOpen));
      this.mobileMenuBtnEl.setAttribute(
        "aria-label",
        this.i18n.msg(this.mobileMenuOpen ? "nav.closeMenu" : "nav.openMenu")
      );
    });
  }

  closeMobileMenu(): void {
    if (!this.mobileMenuOpen) return;
    this.mobileMenuOpen = false;
    this.actionsDrawerEl.classList.remove("is-open");
    this.mobileMenuBtnEl.setAttribute("aria-expanded", "false");
    this.mobileMenuBtnEl.setAttribute("aria-label", this.i18n.msg("nav.openMenu"));
  }

  setScene(_scene: SceneId): void {
    // R2 unifies brand geometry; accent color updates via --acc automatically
  }

  setProjectCount(count: number): void {
    this.projectCount = count;
    this.countBadgeEl.textContent = String(count).padStart(2, "0");
    this.countBadgeEl.setAttribute("aria-label", this.i18n.t("正在展示 {count} 个项目", { count }));
  }

  setMotionPaused(paused: boolean, systemReduced = this.systemReduced): void {
    this.motionPaused = paused;
    this.systemReduced = systemReduced;
    this.motionBtnEl.dataset.motionPaused = String(paused);
    this.motionBtnEl.dataset.systemReduced = String(systemReduced);
    this.motionBtnEl.setAttribute("aria-pressed", String(paused));
    const label = systemReduced
      ? this.i18n.msg("scene.systemReduced")
      : this.i18n.msg(paused ? "scene.resume" : "scene.pause");
    this.motionBtnEl.setAttribute("aria-label", label);
    this.motionBtnEl.title = label;
    this.motionTextEl.textContent = label;
    const iconSlot = this.motionBtnEl.querySelector("[data-motion-icon]")!;
    iconSlot.innerHTML = paused
      ? `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>`
      : `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2.5" width="3.2" height="11" rx="1"/><rect x="9.8" y="2.5" width="3.2" height="11" rx="1"/></svg>`;
  }

  syncLocale(): void {
    this.brandBtnEl.setAttribute("aria-label", `JacksonWu · ${this.i18n.msg("scene.back")}`);
    this.tourTextEl.textContent = this.i18n.t("网站导览");
    this.resumeLinkEl.querySelector("[data-resume-text]")!.textContent = this.i18n.t("A4 简历");
    this.resumeLinkEl.href = this.i18n.localHref("/resume.html");
    this.localeSelectEl.setAttribute("aria-label", this.i18n.t("选择语言"));
    this.localeSelectEl.value = this.i18n.locale;
    this.setProjectCount(this.projectCount);
    this.setMotionPaused(this.motionPaused, this.systemReduced);
    this.mobileMenuBtnEl.setAttribute(
      "aria-label",
      this.i18n.msg(this.mobileMenuOpen ? "nav.closeMenu" : "nav.openMenu")
    );
  }
}
