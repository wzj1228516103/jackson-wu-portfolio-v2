/**
 * 站点集中单处配置（Central Config）
 * 所有外部端点、规范根域名与备案配置统一在此维护，禁止在业务模块散落硬编码。
 */
const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

function normalizeHost(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

const chatApiDomain = normalizeHost(env.VITE_CHAT_API_DOMAIN ?? "api.jacksonwu.site");
const chatBase = chatApiDomain ? `https://${chatApiDomain}/portfolio-agent` : "";

export const SITE_CONFIG = {
  /** 生产规范根域名（无尾部斜杠） */
  siteOrigin: (env.VITE_SITE_ORIGIN ?? "https://jacksonwu.site").replace(/\/+$/, ""),
  /** AI 流式问答端点 */
  chatEndpoint: chatBase ? `${chatBase}/chat/stream` : "",
  /** 访客 Turnstile 换票端点 */
  accessEndpoint: chatBase ? `${chatBase}/chat/access` : "",
  /** 后端健康检查端点 */
  healthEndpoint: chatBase ? `${chatBase}/health` : "",
  /** Cloudflare Turnstile 公开 site key（非私密密钥） */
  turnstileSiteKey: env.VITE_TURNSTILE_SITE_KEY ?? "0x4AAAAAAGIUEsPE03CdPc_I",
  /** 页脚 ICP 备案号配置位：有值时展示，为空时不显示任何占位符 */
  icpRecord: (env.VITE_ICP_RECORD ?? "").trim(),
  icpUrl: "https://beian.miit.gov.cn/",
  /** GitHub 公开主页 */
  githubUsername: "wzj1228516103",
  githubProfileUrl: "https://github.com/wzj1228516103",
} as const;
