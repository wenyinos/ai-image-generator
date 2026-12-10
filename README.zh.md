# AI 视觉生成

<p align="right">
  <a href="README.md">🇬🇧 English</a>
</p>

一个面向生产部署的 AI 视觉生成 Web 应用，支持**文生图**、**图生图**与**视频生成**。

- 前端：Bootstrap 5 + 原生 JavaScript（所有资源本地化）
- 后端：Express (Node.js)
- Provider：**DashScope**、**火山引擎（即梦）**、**Agnes AI**、**OpenAI**、**AI778**、**电信星辰AI（TeleAI）**
- 本地任务记录：SQLite（默认 `data/video-tasks.sqlite`）
- 存储备份：S3 兼容对象存储（Cloudflare R2 / AWS S3 / 阿里云 OSS / 腾讯云 COS / MinIO）

## 功能特性

### 2.11.1 新增
- OpenAI（GPT）渠道文生图与图生图支持**自定义模型 ID**：模型下拉新增「自定义模型 ID…」，可填写中转/上游支持的任意图像模型
- AI778 新增 3 个按次图片模型（`banana-3`、`kling-image-v4`、`kling-image-v4-long`）与 3 个按次视频模型（`gk-video-3`、`magi-2-anci`、`seedance-2.5-anci`）；图片 18 个、视频 20 个
- 新增 `AGENTS.md`：固化 unlock 与主站访问控制必须同步的规则

### 2.11.0 新增
- 设置页 API Key 改为**加密存储到 SQLite**（AES-256-GCM），不再保存在浏览器 localStorage
- 支持**简易多用户**：`FRONTEND_ACCESS_KEYS` 可配置多个访问密钥，每个密钥对应一套独立凭据，互不可见
- Key 解析顺序：请求体 → 当前访问密钥的加密凭据 → 服务端环境变量；Agent 调用无需逐次传入 API Key
- 升级后首次打开页面会**自动迁移**本地 Key 到服务端，全部成功后才清除本地副本
- 新增可选 `CREDENTIAL_ENCRYPTION_KEY`；未配置时自动生成 `data/credential-key`（权限 600），该文件丢失后已保存的 Key 无法解密
- 修复：仅配置 `FRONTEND_ACCESS_KEYS`（未配置单个 `FRONTEND_ACCESS_KEY`）时，`/unlock` 与首页互相重定向导致网站无法打开的问题

### 2.10.1 新增
- 新增**工具调用 Skill（英文版）**：覆盖文生图、图生图、视频生成、即梦图片工具、任务查询与模型查询，可在「设置」页下载（`/skills/ai-image-generator-skill.md`）
- Skill 下载内容**按当前部署地址动态生成**（`{{BASE_URL}}` 占位符在请求时替换），无需手动修改站点地址
- 访问控制支持 **`X-Access-Key` 请求头**或 **`?accessKey=` 查询参数**，Agent 调用无需 Cookie；网页端仍使用原有登录方式
- Skill 内置 API Key 检测顺序：项目 `.env` → 环境变量 → 向用户索取，密钥不落盘

### 2.10.0 新增
- 新增 **「电信星辰AI」（天翼AI 开放平台）** 渠道，文生图与视频页均可选择
- 接入 **Xing-Image2.0**（文生图，1~4 张、7 种比例）与 **Xing-Video2.0**（文生/首帧/尾帧，480P/720P，5-15 秒）
- 鉴权使用 **API Key + App ID**（`X-APP-ID`）；设置页新增两项配置，或使用 `TELEAI_API_KEY` / `TELEAI_APP_ID`
- 图像走 `return_mode=1` 拉模式，通过 `asyncResult/query` 回查；视频通过 `/v1/tasks/{task_id}` 查询；结果自动拼接 `aipaas-file/lm` 前缀

### 2.9.1 新增
- 百炼图片渠道新增 **qwen-image-2.1-pro** 与 **qwen-image-2.1-turbo**：文生图/图生图（最多 10 张参考图），512²-2048²，支持透明通道；2.1 系列不传 `negative_prompt`；两个模型在文生图与图生图下拉中均可选
- 全量核验 AI778 / OpenAI / 百炼 / Agnes / 火山模型可用性，移除 9 个失效模型：`agnes-video-v2.0`、火山即梦视频 3.0 系列（Pro / 720P / 1080P / 运镜）
- 即梦视频 3.0 下线后不再显示模型入口，空列表显示「暂无可用模型」占位
- 修正 AI778 模型提示文案中的旧价格与已下架模型

### 2.9.0 新增
- AI778 图片按次模型新增 **即梦 5.5**（`doubao-seedream-5-5-261028`，¥0.1216/次起）与 **Muse Image**（`muse-image`，¥0.0367/次起）
- 按平台实时渠道价刷新 AI778 图片与视频价格，并修正视频分辨率倍率（Vidu Q3 ×2、Vidu Q3 参考生 ×1.5、Pix C1 ×24）
- 移除 8 个失效模型：5 个无可用渠道（`vidu-image-2`、`doubao-seedream-5-0-260128`、`doubao-seedream-4-5-251128`、`gk-video-3`、`seedance-2.5-anci`），3 个按次渠道下线、仅剩按秒（`omni-1.1`、`omni-flash`、`video-enhance`）

### 2.8.0 新增
- 修复刷新恢复上次标签页时模式状态不同步：视频页不再出现图片参数与「生成图片」按钮
- 标签页切换统一走 `applyModeUi()`；图片/视频的参数面板、生成按钮、AI778 参数容器完全互斥
- 图片渠道与视频渠道状态完全隔离，不再共享 UI 状态

### 2.7.2 新增
- 恢复即梦 3.0 720P 图生视频模型的首帧/首尾帧上传
- 减少页面请求：视频模型列表不再请求（使用内置列表）、AI778 模型参数本地缓存 24 小时、切回标签页不再刷新列表
- API 限流拆分：GET 读取接口默认 300 次/分钟（`RATE_LIMIT_READ_MAX`），写操作仍按 `RATE_LIMIT_MAX`

