/**
 * 通用工具函数
 */

const crypto = require('crypto');
const fsSync = require('fs');
const fs = require('fs/promises');
const path = require('path');
const http = require('http');
const https = require('https');
const tls = require('tls');
const dotenv = require('dotenv');
const {
  DOTENV_PATH,
  DOTENV_PARSED,
  DEBUG,
  PUBLIC_DIR,
  UPLOADS_RELATIVE_DIR,
  UPLOADS_DIR,
  UPLOAD_FILE_CLEANUP_DELAY_MS,
  FREE_TIER_QUOTA_ERROR_CODE,
  FREE_TIER_QUOTA_ERROR_MESSAGE,
  PLACEHOLDER_CREDENTIALS,
  BASE_URL,
  AI778_BASE_URL,
  AI778_POLL_INTERVAL_MS,
  AI778_MODELS,
  AI778_MODEL_SPECS,
  TELEAI_BASE_URL,
  TELEAI_API_KEY,
  TELEAI_APP_ID,
  HTTP_PROXY,
  TRUST_PROXY,
  VOLCENGINE_HOST,
  VOLCENGINE_REGION,
  VOLCENGINE_SERVICE,
  VOLCENGINE_VERSION,
  VOLCENGINE_MODEL_ALIASES,
  SYNC_MODELS,
  SYNC_ENDPOINT,
  ASYNC_ENDPOINT,
  VIDEO_ENDPOINT,
  TASK_ENDPOINT,
  VIDEO_MODELS,
  MODEL_CONFIG,
  ALLOWED_SIZES_BY_MODEL,
  ALLOWED_RATIOS_BY_MODEL,
  GENERATION_MAX_POLL_ATTEMPTS,
  GENERATION_POLL_INTERVAL_MS,
  GENERATION_REQUEST_TIMEOUT_MS,
  DASHSCOPE_MAX_POLL_ATTEMPTS,
  DASHSCOPE_POLL_INTERVAL_MS,
} = require('./config');
const configModule = require('./config');
const { saveVideoTaskRecord, saveImageTaskRecord } = require('./database');
const { getCurrentCredential } = require('./credential-store');

// ---- 上游错误格式化 ----

function formatUpstreamError(error, fallback = '生成失败') {
  const codes = [];
  const messages = [];
  const collectCode = (value) => {
    if (typeof value === 'string' && value.trim()) codes.push(value.trim());
  };
  const collectMessage = (value) => {
    if (typeof value === 'string' && value.trim()) messages.push(value.trim());
  };
  if (typeof error === 'string') {
    collectMessage(error);
  } else if (error && typeof error === 'object') {
    collectCode(error.code);
    collectCode(error.Code);
    collectCode(error.output?.code);
    collectCode(error.error?.code);
    collectCode(error.ResponseMetadata?.Error?.Code);
    collectMessage(error.message);
    collectMessage(error.Message);
    collectMessage(error.output?.message);
    collectMessage(error.error?.message);
    collectMessage(error.ResponseMetadata?.Error?.Message);
  }
  const values = [...codes, ...messages];
  if (values.some(value => value.includes(FREE_TIER_QUOTA_ERROR_CODE))) {
    return FREE_TIER_QUOTA_ERROR_MESSAGE;
  }
  const stripPrefix = value => String(value || '').replace(/^(?:生成失败[:：]\s*)+/, '').trim();
  const code = stripPrefix(codes.find(Boolean) || '');
  const message = stripPrefix(messages.find(value => stripPrefix(value) !== code) || fallback);
  if (code && message && message !== code) return `生成失败：${code} - ${message}`;
  if (code) return `生成失败：${code}`;
  return message && message !== '生成失败' ? `生成失败：${message}` : '生成失败';
}

// ---- fetch 带超时 ----

// 序列化 FormData 为 multipart Buffer
function serializeFormData(formData) {
  const boundary = `----FormBoundary${Math.random().toString(16).slice(2)}`;
  const chunks = [];
  for (const [key, value] of formData.entries()) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"`));
    if (typeof value === 'object' && value instanceof Blob) {
      chunks.push(Buffer.from(`; filename="file"\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`));
      chunks.push(Buffer.from(value));
      chunks.push(Buffer.from('\r\n'));
    } else {
      chunks.push(Buffer.from('\r\n\r\n'));
      chunks.push(Buffer.from(String(value)));
      chunks.push(Buffer.from('\r\n'));
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), boundary };
}

