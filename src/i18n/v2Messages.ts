import type { LocaleCode } from "../types";

export interface V2Messages {
  "scene.studio": string;
  "scene.core": string;
  "scene.pet": string;
  "scene.back": string;
  "scene.explode": string;
  "scene.assemble": string;
  "scene.reset": string;
  "scene.pause": string;
  "scene.resume": string;
  "scene.systemReduced": string;
  "scene.retry": string;
  "scene.switcherLabel": string;
  "scene.stageLabel": string;
  "scene.loading": string;
  "scene.error": string;
  "scene.staticMode": string;
  "scene.dragHint": string;
  "scene.studioSubtitle": string;
  "scene.hotspot.monitor": string;
  "scene.hotspot.coreBox": string;
  "scene.hotspot.server": string;
  "scene.hotspot.pet": string;
  "studio.object.monitor": string;
  "studio.object.coreBox": string;
  "studio.object.server": string;
  "studio.object.pet": string;
  "studio.hotspot.projects": string;
  "studio.hotspot.clear": string;
  "studio.poster.alt": string;
  "studio.poster.retry": string;
  "core.layer.lid": string;
  "core.layer.heatsink": string;
  "core.layer.processor": string;
  "core.layer.base": string;
  "core.stack.lid": string;
  "core.stack.heatsink": string;
  "core.stack.processor": string;
  "core.stack.base": string;
  "core.short.lid": string;
  "core.short.heatsink": string;
  "core.short.processor": string;
  "core.short.base": string;
  "pet.mood.idle": string;
  "pet.mood.listening": string;
  "pet.mood.thinking": string;
  "pet.mood.speaking": string;
  "pet.mood.error": string;
  "pet.chatCta": string;
  "pet.micStart": string;
  "pet.micStop": string;
  "pet.voiceUnsupported": string;
  "pet.voiceDenied": string;
  "pet.voiceNoDevice": string;
  "pet.voiceError": string;
  "assistant.title": string;
  "assistant.online": string;
  "assistant.offlineBadge": string;
  "assistant.offlineNotice": string;
  "assistant.authFailedNotice": string;
  "assistant.recheck": string;
  "assistant.rechecking": string;
  "assistant.open": string;
  "assistant.collapse": string;
  "assistant.typeInstead": string;
  "assistant.prompt": string;
  "assistant.send": string;
  "assistant.stop": string;
  "assistant.retry": string;
  "assistant.clear": string;
  "assistant.answer": string;
  "assistant.followUpLabel": string;
  "assistant.waiting": string;
  "assistant.verifying": string;
  "assistant.verificationFailed": string;
  "assistant.verificationRejected": string;
  "assistant.verificationUnavailable": string;
  "assistant.verificationLimited": string;
  "assistant.retryCountdown": string;
  "assistant.sessionExpired": string;
  "assistant.sessionBusy": string;
  "assistant.stopped": string;
  "assistant.limited": string;
  "assistant.dailyLimit": string;
  "assistant.unavailable": string;
  "assistant.source": string;
  "assistant.portfolio": string;
  "assistant.resume": string;
  "filter.searchPlaceholder": string;
  "filter.searchLabel": string;
  "filter.empty": string;
  "filter.clear": string;
  "nav.openMenu": string;
  "nav.closeMenu": string;
  "greeting": string;
  "project.watchDemo": string;
  "project.viewDetail": string;
  "engineering.link": string;
}