### 2.7.1 新增
- AI778 图片与视频参数改为按官方模型参数表生成（`lib/ai778-model-specs.json`）
- 必填参数自动填充默认值；分辨率、时长、比例、画质、版本、尺寸、复杂度、输出格式等常用参数可按模型选择
- 需要视频/音频素材输入的模型会显示明确的限制提示

### 2.7.0 新增
- 视频生成页接入 **22 个 AI778 按次计费视频模型**：文生视频、图生视频、参考生视频
- 视频模型名称旁标注最低价（¥/条起）与分辨率倍率，选中后提示显示完整分辨率档位
- AI778 视频与 Agnes / 百炼 / 即梦并列可选；图片与视频共用同一个 `AI778_API_KEY`
- AI778 视频任务通过 `/v1/media/generate` 提交，`/v1/skills/task-status` 轮询

### 2.6.0 新增
- 新增 **AI778** 图片渠道：16 个按次计费模型，均支持文生图与图生图，模型名称旁标注价格
- AI778 设为文生图 / 图生图默认渠道；Agnes AI 设为视频生成默认渠道
- 移除 Gemini 与 Grok (xAI) 渠道
- OpenAI 与 AI778 图生图参考图上限提升至 **16 张**
- OpenAI 模型统一标注 ¥0.1/张

### 文生图
- 前端可切换 Provider（DashScope / Volcengine / Agnes AI / OpenAI / AI778）
- 支持多模型与模型级尺寸约束
- 可配置参数：出图数量、尺寸、随机种子、负向提示词、提示词扩写、水印
- DashScope 同步/异步协议自动处理
- 百炼 qwen-image-3.0 / qwen-image-3.0-pro、wan2.7-image / wan2.7-image-pro 文生图走异步任务轮询：显示"排队中/生成中 + 已等待时长"
- DashScope 模型快照输入：选择模型 + 输入快照日期（如 `2026-06-22`）自动拼接为 `模型-快照`（如 `qwen-image-2.0-pro-2026-06-22`），不填则保留原模型名

### 图生图
- 支持拖拽/点击上传，前端自动压缩（上传上限 10MB）
- 上传进度实时显示；上传完成后显示"AI 正在生成 + 已等待时长"
- 百炼 qwen-image-3.0 / qwen-image-3.0-pro、wan2.7-image / wan2.7-image-pro 图生图走异步任务轮询：显示"排队中/生成中 + 已等待时长"，不再长时间停留在"上传 100%"
- 支持参考图强度滑块（`image_strength`）
- PNG 透明通道在压缩时保留
- 点击生成的图片可逐张下载
- 火山引擎支持两种参考图来源：
  - 本地上传（服务端落盘后转为 HTTP URL）
  - 外部 HTTP(S) 图片 URL 输入
- 火山图生图上传的临时文件会在**成功生成后 5 分钟自动清理**
- OpenAI（`gpt-image-2`）图生图支持**多参考图**：单次最多上传 16 张（对应官方 edits 的 `image[]` 多图引用）
- AI778 图生图最多支持 16 张参考图（本站媒体协议 `params.images`）
- DashScope 模型快照输入：选择模型 + 输入快照日期自动拼接为 `模型-快照`

### 视频生成
- 前端可切换 Provider（Agnes AI / DashScope / Volcengine）
- 支持 DashScope 文生视频与图生视频
- 内置 `happyhorse-1.1-*`、`happyhorse-1.0-*`、`wan2.7-*` 以及早期 Wan 视频模型
- DashScope 模型快照输入：选择模型 + 输入快照日期自动拼接为 `模型-快照`
- 即梦（火山引擎）1080P 视频生成：文生视频、图生视频（首帧/首尾帧）、Pro 模式
- 动作模仿（v1.0 / v2.0）：上传人物图片 + 模板视频生成动态视频
- 长任务通过异步轮询实时显示进度
- 视频任务记录保存到本地 SQLite，并在前端展示

### 界面与主题（2.5.0 新增）
- 全新玟茵开源社区（wenyinos）风格界面：紫色设计体系、顶部品牌紫栏（标题居中）、紫色页脚
- 日间/夜间模式一键切换：首次访问跟随系统偏好，手动选择后记住；加载防闪烁
- 全部静态资源本地化：字体（Questrial / Noto Sans SC / Noto Serif SC）、图标、样式零在线请求
- 宽屏表单双列布局与适宽按钮，移动端自适应边距；刷新页面保持上次使用的标签页

### 设置页与统一凭证（2.0 新增）
- 顶部新增"设置"页：按提供商（DashScope / OpenAI / Agnes / AI778 / 电信星辰AI / 火山 AK+SK）集中配置 API Key；API Key 加密保存到服务端（按访问密钥隔离）
- 文生图、图生图、视频生成**共用同一套 Key**，输入即自动保存到浏览器本地
- 旧版按模式拆分的 Key 存储自动迁移，无感升级
- Key 留空时仍回退服务端 `.env` 环境变量（原有通道不变）

### 存储备份（S3 兼容，可选，2.0 新增）
- 设置页弹窗配置，内置预设：**Cloudflare R2（推荐）**、AWS S3、阿里云 OSS、腾讯云 COS、MinIO、自定义端点
- 保存前自动验证**读取、写入、删除**完整权限，全部通过才启用（删除功能依赖 DELETE 权限）
- 生成内容自动备份到存储桶，按 **`backups/年/月/`** 分类存放
- 密钥仅保存在服务端 SQLite（`storage_config` 表），接口脱敏返回，不回传浏览器
- 支持一键停用；停用后生成不受影响，仅不再备份
- **生成成功自动转存（2.2.0）**：`data:` 载荷直接解码上传存储桶、不写入数据库；http(s) 链接异步转存
- **数据库优化（2.2.0）**：设置页可一键清理历史遗留的库内媒体数据并压缩数据库文件（VACUUM）