// 通过 HTTP 代理发送请求（CONNECT 隧道）
function fetchThroughProxy(url, options = {}, proxyUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const parsedTarget = new URL(url);
    const parsedProxy = new URL(proxyUrl);
    const isHttps = parsedTarget.protocol === 'https:';
    const targetPort = parsedTarget.port || (isHttps ? 443 : 80);
    const method = (options.method || 'GET').toUpperCase();

    // 序列化 body
    let bodyBuffer = null;
    let boundary = null;
    if (options.body instanceof FormData) {
      const serialized = serializeFormData(options.body);
      bodyBuffer = serialized.body;
      boundary = serialized.boundary;
    } else if (options.body) {
      bodyBuffer = Buffer.isBuffer(options.body) ? options.body : Buffer.from(String(options.body));
    }

    const buildHeaders = () => {
      const headers = { ...(options.headers || {}) };
      if (bodyBuffer) headers['Content-Length'] = bodyBuffer.length;
      if (boundary) headers['Content-Type'] = `multipart/form-data; boundary=${boundary}`;
      return headers;
    };

    let timeoutTimer = null;
    let settled = false;
    // 统一收口：只 settle 一次，清理超时定时器并销毁底层连接
    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timeoutTimer) clearTimeout(timeoutTimer);
      fn(value);
    };
    const rejectAndDestroy = (err) => {
      settle(reject, err);
      if (socket && !socket.destroyed) socket.destroy();
    };
    let socket = null;

    const done = (response) => {
      response.on('error', (err) => rejectAndDestroy(err));
      const chunks = [];
      response.on('data', (c) => chunks.push(c));
      response.on('end', () => {
        const body = Buffer.concat(chunks);
        settle(resolve, {
          status: response.statusCode,
          ok: response.statusCode >= 200 && response.statusCode < 300,
          statusText: response.statusMessage,
          url,
          headers: response.headers,
          body,
          async json() { return JSON.parse(body.toString('utf8')); },
          async text() { return body.toString('utf8'); },
          async blob() { return new Blob([body]); },
          async arrayBuffer() { return body; },
        });
      });
    };

    const sendRequest = (req) => {
      req.on('error', (err) => rejectAndDestroy(err));
      if (bodyBuffer) req.write(bodyBuffer);
      req.end();
    };

    const connectReq = http.request({
      host: parsedProxy.hostname,
      port: parsedProxy.port || 7890,
      method: 'CONNECT',
      path: `${parsedTarget.hostname}:${targetPort}`,
    });

    connectReq.on('connect', (res, connectSocket) => {
      if (res.statusCode !== 200) {
        connectSocket.destroy();
        return rejectAndDestroy(new Error(`代理 CONNECT 失败: ${res.statusCode}`));
      }
      socket = connectSocket;
      if (isHttps) {
        const tlsSocket = tls.connect({ socket, servername: parsedTarget.hostname });
        tlsSocket.on('secureConnect', () => {
          const req = https.request({
            createConnection: () => tlsSocket,
            host: parsedTarget.hostname,
            port: targetPort,
            method,
            path: parsedTarget.pathname + parsedTarget.search,
            headers: buildHeaders(),
          }, done);
          sendRequest(req);
        });
        tlsSocket.on('error', (err) => rejectAndDestroy(err));
      } else {
        const req = http.request({
          createConnection: () => socket,
          host: parsedTarget.hostname,
          port: targetPort,
          method,
          path: parsedTarget.pathname + parsedTarget.search,
          headers: buildHeaders(),
        }, done);
        sendRequest(req);
      }
    });
    connectReq.on('error', (err) => rejectAndDestroy(err));
    connectReq.end();

    if (timeoutMs && timeoutMs > 0) {
      timeoutTimer = setTimeout(() => rejectAndDestroy(new Error('请求超时')), timeoutMs);
    }
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 120000) {
  if (HTTP_PROXY && (url.startsWith('https://') || url.startsWith('http://'))) {
    return fetchThroughProxy(url, options, HTTP_PROXY, timeoutMs);
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// 安全解析上游 JSON：解析失败时带上 HTTP 状态码抛错，避免 SyntaxError 丢失状态码
async function safeJson(res, fallbackMessage = '上游返回了非 JSON 响应') {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    const preview = text.trim().slice(0, 120).replace(/\s+/g, ' ');
    throw new Error(`${fallbackMessage} (HTTP ${res.status})${preview ? `: ${preview}` : ''}`);
  }
}

// ---- 火山引擎签名 ----

function sha256Hex(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function hmacSha256(key, content, encoding) {
  const hmac = crypto.createHmac('sha256', key).update(content);
  return encoding ? hmac.digest(encoding) : hmac.digest();
}

function volcengineCanonicalQuery(params) {
  return Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
}

function volcengineSign({ accessKey, secretKey, sessionToken, bodyText, queryParams, method = 'POST', pathname = '/', host, service, region }) {
  const xDate = new Date().toISOString().replace(/[:\-]|\.\d{3}/g, '');
  const shortXDate = xDate.slice(0, 8);
  const bodyHash = sha256Hex(bodyText || '');
  const headers = {
    'x-content-sha256': bodyHash,
    'x-date': xDate,
  };
  if (sessionToken) headers['x-security-token'] = sessionToken;
  const signedHeaders = sessionToken
    ? 'x-content-sha256;x-date;x-security-token'
    : 'x-content-sha256;x-date';
  const canonicalHeadersStr = Object.keys(headers).sort()
    .map(k => `${k}:${headers[k]}`)
    .join('\n');
  const canonicalRequest = [
    method,
    pathname,
    volcengineCanonicalQuery(queryParams),
    canonicalHeadersStr + '\n',
    signedHeaders,
    bodyHash,
  ].join('\n');
  const hashedCanonical = sha256Hex(canonicalRequest);
  const credentialScope = `${shortXDate}/${region}/${service}/request`;
  const stringToSign = ['HMAC-SHA256', xDate, credentialScope, hashedCanonical].join('\n');
  const kDate = hmacSha256(secretKey, shortXDate);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'request');
  const signature = hmacSha256(kSigning, stringToSign, 'hex');
  const authHeader = `HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const requestHeaders = {
    'Host': host,
    'Content-Type': 'application/json',
    'X-Content-Sha256': bodyHash,
    'X-Date': xDate,
    'Authorization': authHeader,
  };
  if (sessionToken) requestHeaders['X-Security-Token'] = sessionToken;
  return { headers: requestHeaders };
}

// ---- 凭证相关 ----

function isPlaceholderCredential(value) {
  return PLACEHOLDER_CREDENTIALS.has(String(value || '').trim());
}

function getDotenvCredential(name) {
  // 优先使用启动时解析好的内存值，避免每个请求同步读整个 .env 文件
  const parsedValue = typeof DOTENV_PARSED[name] === 'string' ? DOTENV_PARSED[name].trim() : '';
  if (parsedValue && !isPlaceholderCredential(parsedValue)) return parsedValue;
  // 兜底：.env 在启动后才被修改（热更新）的场景，重新读一次文件
  let fileValue = '';
  try {
    if (fsSync.existsSync(DOTENV_PATH)) {
      const lines = fsSync.readFileSync(DOTENV_PATH, 'utf8').split(/\r?\n/);
      lines.forEach((line) => {
        const value = dotenv.parse(line)[name];
        if (typeof value === 'string' && value.trim() && !isPlaceholderCredential(value)) {
          fileValue = value.trim();
        }
      });
    }
  } catch (err) {
    if (DEBUG) console.warn(`读取 .env 中的 ${name} 失败: ${err.message}`);
  }
  return fileValue;
}

function getCredentialEnv(name) {
  const envValue = typeof process.env[name] === 'string' ? process.env[name].trim() : '';
  if (envValue && !isPlaceholderCredential(envValue)) return envValue;
  return getDotenvCredential(name);
}

function getApiKey(provider, providedApiKey) {
  const trimmed = typeof providedApiKey === 'string' ? providedApiKey.trim() : '';
  if (trimmed && !isPlaceholderCredential(trimmed)) return trimmed;
  // 网页设置页保存的凭据（按访问密钥隔离，加密存库）
  const storedKey = getCurrentCredential(provider);
  if (storedKey && !isPlaceholderCredential(storedKey)) return storedKey;
  if (provider === 'agnes') {
    return getCredentialEnv('AGNES_API_KEY');
  }
  if (provider === 'openai') {
    return getCredentialEnv('OPENAI_API_KEY');
  }
  if (provider === 'ai778') {
    return getCredentialEnv('AI778_API_KEY');
  }
  if (provider === 'teleai') {
    return getCredentialEnv('TELEAI_API_KEY');
  }
  return getCredentialEnv('DASHSCOPE_API_KEY');
}

function parseVolcengineCredentials(providedValue) {
  const raw = typeof providedValue === 'string' ? providedValue.trim() : '';
  if (raw) {
    const splitByColon = raw.split(':');
    if ((splitByColon.length === 2 || splitByColon.length === 3) && splitByColon[0].trim() && splitByColon[1].trim()) {
      return {
        accessKey: splitByColon[0].trim(),
        secretKey: splitByColon[1].trim(),
        sessionToken: splitByColon[2] ? splitByColon[2].trim() : '',
      };
    }
    const splitByLine = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (splitByLine.length >= 2) {
      return {
        accessKey: splitByLine[0],
        secretKey: splitByLine[1],
        sessionToken: splitByLine[2] || '',
      };
    }
  }
  const storedVolcengine = getCurrentCredential('volcengine');
  if (storedVolcengine) {
    const parts = storedVolcengine.split(':');
    if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
      return {
        accessKey: parts[0].trim(),
        secretKey: parts[1].trim(),
        sessionToken: parts[2] ? parts[2].trim() : '',
      };
    }
  }
  const accessKey = getCredentialEnv('VOLCENGINE_ACCESS_KEY');
  const secretKey = getCredentialEnv('VOLCENGINE_SECRET_KEY');
  const sessionToken = getCredentialEnv('VOLCENGINE_SESSION_TOKEN');
  if (accessKey && secretKey) return { accessKey, secretKey, sessionToken };
  return null;
}

// ---- Provider/Model 归一化 ----

// 快照模型：形如 qwen-image-2.0-pro-2026-06-22
function isSnapshotModel(model) {
  return typeof model === 'string' && /-\d{4}-\d{2}-\d{2}$/.test(model);
}

function normalizeProvider(provider) {
  if (provider === 'volcengine') return 'volcengine';
  if (provider === 'agnes') return 'agnes';
  if (provider === 'openai' || provider === 'gpt' || provider === 'oai') return 'openai';
  if (provider === 'ai778') return 'ai778';
  if (provider === 'teleai') return 'teleai';
  return 'dashscope';
}

function normalizeVolcengineModel(model) {
  if (typeof model === 'string' && model.trim()) {
    const mapped = VOLCENGINE_MODEL_ALIASES[model.trim()];
    if (mapped) return mapped;
    return model.trim();
  }
  return VOLCENGINE_MODEL_ALIASES['jimeng-4.0'];
}

// ---- 模型工具 ----

function isSyncModel(model) {
  // 快照模型形如 qwen-image-2.0-pro-2026-06-22，需剥离日期后缀再判断
  const base = isSnapshotModel(model) ? model.replace(/-\d{4}-\d{2}-\d{2}$/, '') : model;
  return SYNC_MODELS.has(base);
}

function getModelConfig(model) {
  return MODEL_CONFIG[model] || { size: '1024*1024', type: 'wan' };
}

function extractImageUrls(data, model) {
  if (isSyncModel(model)) {
    const choices = data.output?.choices?.[0]?.message?.content || [];
    return choices.filter(c => c.image).map(c => c.image);
  }
  const results = data.output?.results || [];
  return results.filter(r => r.url).map(r => r.url);
}

function extractVideoUrl(data) {
  const output = data?.output || {};
  if (typeof output.video_url === 'string' && output.video_url.trim()) return output.video_url.trim();
  const resultUrl = output.results?.find?.(item => typeof item?.url === 'string')?.url;
  return resultUrl ? resultUrl.trim() : '';
}

function mergeVideoModels(mode, ids) {
  const seen = new Set();
  const merged = [];
  [...VIDEO_MODELS[mode], ...ids.map(id => ({ value: id, label: id }))].forEach((item) => {
    if (!item.value || seen.has(item.value)) return;
    seen.add(item.value);
    merged.push(item);
  });
  return merged;
}

async function getDashscopeVideoModels(apiKey) {
  const authKey = getApiKey('dashscope', apiKey);
  const fallback = { text2video: VIDEO_MODELS.text2video, image2video: VIDEO_MODELS.image2video };
  if (!authKey) return { source: 'fallback', models: fallback };
  try {
    const modelsRes = await fetchWithTimeout(
      `${BASE_URL.replace('/api/v1', '/compatible-mode/v1')}/models`,
      { headers: { Authorization: `Bearer ${authKey}` } },
      8000
    );
    const modelsData = await safeJson(modelsRes);
    const ids = (modelsData.data || []).map(item => item.id).filter(Boolean);
    return {
      source: modelsRes.ok ? 'dashscope' : 'fallback',
      models: {
        text2video: mergeVideoModels('text2video', ids.filter(id => /(t2v|text2video)/i.test(id))),
        image2video: mergeVideoModels('image2video', ids.filter(id => /(i2v|image2video)/i.test(id))),
      },
    };
  } catch (err) {
    return { source: 'fallback', models: fallback };
  }
}

// ---- 图片工具 ----

// multipart 表单字段值需剥离 CR/LF，防止注入伪造 part 边界头
function sanitizeMultipartFieldValue(value) {
  return String(value).replace(/\r?\n/g, ' ');
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

// ---- OpenAI (GPT 图片) ----

async function generateWithOpenAI({ apiKey, model, prompt, n = 1, size, imageDataUrl, imageDataUrls }) {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const selectedModel = model || 'gpt-image-2';
  const timeoutMs = Number.parseInt(process.env.OPENAI_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const requestCount = Number.isInteger(n) ? n : 1;
  const imageUrls = [];
  const refList = Array.isArray(imageDataUrls) ? imageDataUrls.filter(Boolean).slice(0, 4) : [];

  for (let i = 0; i < requestCount; i += 1) {
    // 多参考图：官方 edits 形态为重复的 image[] multipart 字段
    if (refList.length > 0) {
      const boundary = `----FormBoundary${i}${Date.now()}`;
      const bodyParts = [];
      const pushField = (name, value) => {
        bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
      };
      pushField('model', selectedModel);
      pushField('prompt', sanitizeMultipartFieldValue((prompt && prompt.trim()) ? prompt.trim() : 'Edit the image'));
      pushField('n', '1');
      if (size) pushField('size', sanitizeMultipartFieldValue(size));
      refList.forEach((refUrl, idx) => {
        const parsedRef = parseDataUrl(refUrl);
        if (!parsedRef) throw new Error('OpenAI 多参考图需提供有效的 base64 图片');
        const refMime = parsedRef.mimeType || 'image/png';
        const refExt = MIME_EXTENSION_MAP[refMime] || '.png';
        bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="image[]"; filename="image${idx}${refExt}"\r\nContent-Type: ${refMime}\r\n\r\n`));
        bodyParts.push(Buffer.from(parsedRef.data, 'base64'));
        bodyParts.push(Buffer.from('\r\n'));
      });
      bodyParts.push(Buffer.from(`--${boundary}--\r\n`));
      const res = await fetchWithTimeout(
        `${baseUrl}/images/edits`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
          },
          body: Buffer.concat(bodyParts),
        },
        timeoutMs
      );
      const data = await safeJson(res);
      if (!res.ok) throw new Error(data?.error?.message || `OpenAI edits failed (${res.status})`);
      const item = data?.data?.[0];
      const url = item?.url || (item?.b64_json ? `data:image/png;base64,${item.b64_json}` : '');
      if (!url) throw new Error('OpenAI 响应中未包含图片');
      imageUrls.push(url);
    } else if (imageDataUrl) {
      const parsedImage = parseDataUrl(imageDataUrl);
      if (!parsedImage) throw new Error('OpenAI 图生图需提供有效的 base64 图片');
      const boundary = `----FormBoundary${i}${Date.now()}`;
      const mimeType = parsedImage.mimeType || 'image/png';
      const ext = MIME_EXTENSION_MAP[mimeType] || '.png';
      const parts = [
        `--${boundary}\r\n`,
        `Content-Disposition: form-data; name="model"\r\n\r\n${selectedModel}\r\n`,
        `--${boundary}\r\n`,
        `Content-Disposition: form-data; name="prompt"\r\n\r\n${sanitizeMultipartFieldValue((prompt && prompt.trim()) ? prompt.trim() : 'Edit the image')}\r\n`,
        `--${boundary}\r\n`,
        `Content-Disposition: form-data; name="n"\r\n\r\n1\r\n`,
      ];
      if (size) {
        parts.push(
          `--${boundary}\r\n`,
          `Content-Disposition: form-data; name="size"\r\n\r\n${sanitizeMultipartFieldValue(size)}\r\n`
        );
      }
      parts.push(
        `--${boundary}\r\n`,
        `Content-Disposition: form-data; name="image"; filename="image${ext}"\r\n`,
        `Content-Type: ${mimeType}\r\n\r\n`
      );
      const header = Buffer.from(parts.join(''));
      const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
      const imageBuffer = Buffer.from(parsedImage.data, 'base64');
      const multipartBody = Buffer.concat([header, imageBuffer, footer]);
      const res = await fetchWithTimeout(
        `${baseUrl}/images/edits`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
          },
          body: multipartBody,
        },
        timeoutMs
      );
      const data = await safeJson(res);
      if (!res.ok) throw new Error(data?.error?.message || `OpenAI edits failed (${res.status})`);
      const url = data?.data?.[0]?.url || (data?.data?.[0]?.b64_json ? `data:image/png;base64,${data.data[0].b64_json}` : '');
      if (!url) throw new Error('OpenAI 响应中未包含图片');
      imageUrls.push(url);
    } else {
      // 文生图：使用 generations 端点（JSON）
      const body = {
        model: selectedModel,
        prompt: (prompt && prompt.trim()) ? prompt.trim() : 'Generate an image',
        n: 1,
        response_format: 'b64_json',
      };
      if (size) body.size = size;
      const res = await fetchWithTimeout(
        `${baseUrl}/images/generations`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        timeoutMs
      );
      const data = await safeJson(res);
      if (!res.ok) throw new Error(data?.error?.message || `OpenAI generations failed (${res.status})`);
      const item = data?.data?.[0];
      const url = item?.url || (item?.b64_json ? `data:image/png;base64,${item.b64_json}` : '');
      if (!url) throw new Error('OpenAI 响应中未包含图片');
      imageUrls.push(url);
    }
  }
  return imageUrls;
}

