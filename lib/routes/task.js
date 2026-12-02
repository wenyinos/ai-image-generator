/**
 * 任务记录和状态查询路由
 */

const express = require('express');
const router = express.Router();
const {
  BASE_URL,
  TASK_ENDPOINT,
  GENERATION_REQUEST_TIMEOUT_MS,
} = require('../config');
const {
  getApiKey,
  parseVolcengineCredentials,
  normalizeVolcengineTaskStatus,
  fetchVolcengineTaskResult,
  extractImageUrls,
  extractVideoUrl,
  extractVolcengineImageUrls,
  extractVolcengineVideoUrl,
  fetchWithTimeout,
  formatUpstreamError,
  safeJson,
  saveVideoTaskRecord,
  saveImageTaskRecord,
  fetchAgnesVideoResult,
  extractAgnesVideoUrl,
  fetchAI778TaskStatus,
  extractAI778ResultUrl,
  fetchTeleaiVideoTask,
} = require('../utils');
const { CREDENTIAL_PROVIDERS, setCredential, listCredentialStatus, getRequestUserId } = require('../credential-store');
const { videoTaskDb, mapVideoTaskRecord, mapImageTaskRecord } = require('../database');

// 视频任务记录
router.get('/video-task-records', (req, res) => {
  const limit = Math.max(1, Math.min(200, Number.parseInt(req.query.limit || '100', 10) || 100));
  const rows = videoTaskDb
    .prepare('SELECT * FROM video_tasks ORDER BY created_at DESC LIMIT ?')
    .all(limit);
  res.json({ records: rows.map(mapVideoTaskRecord) });
});

router.delete('/video-task-records', (req, res) => {
  videoTaskDb.prepare('DELETE FROM video_tasks').run();
  res.json({ ok: true });
});

router.post('/video-task-records/import', (req, res) => {
  const records = Array.isArray(req.body?.records) ? req.body.records : [];
  let imported = 0;
  records.slice(0, 200).forEach((record) => {
    if (!record?.taskId || typeof record.taskId !== 'string') return;
    saveVideoTaskRecord({
      taskId: record.taskId,
      provider: record.provider || 'dashscope',
      model: record.model || '',
      mode: record.mode || '',
      status: record.status || 'PENDING',
      prompt: record.prompt || '',
      duration: Number.isInteger(record.duration) ? record.duration : null,
      resolution: record.resolution || '',
      ratio: record.ratio || '',
      videoUrl: record.videoUrl || '',
      usage: record.usage || null,
      errorMessage: record.error || '',
      createdAt: Number.isInteger(record.createdAt) ? record.createdAt : Date.now(),
    });
    imported += 1;
  });
  res.json({ imported });
});

// 图片任务记录
router.get('/image-task-records', (req, res) => {
  const limit = Math.max(1, Math.min(200, Number.parseInt(req.query.limit || '100', 10) || 100));
  const mode = req.query.mode === 'image2image' ? 'image2image' : 'text2image';
  const rows = videoTaskDb
    .prepare('SELECT * FROM image_tasks WHERE mode = ? ORDER BY created_at DESC LIMIT ?')
    .all(mode, limit);
  res.json({ records: rows.map(mapImageTaskRecord) });
});