### 历史记录页（2.0 新增）
- 生成内容（图片/视频）自动记录到本地 SQLite `history` 表
- **数据库零媒体数据（2.2.0）**：图片/视频原始数据自动转存存储桶，数据库仅保留元数据；历史列表接口不再返回 base64 数据（此前响应可达数十 MB，导致历史页加载缓慢）
- 每条记录显示：类型徽标（图片/视频）、时间、提供商·模型、备份状态（已备份+大小 / 备份中 / 失败原因 / 未启用）
- **下载按钮**：后端代理从存储桶流式下载，文件名含类型与日期
- **删除**：同步删除数据库记录与存储桶中的备份文件
- **分页与筛选（2.0.1 新增）**：每页 10 / 20 / 50 条可选，页码与总数展示；支持按日期范围（起止日期）筛选，可与类型过滤组合

### 安全与稳定性
- API Key 支持设置页统一配置，也支持服务端 `.env` 回退
- 火山 AK/SK 鉴权签名流程
- XSS 安全的错误信息显示（HTML 转义输出）
- Provider 级超时配置
- 内存型 API 频率限制（反向代理下正确识别客户端 IP）
- CORS 白名单
- CSP 安全头策略（仅允许 `'self'`，无外部 CDN 依赖）
- 所有前端资源本地化（Bootstrap、Bootstrap Icons、Nunito Sans 字体、Pixel UI Kit）
- 可选前端访问密钥保护（防暴力破解 + Cookie 会话）
- 访问 Cookie 签名密钥未配置时会首次启动自动生成并持久化
- 浏览器后台切回前台时会自动恢复前端状态，减少直接生成失败

## Provider 与凭证

### DashScope
- 前端输入，或配置 `DASHSCOPE_API_KEY`

### 火山引擎（即梦）
- 前端输入 `AK:SK`
- 或服务端环境变量：
  - `VOLCENGINE_ACCESS_KEY`
  - `VOLCENGINE_SECRET_KEY`
  - `VOLCENGINE_SESSION_TOKEN`（可选）

### Agnes AI
- 前端输入，或配置 `AGNES_API_KEY`
- 端点：`https://apihub.agnes-ai.com`（可通过 `AGNES_BASE_URL` 配置）
- 支持：文生图、图生图、文生视频、图生视频

### OpenAI (GPT)
- 前端输入，或配置 `OPENAI_API_KEY`
- 端点：`https://api.openai.com/v1`（可通过 `OPENAI_BASE_URL` 配置，例如 OpenAI 兼容中转）
- 支持：文生图（`gpt-image-2`、`image2.5`）、图生图（`gpt-image-2`，支持多参考图，最多 16 张）
- 前端模型名称旁标注 ¥0.1/张
- `image2.5` 仅提供文生图：其上游（中转）只接受 `/images/generations`，图生图入口不提供

### AI778（图片按次）
- 前端输入，或配置 `AI778_API_KEY`
- 端点：`https://api.lk888.ai/v1`（可通过 `AI778_BASE_URL` 配置）
- 使用本站媒体协议：`POST /v1/media/generate` 提交，轮询 `GET /v1/skills/task-status?task_id=...`
- 18 个按次计费图片模型，均支持文生图与图生图；模型名称旁标注最低价/次起
- 视频生成页另提供 20 个按次计费视频模型（文生视频、图生视频、参考生视频），模型名称旁标注 ¥/条起
- 模型参数按 `lib/ai778-model-specs.json` 动态渲染：必填参数自动填默认值，分辨率、时长、比例、画质、版本、尺寸等常用参数可按模型选择

### 电信星辰AI（天翼AI 开放平台）
- 前端输入 API Key 与 App ID，或配置 `TELEAI_API_KEY` / `TELEAI_APP_ID`
- 端点：`https://api-maas.teleai.com.cn`（可通过 `TELEAI_BASE_URL` 配置）
- **图片** `Xing-Image2.0`：文生图，一次 1~4 张，7 种比例（1:1 / 9:16 / 16:9 / 4:3 / 3:4 / 2:3 / 3:2）
  - 提交 `POST /aipaas/mllm/v1/aiGeneratedImage/multimodal`（`task_id=10001`、`return_mode=1` 拉模式）
  - 回查 `GET /aipaas/lm/v1/asyncResult/query?requestId=<seq_id>`
- **视频** `Xing-Video2.0`（上游 model 字段为 `Xing-Video2.1`）：文生视频 / 首帧 / 尾帧，480P/720P，5-15 秒，6 种比例（文生视频时生效）
  - 提交 `POST /aipaas/mllm/v1/xingchenVideoGen/video-synthesis`
  - 查询 `GET /v1/tasks/{task_id}`
- 生成结果为带签名的相对路径，服务端自动拼接 `https://api-maas.teleai.com.cn/aipaas-file/lm` 前缀
- 图生图（参考图输入）暂未提供，当前仅支持文生图
- 图生图最多 16 张参考图（base64 data URL 通过 `params.images` 传入）；视频任务使用同一状态查询接口轮询

### HTTP 代理
- 设置 `HTTP_PROXY`（或 `HTTPS_PROXY`/`ALL_PROXY`）可将外网 API 调用（OpenAI）路由到代理
- 示例：`HTTP_PROXY=http://127.0.0.1:7890`

## 支持的 DashScope 模型

