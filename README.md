# JacksonWu 个人网站 V2（三场景 3D 交互版）

面向根域名 [https://jacksonwu.site/](https://jacksonwu.site/) 构建的个人简历与项目展示站 V2。采用**单 WebGL 管线 + 按场景动态懒加载**，在一套真实业务内容（12 个项目、A4 简历、技术笔记、随记、GitHub 贡献日历与 AI 流式问答）上提供三个可直达 3D 视角：

- **A · 深夜工作室（`studio`）**：雨夜窗景、暖光台灯、显示器、服务器机箱与桌宠，支持阻尼环视、项目联动高亮及点击热点直达子视角。
- **B · 计算核心（`core`）**：极简白底 + 钴蓝四层精密硬件结构，支持 Y 轴平滑爆炸拆解滑块、零件点击与技术栈/项目联动及合拢复位。
- **C · 语音桌宠（`pet`）**：戴耳机的猫形 3D 桌宠与实时声纹，支持指针跟随、自然眨眼与空闲/倾听/思考/说话/重试五态表情，复用 `https://api.jacksonwu.site/portfolio-agent/*` 流式问答与浏览器原生 Web Speech / Web Audio 语音输入（拒绝或不支持时平滑降级为文字输入）。

## 本地开发与构建

```bash
npm ci
npm run dev        # 本地开发服务
npm run typecheck  # TypeScript 类型检查
npm run build      # 生成纯静态产物至 dist/
npm run preview    # 本地预览 dist/
```

## 开源依赖与许可

- `three` (MIT)
- `marked` (MIT)
- `vite` (MIT)
- `typescript` (Apache-2.0)
- 全部 3D 场景几何、材质与纹理均为程序化生成，无外部不明版权模型。