// DashScope 任务状态查询
router.post('/dashscope-task-status', async (req, res) => {
  const { apiKey, taskId, model, resultType } = req.body || {};
  const resolvedApiKey = getApiKey('dashscope', apiKey);
  if (!resolvedApiKey) return res.status(400).json({ error: '请提供 DashScope API Key' });
  if (!taskId || typeof taskId !== 'string') return res.status(400).json({ error: '缺少 taskId' });

  try {
    const pollRes = await fetchWithTimeout(`${BASE_URL}${TASK_ENDPOINT}${taskId}`, {
      headers: { Authorization: `Bearer ${resolvedApiKey}` },
    }, GENERATION_REQUEST_TIMEOUT_MS);
    const pollData = await safeJson(pollRes, 'DashScope 任务查询返回了非 JSON 响应');
    if (!pollRes.ok) return res.status(pollRes.status).json({ error: formatUpstreamError(pollData, '查询任务失败') });

    const output = pollData.output || {};
    const status = output.task_status || 'UNKNOWN';
    const isTaskFailure = status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN';
    const message = isTaskFailure
      ? formatUpstreamError(pollData, output.message || `任务状态异常：${status}`)
      : (output.message || '');
    const payload = {
      provider: 'dashscope', taskId, taskStatus: status,
      requestId: pollData.request_id || '',
      submitTime: output.submit_time || '',
      scheduledTime: output.scheduled_time || '',
      endTime: output.end_time || '',
      message, usage: pollData.usage || null,
    };
    if (status === 'SUCCEEDED') {
      if (resultType === 'video') {
        payload.videoUrl = extractVideoUrl(pollData);
      } else {
        payload.imageUrls = extractImageUrls(pollData, model);
      }
    }
    if (resultType === 'video') {
      saveVideoTaskRecord({
        taskId, provider: 'dashscope', model, status,
        videoUrl: payload.videoUrl, usage: payload.usage, message,
      });
    } else {
      saveImageTaskRecord({
        id: taskId, taskId, mode: req.body?.mode || 'text2image',
        provider: 'dashscope', model, status,
        imageUrls: payload.imageUrls, usage: payload.usage, message,
      });
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// Volcengine 任务状态查询
router.post('/volcengine-task-status', async (req, res) => {
  const { apiKey, taskId, model, resultType, queryAction } = req.body || {};
  const credentials = parseVolcengineCredentials(apiKey);
  if (apiKey && !credentials) return res.status(400).json({ error: 'Volcengine 凭证格式无效，请使用 AK:SK 格式' });
  if (!credentials) return res.status(400).json({ error: '请提供 Volcengine AK/SK' });

  try {
    const { resultData } = await fetchVolcengineTaskResult({ credentials, model, taskId, queryAction });
    const rawStatus = resultData?.data?.status || '';
    const taskStatus = normalizeVolcengineTaskStatus(rawStatus);
    const payload = {
      provider: 'volcengine', taskId, taskStatus, rawStatus,
      requestId: resultData?.request_id || resultData?.ResponseMetadata?.RequestId || '',
      message: resultData?.data?.msg || resultData?.message || '',
    };
    if (taskStatus === 'SUCCEEDED') {
      if (resultType === 'video') {
        payload.videoUrl = extractVolcengineVideoUrl(resultData);
      } else {
        payload.imageUrls = extractVolcengineImageUrls(resultData);
      }
    }
    if (resultType === 'video') {
      saveVideoTaskRecord({
        taskId, provider: 'volcengine', model, status: taskStatus,
        videoUrl: payload.videoUrl, message: payload.message,
      });
    } else {
      saveImageTaskRecord({
        id: taskId, taskId, mode: req.body?.mode || 'text2image',
        provider: 'volcengine', model, status: taskStatus,
        imageUrls: payload.imageUrls, message: payload.message,
      });
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// Agnes 视频任务状态查询
router.post('/agnes-task-status', async (req, res) => {
  const { apiKey, taskId, videoId, model } = req.body || {};
  const resolvedApiKey = getApiKey('agnes', apiKey);
  if (!resolvedApiKey) return res.status(400).json({ error: '请提供 Agnes API Key' });
  if (!taskId && !videoId) return res.status(400).json({ error: '缺少 taskId' });

  // 手动仅输入 taskId 查询时，从本地任务记录回填 video_id 与模型名（规范要求 /agnesapi?video_id=&model_name=）
  let modelName = model || '';
  let resolvedVideoId = videoId || '';
  if (taskId && (!modelName || !resolvedVideoId)) {
    const record = videoTaskDb.prepare('SELECT model, video_id FROM video_tasks WHERE task_id = ?').get(taskId);
    if (!modelName) modelName = record?.model || '';
    if (!resolvedVideoId) resolvedVideoId = record?.video_id || '';
  }

  try {
    const result = await fetchAgnesVideoResult({ apiKey: resolvedApiKey, taskId, videoId: resolvedVideoId, modelName });
    const status = result.status === 'completed' ? 'SUCCEEDED'
      : result.status === 'failed' ? 'FAILED'
      : result.status === 'in_progress' ? 'RUNNING'
      : 'PENDING';
    const payload = {
      provider: 'agnes', taskId, videoId: resolvedVideoId, model: modelName, taskStatus: status,
      rawStatus: result.status,
      progress: typeof result.progress === 'number' ? result.progress : null,
      message: result.error || '',
    };
    if (status === 'SUCCEEDED') {
      payload.videoUrl = extractAgnesVideoUrl(result);
      if (!payload.videoUrl) {
        payload.videoUrl = '';
        payload.message = `任务完成但未返回视频 URL（响应字段：${Object.keys(result || {}).join(', ') || '空'}），请查看服务端日志`;
      }
    }
    saveVideoTaskRecord({
      taskId, provider: 'agnes', model: modelName, status,
      videoUrl: payload.videoUrl || '', message: payload.message,
    });
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI778 视频任务状态查询（本站媒体协议）
router.post('/ai778-task-status', async (req, res) => {
  const { apiKey, taskId, model } = req.body || {};
  const resolvedApiKey = getApiKey('ai778', apiKey);
  if (!resolvedApiKey) return res.status(400).json({ error: '请提供 AI778 API Key' });
  if (!taskId) return res.status(400).json({ error: '缺少 taskId' });

  try {
    const payload = await fetchAI778TaskStatus({ apiKey: resolvedApiKey, taskId });
    const rawStatus = String(payload?.state || '').toLowerCase();
    const isFinal = payload?.is_final === true || payload?.isFinal === true;
    const status = rawStatus === 'success' || rawStatus === 'succeeded' ? 'SUCCEEDED'
      : rawStatus === 'failed' ? 'FAILED'
      : (rawStatus === 'running' || rawStatus === 'pending') ? 'RUNNING'
      : 'PENDING';
    const videoUrl = extractAI778ResultUrl(payload);
    const result = {
      provider: 'ai778', taskId, taskStatus: status, rawStatus,
      message: payload?.error || payload?.status || '',
    };
    if (isFinal && status === 'SUCCEEDED' && videoUrl) result.videoUrl = videoUrl;
    if (!isFinal && result.taskStatus === 'SUCCEEDED') result.taskStatus = 'RUNNING';
    saveVideoTaskRecord({
      taskId, provider: 'ai778', model: model || '', status: result.taskStatus,
      videoUrl: result.videoUrl || '', message: result.message,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 中国电信星辰 AI 视频任务状态查询（拉模式）
router.post('/teleai-task-status', async (req, res) => {
  const { apiKey, taskId, model, appId } = req.body || {};
  const resolvedApiKey = getApiKey('teleai', apiKey);
  if (!resolvedApiKey) return res.status(400).json({ error: '请提供电信星辰AI API Key' });
  if (!taskId) return res.status(400).json({ error: '缺少 taskId' });

  try {
    const data = await fetchTeleaiVideoTask({ apiKey: resolvedApiKey, appId: appId || '', taskId });
    const statusMap = {
      PENDING: 'PENDING',
      RUNNING: 'RUNNING',
      SUCCEEDED: 'SUCCEEDED',
      FAILED: 'FAILED',
      UNKNOWN: 'FAILED',
    };
    const status = statusMap[data.taskStatus] || 'RUNNING';
    const result = {
      provider: 'teleai', taskId, taskStatus: status,
      rawStatus: data.taskStatus, message: data.message || '',
    };
    if (status === 'SUCCEEDED' && data.videoUrl) result.videoUrl = data.videoUrl;
    saveVideoTaskRecord({
      taskId, provider: 'teleai', model: model || '', status,
      videoUrl: result.videoUrl || '', message: result.message,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 用户凭据：按访问密钥隔离，加密存库；接口只返回是否已配置，不返回明文
router.get('/credentials', (req, res) => {
  res.json(listCredentialStatus(getRequestUserId()));
});

router.post('/credentials', (req, res) => {
  const { provider, value } = req.body || {};
  if (!CREDENTIAL_PROVIDERS.includes(provider)) {
    return res.status(400).json({ error: '无效的 provider' });
  }
  if (value !== undefined && typeof value !== 'string') {
    return res.status(400).json({ error: '无效的凭证格式' });
  }
  setCredential(getRequestUserId(), provider, value || '');
  res.json(listCredentialStatus(getRequestUserId()));
});

module.exports = router;