// ---- AI778 (七七八AI，本站媒体协议) ----

function getAI778BaseUrl() {
  return (AI778_BASE_URL || 'https://api.lk888.ai/v1').replace(/\/$/, '');
}

async function submitAI778Media({ apiKey, model, prompt, imageDataUrls, extraParams }) {
  const modelConfig = (AI778_MODELS || []).find((item) => item.id === model);
  const defaults = {};
  const spec = (AI778_MODEL_SPECS || {})[model];
  if (spec) {
    for (const item of spec.params || []) {
      if (item.required && item.default !== undefined) defaults[item.name] = item.default;
    }
  }
  const params = { ...defaults, ...(modelConfig?.params || {}), ...(extraParams || {}) };
  const refs = Array.isArray(imageDataUrls) ? imageDataUrls.filter(Boolean).slice(0, 16) : [];
  if (refs.length > 0) params.images = refs;
  const res = await fetchWithTimeout(
    `${getAI778BaseUrl()}/media/generate`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: (prompt && prompt.trim()) ? prompt.trim() : 'Generate an image',
        params,
      }),
    },
    60000
  );
  const data = await safeJson(res);
  const taskId = data?.data?.task_id || data?.task_id;
  if (!res.ok) throw new Error(data?.msg || data?.error?.message || `AI778 提交失败 (${res.status})`);
  if (!taskId) throw new Error('AI778 响应中未包含 task_id');
  return taskId;
}