| 模型 | 类型 | 同步/异步 | 说明 |
|---|---|---|---|
| `wan2.7-image-pro` | wan | 同步 | 最强，支持 4K |
| `wan2.7-image` | wan | 同步 | 快速，支持 2K |
| `wan2.6-image` | wan | 同步 | 图文混排 |
| `wan2.6-t2i` | wan | 异步 | 标准 |
| `qwen-image-3.0-pro` | qwen | 同步 | 复杂版面/密集信息，2K |
| `qwen-image-3.0` | qwen | 同步 | 文生图、图生图，1K/2K |
| `qwen-image-2.1-pro` | qwen | 同步 | 速度/效果/成本最均衡，≤10 张参考图，512²-2048²，支持透明通道 |
| `qwen-image-2.1-turbo` | qwen | 同步 | 系列内性价比最优，≤10 张参考图，512²-2048²，支持透明通道 |
| `qwen-image-2.0-pro` | qwen | 同步 | 擅长文字渲染 |

**OpenAI (GPT)**：

| 模型 | 类型 | 说明 |
|---|---|---|
| `gpt-image-2` | openai | 文生图、图生图（多参考图最多 16 张），尺寸可选 1024x1024 / 1536x1024 / 1024x1536 |
| `image2.5` | openai | 文生图，支持 1K/2K 分辨率（不提供图生图：上游仅接受 `/images/generations`） |

**Agnes AI**：

| 模型 | 类型 | 说明 |
|---|---|---|
| `agnes-image-2.5-flash` | agnes | 最新，支持 1K-4K 档位与多图合成 |
| `agnes-image-2.1-flash` | agnes | 推荐 |
| `agnes-image-2.0-flash` | agnes | |

**AI778（按次）**：

| 模型 | 说明 | 最低价 |
|---|---|---|
| `tt-image-2.5` | TT Image 2.5，标准/增强版，1K-4K，透明背景 | ¥0.0234/次起 |
| `tt-image-2` | TT Image 2，旗舰，文生图+编辑 | ¥0.0304/次起 |
| `tt-image-2.6` | TT Image 2.6，支持 SVG/GIF | ¥0.0234/次起 |
| `muse-image` | Muse Image，16 种画幅，1K/2K 同价 | ¥0.0367/次起 |
| `banana-2.1` | 纳米香蕉 2.1 按次，最多 14 张参考图 | ¥0.1169/次起 |
| `banana-pro` | 纳米香蕉 Pro，最高 4K | ¥0.1275/次起 |
| `banana-2` | 纳米香蕉 2，最高 4K | ¥0.1063/次起 |
| `banana-3` | 纳米香蕉 3 按次，1K/2K/4K/8K，最多 10 张参考图 | ¥0.1336/次起 |
| `doubao-seedream-5-5-261028` | 即梦 5.5，1K/1.5K/2K，最多 10 张参考图 | ¥0.1216/次起 |
| `doubao-seedream-5-0-pro-260628` | 即梦 5.0 Pro，最多 10 张参考图 | ¥0.2732/次起 |
| `gk-image-2.0` | GK Image 2.0 | ¥0.2505/次起 |
| `mj_imagine` | Midjourney | ¥0.425/次起 |
| `kling-image-v4` | 可灵生图 4.0，2K/4K/8K，单图/组图 | ¥0.5161/次起 |
| `kling-image-v4-long` | 可灵生图 4.0 长图，网页/电商长图 | ¥1.9355/次起 |
| `wan2.7-image` | 万相 2.7 图像 | ¥0.1518/次起 |
| `kling-v3-omni` | 可灵-V3-Omni | ¥0.1822/次起 |
| `wan2.6-image` | 万相 2.6 图像 | ¥0.1063/次起 |
| `kling-v3` | 可灵-V3 | ¥0.1822/次起 |

**AI778 按次视频模型**（价格 = 最低 ¥/条；倍率 = 分辨率档位相对基础价的系数）：

| 模型 | 说明 | 最低价 | 分辨率倍率 |
|---|---|---|---|
| `vo3.1` | VO3.1 | ¥0.3795 | 同价 |
| `viduq3` | Vidu Q3 | ¥0.3029 | 540P×1 / 720P×1.66 / 1080P×2 |
| `wan2.6-cankaosheng` | 万相 2.6 参考生 | ¥0.4144 | 1080P×1.6667 |
| `wan2.6-shouzheng` | 万相 2.6 首帧 | ¥0.4782 | 1080P×1.6667 |
| `viduq3-cankaosheng` | Vidu Q3 参考生 | ¥0.5222 | 540P×0.5 / 720P×1 / 1080P×1.5 |
| `gk-video-3` | GK-video-3 | ¥0.6072 | 同价 |
| `pixverse-c1-cankaosheng` | Pix C1 参考生 | ¥0.6912 | 360P×8 / 540P×10 / 720P×13 / 1080P×24 |
| `pixverse-c1-shouweizhen` | Pix C1 首尾帧 | ¥0.6912 | 360P×8 / 540P×10 / 720P×13 / 1080P×24 |
| `omni_flash-10s-fl` | Omni Flash 首尾帧 | ¥0.7742 | 同价 |
| `omni_flash-10s` | Omni Flash 10秒 | ¥0.7742 | 同价 |
| `viduq2-cankaosheng` | Vidu Q2 参考生 | ¥0.9138 | 540P/720P×1 / 1080P×2 |
| `wan2.7-cankaosheng` | 万相 2.7 参考生 | ¥1.3662 | 1080P×1.6667 |
| `wan2.7-shouweizhen` | 万相 2.7 首尾帧 | ¥1.3662 | 1080P×1.6667 |
| `wan2.7-xuxie` | 万相 2.7 视频续写 | ¥1.3662 | 1080P×1.6667 |
| `magi-2-anci` | MAGI 2 按次，支持图片/视频/音频素材 | ¥2.7324 | 同价 |
| `kling-v3-omni-cankao` | 可灵-Omni 参考生 | ¥3.0345 | 同价 |
| `kling-v3-omni-shouweizhen` | 可灵-Omni 首尾帧 | ¥3.0345 | 同价 |
| `kling-v3-video` | 可灵-V3-video | ¥3.414 | 同价 |
| `seedance-2.0-anci` | SD 2.0 按次 | ¥5.8443 | 同价 |
| `seedance-2.5-anci` | SD 2.5 按次，720p，5-12 秒 | ¥12.5235 | 同价 |

