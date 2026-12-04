# CLAUDE.md

本文件为在此仓库工作时提供指引。

## 项目类型

生命数字本地应用：Tauri 2 + React 19 + TypeScript。输入出生日期与性别，本地计算生命数字与卦象，由大模型流式生成人物画像，支持对话式追问与 PDF 导出。

支持平台：Windows、macOS、Android。iOS 暂不构建，代码不得写死平台。

## 开发命令

```bash
npm install          # 安装依赖
npm test             # Vitest 单元测试
npm run build        # 类型检查 + 前端构建
npm run tauri dev    # 启动桌面应用（首次编译 Rust 需数分钟）
npm run tauri build  # 打包桌面应用
npm run tauri android build  # 打包 Android APK（需 Android Studio 与 SDK）
```

## 架构

### 计算与知识（src/core/，纯 TypeScript，可单测）
- `life-number.ts` — 生命数字计算、日期校验、周岁年龄
- `bagua.ts` — 八卦结构：数序、卦名、三爻
- `xiang.ts` — 《说卦传》取象多维数据，每条带出处标注
- `wuxing.ts` — 五行生克与体用关系
- `hexagrams.ts` — 六十四卦：卦名、卦辞、大象传、现代意象

### 界面（src/ui/）
- `theme/` — 三套主题（宣纸墨色、玄黑夜金、青瓷淡彩）
- `components/` — SVG 卦象组件
- `pages/` — 首页、报告页、设置页

### 关键约定
- 计算公式：先天数 = 出生日期各位数字之和 % 8（余 0 作 8）；后天数 = 数字和归元到个位后 % 8（余 0 作 8）；组合数 = 先天数与后天数拼接
- 组合数解卦：先天数作下卦，后天数作上卦
- 卦象一律用 SVG 线条绘制，不用 ☰ 这类字符
- 取象数据只作大模型的知识底座，不在界面上展示
- 不做年龄阶段模型（易经无据）
- 不缓存测算结果与对话记录

## 设计文档

- `docs/superpowers/specs/2026-12-04-life-number-app-design.md` — 完整设计
- `docs/superpowers/plans/` — 分阶段实施计划