export const V2_MESSAGES: Record<LocaleCode, V2Messages> = {
  "zh-CN": {
    "scene.studio": "全景",
    "scene.core": "核心拆解",
    "scene.pet": "聚焦桌宠",
    "scene.back": "回到工作室",
    "scene.explode": "拆解",
    "scene.assemble": "合拢",
    "scene.reset": "复位",
    "scene.pause": "暂停动效",
    "scene.resume": "恢复动效",
    "scene.systemReduced": "系统已开启减少动效",
    "scene.retry": "重新加载",
    "scene.switcherLabel": "工作室视角",
    "scene.stageLabel": "深夜工作室 3D 舞台",
    "scene.loading": "正在加载 3D 场景…",
    "scene.error": "3D 场景暂不可用，已切换静态构图。",
    "scene.staticMode": "静态模式",
    "scene.dragHint": "拖动环视 · 点选场景中的物件",
    "scene.studioSubtitle": "深夜工作室",
    "scene.hotspot.monitor": "查看项目",
    "scene.hotspot.coreBox": "核心拆解",
    "scene.hotspot.server": "技术栈",
    "scene.hotspot.pet": "和桌宠聊聊",
    "studio.object.monitor": "双屏",
    "studio.object.coreBox": "计算核心",
    "studio.object.server": "主机",
    "studio.object.pet": "桌宠",
    "studio.hotspot.projects": "查看{object}相关项目，共{count}个",
    "studio.hotspot.clear": "清除筛选",
    "studio.poster.alt": "雨夜工作室，双屏、计算核心和桌宠",
    "studio.poster.retry": "重新加载",
    "core.layer.lid": "01 · 交互 · NoShitUi-skill",
    "core.layer.heatsink": "02 · 服务 · 移动端社区微服务",
    "core.layer.processor": "03 · 智能 · AI 语音桌宠",
    "core.layer.base": "04 · 数据 · 分布式 RAG 知识库",
    "core.stack.lid": "React · UI 选型 · 可访问性 · 许可核对",
    "core.stack.heatsink": "Spring Cloud · Nacos · ShardingSphere · K8s",
    "core.stack.processor": "Python · LangGraph · Opus · WebSocket",
    "core.stack.base": "BGE-M3 · Chroma · FastAPI · Spring Boot",
    "core.short.lid": "交互",
    "core.short.heatsink": "服务",
    "core.short.processor": "智能",
    "core.short.base": "数据",
    "pet.mood.idle": "桌宠在这里",
    "pet.mood.listening": "正在倾听…",
    "pet.mood.thinking": "正在思考…",
    "pet.mood.speaking": "正在回复…",
    "pet.mood.error": "等待重试",
    "pet.chatCta": "和桌宠聊聊",
    "pet.micStart": "开始语音输入",
    "pet.micStop": "停止语音输入",
    "pet.voiceUnsupported": "当前浏览器不支持语音识别，可直接使用文字提问。",
    "pet.voiceDenied": "未获得麦克风权限，已保留文字对话入口。",
    "pet.voiceNoDevice": "未检测到可用麦克风设备，请改用文字输入。",
    "pet.voiceError": "语音识别未能完成，请重试或改用文字输入。",
    "assistant.title": "和桌宠聊聊",
    "assistant.online": "桌宠问答",
    "assistant.offlineBadge": "离线待机",
    "assistant.offlineNotice": "线上 AI 问答服务当前不可达，已暂时收起提问表单。你仍可与 3D 桌宠互动或浏览全部项目与简历。",
    "assistant.authFailedNotice": "线上 AI 问答鉴权未通过或已失效，已暂时收起提问表单，请重新检测连接。",
    "assistant.recheck": "重新检测连接",
    "assistant.rechecking": "正在检测连接…",
    "assistant.open": "问问桌宠",
    "assistant.collapse": "收起对话",
    "assistant.typeInstead": "改用文字输入",
    "assistant.prompt": "询问 JacksonWu 的项目或经历",
    "assistant.send": "发送",
    "assistant.stop": "停止",
    "assistant.retry": "重试连接",
    "assistant.clear": "关闭当前回答",
    "assistant.answer": "回答",
    "assistant.followUpLabel": "你还可以问",
    "assistant.waiting": "正在回答…",
    "assistant.verifying": "正在验证访客身份…",
    "assistant.verificationFailed": "浏览器未能完成访客验证，请重试连接。",
    "assistant.verificationRejected": "访客凭证无效或已过期，请重试连接。",
    "assistant.verificationUnavailable": "访客验证服务暂时不可用，请稍后重试。",
    "assistant.verificationLimited": "访客验证请求过多，请稍后重试。",
    "assistant.retryCountdown": "{seconds} 秒后可重试",
    "assistant.sessionExpired": "这次对话已过期，重试连接会开始新对话。",
    "assistant.sessionBusy": "上一条回答仍在处理中，请稍候片刻再重试。",
    "assistant.stopped": "已停止回答。",
    "assistant.limited": "请求过于频繁，请稍后重试。",
    "assistant.dailyLimit": "今天的 AI 问答额度已用完，请稍后再来。",
    "assistant.unavailable": "暂时无法连接 AI 服务，请点击重试连接。",
    "assistant.source": "来源",
    "assistant.portfolio": "作品集",
    "assistant.resume": "简历",
    "filter.searchPlaceholder": "按关键词筛选项目…",
    "filter.searchLabel": "按关键词筛选项目",
    "filter.empty": "没有匹配当前条件的项目。",
    "filter.clear": "清除筛选",
    "nav.openMenu": "展开菜单",
    "nav.closeMenu": "收起菜单",
    "greeting": "你好，我是",
    "project.watchDemo": "播放项目演示视频",
    "project.viewDetail": "查看项目详情",
    "engineering.link": "工程笔记 ↗",
  },
  "zh-TW": {
    "scene.studio": "全景",
    "scene.core": "核心拆解",
    "scene.pet": "聚焦桌寵",
    "scene.back": "回到工作室",
    "scene.explode": "拆解",
    "scene.assemble": "組合",
    "scene.reset": "復位",
    "scene.pause": "暫停動效",
    "scene.resume": "恢復動效",
    "scene.systemReduced": "系統已開啟減少動效",
    "scene.retry": "重新載入",
    "scene.switcherLabel": "工作室視角",
    "scene.stageLabel": "深夜工作室 3D 舞台",
    "scene.loading": "正在載入 3D 場景…",
    "scene.error": "3D 場景暫不可用，已切換靜態構圖。",
    "scene.staticMode": "靜態模式",
    "scene.dragHint": "拖曳環視 · 點選場景中的物件",
    "scene.studioSubtitle": "深夜工作室",
    "scene.hotspot.monitor": "查看專案",
    "scene.hotspot.coreBox": "核心拆解",
    "scene.hotspot.server": "技術堆疊",
    "scene.hotspot.pet": "和桌寵聊聊",
    "studio.object.monitor": "雙螢幕",
    "studio.object.coreBox": "計算核心",
    "studio.object.server": "主機",
    "studio.object.pet": "桌寵",
    "studio.hotspot.projects": "查看{object}相關專案，共{count}個",
    "studio.hotspot.clear": "清除篩選",
    "studio.poster.alt": "雨夜工作室，雙螢幕、計算核心與桌寵",
    "studio.poster.retry": "重新載入",
    "core.layer.lid": "01 · 互動 · NoShitUi-skill",
    "core.layer.heatsink": "02 · 服務 · 行動端社群微服務",
    "core.layer.processor": "03 · 智慧 · AI 語音桌寵",
    "core.layer.base": "04 · 資料 · 分散式 RAG 知識庫",
    "core.stack.lid": "React · UI 選型 · 無障礙性 · 授權查核",
    "core.stack.heatsink": "Spring Cloud · Nacos · ShardingSphere · K8s",
    "core.stack.processor": "Python · LangGraph · Opus · WebSocket",
    "core.stack.base": "BGE-M3 · Chroma · FastAPI · Spring Boot",
    "core.short.lid": "互動",
    "core.short.heatsink": "服務",
    "core.short.processor": "智慧",
    "core.short.base": "資料",
    "pet.mood.idle": "桌寵在這裡",
    "pet.mood.listening": "正在聆聽…",
    "pet.mood.thinking": "正在思考…",
    "pet.mood.speaking": "正在回覆…",
    "pet.mood.error": "等待重試",
    "pet.chatCta": "和桌寵聊聊",
    "pet.micStart": "開始語音輸入",
    "pet.micStop": "停止語音輸入",
    "pet.voiceUnsupported": "目前瀏覽器不支援語音辨識，可直接使用文字提問。",
    "pet.voiceDenied": "未取得麥克風權限，已保留文字對話入口。",
    "pet.voiceNoDevice": "未偵測到可用麥克風裝置，請改用文字輸入。",
    "pet.voiceError": "語音辨識未能完成，請重試或改用文字輸入。",
    "assistant.title": "和桌寵聊聊",
    "assistant.online": "桌寵問答",
    "assistant.offlineBadge": "離線待機",
    "assistant.offlineNotice": "線上 AI 問答服務目前無法連線，已暫時收起提問表單。你仍可與 3D 桌寵互動或瀏覽全部專案與履歷。",
    "assistant.authFailedNotice": "線上 AI 問答驗證未通過或已失效，已暫時收起提問表單，請重新檢測連線。",
    "assistant.recheck": "重新檢測連線",
    "assistant.rechecking": "正在檢測連線…",
    "assistant.open": "問問桌寵",
    "assistant.collapse": "收起對話",
    "assistant.typeInstead": "改用文字輸入",
    "assistant.prompt": "詢問 JacksonWu 的專案或經歷",
    "assistant.send": "傳送",
    "assistant.stop": "停止",
    "assistant.retry": "重試連線",
    "assistant.clear": "關閉目前回答",
    "assistant.answer": "回答",
    "assistant.followUpLabel": "你還可以問",
    "assistant.waiting": "正在回答…",
    "assistant.verifying": "正在驗證訪客身分…",
    "assistant.verificationFailed": "瀏覽器未能完成訪客驗證，請重試連線。",
    "assistant.verificationRejected": "訪客憑證無效或已過期，請重試連線。",
    "assistant.verificationUnavailable": "訪客驗證服務暫時無法使用，請稍後重試。",
    "assistant.verificationLimited": "訪客驗證請求過多，請稍後重試。",
    "assistant.retryCountdown": "{seconds} 秒後可重試",
    "assistant.sessionExpired": "這次對話已逾時，重試連線會開始新對話。",
    "assistant.sessionBusy": "上一則回答仍在處理中，請稍候片刻再重試。",
    "assistant.stopped": "已停止回答。",
    "assistant.limited": "請求過於頻繁，請稍後重試。",
    "assistant.dailyLimit": "今天的 AI 問答額度已用完，請稍後再來。",
    "assistant.unavailable": "暫時無法連線至 AI 服務，請重試連線。",
    "assistant.source": "來源",
    "assistant.portfolio": "作品集",
    "assistant.resume": "履歷",
    "filter.searchPlaceholder": "依關鍵字篩選專案…",
    "filter.searchLabel": "依關鍵字篩選專案",
    "filter.empty": "沒有符合目前條件的專案。",
    "filter.clear": "清除篩選",
    "nav.openMenu": "展開選單",
    "nav.closeMenu": "收起選單",
    "greeting": "你好，我是",
    "project.watchDemo": "播放專案示範影片",
    "project.viewDetail": "查看專案詳情",
    "engineering.link": "工程筆記 ↗",
  },
  en: {
    "scene.studio": "Studio",
    "scene.core": "Explore core",
    "scene.pet": "Meet my pet",
    "scene.back": "Back to studio",
    "scene.explode": "Explode",
    "scene.assemble": "Assemble",
    "scene.reset": "Reset",
    "scene.pause": "Pause motion",
    "scene.resume": "Resume motion",
    "scene.systemReduced": "Reduced motion enabled by system",
    "scene.retry": "Reload",
    "scene.switcherLabel": "Studio perspectives",
    "scene.stageLabel": "Night Studio 3D stage",
    "scene.loading": "Loading 3D scene…",
    "scene.error": "3D view unavailable. Showing static frame.",
    "scene.staticMode": "Static mode",
    "scene.dragHint": "Drag to orbit · Select objects in studio",
    "scene.studioSubtitle": "Night Studio",
    "scene.hotspot.monitor": "View project",
    "scene.hotspot.coreBox": "Explore core",
    "scene.hotspot.server": "Tech stack",
    "scene.hotspot.pet": "Ask my pet",
    "studio.object.monitor": "dual monitors",
    "studio.object.coreBox": "compute core",
    "studio.object.server": "workstation",
    "studio.object.pet": "desktop pet",
    "studio.hotspot.projects": "Show {count} projects linked to {object}",
    "studio.hotspot.clear": "Clear filter",
    "studio.poster.alt": "Rainy night studio with dual monitors, compute core, and desktop pet",
    "studio.poster.retry": "Reload",
    "core.layer.lid": "01 · Interface · NoShitUi-skill",
    "core.layer.heatsink": "02 · Services · Community Microservices",
    "core.layer.processor": "03 · Intelligence · Voice AI Pet",
    "core.layer.base": "04 · Data · Distributed RAG KB",
    "core.stack.lid": "React · UI Selection · Accessibility · License Review",
    "core.stack.heatsink": "Spring Cloud · Nacos · ShardingSphere · K8s",
    "core.stack.processor": "Python · LangGraph · Opus · WebSocket",
    "core.stack.base": "BGE-M3 · Chroma · FastAPI · Spring Boot",
    "core.short.lid": "UI",
    "core.short.heatsink": "Services",
    "core.short.processor": "AI",
    "core.short.base": "Data",
    "pet.mood.idle": "Pet is here",
    "pet.mood.listening": "Listening…",
    "pet.mood.thinking": "Thinking…",
    "pet.mood.speaking": "Replying…",
    "pet.mood.error": "Ready to retry",
    "pet.chatCta": "Ask my pet",
    "pet.micStart": "Start voice input",
    "pet.micStop": "Stop voice input",
    "pet.voiceUnsupported": "Voice recognition is unavailable in this browser. Type your question instead.",
    "pet.voiceDenied": "Microphone permission declined. Text chat remains ready.",
    "pet.voiceNoDevice": "No microphone detected. Please type instead.",
    "pet.voiceError": "Voice recognition interrupted. Retry or type instead.",
    "assistant.title": "Ask my pet",
    "assistant.online": "Pet Q&A",
    "assistant.offlineBadge": "Offline",
    "assistant.offlineNotice": "Online AI Q&A is currently unreachable, so the chat composer is collapsed. You can still interact with the 3D pet or browse all projects and résumé.",
    "assistant.authFailedNotice": "Online AI verification expired or was rejected. The chat composer is collapsed until connection is re-checked.",
    "assistant.recheck": "Check connection",
    "assistant.rechecking": "Checking connection…",
    "assistant.open": "Ask my pet",
    "assistant.collapse": "Close chat",
    "assistant.typeInstead": "Type instead",
    "assistant.prompt": "Ask about JacksonWu’s projects or stack",
    "assistant.send": "Send",
    "assistant.stop": "Stop",
    "assistant.retry": "Reconnect",
    "assistant.clear": "Close current answer",
    "assistant.answer": "Answer",
    "assistant.followUpLabel": "You can also ask",
    "assistant.waiting": "Writing an answer…",
    "assistant.verifying": "Verifying access…",
    "assistant.verificationFailed": "Verification did not finish. Try Reconnect.",
    "assistant.verificationRejected": "Access token expired. Try Reconnect.",
    "assistant.verificationUnavailable": "Verification temporarily unavailable. Please retry.",
    "assistant.verificationLimited": "Too many verification attempts. Please retry shortly.",
    "assistant.retryCountdown": "Retry in {seconds} s",
    "assistant.sessionExpired": "Session expired. Reconnect to start a new chat.",
    "assistant.sessionBusy": "The previous reply is still finishing. Please retry in a moment.",
    "assistant.stopped": "Answer stopped.",
    "assistant.limited": "Too many requests. Please try again shortly.",
    "assistant.dailyLimit": "Today’s AI allowance has been used. Please check back later.",
    "assistant.unavailable": "Could not reach the AI gateway right now. Please reconnect.",
    "assistant.source": "Source",
    "assistant.portfolio": "Portfolio",
    "assistant.resume": "Résumé",
    "filter.searchPlaceholder": "Filter projects…",
    "filter.searchLabel": "Filter projects by keyword",
    "filter.empty": "No projects match the current filter.",
    "filter.clear": "Clear filters",
    "nav.openMenu": "Open menu",
    "nav.closeMenu": "Close menu",
    "greeting": "Hi, I’m",
    "project.watchDemo": "Play project demo",
    "project.viewDetail": "View project details",
    "engineering.link": "Engineering Notes ↗",
  },
  ja: {
    "scene.studio": "全景",
    "scene.core": "コア分解",
    "scene.pet": "デスクペット",
    "scene.back": "スタジオに戻る",
    "scene.explode": "分解",
    "scene.assemble": "組み立て",
    "scene.reset": "リセット",
    "scene.pause": "動きを止める",
    "scene.resume": "動きを再開",
    "scene.systemReduced": "OS の視覚効果の削減が有効です",
    "scene.retry": "再読み込み",
    "scene.switcherLabel": "スタジオ視点",
    "scene.stageLabel": "深夜スタジオ 3D ステージ",
    "scene.loading": "3D シーンを読み込み中…",
    "scene.error": "3D 表示を利用できないため静止画を表示しています。",
    "scene.staticMode": "静止モード",
    "scene.dragHint": "ドラッグで回転 · オブジェクトをクリック",
    "scene.studioSubtitle": "深夜スタジオ",
    "scene.hotspot.monitor": "プロジェクトを見る",
    "scene.hotspot.coreBox": "コア分解",
    "scene.hotspot.server": "技術スタック",
    "scene.hotspot.pet": "ペットに聞く",
    "studio.object.monitor": "デュアルモニター",
    "studio.object.coreBox": "計算コア",
    "studio.object.server": "ワークステーション",
    "studio.object.pet": "デスクペット",
    "studio.hotspot.projects": "{object}に関連するプロジェクト（全{count}件）を表示",
    "studio.hotspot.clear": "絞り込みを解除",
    "studio.poster.alt": "雨夜のスタジオ：デュアルモニター、計算コア、デスクペット",
    "studio.poster.retry": "再読み込み",
    "core.layer.lid": "01 · UI · NoShitUi-skill",
    "core.layer.heatsink": "02 · サービス · コミュニティ刷新",
    "core.layer.processor": "03 · AI · 音声デスクペット",
    "core.layer.base": "04 · データ · 分散 RAG 基盤",
    "core.stack.lid": "React · UI 選定 · アクセシビリティ · ライセンス確認",
    "core.stack.heatsink": "Spring Cloud · Nacos · ShardingSphere · K8s",
    "core.stack.processor": "Python · LangGraph · Opus · WebSocket",
    "core.stack.base": "BGE-M3 · Chroma · FastAPI · Spring Boot",
    "core.short.lid": "UI",
    "core.short.heatsink": "サービス",
    "core.short.processor": "AI",
    "core.short.base": "データ",
    "pet.mood.idle": "待機中",
    "pet.mood.listening": "聞き取り中…",
    "pet.mood.thinking": "思考中…",
    "pet.mood.speaking": "回答中…",
    "pet.mood.error": "再試行可能",
    "pet.chatCta": "ペットに聞く",
    "pet.micStart": "音声入力を開始",
    "pet.micStop": "音声入力を停止",
    "pet.voiceUnsupported": "このブラウザーは音声認識に未対応です。テキスト入力をご利用ください。",
    "pet.voiceDenied": "マイク権限が拒否されました。テキスト入力は利用できます。",
    "pet.voiceNoDevice": "利用可能なマイクが見つかりません。テキストで入力してください。",
    "pet.voiceError": "音声認識を完了できませんでした。再試行するかテキストで入力してください。",
    "assistant.title": "ペットに聞く",
    "assistant.online": "ペット Q&A",
    "assistant.offlineBadge": "オフライン",
    "assistant.offlineNotice": "オンライン AI 応答サービスに接続できないため、入力欄を一時的に折りたたんでいます。3D ペットやプロジェクト・経歴は引き続き閲覧できます。",
    "assistant.authFailedNotice": "認証が無効または期限切れのため、入力欄を一時的に折りたたんでいます。接続を再確認してください。",
    "assistant.recheck": "接続を再確認",
    "assistant.rechecking": "接続を確認中…",
    "assistant.open": "ペットに聞く",
    "assistant.collapse": "チャットを閉じる",
    "assistant.typeInstead": "テキストで入力",
    "assistant.prompt": "JacksonWu のプロジェクトや技術について質問",
    "assistant.send": "送信",
    "assistant.stop": "停止",
    "assistant.retry": "再接続",
    "assistant.clear": "現在の回答を閉じる",
    "assistant.answer": "回答",
    "assistant.followUpLabel": "こんな質問もできます",
    "assistant.waiting": "回答を作成中…",
    "assistant.verifying": "アクセスを確認中…",
    "assistant.verificationFailed": "アクセス確認を完了できませんでした。再接続してください。",
    "assistant.verificationRejected": "アクセス確認の有効期限が切れました。再接続してください。",
    "assistant.verificationUnavailable": "確認サービスを一時的に利用できません。",
    "assistant.verificationLimited": "確認リクエストが集中しています。しばらくお待ちください。",
    "assistant.retryCountdown": "再試行まで {seconds} 秒",
    "assistant.sessionExpired": "会話の期限が切れました。再接続で新しく始められます。",
    "assistant.sessionBusy": "前の回答を処理中です。少し待ってから再試行してください。",
    "assistant.stopped": "回答を停止しました。",
    "assistant.limited": "リクエストが集中しています。しばらくしてからお試しください。",
    "assistant.dailyLimit": "本日の AI 回答上限に達しました。時間をおいてお試しください。",
    "assistant.unavailable": "AI サービスに接続できません。再接続をお試しください。",
    "assistant.source": "出典",
    "assistant.portfolio": "ポートフォリオ",
    "assistant.resume": "履歴書",
    "filter.searchPlaceholder": "キーワードで絞り込み…",
    "filter.searchLabel": "キーワードでプロジェクトを絞り込む",
    "filter.empty": "条件に一致するプロジェクトがありません。",
    "filter.clear": "絞り込みを解除",
    "nav.openMenu": "メニューを開く",
    "nav.closeMenu": "メニューを閉じる",
    "greeting": "こんにちは、",
    "project.watchDemo": "デモ動画を再生",
    "project.viewDetail": "プロジェクト詳細を見る",
    "engineering.link": "技術ノート ↗",
  },
};

export const FOLLOW_UP_QUESTIONS: Record<LocaleCode, readonly string[]> = {
  "zh-CN": [
    "你的 AI 语音桌宠是怎么做的？",
    "你擅长哪些后端技术？",
    "你参与过哪些开源项目？",
    "你在社区项目里负责什么？",
    "你的 RAG 项目怎么做检索？",
  ],
  "zh-TW": [
    "你的 AI 語音桌寵是怎麼做的？",
    "你擅長哪些後端技術？",
    "你參與過哪些開源專案？",
    "你在社群專案裡負責什麼？",
    "你的 RAG 專案怎麼做檢索？",
  ],
  en: [
    "How did you build your AI voice desktop pet?",
    "Which backend technologies do you specialize in?",
    "Which open-source projects have you contributed to?",
    "What did you work on for the community platform?",
    "How does retrieval work in your RAG project?",
  ],
  ja: [
    "音声で会話する AI デスクトップペットはどう作りましたか？",
    "得意なバックエンド技術は何ですか？",
    "どのオープンソースプロジェクトに貢献しましたか？",
    "コミュニティアプリの開発では何を担当しましたか？",
    "RAG プロジェクトの検索はどのような仕組みですか？",
  ],
};