**电信星辰AI**：

| 模型 | 类型 | 说明 |
|---|---|---|
| `Xing-Image2.0` | 图片 | 文生图，一次 1~4 张，7 种比例，支持画面文字渲染 |
| `Xing-Video2.0` | 视频 | 文生视频 / 首帧 / 尾帧，480P/720P，5-15 秒（上游 model 字段为 `Xing-Video2.1`） |

## 支持的 DashScope 视频模型

> 分辨率与宽高比下拉按模型动态适配：HappyHorse 系列支持 480P 与 9 档宽高比；wan2.7-r2v 含视频参考时时长上限 10 秒、参考素材合计上限 5 个。

### 文生视频

| 模型 | 说明 |
|---|---|
| `happyhorse-1.1-t2v` | 推荐 |
| `happyhorse-1.0-t2v` | |
| `wan3.0-video-prime` | 万相 3.0 视频高速版，能力对齐 wan3.0-video，支持文/图/视频生视频，最长 30 秒 |
| `wan2.7-t2v` | 万相 2.7 文生视频 |
| `wan2.6-t2v` | 万相 2.6 文生视频 |

### 图生视频

| 模型 | 说明 |
|---|---|
| `happyhorse-1.1-r2v` | 参考生视频，主体与场景更稳定，推荐 |
| `happyhorse-1.1-i2v` | 图生视频 |
| `wan2.7-r2v` | 万相 2.7 参考生视频 |
| `happyhorse-1.0-i2v` | |
| `wan3.0-video-prime` | 万相 3.0 视频高速版图生视频（首帧） |
| `wan2.7-i2v` | 万相 2.7 图生视频 |
| `wan2.6-i2v-flash` | 极速 |

### 视频编辑

| 模型 | 说明 |
|---|---|
| `wan2.7-videoedit` | 自然语言指令编辑视频，支持参考图替换视频元素 |

### Agnes 视频

| 模型 | 说明 |
|---|---|
| `agnes-video-2.5-flash` | 最新快速版，4-12 秒，720P（异步） |
| `agnes-video-2.5` | 4-12 秒，720P/1080P/1K/2K（异步） |

## 支持的即梦视频模型

### 视频生成（Volcengine）

即梦视频 3.0 系列（Pro / 720P / 1080P / 运镜）官方已标注「下线中」，不再提供入口。

### 动作模仿（Volcengine）

| 前端模型 ID | 上游 `req_key` | 说明 |
|---|---|---|
| `jimeng-motion-2.0` | `jimeng_dreamactor_m20_gen_video` | 支持多人、非真人 |
| `jimeng-motion-1.0` | `jimeng_dream_actor_m1_gen_video_cv` | 单人 |

动作模仿需上传人物图片和模板视频。服务端将上传文件保存为临时公网 URL，生成完成后自动清理。

### 视频翻译（Volcengine）

| 前端模型 ID | 上游 `req_key` | 说明 |
|---|---|---|
| `jimeng-video-translate` | `video_translate_v2_cvtob` | 跨语种视频口播翻译（支持 29 种语言） |

视频翻译接受公网视频 URL 和源/目标语种代码。服务端通过 `CVSync2AsyncSubmitTask` 提交异步任务，`CVSync2AsyncGetResult` 轮询结果。输出视频 URL 有效期 1 小时。

## 支持的即梦模型

### 文生图（Volcengine）

| 前端模型 ID | 上游 `req_key` | 说明 |
|---|---|---|
| `jimeng-3.0` | `jimeng_t2i_v30` | 即梦文生图 3.0 |
| `jimeng-3.1` | `jimeng_t2i_v31` | 即梦文生图 3.1 |
| `jimeng-4.0` | `jimeng_t2i_v40` | 即梦图片生成 4.0 |
| `jimeng-4.6` | `jimeng_seedream46_cvtob` | 即梦图片生成 4.6 |

### 图生图（Volcengine）

| 前端模型 ID | 上游 `req_key` | 说明 |
|---|---|---|
| `jimeng-3.0-i2i` | `jimeng_i2i_v30` | 即梦图生图 3.0（仅支持 1 张参考图） |
| `jimeng-material-product` | `jimeng_i2i_extract_tiled_images` | 素材提取 — 商品提取（仅支持 1 张参考图） |
| `jimeng-material-pod` | `i2i_material_extraction` | 素材提取 — POD 按需定制（仅支持 1 张参考图） |
| `jimeng-upscale` | `jimeng_i2i_seed3_tilesr_cvtob` | 智能超清（仅支持 1 张参考图） |
| `jimeng-inpainting` | `jimeng_image2image_dream_inpaint` | 交互编辑 inpainting（需 2 张：原图 + mask） |
| `jimeng-4.0` | `jimeng_t2i_v40` | 多参考图编辑/生成 |
| `jimeng-4.6` | `jimeng_seedream46_cvtob` | 多参考图编辑/生成 |
| `jimeng-seededit` | `seededit_v3.0` | 智能绘图 — 文字指令编辑图片（SeedEdit 3.0） |
| `jimeng-effect` | `i2i_multi_style_zx2x` | 图像特效 — 23 种创意模板（需单人正面照） |
| `jimeng-dressing` | `dressing_diffusionV2` | 图片换装 — 模特图 + 服装图虚拟试穿 |
| `jimeng-faceswap` | `face_swap3_6` | 人像融合 — 多人（最多3张人脸） |
| `jimeng-faceswap-ai` | `faceswap_ai` | 人像融合 — 单人美颜写真 |
| `jimeng-facepretty` | `FacePretty` | 智能变美 — 自动美颜处理 |
| `jimeng-lqir` | `lens_lqir` | 图像修复 — 智能画质增强 |
| `jimeng-nnsr2` | `lens_nnsr2_pic_common` | 图像修复 — 2倍超分辨率 |

