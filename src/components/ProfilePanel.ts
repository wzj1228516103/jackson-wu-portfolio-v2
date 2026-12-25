import { SITE_CONFIG } from "../config/siteConfig";
import { ESSAYS, EXPERIENCES, PROFILE_PARAGRAPHS, PROJECTS, SKILLS } from "../data/portfolioData";
import type { I18nService } from "../i18n";
import type { EssayItem, ProjectItem } from "../types";

export interface ProfilePanelOptions {
  i18n: I18nService;
  onPlayProjectDemo: (project: ProjectItem, trigger: HTMLElement) => void;
  onSelectProject: (project: ProjectItem) => void;
}

interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

interface ContributionData {
  total: number;
  days: ContributionDay[];
  fetchedAt: string;
}

const NAV_TABS = [
  { href: "#profile", label: "简介" },
  { href: "#contributions", label: "贡献" },
  { href: "#experience", label: "工作" },
  { href: "#skills", label: "技能" },
  { href: "#education", label: "教育" },
  { href: "#essays", label: "随记" },
] as const;

export class ProfilePanel {
  readonly el: HTMLElement;
  private i18n: I18nService;
  private navEl!: HTMLElement;
  private scrollEl!: HTMLElement;
  private essayDialog!: HTMLDialogElement;
  private essayTrigger: HTMLElement | null = null;
  private contributionsData: ContributionData | null = null;
  private contributionsLoaded = false;
  private contributionsLoading = false;

  constructor(private opts: ProfilePanelOptions) {
    this.i18n = opts.i18n;
    this.el = document.createElement("aside");
    this.el.className = "profile-panel";
    this.renderShell();
    this.renderContent();
    void this.loadContributions();
  }

  private renderShell(): void {
    this.navEl = document.createElement("nav");
    this.navEl.className = "profile-nav";

    this.scrollEl = document.createElement("div");
    this.scrollEl.className = "profile-scroll";
    this.scrollEl.setAttribute("role", "region");
    this.scrollEl.tabIndex = 0;

    this.essayDialog = document.createElement("dialog");
    this.essayDialog.className = "v2-dialog essay-dialog";
    this.essayDialog.id = "essay-dialog";
    this.essayDialog.setAttribute("aria-labelledby", "essay-dialog-title");
    this.essayDialog.innerHTML = `
      <div class="v2-dialog-panel essay-dialog-panel">
        <header class="v2-dialog-head">
          <time class="essay-dialog-date" data-essay-date></time>
          <button type="button" class="v2-btn-secondary" data-essay-close></button>
        </header>
        <div class="essay-dialog-scroll" data-essay-scroll>
          <h2 id="essay-dialog-title" tabindex="-1" data-essay-title></h2>
          <article class="essay-dialog-body" data-essay-body lang="zh-CN"></article>
        </div>
      </div>
    `;

    this.essayDialog.querySelector("[data-essay-close]")!.addEventListener("click", () => this.essayDialog.close());
    this.essayDialog.addEventListener("click", (ev) => {
      if (ev.target === this.essayDialog) this.essayDialog.close();
    });
    this.essayDialog.addEventListener("close", () => {
      const trigger = this.essayTrigger;
      this.essayTrigger = null;
      trigger?.focus({ preventScroll: true });
    });

    this.el.append(this.navEl, this.scrollEl);
    document.body.appendChild(this.essayDialog);
  }

  private savedScrollTop = 0;

  get scrollTop(): number {
    return this.scrollEl.scrollTop;
  }

  setVisible(visible: boolean): void {
    if (!visible) {
      this.savedScrollTop = this.scrollEl.scrollTop;
      this.el.hidden = true;
    } else {
      this.el.hidden = false;
      this.scrollEl.scrollTop = this.savedScrollTop;
    }
  }

