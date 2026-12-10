# AGENTS.md — 项目协作规范

本文件是 AI 助手在本仓库工作的硬性规则，优先于通用习惯。

## 访问控制一致性（硬性规则）

**unlock 页面与主站必须使用同一套访问控制判断；任何一处改动都必须同步检查另一处。**

涉及位置（三处必须一起改）：

1. `server.js` 的 `GET /unlock`（解锁页渲染与是否跳回首页）
2. `server.js` 的 `POST /api/access-auth`（校验访问密钥、签发 Cookie）
3. `server.js` 的访问控制中间件（`resolveAccess` / 401 / 302 跳转）

要求：

- 单密钥 `FRONTEND_ACCESS_KEY` 与多密钥 `FRONTEND_ACCESS_KEYS` 必须**同源解析**；禁止在任何一处只判断 `FRONTEND_ACCESS_KEY`
- 统一使用 `resolveAccess(req)` 与 `FRONTEND_ACCESS_KEYS`；Cookie 校验按密钥逐个比对
- 修改访问控制后必须验证四个场景：
  1. 未登录访问 `/` → 302 到 `/unlock`
  2. 未登录访问 `/unlock` → **200 解锁页**（不得再跳回 `/`）
  3. 已登录（Cookie）访问 `/` → 200；访问 `/unlock` → 302 到 `/`
  4. 带 `X-Access-Key` / `?accessKey=` 访问 `/` 与 API → 200
- 典型故障：`/` 与 `/unlock` 互相重定向（浏览器报"重定向次数过多"）、线上打不开

## 模板与实现同步

- `server.js` 内联的 `/unlock` 模板与 `public/index.html` 的鉴权/跳转逻辑必须同步
- `lib/skill-template.md` 的接口、参数、鉴权说明必须与 `lib/routes/*` 实际实现一致
- README / `.env.example` 中新增或变更的环境变量必须与 `lib/config.js` 同步

## 提交前自检

- 改动涉及访问控制、认证、凭据时，必须在本地以 `FRONTEND_ACCESS_CONTROL_ENABLED=1` 且**只配置多密钥**、**只配置单密钥**两种模式各跑一遍上述场景
- 不要只验证一种密钥配置就提交