async function fetchAI778TaskStatus({ apiKey, taskId }) {
  const res = await fetchWithTimeout(
    `${getAI778BaseUrl()}/skills/task-status?task_id=${encodeURIComponent(taskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    30000
  );
  const data = await safeJson(res);
  if (!res.ok) throw new Error(data?.msg || data?.error?.message || `AI778 状态查询失败 (${res.status})`);
  return data?.data || data;
}

function extractAI778ResultUrl(payload) {
  const candidates = [
    payload?.result_url,
    payload?.resultUrl,
    payload?.result?.url,
    payload?.result,
    payload?.images?.[0],
    payload?.data?.result_url,
    payload?.url,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate)) return candidate;
    if (Array.isArray(candidate)) {
      const hit = candidate.find((item) => typeof item === 'string' && /^https?:\/\//i.test(item));
      if (hit) return hit;
    }
  }
  return '';
}

async function generateWithAI778({ apiKey, model, prompt, imageDataUrls }) {
  const taskId = await submitAI778Media({ apiKey, model, prompt, imageDataUrls });
  const timeoutMs = Number.parseInt(process.env.AI778_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const intervalMs = Number.parseInt(process.env.AI778_POLL_INTERVAL_MS || String(AI778_POLL_INTERVAL_MS || 5000), 10);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const payload = await fetchAI778TaskStatus({ apiKey, taskId });
    if (payload?.is_final !== true && payload?.isFinal !== true) continue;
    const state = String(payload?.state || '').toLowerCase();
    if (state === 'success' || state === 'succeeded') {
      const url = extractAI778ResultUrl(payload);
      if (!url) throw new Error('AI778 任务成功但未返回图片地址');
      return [url];
    }
    throw new Error(payload?.error || payload?.status || `AI778 图片生成失败（${state || 'unknown'}）`);
  }
  throw new Error('AI778 图片生成超时');
}

// ---- 中国电信星辰 AI（天翼AI 开放平台） ----

const TELEAI_RATIO_TO_ARRAY = {
  '1:1': [1, 1],
  '9:16': [9, 16],
  '16:9': [16, 9],
  '4:3': [4, 3],
  '3:4': [3, 4],
  '2:3': [2, 3],
  '3:2': [3, 2],
};

function buildTeleaiHeaders(apiKey, appId) {
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  const resolvedAppId = (appId || '').trim() || getCurrentCredential('teleaiAppId') || TELEAI_APP_ID;
  if (resolvedAppId) headers['X-APP-ID'] = resolvedAppId;
  return headers;
}

// 结果文件为不带域名的签名路径，需拼接星河代理地址
function resolveTeleaiFileUrl(filePath) {
  if (typeof filePath !== 'string') return '';
  const value = filePath.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `${TELEAI_BASE_URL}/aipaas-file/lm${value.startsWith('/') ? '' : '/'}${value}`;
}

function extractTeleaiImages(payload) {
  const out = payload?.data?.task_result?.out_image;
  if (!Array.isArray(out)) return [];
  return out.map(resolveTeleaiFileUrl).filter(Boolean);
}

async function submitTeleaiImage({ apiKey, appId, prompt, count = 1, ratio = '1:1', quality = 'normal' }) {
  const seqId = `aig_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const body = {
    seq_id: seqId,
    task_id: 10001,
    prompt,
    batch_size: Math.min(4, Math.max(1, Number.parseInt(count, 10) || 1)),
    resolution_ratio: TELEAI_RATIO_TO_ARRAY[ratio] || [1, 1],
    return_mode: 1,
    extra_message: [
      { key: 'quality', value: quality || 'normal' },
      { key: 'task', value: 't2i' },
    ],
  };
  const res = await fetchWithTimeout(
    `${TELEAI_BASE_URL}/aipaas/mllm/v1/aiGeneratedImage/multimodal`,
    { method: 'POST', headers: buildTeleaiHeaders(apiKey, appId), body: JSON.stringify(body) },
    GENERATION_REQUEST_TIMEOUT_MS
  );
  const data = await safeJson(res);
  if (!res.ok) throw new Error(data?.message || `TeleAI 图片提交失败 (${res.status})`);
  if (String(data?.code) !== '10000') throw new Error(data?.message || `TeleAI 图片提交失败（${data?.code || 'unknown'}）`);
  return { seqId, payload: data };
}

async function fetchTeleaiImageResult({ apiKey, appId, seqId }) {
  const res = await fetchWithTimeout(
    `${TELEAI_BASE_URL}/aipaas/lm/v1/asyncResult/query?requestId=${encodeURIComponent(seqId)}`,
    { headers: buildTeleaiHeaders(apiKey, appId) },
    30000
  );
  const data = await safeJson(res);
  if (!res.ok) throw new Error(data?.message || `TeleAI 结果查询失败 (${res.status})`);
  return data;
}

async function generateWithTeleAI({ apiKey, appId, prompt, count, ratio, quality }) {
  const { seqId, payload } = await submitTeleaiImage({ apiKey, appId, prompt, count, ratio, quality });
  const direct = extractTeleaiImages(payload);
  if (payload?.data?.status === 2 && direct.length > 0) return direct;
  const timeoutMs = Number.parseInt(process.env.TELEAI_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const intervalMs = Number.parseInt(process.env.TELEAI_POLL_INTERVAL_MS || '3000', 10);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const data = await fetchTeleaiImageResult({ apiKey, appId, seqId });
    if (String(data?.code) === '992008') continue; // 结果尚未生成
    const status = data?.data?.status;
    if (status === 2) {
      const imageUrls = extractTeleaiImages(data);
      if (imageUrls.length === 0) throw new Error('TeleAI 任务成功但未返回图片地址');
      return imageUrls;
    }
    if (status === 3) throw new Error(data?.message || 'TeleAI 图片生成失败');
  }
  throw new Error('TeleAI 图片生成超时');
}

// 视频产品名为 Xing-Video2.0，model 字段必须传 Xing-Video2.1
function getTeleaiVideoApiModel(model) {
  return (model === 'Xing-Video2.0' || model === 'Xing-Video2.1') ? 'Xing-Video2.1' : model;
}

async function submitTeleaiVideo({ apiKey, appId, model, prompt, firstFrameUrl, lastFrameUrl, params = {} }) {
  const media = [];
  if (firstFrameUrl) media.push({ type: 'first_frame', url: firstFrameUrl });
  if (lastFrameUrl) media.push({ type: 'last_frame', url: lastFrameUrl });
  const parameters = {};
  if (params.resolution) parameters.resolution = params.resolution;
  // 有图像输入时由模型自适应比例，ratio 仅文生视频生效
  if (media.length === 0 && params.ratio) parameters.ratio = params.ratio;
  if (params.duration !== undefined && params.duration !== '') {
    const duration = Number.parseFloat(params.duration);
    if (Number.isFinite(duration)) parameters.duration = Math.min(15, Math.max(5, duration));
  }
  if (Number.isInteger(params.seed)) parameters.seed = params.seed;
  if (params.prompt_extend !== undefined) parameters.prompt_extend = params.prompt_extend;
  if (params.watermark !== undefined) parameters.watermark = params.watermark;

  const body = { model: getTeleaiVideoApiModel(model), input: { prompt }, parameters };
  if (media.length > 0) body.input.media = media;

  const res = await fetchWithTimeout(
    `${TELEAI_BASE_URL}/aipaas/mllm/v1/xingchenVideoGen/video-synthesis`,
    { method: 'POST', headers: buildTeleaiHeaders(apiKey, appId), body: JSON.stringify(body) },
    GENERATION_REQUEST_TIMEOUT_MS
  );
  const data = await safeJson(res);
  const taskId = data?.output?.task_id;
  if (!res.ok) throw new Error(data?.message || `TeleAI 视频提交失败 (${res.status})`);
  if (!taskId) throw new Error(data?.message || 'TeleAI 响应中未包含 task_id');
  return { taskId, taskStatus: 'PENDING', requestId: data?.request_id || '' };
}

async function fetchTeleaiVideoTask({ apiKey, appId, taskId }) {
  const res = await fetchWithTimeout(
    `${TELEAI_BASE_URL}/v1/tasks/${encodeURIComponent(taskId)}`,
    { headers: buildTeleaiHeaders(apiKey, appId) },
    30000
  );
  const data = await safeJson(res);
  if (!res.ok) throw new Error(data?.message || `TeleAI 任务查询失败 (${res.status})`);
  const output = data?.output || {};
  const status = String(output.task_status || 'UNKNOWN').toUpperCase();
  return {
    taskId,
    taskStatus: status,
    videoUrl: output.video_url ? resolveTeleaiFileUrl(output.video_url) : '',
    message: data?.message || output.message || output.code || '',
  };
}

// ---- Agnes AI ----

async function generateWithAgnes({ apiKey, model, prompt, n = 1, size, ratio, imageUrls }) {
  const baseUrl = process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com';
  const timeoutMs = Number.parseInt(process.env.AGNES_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  // 2.1/2.5 使用档位式 size（1K-4K）并配合 ratio；2.0 保持历史精确尺寸写法
  const isPresetSizeModel = model === 'agnes-image-2.1-flash' || model === 'agnes-image-2.5-flash';
  const body = {
    model,
    prompt: prompt || 'Generate an image',
    n,
    size: size || (isPresetSizeModel ? '1K' : '1024x768'),
    extra_body: { response_format: 'url' },
  };
  if (isPresetSizeModel) {
    body.ratio = ratio || '1:1';
  }
  if (Array.isArray(imageUrls) && imageUrls.length > 0) {
    body.extra_body.image = imageUrls;
  }
  const res = await fetchWithTimeout(
    `${baseUrl}/v1/images/generations`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
    timeoutMs
  );
  const data = await safeJson(res);
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.message || `Agnes API error (${res.status})`);
  }
  const urls = [];
  if (Array.isArray(data?.data)) {
    data.data.forEach((item) => {
      if (item?.url) urls.push(item.url);
      else if (item?.b64_json) urls.push(`data:image/png;base64,${item.b64_json}`);
    });
  }
  if (urls.length === 0) throw new Error('Agnes API 未返回图片');
  return urls;
}