  scrollToAnchor(id: string): void {
    const cleanId = id.replace(/^#/, "");
    const mapped = cleanId === "about" || cleanId === "contact" ? "profile" : cleanId;
    const target = this.scrollEl.querySelector<HTMLElement>(`#${CSS.escape(mapped)}`);
    if (!target) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduced ? "instant" : "smooth";

    if (window.matchMedia("(min-width: 1050px)").matches) {
      const top = target.getBoundingClientRect().top - this.scrollEl.getBoundingClientRect().top;
      this.scrollEl.scrollTop = Math.max(0, this.scrollEl.scrollTop + top - 12);
    } else {
      target.scrollIntoView({ block: "start", behavior });
    }
    this.highlightNav(`#${mapped}`);
  }

  highlightNav(hash: string): void {
    for (const a of this.navEl.querySelectorAll<HTMLAnchorElement>("a")) {
      if (a.getAttribute("href") === hash) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  }

  private renderContent(): void {
    const prevScroll = this.scrollEl.scrollTop;
    const t = (s: string, v?: Record<string, string | number>) => this.i18n.t(s, v);

    this.navEl.setAttribute("aria-label", t("简历分区"));
    this.navEl.innerHTML = NAV_TABS.map(
      (tab) => `<a href="${tab.href}">${t(tab.label)}</a>`
    ).join("");
    for (const a of this.navEl.querySelectorAll<HTMLAnchorElement>("a")) {
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const href = a.getAttribute("href")!;
        window.history.replaceState(window.history.state, "", href);
        this.scrollToAnchor(href);
      });
    }

    this.scrollEl.setAttribute("aria-label", t("简历正文"));
    const resumeHref = this.i18n.localHref("/resume.html");

    const icpHtml = SITE_CONFIG.icpRecord
      ? `<a class="icp-link" href="${SITE_CONFIG.icpUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(SITE_CONFIG.icpRecord)}</a>`
      : "";

    this.scrollEl.innerHTML = `
      <section class="intro-section" id="profile" tabindex="-1" aria-labelledby="name">
        <p class="greeting-kicker">${escapeHtml(this.i18n.msg("greeting"))}</p>
        <div class="intro-identity">
          <h1 id="name">JacksonWu<span class="name-dot" aria-hidden="true">.</span></h1>
          <img class="intro-avatar" src="/jacksonwu-profile.webp" alt="JacksonWu" width="76" height="76" decoding="async" />
        </div>
        <p class="intro-role">${escapeHtml(t("后端开发 · AI 应用工程"))}</p>
        <div class="intro-actions">
          <a class="cta-primary" href="${resumeHref}">${escapeHtml(t("查看完整简历"))} <span aria-hidden="true">↗</span></a>
          <a class="cta-secondary" href="${SITE_CONFIG.githubProfileUrl}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="intro-stack-tags" aria-hidden="true">
          <span>Java</span><span>/</span><span>Python</span><span>/</span><span>LangGraph</span><span>/</span><span>Kubernetes</span>
        </div>
        <div class="intro-bio">
          ${PROFILE_PARAGRAPHS.map((p) => `<p class="lead">${escapeHtml(t(p))}</p>`).join("")}
        </div>
      </section>

      <section class="panel-section" id="contributions" tabindex="-1" aria-labelledby="contributions-title">
        <div class="section-head-row">
          <h2 class="section-label" id="contributions-title">${escapeHtml(t("[ GitHub 贡献 ]"))}</h2>
          <a class="inline-link" href="${SITE_CONFIG.githubProfileUrl}#contributions-graph" target="_blank" rel="noopener noreferrer">${escapeHtml(t("GitHub 主页 ↗"))}</a>
        </div>
        <p class="contribution-state" data-contrib-state role="status"></p>
        <button type="button" class="v2-btn-secondary" data-contrib-retry hidden>${escapeHtml(t("重新读取"))}</button>
        <div data-contrib-results hidden>
          <p class="contribution-count"><strong data-contrib-total></strong> ${escapeHtml(t("次贡献"))} <span>${escapeHtml(t("· 过去一年"))}</span></p>
          <div class="contribution-card">
            <div class="contribution-scroll">
              <div class="contribution-grid" data-contrib-grid role="group" aria-label="${escapeHtml(t("过去一年 GitHub 贡献日历，可使用方向键浏览"))}"></div>
            </div>
            <div class="contribution-key" aria-label="${escapeHtml(t("贡献量由少到多"))}">
              <span>${escapeHtml(t("少"))}</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>${escapeHtml(t("多"))}</span>
            </div>
          </div>
          <p class="contribution-day-label" data-contrib-day></p>
          <p class="contribution-source" data-contrib-source></p>
        </div>
      </section>

      <section class="panel-section" id="experience" tabindex="-1" aria-labelledby="experience-title">
        <h2 class="section-label" id="experience-title">${escapeHtml(t("[ 工作经历 ]"))}</h2>
        ${EXPERIENCES.map(
          (exp) => `
          <article class="resume-entry">
            <p class="entry-date">${escapeHtml(exp.dateStart)} ${escapeHtml(exp.dateEnd ? `— ${exp.dateEnd}` : t(exp.dateEndLabel))}</p>
            <h3>${escapeHtml(t(exp.company))}</h3>
            <p class="entry-role">${escapeHtml(t(exp.role))}</p>
            <ul>
              ${exp.bullets.map((b) => `<li>${escapeHtml(t(b))}</li>`).join("")}
            </ul>
          </article>
        `
        ).join("")}
      </section>

      <section class="panel-section" id="skills" tabindex="-1" aria-labelledby="skills-title">
        <h2 class="section-label" id="skills-title">${escapeHtml(t("[ 技术能力 ]"))}</h2>
        <dl class="skills-list">
          ${SKILLS.map(
            (s) => `
            <div>
              <dt>${escapeHtml(t(s.title))}</dt>
              <dd>${escapeHtml(t(s.items))}</dd>
            </div>
          `
          ).join("")}
        </dl>
      </section>

      <section class="panel-section" id="education" tabindex="-1" aria-labelledby="education-title">
        <h2 class="section-label" id="education-title">${escapeHtml(t("[ 教育经历 ]"))}</h2>
        <article class="resume-entry">
          <h3>${escapeHtml(t("通信工程 · 本科"))}</h3>
          <p class="entry-role">${escapeHtml(t("校级奖学金（专业前 5%） · CET-4"))}</p>
        </article>
      </section>

      ${PROJECTS.map(
        (p) => `
        <section class="panel-section project-detail" id="${p.id}" tabindex="-1" aria-labelledby="title-${p.id}">
          <p class="section-label">${escapeHtml(t(p.badgeLabel))}</p>
          <h2 id="title-${p.id}">${escapeHtml(t(p.title))}</h2>
          ${p.dateRange ? `<p class="entry-date">${escapeHtml(p.dateRange)}</p>` : ""}
          <p class="detail-summary">${escapeHtml(t(p.summary))}</p>
          <ul>
            ${p.bullets.map((b) => `<li>${escapeHtml(t(b))}</li>`).join("")}
          </ul>
          <div class="detail-actions">
            <button type="button" class="v2-btn-secondary" data-detail-demo="${p.id}">▶ ${escapeHtml(this.i18n.msg("project.watchDemo"))}</button>
            ${p.links
              .map(
                (lnk) =>
                  `<a class="v2-btn-secondary" href="${lnk.href}" ${lnk.external ? 'target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(t(lnk.label))}</a>`
              )
              .join("")}
          </div>
        </section>
      `
      ).join("")}

      <section class="panel-section" id="essays" tabindex="-1" aria-labelledby="essays-title">
        <p class="section-label">${escapeHtml(t("[ 随记 ]"))}</p>
        <h2 id="essays-title">${escapeHtml(t("博客里的记录"))}</h2>
        <p class="detail-summary">${escapeHtml(t("2023 到 2025 年写的五篇记录，从旧博客搬过来："))}</p>
        <div class="essay-list">
          ${ESSAYS.map(
            (essay) => `
            <button type="button" class="essay-card" data-essay-open="${essay.id}">
              <img src="${essay.coverSrc}" width="64" height="64" loading="lazy" decoding="async" alt="" />
              <span class="essay-card-meta">
                <strong>${escapeHtml(t(essay.title))}</strong>
                <small>${escapeHtml(t("随记"))} · ${essay.date}</small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
          `
          ).join("")}
        </div>
      </section>

      <footer class="panel-footer" id="contact">
        <a href="#profile" data-jump-anchor="#profile">${escapeHtml(t("↑ 返回简介"))}</a>
        <a href="#work" data-jump-anchor="#work">${escapeHtml(t("↑ 返回项目"))}</a>
        ${icpHtml}
      </footer>
    `;

    // Bind interactive actions inside profile panel
    for (const btn of this.scrollEl.querySelectorAll<HTMLButtonElement>("[data-detail-demo]")) {
      btn.addEventListener("click", () => {
        const project = PROJECTS.find((p) => p.id === btn.dataset.detailDemo);
        if (project) {
          this.opts.onSelectProject(project);
          this.opts.onPlayProjectDemo(project, btn);
        }
      });
    }

    for (const btn of this.scrollEl.querySelectorAll<HTMLButtonElement>("[data-essay-open]")) {
      btn.addEventListener("click", () => {
        const essay = ESSAYS.find((e) => e.id === btn.dataset.essayOpen);
        if (essay) this.openEssay(essay, btn);
      });
    }

    for (const link of this.scrollEl.querySelectorAll<HTMLAnchorElement>("[data-jump-anchor]")) {
      link.addEventListener("click", (ev) => {
        ev.preventDefault();
        const target = link.dataset.jumpAnchor!;
        if (target === "#work") {
          document.getElementById("work")?.scrollIntoView({ behavior: "smooth" });
        } else {
          this.scrollToAnchor(target);
        }
      });
    }

    const retryBtn = this.scrollEl.querySelector<HTMLButtonElement>("[data-contrib-retry]");
    retryBtn?.addEventListener("click", () => void this.loadContributions());

    if (this.contributionsData) {
      this.renderContributions(this.contributionsData);
    }

    this.essayDialog.querySelector("[data-essay-close]")!.textContent = `← ${t("返回随记")}`;
    this.scrollEl.scrollTop = prevScroll;
    this.highlightNav(window.location.hash || "#profile");
  }

