# Meituan Image Workshop · 美团运营生图工作台

> 基于 [amazon-image-studio](https://github.com/Ali-Aria/amazon-image-studio) 改造，面向美团/大众点评运营场景的图片策划与生成工作台。

美团运营生图工作台是一个面向美团本地生活商家的运营图片策划与生成工具。输入店铺信息、菜品/套餐描述和卖点文案，AI 自动策划团购主图、菜品图、环境图、活动海报等运营图片方案，并逐张生成高清图片。

## 核心功能

- **AI 策划**：粘贴店铺信息和套餐描述，自动生成团购主图、菜品图、环境图、活动海报、商家招牌、评价晒图模板、详情说明图等运营图片方案
- **中文生图提示词**：针对中文生图模型优化，提示词采用中文编写，更贴合美团运营场景
- **多场景支持**：覆盖团购主图、菜品图、环境图、活动海报、商家招牌、评价晒图、详情说明 7 个运营场景
- **活动海报策划**：支持标准海报、图文海报、高级海报、手机海报 4 种活动海报类型，适合秒杀、满减、团购、节日促销
- **参考图上传**：支持上传门店实拍、菜品实拍作为参考图参与生图
- **视觉风格预设**：内置「暖食诱人」「清新干净」「促销抢眼」「高端质感」4 套美团运营向视觉风格
- **美团合规规则**：内置美团运营图片规范，自动规避诱导好评、虚假宣传、绝对化用语等违规风险
- **逐张生成**：可在右侧选择图片位逐张生成，支持 2K/4K 高清输出
- **双配置独立管理**：生图配置与 AI 策划配置独立设置，策划使用文本模型，生图使用图片模型
- **历史记录**：策划历史保存在浏览器本地，可随时恢复

## 快速开始

### 环境要求

- Node.js 20 LTS 或更新版本
- npm

### 安装启动

```bash
git clone https://github.com/HYYY1/Meituan-Image-Workshop.git
cd Meituan-Image-Workshop
npm ci
npm run dev
```

浏览器打开 `http://127.0.0.1:5173/`

### API 配置

工作台需要两套 API 配置（在右上角设置中填写）：

| 配置 | 推荐模型 | 接口类型 |
|---|---|---|
| 生图 API | gpt-image-2 或兼容模型 | Images API |
| AI 策划 API | deepseek-v4-flash / gpt-5.5 | Chat Completions |

支持 OpenAI 兼容接口（如 AIHubMix 等中转服务）。

### 使用流程

1. 填写店铺信息（名称、菜品、价格、卖点等）
2. 可上传参考图（菜品实拍、门店环境）
3. 点击「AI策划」生成运营图片方案
4. 在右侧选择图片位，点击「提交生成」
5. 下载使用

## 本地开发

```bash
npm run dev      # 开发模式
npm run build    # 生产构建
npm run test     # 运行测试
```

## 技术栈

- **前端框架**：React 19 + TypeScript
- **构建工具**：Vite 6
- **样式**：Tailwind CSS 3
- **状态管理**：Zustand 5
- **本地存储**：IndexedDB

## 致谢

- 本项目基于 [Ali-Aria/amazon-image-studio](https://github.com/Ali-Aria/amazon-image-studio)（MIT License）改造
- 原始项目基于 [CookSleep/gpt_image_playground](https://github.com/CookSleep/gpt_image_playground)（MIT License）

## License

MIT