async function fetchAgnesVideoResult({ apiKey, taskId, videoId, modelName }) {
  const baseUrl = process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com';
  const timeoutMs = Number.parseInt(process.env.AGNES_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  // 文档推荐查询端点（2.5 系列必须带 video_id + model_name）；无 video_id 时退回旧版兼容端点
  const queryUrl = videoId
    ? `${baseUrl}/agnesapi?video_id=${encodeURIComponent(videoId)}${modelName ? `&model_name=${encodeURIComponent(modelName)}` : ''}`
    : `${baseUrl}/v1/videos/${taskId}`;
  const res = await fetchWithTimeout(
    queryUrl,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    timeoutMs
  );
  const data = await safeJson(res);
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.message || `Agnes video query error (${res.status})`);
  }
  console.log('[agnes] video query response:', JSON.stringify(data).slice(0, 500));
  return data;
}

// 兼容不同代次/站点响应中视频 URL 的字段位置（文档为 metadata.url，旧版为 video_url）
function extractAgnesVideoUrl(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.metadata?.url === 'string' && data.metadata.url) return data.metadata.url;
  if (typeof data.metadata?.video_url === 'string' && data.metadata.video_url) return data.metadata.video_url;
  if (typeof data.video_url === 'string' && data.video_url) return data.video_url;
  if (typeof data.url === 'string' && data.url) return data.url;
  if (Array.isArray(data.data)) {
    const first = data.data.find((item) => typeof item?.url === 'string' && item.url);
    if (first) return first.url;
  }
  return '';
}

// ---- Volcengine ----

function extractVolcengineImageUrls(data) {
  const urls = [];
  const imageUrls = Array.isArray(data?.data?.image_urls) ? data.data.image_urls : [];
  imageUrls.forEach((url) => {
    if (typeof url === 'string' && url.trim()) urls.push(url.trim());
  });
  const base64Images = Array.isArray(data?.data?.binary_data_base64) ? data.data.binary_data_base64 : [];
  base64Images.forEach((b64) => {
    if (typeof b64 === 'string' && b64.trim()) urls.push(`data:image/png;base64,${b64.trim()}`);
  });
  if (!urls.length && typeof data?.url === 'string') urls.push(data.url);
  return urls;
}

