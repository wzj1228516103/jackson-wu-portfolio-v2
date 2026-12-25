import type { I18nService } from "../i18n";
import type { SceneId } from "../types";

export interface SceneSwitcherOptions {
  i18n: I18nService;
  onSelect: (scene: SceneId, trigger: HTMLElement) => void;
}

const SCENES: readonly { id: SceneId; msgKey: "scene.studio" | "scene.core" | "scene.pet"; icon: string }[] = [
  {
    id: "studio",
    msgKey: "scene.studio",
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
  },
  {
    id: "core",
    msgKey: "scene.core",
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
  },
  {
    id: "pet",
    msgKey: "scene.pet",
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v.5"/><path d="M16 14v.5"/></svg>`,
  },
];

export class SceneSwitcher {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private buttons = new Map<SceneId, HTMLButtonElement>();
  private current: SceneId = "studio";

  constructor(private opts: SceneSwitcherOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("nav");
    this.el.className = "scene-switcher";
    this.render();
    this.syncLocale();
  }

  private render(): void {
    const group = document.createElement("div");
    group.className = "scene-switcher-tabs";
    group.setAttribute("role", "tablist");

    for (const item of SCENES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scene-tab";
      btn.setAttribute("role", "tab");
      btn.dataset.sceneTarget = item.id;
      btn.innerHTML = `${item.icon}<span class="scene-tab-label"></span>`;
      btn.addEventListener("click", () => this.opts.onSelect(item.id, btn));
      btn.addEventListener("keydown", (ev) => this.handleKeydown(ev, item.id));
      this.buttons.set(item.id, btn);
      group.appendChild(btn);
    }

    this.el.append(group);
    this.setScene("studio");
  }

  private handleKeydown(ev: KeyboardEvent, currentId: SceneId): void {
    const order: SceneId[] = ["studio", "core", "pet"];
    const idx = order.indexOf(currentId);
    let nextIdx = -1;
    if (ev.key === "ArrowRight") nextIdx = (idx + 1) % order.length;
    else if (ev.key === "ArrowLeft") nextIdx = (idx - 1 + order.length) % order.length;
    else if (ev.key === "Home") nextIdx = 0;
    else if (ev.key === "End") nextIdx = order.length - 1;
    if (nextIdx >= 0) {
      ev.preventDefault();
      const targetId = order[nextIdx];
      const targetBtn = this.buttons.get(targetId)!;
      targetBtn.focus();
      this.opts.onSelect(targetId, targetBtn);
    }
  }

  setScene(scene: SceneId): void {
    this.current = scene;
    for (const [id, btn] of this.buttons) {
      const selected = id === scene;
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("aria-pressed", String(selected));
      btn.tabIndex = selected ? 0 : -1;
      btn.classList.toggle("is-active", selected);
    }
  }

  focusTab(scene: SceneId): void {
    this.buttons.get(scene)?.focus({ preventScroll: true });
  }

  syncLocale(): void {
    this.el.setAttribute("aria-label", this.i18n.msg("scene.switcherLabel"));
    for (const item of SCENES) {
      const btn = this.buttons.get(item.id)!;
      btn.querySelector(".scene-tab-label")!.textContent = this.i18n.msg(item.msgKey);
    }
    this.setScene(this.current);
  }
}