## 快速开始

### 1. 环境准备
- Node.js >= 18

### 2. 安装依赖
```bash
npm install
```

### 3. 配置环境变量
```bash
cp .env.example .env
```

最小示例：

```env
PORT=3000
DASHSCOPE_API_KEY=your_dashscope_key
# VOLCENGINE_ACCESS_KEY=your_ak
# VOLCENGINE_SECRET_KEY=your_sk
```

### 4. 启动服务
```bash
npm run dev
```

访问：`http://localhost:3000`

## 环境变量说明

核心：
- `PORT`（默认 `3000`）
- `DEBUG`（`true/1` 开启）
- `VIDEO_TASK_DB_PATH`（默认 `data/video-tasks.sqlite`，保存图片/视频任务记录）

Provider 凭证：
- `DASHSCOPE_API_KEY`
- `VOLCENGINE_ACCESS_KEY`
- `VOLCENGINE_SECRET_KEY`
- `VOLCENGINE_SESSION_TOKEN`（可选）

超时与轮询：
- `GENERATION_MAX_POLL_ATTEMPTS`（默认 `90`）
- `GENERATION_POLL_INTERVAL_MS`（默认 `5000`）
- `GENERATION_REQUEST_TIMEOUT_MS`（默认 `900000`）
- `VIDEO_GENERATION_MAX_POLL_ATTEMPTS`（默认 `288`）
- `VIDEO_GENERATION_REQUEST_TIMEOUT_MS`（默认 `1800000`）
- `DASHSCOPE_TIMEOUT_MS`（Provider 级覆盖；默认跟随 `GENERATION_REQUEST_TIMEOUT_MS`）
- `VOLCENGINE_TIMEOUT_MS`（Provider 级覆盖；默认跟随 `GENERATION_REQUEST_TIMEOUT_MS`）

火山请求调优：
- `VOLCENGINE_HOST`（默认 `visual.volcengineapi.com`）
- `VOLCENGINE_REGION`（默认 `cn-north-1`）
- `VOLCENGINE_SERVICE`（默认 `cv`）
- `VOLCENGINE_JIMENG_30_REQ_KEY`（默认 `jimeng_t2i_v30`）
- `VOLCENGINE_JIMENG_31_REQ_KEY`（默认 `jimeng_t2i_v31`）
- `VOLCENGINE_JIMENG_I2I_30_REQ_KEY`（默认 `jimeng_i2i_v30`）
- `VOLCENGINE_JIMENG_MATERIAL_POD_REQ_KEY`（默认 `i2i_material_extraction`）
- `VOLCENGINE_JIMENG_MATERIAL_PRODUCT_REQ_KEY`（默认 `jimeng_i2i_extract_tiled_images`）
- `VOLCENGINE_JIMENG_UPSCALE_REQ_KEY`（默认 `jimeng_i2i_seed3_tilesr_cvtob`）
- `VOLCENGINE_JIMENG_INPAINT_REQ_KEY`（默认 `jimeng_image2image_dream_inpaint`）
- `VOLCENGINE_JIMENG_40_REQ_KEY`（默认 `jimeng_t2i_v40`）
- `VOLCENGINE_JIMENG_46_REQ_KEY`（默认 `jimeng_seedream46_cvtob`）
- `VOLCENGINE_MAX_POLL_ATTEMPTS`（默认 `90`）
- `VOLCENGINE_POLL_INTERVAL_MS`（默认 `5000`）

前端访问控制：
- `FRONTEND_ACCESS_CONTROL_ENABLED`（`true/1` 开启）
- `FRONTEND_ACCESS_KEY`（访问密钥）
- `FRONTEND_ACCESS_KEYS`（多个访问密钥，逗号/换行分隔；配置后优先，每个密钥一套独立加密凭据）
- `CREDENTIAL_ENCRYPTION_KEY`（凭据加密密钥，32 字节 hex/base64；不配置时自动生成 `data/credential-key`）
- `ACCESS_AUTH_WINDOW_MS`（防爆破窗口，默认 `300000`）
- `ACCESS_AUTH_MAX_ATTEMPTS`（最大失败次数，默认 `8`）
- `ACCESS_AUTH_LOCK_MS`（锁定时长，默认 `900000`）
- `ACCESS_COOKIE_SECRET`（Cookie 签名密钥；不配置时自动生成并持久化）
- `ACCESS_COOKIE_SECRET_PATH`（默认 `data/access-cookie-secret`，自动生成密钥保存路径）

网关：
- `CORS_ORIGIN`（逗号分隔白名单）
- `RATE_LIMIT_WINDOW_MS`（默认 `60000`）
- `RATE_LIMIT_MAX`（默认 `30`，作用于写操作）
- `RATE_LIMIT_READ_MAX`（默认 `300`，作用于 GET 读接口，避免页面初始化触发 429）

## 火山图生图 URL 要求（重点）

火山引擎 `image_urls` 只接受**公网可访问 HTTP(S) URL**，不支持 `data:` URL。

图生图本地上传时，后端会：
1. 将图片保存到 `public/uploads/`
2. 生成公网 URL
3. 把该 URL 传给火山引擎

### `PUBLIC_BASE_URL`
生产环境强烈建议配置：

```env
PUBLIC_BASE_URL=https://image.example.com
```

若服务端识别到 `localhost` 或内网地址，火山无法回源拉图，会直接失败。

### `TRUST_PROXY`
仅在反向代理后部署时开启：

```env
TRUST_PROXY=1
```

开启后 `X-Forwarded-For`/`X-Forwarded-Host` 等代理头才会被采信（限流、防爆破锁定、上传文件公网 URL）。直连部署保持关闭，防止客户端伪造这些头绕过限流。

### 即梦模型差异规则（已实现）