function extractVolcengineVideoUrl(data) {
  if (typeof data?.data?.video_url === 'string' && data.data.video_url.trim()) return data.data.video_url.trim();
  if (typeof data?.video_url === 'string' && data.video_url.trim()) return data.video_url.trim();
  return '';
}

function normalizeVolcengineTaskStatus(status) {
  if (status === 'done') return 'SUCCEEDED';
  if (status === 'failed') return 'FAILED';
  if (status === 'running' || status === 'processing') return 'RUNNING';
  return 'PENDING';
}

async function fetchVolcengineTaskResult({ credentials, model, taskId, queryAction = 'CVSync2AsyncGetResult' }) {
  if (!credentials?.accessKey || !credentials?.secretKey) {
    throw new Error('Volcengine 凭证缺失，请使用 AK:SK 格式或配置 VOLCENGINE_ACCESS_KEY/VOLCENGINE_SECRET_KEY');
  }
  if (!taskId || typeof taskId !== 'string') throw new Error('缺少 taskId');
  const reqKey = normalizeVolcengineModel(model);
  const body = {
    req_key: reqKey,
    task_id: taskId,
    req_json: JSON.stringify({ return_url: true }),
  };
  const bodyText = JSON.stringify(body);
  const query = { Action: queryAction, Version: VOLCENGINE_VERSION };
  const auth = volcengineSign({
    accessKey: credentials.accessKey,
    secretKey: credentials.secretKey,
    sessionToken: credentials.sessionToken || '',
    bodyText,
    queryParams: query,
    host: VOLCENGINE_HOST,
    service: VOLCENGINE_SERVICE,
    region: VOLCENGINE_REGION,
  });
  const queryString = volcengineCanonicalQuery(query);
  const timeoutMs = Number.parseInt(process.env.VOLCENGINE_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const resultRes = await fetchWithTimeout(
    `https://${VOLCENGINE_HOST}/?${queryString}`,
    { method: 'POST', headers: auth.headers, body: bodyText },
    timeoutMs
  );
  const resultData = await safeJson(resultRes);
  if (!resultRes.ok || resultData?.code !== 10000) {
    throw new Error(resultData?.message || resultData?.ResponseMetadata?.Error?.Message || `Volcengine get result failed (${resultRes.status})`);
  }
  return { reqKey, resultData };
}

async function submitVolcengineTask({ credentials, body, submitAction = 'CVSync2AsyncSubmitTask' }) {
  if (!credentials?.accessKey || !credentials?.secretKey) {
    throw new Error('Volcengine 凭证缺失，请使用 AK:SK 格式或配置 VOLCENGINE_ACCESS_KEY/VOLCENGINE_SECRET_KEY');
  }
  const volcengineTimeoutMs = Number.parseInt(process.env.VOLCENGINE_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const bodyText = JSON.stringify(body);
  const query = { Action: submitAction, Version: VOLCENGINE_VERSION };
  const auth = volcengineSign({
    accessKey: credentials.accessKey, secretKey: credentials.secretKey,
    sessionToken: credentials.sessionToken || '', bodyText,
    queryParams: query, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
  });
  const queryString = volcengineCanonicalQuery(query);
  const res = await fetchWithTimeout(
    `https://${VOLCENGINE_HOST}/?${queryString}`,
    { method: 'POST', headers: auth.headers, body: bodyText },
    volcengineTimeoutMs
  );
  const text = await res.text().catch(() => '');
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = {}; }
  if (data?.code !== 10000) {
    if (res.status === 401 || data?.ResponseMetadata?.Error?.Code === 'SignatureDoesNotMatch') {
      const err = data?.ResponseMetadata?.Error || {};
      const requestId = data?.request_id || data?.ResponseMetadata?.RequestId || '';
      throw new Error(
        `Volcengine 鉴权失败(401): ${err.Message || 'Sign error'}${requestId ? `, request_id=${requestId}` : ''}。请确认使用的是火山引擎 AccessKey/SecretKey。`
      );
    }
    throw new Error(data?.message || data?.ResponseMetadata?.Error?.Message || `Volcengine submit failed (${res.status})`);
  }
  const taskId = data?.data?.task_id;
  if (!taskId) throw new Error('Volcengine 提交成功但未返回 task_id');
  return { taskId };
}

async function callVolcengineSync({ credentials, body, action = 'CVProcess', version }) {
  if (!credentials?.accessKey || !credentials?.secretKey) {
    throw new Error('Volcengine 凭证缺失，请使用 AK:SK 格式或配置 VOLCENGINE_ACCESS_KEY/VOLCENGINE_SECRET_KEY');
  }
  const volcengineTimeoutMs = Number.parseInt(process.env.VOLCENGINE_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);
  const bodyText = JSON.stringify(body);
  const query = { Action: action, Version: version || VOLCENGINE_VERSION };
  const auth = volcengineSign({
    accessKey: credentials.accessKey, secretKey: credentials.secretKey,
    sessionToken: credentials.sessionToken || '', bodyText,
    queryParams: query, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
  });
  const queryString = volcengineCanonicalQuery(query);
  const res = await fetchWithTimeout(
    `https://${VOLCENGINE_HOST}/?${queryString}`,
    { method: 'POST', headers: auth.headers, body: bodyText },
    volcengineTimeoutMs
  );
  const text = await res.text().catch(() => '');
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = {}; }
  if (data?.code !== 10000) {
    throw new Error(data?.message || data?.ResponseMetadata?.Error?.Message || `Volcengine API error (${res.status})`);
  }
  return data;
}

