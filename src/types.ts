export type SceneId = "studio" | "core" | "pet";

export type LocaleCode = "zh-CN" | "zh-TW" | "en" | "ja";

export type ProjectCategory = "all" | "ai" | "backend" | "tools" | "knowledge" | "vision";

export type StudioHotspotId = "monitor" | "coreBox" | "pet" | "server";

export type CoreLayerId = "lid" | "heatsink" | "processor" | "base";

export type PetMood = "idle" | "listening" | "thinking" | "speaking" | "error";

export interface ProjectLink {
  label: string;
  href: string;
  external?: boolean;
  engineering?: boolean;
}

export interface ProjectItem {
  id: string;
  index: string;
  title: string;
  stack: string;
  badgeLabel: string;
  dateRange?: string;
  categories: Exclude<ProjectCategory, "all">[];
  videoSrc: string;
  posterSrc: string;
  coverImg?: string;
  githubRepo?: string;
  artKind: "image" | "voice" | "support" | "architecture" | "code" | "iot" | "rag" | "knowledge" | "gym" | "vision";
  artNote: string;
  artWord: string;
  summary: string;
  bullets: string[];
  links: ProjectLink[];
  /** Scene A (深夜工作室) 对应的 3D 物件 */
  studioTarget: StudioHotspotId;
  /** Scene B (计算核心) 对应的 3D 硬件层 */
  coreLayer: CoreLayerId;
}

export interface ExperienceItem {
  dateStart: string;
  dateEnd?: string;
  dateEndLabel: string;
  company: string;
  role: string;
  bullets: string[];
}

export interface SkillGroup {
  title: string;
  items: string;
}

export interface EssayBlock {
  type: "paragraph" | "highlight" | "quote" | "image" | "birthday";
  text?: string;
  cite?: string;
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
}

export interface EssayItem {
  id: string;
  title: string;
  date: string;
  coverSrc: string;
  coverWidth: number;
  coverHeight: number;
  blocks: EssayBlock[];
}

export interface CoreLayerMeta {
  id: CoreLayerId;
  code: string;
  titleKey: string;
  stackSummary: string;
  defaultProjectId: string;
}