  private openEssay(essay: EssayItem, trigger: HTMLElement): void {
    this.essayTrigger = trigger;
    const titleEl = this.essayDialog.querySelector<HTMLElement>("[data-essay-title]")!;
    const dateEl = this.essayDialog.querySelector<HTMLTimeElement>("[data-essay-date]")!;
    const bodyEl = this.essayDialog.querySelector<HTMLElement>("[data-essay-body]")!;
    const scrollEl = this.essayDialog.querySelector<HTMLElement>("[data-essay-scroll]")!;

    const fmt = new Intl.DateTimeFormat(this.i18n.locale, { dateStyle: "long", timeZone: "UTC" });
    titleEl.textContent = this.i18n.t(essay.title);
    dateEl.dateTime = essay.date;
    dateEl.textContent = fmt.format(new Date(`${essay.date}T00:00:00Z`));

    bodyEl.replaceChildren();
    for (const block of essay.blocks) {
      if (block.type === "image" && block.src) {
        const fig = document.createElement("figure");
        fig.className = "essay-figure";
        const img = document.createElement("img");
        img.src = block.src;
        img.alt = block.alt ?? "";
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", () => {
          const p = document.createElement("p");
          p.className = "essay-image-fallback";
          p.textContent = `${this.i18n.t("图片暂时无法加载")}${block.alt ? ` · ${block.alt}` : ""}`;
          fig.replaceChildren(p);
        });
        fig.appendChild(img);
        if (block.alt) {
          const cap = document.createElement("figcaption");
          cap.textContent = block.alt;
          fig.appendChild(cap);
        }
        bodyEl.appendChild(fig);
      } else if (block.type === "quote") {
        const bq = document.createElement("blockquote");
        bq.textContent = block.text ?? "";
        if (block.cite) {
          const br = document.createElement("br");
          const cite = document.createElement("span");
          cite.textContent = block.cite;
          bq.append(br, cite);
        }
        bodyEl.appendChild(bq);
      } else if (block.type === "highlight") {
        const div = document.createElement("div");
        div.className = "essay-highlight";
        div.textContent = block.text ?? "";
        bodyEl.appendChild(div);
      } else if (block.type === "birthday") {
        const div = document.createElement("p");
        div.className = "essay-birthday";
        div.textContent = block.text ?? "";
        bodyEl.appendChild(div);
      } else {
        const p = document.createElement("p");
        p.textContent = block.text ?? "";
        bodyEl.appendChild(p);
      }
    }

    this.essayDialog.showModal();
    scrollEl.scrollTop = 0;
    titleEl.focus({ preventScroll: true });
  }

  private async loadContributions(): Promise<void> {
    if (this.contributionsLoading || this.contributionsLoaded) return;
    this.contributionsLoading = true;
    const stateEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-state]");
    const retryBtn = this.scrollEl.querySelector<HTMLButtonElement>("[data-contrib-retry]");
    if (stateEl) {
      stateEl.hidden = false;
      stateEl.textContent = this.i18n.t("正在读取 GitHub 贡献日历…");
    }
    if (retryBtn) retryBtn.hidden = true;

    try {
      const res = await fetch("/contributions.json", { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("Contributions unavailable");
      const data = (await res.json()) as ContributionData;
      if (!Array.isArray(data.days) || !data.days.length) throw new Error("Empty contributions");
      this.contributionsData = data;
      this.contributionsLoaded = true;
      this.renderContributions(data);
    } catch {
      if (stateEl) stateEl.textContent = this.i18n.t("暂时无法读取 GitHub 贡献日历。");
      if (retryBtn) retryBtn.hidden = false;
    } finally {
      this.contributionsLoading = false;
    }
  }

  private renderContributions(data: ContributionData): void {
    const stateEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-state]");
    const resultsEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-results]");
    const gridEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-grid]");
    const totalEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-total]");
    const dayEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-day]");
    const sourceEl = this.scrollEl.querySelector<HTMLElement>("[data-contrib-source]");
    if (!gridEl || !resultsEl || !totalEl || !dayEl || !sourceEl) return;

    const numFmt = new Intl.NumberFormat(this.i18n.locale);
    const dateFmt = new Intl.DateTimeFormat(this.i18n.locale, { dateStyle: "long", timeZone: "UTC" });
    const updatedFmt = new Intl.DateTimeFormat(this.i18n.locale, {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Shanghai",
    });

    const dates = data.days.map((d) => new Date(`${d.date}T00:00:00Z`));
    const offset = dates[0].getUTCDay();
    const weeks = Math.ceil((offset + dates.length) / 7);
    gridEl.style.setProperty("--weeks", String(weeks));

    const frag = document.createDocumentFragment();
    const cells: HTMLButtonElement[] = [];

    for (let i = 0; i < data.days.length; i++) {
      const day = data.days[i];
      const date = dates[i];
      const col = Math.floor((offset + i) / 7) + 1;
      const row = date.getUTCDay() + 1;
      const cell = document.createElement("button");
      const desc = this.i18n.t("{date} · {count} 次贡献", {
        date: dateFmt.format(date),
        count: numFmt.format(day.count),
      });
      cell.type = "button";
      cell.className = "contribution-cell";
      cell.style.gridColumnStart = String(col);
      cell.style.gridRowStart = String(row);
      cell.dataset.level = String(day.level);
      cell.dataset.dayIndex = String(i);
      cell.tabIndex = i === data.days.length - 1 ? 0 : -1;
      cell.title = desc;
      cell.setAttribute("aria-label", desc);
      cells.push(cell);
      frag.appendChild(cell);
    }

    gridEl.replaceChildren(frag);
    let activeCell = cells[cells.length - 1];
    const selectCell = (cell: HTMLButtonElement) => {
      if (activeCell) activeCell.tabIndex = -1;
      activeCell = cell;
      cell.tabIndex = 0;
      dayEl.textContent = cell.getAttribute("aria-label") ?? "";
    };
    if (activeCell) selectCell(activeCell);

    gridEl.onpointerover = (ev) => {
      const target = ev.target instanceof HTMLButtonElement ? ev.target : null;
      if (target?.classList.contains("contribution-cell")) {
        dayEl.textContent = target.getAttribute("aria-label") ?? "";
      }
    };
    gridEl.onclick = (ev) => {
      const target = ev.target instanceof HTMLButtonElement ? ev.target : null;
      if (target?.classList.contains("contribution-cell")) selectCell(target);
    };
    gridEl.onkeydown = (ev) => {
      const target = ev.target instanceof HTMLButtonElement ? ev.target : null;
      if (!target?.classList.contains("contribution-cell")) return;
      const idx = Number(target.dataset.dayIndex);
      const deltas: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
      const next =
        ev.key === "Home"
          ? 0
          : ev.key === "End"
            ? cells.length - 1
            : Object.prototype.hasOwnProperty.call(deltas, ev.key)
              ? idx + deltas[ev.key]
              : NaN;
      if (!Number.isInteger(next)) return;
      ev.preventDefault();
      const clamped = cells[Math.max(0, Math.min(cells.length - 1, next))];
      selectCell(clamped);
      clamped.focus();
    };

    totalEl.textContent = numFmt.format(data.total);
    const fetchedAt = new Date(data.fetchedAt);
    const timestamp = updatedFmt.format(fetchedAt);
    const stale = Date.now() - fetchedAt.getTime() > 2 * 86_400_000;
    sourceEl.textContent = this.i18n.t(
      stale ? "上次成功更新于 {timestamp}（北京时间）" : "每日更新 · {timestamp}（北京时间）",
      { timestamp }
    );

    if (stateEl) stateEl.hidden = true;
    resultsEl.hidden = false;
    const scrollBox = gridEl.parentElement;
    if (scrollBox) scrollBox.scrollLeft = scrollBox.scrollWidth - scrollBox.clientWidth;
  }

  syncLocale(): void {
    this.renderContent();
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