async function generateWithVolcengine({
  credentials, model, prompt, n, size, width, height,
  watermark, imageUrls, scale, usePreLlm, seed,
  resolution, imageEditPrompt, loraWeight, returnTask,
}) {
  if (!credentials?.accessKey || !credentials?.secretKey) {
    throw new Error('Volcengine 凭证缺失，请使用 AK:SK 格式或配置 VOLCENGINE_ACCESS_KEY/VOLCENGINE_SECRET_KEY');
  }
  const reqKey = normalizeVolcengineModel(model);
  const isJimengT2IV3 = reqKey === 'jimeng_t2i_v30' || reqKey === 'jimeng_t2i_v31';
  const isJimengI2IV30 = reqKey === 'jimeng_i2i_v30';
  const isJimengUpscale = reqKey === 'jimeng_i2i_seed3_tilesr_cvtob';
  const isJimengInpainting = reqKey === 'jimeng_image2image_dream_inpaint';
  const isJimengMaterialPod = reqKey === 'i2i_material_extraction';
  const isJimengMaterialProduct = reqKey === 'jimeng_i2i_extract_tiled_images';
  const promptText = (prompt && prompt.trim()) ? prompt.trim() : 'Generate an image';
  const maxAttempts = Number.parseInt(process.env.VOLCENGINE_MAX_POLL_ATTEMPTS || String(GENERATION_MAX_POLL_ATTEMPTS), 10);
  const pollIntervalMs = Number.parseInt(process.env.VOLCENGINE_POLL_INTERVAL_MS || String(GENERATION_POLL_INTERVAL_MS), 10);
  const volcengineTimeoutMs = Number.parseInt(process.env.VOLCENGINE_TIMEOUT_MS || String(GENERATION_REQUEST_TIMEOUT_MS), 10);

  const submitBody = { req_key: reqKey, prompt: promptText };
  if (isJimengI2IV30) {
    if (!Array.isArray(imageUrls) || imageUrls.length !== 1) throw new Error('jimeng_i2i_v30 requires exactly 1 image URL');
    submitBody.image_urls = [imageUrls[0]];
  } else if (isJimengUpscale) {
    if (!Array.isArray(imageUrls) || imageUrls.length !== 1) throw new Error('jimeng_i2i_seed3_tilesr_cvtob requires exactly 1 image URL');
    submitBody.image_urls = [imageUrls[0]];
  } else if (isJimengInpainting) {
    if (!Array.isArray(imageUrls) || imageUrls.length !== 2) throw new Error('jimeng_image2image_dream_inpaint requires exactly 2 image URLs (origin + mask)');
    submitBody.image_urls = [imageUrls[0], imageUrls[1]];
  } else if (isJimengMaterialPod || isJimengMaterialProduct) {
    if (!Array.isArray(imageUrls) || imageUrls.length !== 1) throw new Error(`${reqKey} requires exactly 1 image URL`);
    submitBody.image_urls = [imageUrls[0]];
  } else if (Array.isArray(imageUrls) && imageUrls.length) {
    submitBody.image_urls = imageUrls;
  }
  if (Number.isInteger(seed)) submitBody.seed = seed;
  if (isJimengT2IV3 && typeof usePreLlm === 'boolean') submitBody.use_pre_llm = usePreLlm;
  if (Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0) {
    submitBody.width = width;
    submitBody.height = height;
  } else if (!isJimengT2IV3 && !isJimengI2IV30 && typeof size === 'number' && Number.isFinite(size)) {
    // jimeng_i2i_v30 文档无 size 参数，仅支持 width/height
    submitBody.size = size;
  }
  if (typeof scale === 'number' && Number.isFinite(scale)) submitBody.scale = scale;
  if (typeof resolution === 'string' && (resolution === '4k' || resolution === '8k')) submitBody.resolution = resolution;
  if (isJimengMaterialPod || isJimengMaterialProduct) {
    const normalizedEditPrompt = typeof imageEditPrompt === 'string' ? imageEditPrompt.trim() : '';
    if (!normalizedEditPrompt) throw new Error(`${reqKey} requires image_edit_prompt`);
    submitBody.image_edit_prompt = normalizedEditPrompt;
    if (isJimengMaterialProduct) submitBody.edit_prompt = normalizedEditPrompt;
    if (typeof loraWeight === 'number' && Number.isFinite(loraWeight)) submitBody.lora_weight = loraWeight;
  }
  if (watermark === true) {
    submitBody.logo_info = JSON.stringify({ add_logo: true, position: 0, language: 0, opacity: 1 });
  }

  const baseUrl = `https://${VOLCENGINE_HOST}`;
  const submitQuery = { Action: 'CVSync2AsyncSubmitTask', Version: VOLCENGINE_VERSION };
  const submitBodyText = JSON.stringify(submitBody);
  const submitAuth = volcengineSign({
    accessKey: credentials.accessKey, secretKey: credentials.secretKey,
    sessionToken: credentials.sessionToken || '', bodyText: submitBodyText,
    queryParams: submitQuery, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
  });
  const submitQueryString = volcengineCanonicalQuery(submitQuery);
  const submitRes = await fetchWithTimeout(
    `${baseUrl}/?${submitQueryString}`,
    { method: 'POST', headers: submitAuth.headers, body: submitBodyText },
    volcengineTimeoutMs
  );
  const submitText = await submitRes.text().catch(() => '');
  let submitData;
  try { submitData = submitText ? JSON.parse(submitText) : {}; } catch (e) { submitData = {}; }

  if (submitData?.code !== 10000) {
    if (submitRes.status === 401 || submitData?.ResponseMetadata?.Error?.Code === 'SignatureDoesNotMatch') {
      const err = submitData?.ResponseMetadata?.Error || {};
      const requestId = submitData?.request_id || submitData?.ResponseMetadata?.RequestId || '';
      throw new Error(
        `Volcengine 鉴权失败(401): ${err.Message || 'Sign error'}${requestId ? `, request_id=${requestId}` : ''}。请确认使用的是火山引擎 AccessKey/SecretKey（不是 Ark API Key）；若为临时凭证还需携带 SessionToken。并检查账号权限、VOLCENGINE_REGION/VOLCENGINE_SERVICE 及服务器时间。`
      );
    }
    throw new Error(submitData?.message || submitData?.ResponseMetadata?.Error?.Message || `Volcengine submit failed (${submitRes.status})`);
  }
  const taskId = submitData?.data?.task_id;
  if (!taskId) throw new Error('Volcengine 提交成功但未返回 task_id');
  if (returnTask) return { taskId, taskStatus: 'PENDING', model: reqKey };

  const getResultQuery = { Action: 'CVSync2AsyncGetResult', Version: VOLCENGINE_VERSION };
  const getResultBody = { req_key: reqKey, task_id: taskId, req_json: JSON.stringify({ return_url: true }) };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    const getResultBodyText = JSON.stringify(getResultBody);
    const getResultAuth = volcengineSign({
      accessKey: credentials.accessKey, secretKey: credentials.secretKey,
      sessionToken: credentials.sessionToken || '', bodyText: getResultBodyText,
      queryParams: getResultQuery, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
    });
    const getResultQueryString = volcengineCanonicalQuery(getResultQuery);
    const resultRes = await fetchWithTimeout(
      `${baseUrl}/?${getResultQueryString}`,
      { method: 'POST', headers: getResultAuth.headers, body: getResultBodyText },
      volcengineTimeoutMs
    );
    let resultData;
    try {
      resultData = await safeJson(resultRes);
    } catch (parseErr) {
      // 轮询中一次非 JSON 响应按"本次失败"处理，继续重试而不是终止任务
      if (DEBUG) console.warn(`Volcengine 轮询第 ${attempt + 1} 次响应解析失败: ${parseErr.message}`);
      continue;
    }
    if (!resultRes.ok || resultData?.code !== 10000) {
      throw new Error(resultData?.message || resultData?.ResponseMetadata?.Error?.Message || `Volcengine get result failed (${resultRes.status})`);
    }
    const status = resultData?.data?.status;
    if (status === 'done') {
      const urls = extractVolcengineImageUrls(resultData);
      if (!urls.length) throw new Error('Volcengine 任务完成但未返回 image_urls');
      return urls;
    }
    if (status === 'failed') {
      throw new Error(resultData?.data?.msg || resultData?.message || 'Volcengine task failed');
    }
  }
  throw new Error('Volcengine 任务轮询超时');
}

// ---- 验证 ----

function validateIntegerInRange(name, value, min, max) {
  if (!Number.isInteger(value)) return `${name} 必须是整数`;
  if (value < min || value > max) return `${name} 必须在 ${min} 到 ${max} 之间`;
  return null;
}

function validateStringMaxLen(name, value, maxLen) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return `${name} 必须是字符串`;
  if (value.length > maxLen) return `${name} 过长（最大 ${maxLen} 个字符）`;
  return null;
}

function validateSize(model, size) {
  const allowed = ALLOWED_SIZES_BY_MODEL[model];
  if (!allowed) return null;
  if (!allowed.includes(size)) {
    return `模型 ${model} 不支持尺寸 ${size}，允许的尺寸：${allowed.join(', ')}`;
  }
  return null;
}