- `jimeng_t2i_v30` / `jimeng_t2i_v31`（文生图）：
  - 支持 `seed = -1`（随机）
  - 支持 `use_pre_llm`（由前端 `prompt_extend` 映射）
  - 若传 `width/height`，宽高比需在 `1:3 ~ 3:1`，面积需在 `512*512 ~ 2048*2048`
  - 后端对这两个模型不传 `size`
- `jimeng_i2i_v30`（图生图）：
  - `image_urls` 必须且仅支持 1 张
  - 若传 `width/height`，单边范围需在 `512 ~ 2016`
  - `scale` 取值范围 `0 ~ 1`
- `jimeng_i2i_seed3_tilesr_cvtob`（智能超清）：
  - 仅支持 1 张输入图
  - 专属参数：
    - `resolution`：`4k` 或 `8k`
    - `scale`：`0 ~ 100`
- `jimeng_image2image_dream_inpaint`（交互编辑 inpainting）：
  - 需 2 张输入图（原图 + mask）
  - 支持专属 `seed`（`-1` 为随机）
  - 前端已提供独立的第二本地上传位用于 Mask 图
- `i2i_material_extraction` / `jimeng_i2i_extract_tiled_images`（素材提取）：
  - 仅支持 1 张输入图
  - 需要 `image_edit_prompt` 参数
  - `jimeng_i2i_extract_tiled_images` 额外支持 `lora_weight`

## 前端访问控制（可选）

开启后，访客需先输入访问密钥才能使用。含暴力破解防护。

```env
FRONTEND_ACCESS_CONTROL_ENABLED=true
FRONTEND_ACCESS_KEY=your_secret_key
# 可选：多用户（每个密钥一套独立凭据）
# FRONTEND_ACCESS_KEYS=user_a_key,user_b_key
```

- 未认证用户自动跳转 `/unlock`；API 调用可用 `X-Access-Key` 请求头或 `?accessKey=` 直接通过
- 配置 `FRONTEND_ACCESS_KEYS` 后进入**简易多用户**模式：不同访问密钥的 API Key 与凭据相互隔离
- 设置页保存的 API Key 使用 AES-256-GCM 加密存入 SQLite，不再写浏览器 localStorage；升级后首次打开会自动迁移旧 Key
- `/uploads/*` 保持公开（火山引擎需回源拉图）
- 基于 Cookie 的会话（HttpOnly，7 天有效）
- 密钥自动保存在浏览器 localStorage（72 小时有效），72 小时内再次访问无需手动输入
- 若未配置 `ACCESS_COOKIE_SECRET`，服务端首次启动会生成 `data/access-cookie-secret` 并复用
- 多实例部署建议为所有实例配置相同的 `ACCESS_COOKIE_SECRET`

## 任务记录与本地 SQLite

图片和视频生成任务记录会保存到本地 SQLite：

- 默认路径：`data/video-tasks.sqlite`
- `video_tasks` 表：视频任务记录
- `image_tasks` 表：文生图与图生图任务记录
- `history` 表：生成内容历史与备份状态（2.0 新增）
- `storage_config` 表：存储备份配置（含密钥，敏感文件请勿外传）（2.0 新增）
- 数据库不保存媒体数据（2.2.0）：图片/视频原始载荷自动转存存储桶，媒体字段仅保留 http(s) 链接

数据库会在服务启动时自动创建。除非要迁移已有记录，否则部署时无需上传本地数据库文件。

设置页提供「数据库优化」按钮（`POST /api/history/optimize`）：清理历史遗留的库内媒体数据并压缩数据库文件。

如果部署平台没有持久化磁盘，请将 `VIDEO_TASK_DB_PATH` 指向持久化目录。

## 启动 Warning 说明

项目使用 Node.js 内置 `node:sqlite` 保存本地任务记录。Node.js v22 中该 API 可能输出：

```text
ExperimentalWarning: SQLite is an experimental feature and might change at any time
```

服务启动时只过滤这条已知 SQLite 实验性提示，不会屏蔽其它 warning。

## Nginx 反向代理建议

关键透传头：

```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header Forwarded "for=$remote_addr;proto=$scheme;host=$host";
```

可选：给 `/uploads` 增加缓存头（提升图片加载速度）

```nginx
location ^~ /uploads/ {
  proxy_pass http://127.0.0.1:3000;
  expires 365d;
  add_header Cache-Control "public, max-age=31536000, immutable" always;
}
```

Nginx 完整配置示例（单文件）：

```nginx
server {
  listen 80;
  server_name image.example.com;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl http2;
  server_name image.example.com;

  ssl_certificate     /path/to/fullchain.pem;
  ssl_certificate_key /path/to/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_session_cache shared:SSL:10m;
  ssl_session_timeout 10m;

  client_max_body_size 80m;

  location ^~ /uploads/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;

    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header Forwarded "for=$remote_addr;proto=$scheme;host=$host";

    expires 365d;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    access_log off;
  }

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;

    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header Forwarded "for=$remote_addr;proto=$scheme;host=$host";

    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 600s;
    proxy_send_timeout 600s;
  }
}
```

## API 接口

- `GET /health`
  - 响应: `{ status: 'ok', version: '2.8.0' }`
- `POST /api/generate-image`
  - body: `{ prompt, apiKey, model, provider, parameters }`
  - 响应: `{ imageUrls: string[] }`，启用 `progressMode` 时返回异步任务信息
- `POST /api/image-to-image`
  - multipart：`image` + 可选 `imageMask` + 字段（`prompt`、`apiKey`、`model`、`provider`、`parameters`、可选 `imageUrls`）
  - 响应: `{ imageUrls: string[] }`，启用 `progressMode` 时返回异步任务信息
- `POST /api/generate-video`
  - multipart：可选 `firstFrame` / `lastFrame` + 字段（`prompt`、`apiKey`、`model`、`mode`、`parameters`）
  - 响应：视频 URL 或异步任务信息
