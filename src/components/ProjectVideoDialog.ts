import type { I18nService } from "../i18n";
import type { ProjectItem } from "../types";

export interface VideoDialogOptions {
  i18n: I18nService;
  onJumpToDetail: (projectId: string) => void;
}

export class ProjectVideoDialog {
  readonly el: HTMLDialogElement;
  private i18n: I18nService;
  private kickerEl!: HTMLElement;
  private titleEl!: HTMLElement;
  private closeBtn!: HTMLButtonElement;
  private videoEl!: HTMLVideoElement;
  private statusEl!: HTMLElement;
  private retryBtn!: HTMLButtonElement;
  private detailBtn!: HTMLButtonElement;
  private downloadLink!: HTMLAnchorElement;

  private activeProjectId: string | null = null;
  private activeSource = "";
  private triggerEl: HTMLElement | null = null;

  constructor(private opts: VideoDialogOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("dialog");
    this.el.className = "v2-dialog project-video-dialog";
    this.el.id = "project-video";
    this.el.setAttribute("aria-labelledby", "project-video-title");
    this.render();
    this.syncLocale();
  }

  private render(): void {
    this.el.innerHTML = `
      <div class="v2-dialog-panel">
        <header class="v2-dialog-head">
          <div>
            <p class="v2-dialog-kicker" data-video-kicker></p>
            <h2 id="project-video-title" data-video-title></h2>
          </div>
          <button type="button" class="v2-dialog-close" data-video-close>×</button>
        </header>
        <div class="v2-video-frame">
          <video controls playsinline preload="none" width="1920" height="1080" aria-labelledby="project-video-title"></video>
        </div>
        <footer class="v2-dialog-foot">
          <p class="v2-video-status" data-video-status role="status" hidden></p>
          <button type="button" class="v2-btn-secondary" data-video-retry hidden></button>
          <button type="button" class="v2-btn-secondary" data-video-detail hidden></button>
          <a class="v2-btn-secondary" href="/videos/site-tour.mp4" download="JacksonWu-portfolio.mp4" data-tour-download hidden></a>
        </footer>
      </div>
    `;

    this.kickerEl = this.el.querySelector("[data-video-kicker]")!;
    this.titleEl = this.el.querySelector("[data-video-title]")!;
    this.closeBtn = this.el.querySelector("[data-video-close]")!;
    this.videoEl = this.el.querySelector("video")!;
    this.statusEl = this.el.querySelector("[data-video-status]")!;
    this.retryBtn = this.el.querySelector("[data-video-retry]")!;
    this.detailBtn = this.el.querySelector("[data-video-detail]")!;
    this.downloadLink = this.el.querySelector("[data-tour-download]")!;

    this.closeBtn.addEventListener("click", () => this.close());
    this.el.addEventListener("click", (ev) => {
      if (ev.target === this.el) this.close();
    });
    this.el.addEventListener("close", () => {
      this.videoEl.pause();
      this.videoEl.removeAttribute("src");
      this.videoEl.load();
      this.setStatus("", false);
      const trigger = this.triggerEl;
      this.triggerEl = null;
      trigger?.focus({ preventScroll: true });
    });

    this.detailBtn.addEventListener("click", () => {
      const id = this.activeProjectId;
      this.close();
      if (id) this.opts.onJumpToDetail(id);
    });

    this.retryBtn.addEventListener("click", () => {
      if (!this.activeSource) return;
      this.loadMedia(this.activeSource, this.activeSource.replace(/\.mp4$/i, ".webp"));
    });

    this.videoEl.addEventListener("playing", () => this.setStatus("", false));
    this.videoEl.addEventListener("canplay", () => this.setStatus("", false));
    this.videoEl.addEventListener("error", () => {
      if (this.videoEl.error) this.setStatus(this.i18n.t("视频无法播放，请重试。"), true);
    });
  }

  private setStatus(msg: string, failed: boolean): void {
    this.statusEl.textContent = msg;
    this.statusEl.hidden = !msg;
    this.retryBtn.hidden = !failed;
  }

  private loadMedia(src: string, poster: string): void {
    this.activeSource = src;
    this.setStatus(this.i18n.t("正在加载视频…"), false);
    this.videoEl.poster = poster;
    this.videoEl.src = src;
    void this.videoEl.play()?.catch((err: { name?: string }) => {
      if (err?.name === "NotAllowedError") {
        this.setStatus(this.i18n.t("请点击播放按钮继续。"), false);
      } else if (err?.name !== "AbortError") {
        this.setStatus(this.i18n.t("视频无法播放，请重试。"), true);
      }
    });
  }

  openProject(project: ProjectItem, trigger: HTMLElement | null): void {
    this.triggerEl = trigger;
    this.activeProjectId = project.id;
    this.kickerEl.textContent = this.i18n.t("项目演示");
    this.titleEl.textContent = this.i18n.t(project.title);
    this.detailBtn.hidden = false;
    this.downloadLink.hidden = true;
    if (!this.el.open) this.el.showModal();
    this.closeBtn.focus({ preventScroll: true });
    this.loadMedia(project.videoSrc, project.posterSrc);
  }

  openTour(trigger: HTMLElement | null): void {
    this.triggerEl = trigger;
    this.activeProjectId = null;
    this.kickerEl.textContent = this.i18n.t("中文配音和字幕 · 1:04");
    this.titleEl.textContent = this.i18n.t("网站导览");
    this.detailBtn.hidden = true;
    this.downloadLink.hidden = false;
    if (!this.el.open) this.el.showModal();
    this.closeBtn.focus({ preventScroll: true });
    this.loadMedia("/videos/site-tour.mp4", "/videos/site-tour.webp");
  }

  close(): void {
    if (this.el.open) this.el.close();
  }

  syncLocale(): void {
    this.closeBtn.setAttribute("aria-label", this.i18n.t("关闭视频"));
    this.retryBtn.textContent = this.i18n.t("重试播放");
    this.detailBtn.textContent = `${this.i18n.t("查看项目详情")} ↗`;
    this.downloadLink.textContent = this.i18n.t("下载视频");
  }
}