function validateRatio(model, ratio) {
  const allowed = ALLOWED_RATIOS_BY_MODEL[model];
  if (!allowed) return null;
  if (ratio === undefined || ratio === null || ratio === '') return null;
  if (!allowed.includes(ratio)) {
    return `模型 ${model} 不支持宽高比 ${ratio}，允许的宽高比：${allowed.join(', ')}`;
  }
  return null;
}

function parseSizeToArea(size) {
  if (size === undefined || size === null) return undefined;
  if (typeof size === 'number' && Number.isInteger(size) && size > 0) return size;
  if (typeof size !== 'string') return undefined;
  const normalized = size.trim().toUpperCase();
  const preset = { '1K': 1024 * 1024, '2K': 2048 * 2048, '4K': 4096 * 4096 };
  if (preset[normalized]) return preset[normalized];
  const matched = normalized.match(/^(\d+)\*(\d+)$/);
  if (!matched) return undefined;
  const width = Number.parseInt(matched[1], 10);
  const height = Number.parseInt(matched[2], 10);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return undefined;
  return width * height;
}

function parseImageUrlsInput(rawValue) {
  const isAllowedImageRef = (value) => /^https?:\/\//i.test(value);
  if (Array.isArray(rawValue)) {
    return rawValue.map(v => (typeof v === 'string' ? v.trim() : '')).filter(v => isAllowedImageRef(v));
  }
  if (typeof rawValue !== 'string') return [];
  return rawValue.split(/[\n,\s]+/).map(v => v.trim()).filter(v => isAllowedImageRef(v));
}

// ---- 文件操作 ----

function buildBaseUrl(req) {
  const configuredBaseUrl = typeof process.env.PUBLIC_BASE_URL === 'string' ? process.env.PUBLIC_BASE_URL.trim() : '';
  if (configuredBaseUrl) {
    const normalizedBaseUrl = configuredBaseUrl.replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(normalizedBaseUrl)) throw new Error('PUBLIC_BASE_URL 必须以 http:// 或 https:// 开头');
    return normalizedBaseUrl;
  }
  // 仅在 TRUST_PROXY 开启时信任 X-Forwarded-Proto/Host、Forwarded 头，
  // 否则这些头可被客户端伪造以生成错误的上传文件公网 URL
  const forwardedProto = TRUST_PROXY && typeof req.headers['x-forwarded-proto'] === 'string' ? req.headers['x-forwarded-proto'].split(',')[0].trim() : '';
  const protocol = forwardedProto || req.protocol || 'http';
  const forwardedHostHeader = TRUST_PROXY && typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'].split(',')[0].trim() : '';
  const forwardedHeader = TRUST_PROXY && typeof req.headers.forwarded === 'string' ? req.headers.forwarded : '';
  const forwardedHostMatch = forwardedHeader.match(/host=([^;,\s]+)/i);
  const forwardedHost = forwardedHostMatch ? forwardedHostMatch[1].replace(/^"|"$/g, '') : '';
  const host = forwardedHostHeader || forwardedHost || req.get('host');
  if (!host) throw new Error('无法确定请求主机以构建公网图片 URL');
  const hostName = host.split(':')[0].toLowerCase();
  const isPrivateHost = (
    hostName === 'localhost' || hostName === '127.0.0.1' || hostName === '::1' ||
    hostName.endsWith('.local') || /^10\./.test(hostName) ||
    /^192\.168\./.test(hostName) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostName)
  );
  if (isPrivateHost) throw new Error('当前服务地址是本地/内网地址，上游生成服务无法访问上传图片。请配置 PUBLIC_BASE_URL 为公网可访问地址。');
  return `${protocol}://${host}`;
}

const MIME_EXTENSION_MAP = configModule.MIME_EXTENSION_MAP;

async function saveUploadedImageAsPublicUrl(req, imageFile) {
  if (!imageFile?.buffer || !Buffer.isBuffer(imageFile.buffer)) return { publicUrl: '', filePath: '' };
  const publicBaseUrl = buildBaseUrl(req);
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const fileExt = MIME_EXTENSION_MAP[imageFile.mimetype] || '.png';
  const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${fileExt}`;
  const filePath = path.join(UPLOADS_DIR, fileName);
  await fs.writeFile(filePath, imageFile.buffer);
  return { publicUrl: `${publicBaseUrl}/${UPLOADS_RELATIVE_DIR}/${fileName}`, filePath };
}

function scheduleUploadedFileCleanup(filePath, delayMs = UPLOAD_FILE_CLEANUP_DELAY_MS) {
  if (!filePath || typeof filePath !== 'string') return;
  const resolvedPath = path.resolve(filePath);
  const uploadsRoot = path.resolve(UPLOADS_DIR) + path.sep;
  if (!resolvedPath.startsWith(uploadsRoot)) return;
  const timer = setTimeout(async () => {
    try {
      await fs.unlink(resolvedPath);
      if (DEBUG) console.log(`🧹 已清理上传文件: ${resolvedPath}`);
    } catch (error) {
      if (error?.code !== 'ENOENT') console.error(`清理上传文件失败: ${resolvedPath}`, error);
    }
  }, delayMs);
  if (typeof timer.unref === 'function') timer.unref();
}

// ---- 网络工具 ----

function getClientIp(req) {
  // 仅在显式配置 TRUST_PROXY（反向代理后部署）时才信任 X-Forwarded-For，
  // 直连部署下伪造该头可绕过限流与防爆破锁定
  if (TRUST_PROXY) {
    const forwardedFor = req.headers['x-forwarded-for'];
    if (typeof forwardedFor === 'string' && forwardedFor.trim()) return forwardedFor.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

module.exports = {
  formatUpstreamError,
  fetchWithTimeout,
  fetchThroughProxy,
  safeJson,
  sha256Hex,
  hmacSha256,
  volcengineCanonicalQuery,
  volcengineSign,
  isPlaceholderCredential,
  getDotenvCredential,
  getCredentialEnv,
  getApiKey,
  parseVolcengineCredentials,
  normalizeProvider,
  isSnapshotModel,
  normalizeVolcengineModel,
  isSyncModel,
  getModelConfig,
  extractImageUrls,
  extractVideoUrl,
  mergeVideoModels,
  getDashscopeVideoModels,
  parseDataUrl,
  generateWithOpenAI,
  generateWithAI778,
  submitAI778Media,
  generateWithTeleAI,
  submitTeleaiVideo,
  fetchTeleaiVideoTask,
  fetchAI778TaskStatus,
  extractAI778ResultUrl,
  generateWithAgnes,
  fetchAgnesVideoResult,
  extractAgnesVideoUrl,
  extractVolcengineImageUrls,
  extractVolcengineVideoUrl,
  normalizeVolcengineTaskStatus,
  fetchVolcengineTaskResult,
  submitVolcengineTask,
  callVolcengineSync,
  generateWithVolcengine,
  validateIntegerInRange,
  validateStringMaxLen,
  validateSize,
  validateRatio,
  parseSizeToArea,
  parseImageUrlsInput,
  buildBaseUrl,
  MIME_EXTENSION_MAP,
  saveUploadedImageAsPublicUrl,
  scheduleUploadedFileCleanup,
  getClientIp,
  saveVideoTaskRecord,
  saveImageTaskRecord,
};