- `POST /api/jimeng-video`
  - multipart：可选 `firstFrame` / `lastFrame` + 字段（`apiKey`、`model`、`prompt`、`parameters`）
  - 响应：异步任务信息（即梦视频生成）
- `POST /api/jimeng-motion`
  - multipart：`motionImage` + `motionVideo` + 字段（`apiKey`、`model`）
  - 响应：异步任务信息（即梦动作模仿）
- `POST /api/volcengine-video-translate`
  - body：`{ apiKey, videoUrl, srcLanguage, targetLanguage }`
  - 响应：异步任务信息，`queryAction: "CVSync2AsyncGetResult"`
- `POST /api/volcengine-dressing`
  - body：`{ apiKey, modelUrl, garmentData: [{ type, url }] }`
  - 响应：异步任务信息，`queryAction: "CVGetResult"`
- `POST /api/volcengine-seededit`
  - multipart：`image`（可选）+ 字段（`apiKey`、`prompt`、`scale`、`seed`、`imageUrl`）
  - 响应：异步任务信息，`queryAction: "CVSync2AsyncGetResult"`
- `POST /api/volcengine-effect`
  - multipart：`image`（可选）+ 字段（`apiKey`、`templateId`、`imageUrl`、`width`、`height`）
  - 响应：异步任务信息，`queryAction: "CVSync2AsyncGetResult"`
- `POST /api/volcengine-faceswap`
  - multipart：`images`（最多4张）+ 字段（`apiKey`、`model`、`faceType`、`sourceSimilarity`、`imageUrls`）
  - 响应：`{ imageUrls: string[] }`（同步）
- `POST /api/volcengine-facepretty`
  - multipart：`image`（可选）+ 字段（`apiKey`、`beautyLevel`、`multiFace`、`imageUrl`）
  - 响应：`{ imageData: string }`（同步，base64）
- `POST /api/volcengine-restoration`
  - multipart：`image`（可选）+ 字段（`apiKey`、`model`、`imageUrl`、`resolutionBoundary`、`enableHdr`、`enableWb`、`hdrStrength`）
  - 响应：`{ imageUrls: string[] }`（同步）
- `POST /api/agnes-video`
  - multipart：可选 `firstFrame` + 字段（`apiKey`、`model`、`prompt`、`parameters`）
  - 响应：异步任务信息（Agnes 视频）
- `POST /api/agnes-task-status`
  - body：`{ apiKey, taskId, model }`
  - 响应：任务状态，成功时返回 `videoUrl`
- `POST /api/video-models`
  - 返回 DashScope 视频模型列表或本地备用模型列表
- `POST /api/dashscope-task-status`
  - 查询 DashScope 异步图片/视频任务状态
- `POST /api/volcengine-task-status`
  - 查询 Volcengine 异步图片任务状态
- `GET /api/video-task-records`
  - 返回本地视频任务记录
- `POST /api/video-task-records/import`
  - 将浏览器旧视频任务记录导入 SQLite
- `GET /api/image-task-records`
  - 按模式返回本地图片任务记录
- `POST /api/access-auth`
  - body: `{ accessKey }`（form 编码）
  - 成功后返回 auth cookie
- `POST /api/access-logout`
  - 清除 auth cookie
- `GET /unlock`
  - 访问密钥输入页（前端访问控制开启时显示）

### 存储备份与历史（2.0 新增）

- `GET /api/storage-config/view`
  - 返回存储预设列表与脱敏后的当前配置（密钥不回传）
- `POST /api/storage-config`
  - body: `{ preset, endpoint, region, bucket, accessKeyId, secretAccessKey, pathStyle }`
  - 保存前自动验证读取/写入/删除权限，全部通过才启用；失败返回 400
- `POST /api/storage-config/disable`
  - 停用备份（保留配置）
- `POST /api/history`
  - body: `{ type, url, provider, model }`，生成内容上报（启用备份时异步转存 `backups/年/月/`）
- `GET /api/history?limit=&offset=&type=&from=&to=`
  - 历史记录列表，`type` 可选 `image` / `video`，`from`/`to` 为日期范围（`YYYY-MM-DD`，闭区间），返回 `records` 与符合条件的 `total`
- `DELETE /api/history/:id`
  - 删除记录；已备份的同步删除存储桶文件，桶删除失败时保留记录
- `GET /api/history/:id/download`
  - 从存储桶流式下载备份内容（Content-Disposition 附件下载）

## 项目结构

```text
ai-image-generator/
├── server.js              # Express 入口（中间件、访问控制、启动）
├── lib/
│   ├── config.js          # 配置常量、环境变量、模型映射
│   ├── database.js        # SQLite 初始化、任务/历史/存储配置 CRUD
│   ├── storage.js         # S3 兼容存储客户端（SigV4 签名、权限验证、备份/下载/删除）
│   ├── utils.js           # 签名、验证、文件操作、API 工具
│   ├── middleware.js       # multer、限流、访问控制
│   └── routes/
│       ├── video.js       # 视频生成 API（DashScope、即梦、动作模仿）
│       ├── image.js       # 图片生成 API（文生图、图生图）
│       ├── task.js        # 任务记录与状态查询 API
│       ├── history.js     # 历史记录、存储配置、备份下载代理 API
│       └── volcengine-tools.js # 火山引擎视频翻译、图片换装、智能绘图、图像特效
├── data/
│   ├── video-tasks.sqlite # 本地图片/视频任务记录数据库
│   └── access-cookie-secret # 自动生成的 Cookie 签名密钥
├── public/
│   ├── index.html         # 单页 UI
│   ├── app.js             # 前端逻辑（原生 JS）
│   ├── favicon/
│   └── uploads/           # 火山图生图/动作模仿临时文件（自动清理）
├── jimeng-md/             # 即梦 API 参考文档（中文）
├── .env.example
├── README.md
└── README.zh.md
```

## 许可证

MIT
