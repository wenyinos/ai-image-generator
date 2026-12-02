/**
 * 视频生成相关路由
 */

const express = require('express');
const router = express.Router();
const {
  VIDEO_MODELS,
  VOLCENGINE_HOST,
  VOLCENGINE_VERSION,
  VOLCENGINE_SERVICE,
  VOLCENGINE_REGION,
  VIDEO_GENERATION_REQUEST_TIMEOUT_MS,
  UPLOAD_FILE_CLEANUP_DELAY_MS,
  DASHSCOPE_VIDEO_MAX_POLL_ATTEMPTS,
  DASHSCOPE_VIDEO_POLL_INTERVAL_MS,
  BASE_URL,
  VIDEO_ENDPOINT,
  TASK_ENDPOINT,
  AI778_VIDEO_MODEL_IDS,
  TELEAI_VIDEO_MODEL_IDS,
} = require('../config');
const {
  getApiKey,
  parseVolcengineCredentials,
  normalizeVolcengineModel,
  volcengineSign,
  volcengineCanonicalQuery,
  fetchWithTimeout,
  formatUpstreamError,
  safeJson,
  validateStringMaxLen,
  validateIntegerInRange,
  extractVideoUrl,
  saveUploadedImageAsPublicUrl,
  scheduleUploadedFileCleanup,
  getDashscopeVideoModels,
  saveVideoTaskRecord,
  fetchAgnesVideoResult,
  extractAgnesVideoUrl,
  submitAI778Media,
  submitTeleaiVideo,
} = require('../utils');
const { upload, uploadMotion, handleMulterError } = require('../middleware');

// 获取可用视频模型列表
router.get('/video-models', async (req, res) => {
  const models = await getDashscopeVideoModels(req.query?.apiKey);
  res.json(models);
});

// DashScope 视频生成
router.post('/generate-video', (req, res, next) => {
  uploadMotion.fields([
    { name: 'firstFrame', maxCount: 1 },
    { name: 'lastFrame', maxCount: 1 },
    { name: 'videoFile', maxCount: 1 },
    { name: 'refImage', maxCount: 1 },
    { name: 'r2vFiles', maxCount: 9 },
  ])(req, res, (err) => {
    if (err) return handleMulterError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  const { apiKey, model, mode, prompt, parameters } = req.body;
  const progressMode = req.body.progressMode === true || req.body.progressMode === 'true';
  const selectedMode = mode === 'videoedit' ? 'videoedit' : (mode === 'r2v' ? 'r2v' : (mode === 'image2video' ? 'image2video' : 'text2video'));
  const selectedModel = typeof model === 'string' && model.trim()
    ? model.trim()
    : (VIDEO_MODELS[selectedMode] ? VIDEO_MODELS[selectedMode][0].value : 'wan2.7-videoedit');
  const resolvedApiKey = getApiKey('dashscope', apiKey);
  if (!resolvedApiKey) return res.status(400).json({ error: '请提供 DashScope API Key' });
  if ((selectedMode === 'text2video' || selectedMode === 'videoedit') && (!prompt || !prompt.trim())) {
    return res.status(400).json({ error: selectedMode === 'videoedit' ? '请输入视频编辑指令' : '请输入视频描述' });
  }

  let params;
  try { params = parameters ? JSON.parse(parameters) : {}; } catch (e) { params = {}; }

  const promptErr = validateStringMaxLen('prompt', prompt, 5000);
  if (promptErr) return res.status(400).json({ error: promptErr });
  const negativeErr = selectedMode !== 'videoedit' ? validateStringMaxLen('negative_prompt', params.negative_prompt, 500) : null;
  if (negativeErr) return res.status(400).json({ error: negativeErr });
  const duration = params.duration === undefined ? 5 : params.duration;
  // HappyHorse 系列 duration 下限为 3；wan2.7-r2v 含视频参考时上限收窄为 10（官方文档）
  const minDuration = selectedModel.startsWith('happyhorse-') ? 3 : 2;
  const hasVideoRef = selectedMode === 'r2v' && (req.files?.r2vFiles || []).some((file) => file.mimetype.startsWith('video/'));
  const maxDuration = selectedModel.startsWith('wan3.0-video') ? 30 : (hasVideoRef ? 10 : 15);
  const durationErr = selectedMode !== 'videoedit' ? validateIntegerInRange('duration', duration, minDuration, maxDuration) : null;
  if (durationErr) return res.status(400).json({ error: durationErr });
  if (selectedMode === 'r2v' && selectedModel.startsWith('wan2.7-r2v') && (req.files?.r2vFiles || []).length > 5) {
    return res.status(400).json({ error: 'wan2.7-r2v 参考图像+参考视频合计最多 5 个' });
  }
  if (params.seed !== undefined) {
    const seedErr = validateIntegerInRange('seed', params.seed, 0, 2147483647);
    if (seedErr) return res.status(400).json({ error: seedErr });
  }

  const firstFrame = req.files?.firstFrame?.[0];
  const lastFrame = req.files?.lastFrame?.[0];
  const imageDataUrl = firstFrame ? `data:${firstFrame.mimetype};base64,${firstFrame.buffer.toString('base64')}` : '';
  const lastFrameDataUrl = lastFrame ? `data:${lastFrame.mimetype};base64,${lastFrame.buffer.toString('base64')}` : '';
  if (selectedMode === 'image2video' && !imageDataUrl) {
    return res.status(400).json({ error: '图生视频需要上传首帧图片' });
  }

  // HappyHorse 系列不支持 negative_prompt / prompt_extend；wan3.0-video 不支持 negative_prompt（官方请求体未开放）
  const isHappyhorse = selectedModel.startsWith('happyhorse-');
  const isWan30Video = selectedModel.startsWith('wan3.0-video');
  const input = {};
  if (prompt && prompt.trim()) input.prompt = prompt.trim();
  if (params.negative_prompt && !isHappyhorse && !isWan30Video) input.negative_prompt = params.negative_prompt;

  // r2v 参考生视频：上传多个参考文件，构建 media 数组
  const r2vFiles = req.files?.r2vFiles || [];
  if (selectedMode === 'r2v' && r2vFiles.length > 0) {
    try {
      const mediaItems = [];
      for (const file of r2vFiles) {
        const meta = await saveUploadedImageAsPublicUrl(req, file);
        scheduleUploadedFileCleanup(meta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
        const mediaType = file.mimetype.startsWith('video/') ? 'reference_video' : 'reference_image';
        mediaItems.push({ type: mediaType, url: meta.publicUrl });
      }
      input.media = mediaItems;
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  } else if (selectedMode === 'image2video' && (selectedModel === 'happyhorse-1.0-i2v' || selectedModel.startsWith('happyhorse-1.1-i2v'))) {
    let uploadedVideoFrameMeta = null;
    try {
      uploadedVideoFrameMeta = await saveUploadedImageAsPublicUrl(req, firstFrame);
      if (uploadedVideoFrameMeta.filePath) {
        scheduleUploadedFileCleanup(uploadedVideoFrameMeta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
      }
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    input.media = [{ type: 'first_frame', url: uploadedVideoFrameMeta.publicUrl }];
  } else if (selectedMode === 'image2video' && (selectedModel.startsWith('wan2.7-i2v') || selectedModel.startsWith('wan3.0-video'))) {
    // 与 happyhorse 分支一致：上游不接受 data: URL，首/尾帧落盘为公网 URL
    try {
      const wanFrameMetas = [];
      for (const frame of [firstFrame, lastFrame]) {
        if (!frame) continue;
        const meta = await saveUploadedImageAsPublicUrl(req, frame);
        if (meta.filePath) {
          scheduleUploadedFileCleanup(meta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
        }
        wanFrameMetas.push(meta.publicUrl);
      }
      if (wanFrameMetas.length > 0) {
        input.media = [{ type: 'first_frame', url: wanFrameMetas[0] }];
        if (wanFrameMetas.length > 1) input.media.push({ type: 'last_frame', url: wanFrameMetas[1] });
      }
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  } else if (selectedMode === 'image2video') {
    input.img_url = imageDataUrl;
  }

  // 视频编辑：media 包含 video + 可选 reference_image
  if (selectedMode === 'videoedit') {
    const videoFile = req.files?.videoFile?.[0];
    const refImageFile = req.files?.refImage?.[0];
    if (!videoFile) return res.status(400).json({ error: '请上传待编辑的视频' });
    try {
      const videoMeta = await saveUploadedImageAsPublicUrl(req, videoFile);
      scheduleUploadedFileCleanup(videoMeta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
      input.media = [{ type: 'video', url: videoMeta.publicUrl }];
      if (refImageFile) {
        const refMeta = await saveUploadedImageAsPublicUrl(req, refImageFile);
        scheduleUploadedFileCleanup(refMeta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
        input.media.push({ type: 'reference_image', url: refMeta.publicUrl });
      }
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  const requestParams = {
    resolution: params.resolution || '720P',
    watermark: params.watermark === true,
  };
  if (!isHappyhorse) requestParams.prompt_extend = params.prompt_extend !== false;
  if (selectedMode !== 'videoedit') {
    requestParams.duration = duration;
  }
  if (selectedMode === 'text2video' && params.ratio) {
    // happyhorse / wan2.7-t2v / wan3.0-video 均以 ratio+resolution 控制画幅（不支持 size）
    if (selectedModel.startsWith('wan2.7-t2v') || selectedModel.startsWith('happyhorse-') || selectedModel.startsWith('wan3.0-video')) {
      requestParams.ratio = params.ratio;
    } else {
      const sizes = {
        '720P': { '16:9': '1280*720', '9:16': '720*1280', '1:1': '960*960', '4:3': '1088*832', '3:4': '832*1088' },
        '1080P': { '16:9': '1920*1080', '9:16': '1080*1920', '1:1': '1440*1440', '4:3': '1632*1248', '3:4': '1248*1632' },
      };
      requestParams.size = sizes[requestParams.resolution]?.[params.ratio] || '1280*720';
      delete requestParams.resolution;
    }
  }
  if (params.seed !== undefined) requestParams.seed = params.seed;
  // 运镜模板参数
  if (params.template_id) requestParams.template_id = params.template_id;
  if (params.camera_strength) requestParams.camera_strength = params.camera_strength;

  try {
    const submitRes = await fetchWithTimeout(
      `${BASE_URL}${VIDEO_ENDPOINT}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resolvedApiKey}`,
          'Content-Type': 'application/json',
          'X-DashScope-Async': 'enable',
        },
        body: JSON.stringify({ model: selectedModel, input, parameters: requestParams }),
      },
      VIDEO_GENERATION_REQUEST_TIMEOUT_MS
    );
    const submitData = await safeJson(submitRes, 'DashScope 视频提交返回了非 JSON 响应');
    if (!submitRes.ok) return res.status(submitRes.status).json({ error: formatUpstreamError(submitData) });
    const taskId = submitData.output?.task_id;
    if (!taskId) return res.status(500).json({ error: '未返回 task_id' });
    saveVideoTaskRecord({
      taskId, provider: 'dashscope', model: selectedModel, mode: selectedMode,
      status: submitData.output?.task_status || 'PENDING', prompt: prompt?.trim() || '',
      duration, resolution: requestParams.resolution || params.resolution || '',
      ratio: requestParams.ratio || params.ratio || '',
    });
    if (progressMode) {
      return res.json({
        provider: 'dashscope', resultType: 'video', taskId,
        taskStatus: submitData.output?.task_status || 'PENDING', model: selectedModel,
      });
    }

    for (let attempt = 0; attempt < DASHSCOPE_VIDEO_MAX_POLL_ATTEMPTS; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, DASHSCOPE_VIDEO_POLL_INTERVAL_MS));
      const pollRes = await fetchWithTimeout(`${BASE_URL}${TASK_ENDPOINT}${taskId}`, {
        headers: { Authorization: `Bearer ${resolvedApiKey}` },
      }, VIDEO_GENERATION_REQUEST_TIMEOUT_MS);
      let pollData;
      try {
        pollData = await safeJson(pollRes, 'DashScope 视频轮询返回了非 JSON 响应');
      } catch (parseErr) {
        continue; // 轮询中一次非 JSON 响应按"本次失败"处理，继续重试
      }
      const status = pollData.output?.task_status;
      if (status === 'SUCCEEDED') {
        const videoUrl = extractVideoUrl(pollData);
        if (!videoUrl) return res.status(500).json({ error: '响应中未包含视频 URL' });
        saveVideoTaskRecord({ taskId, status, videoUrl, usage: pollData.usage || null });
        return res.json({ videoUrl, taskId, usage: pollData.usage || null });
      }
      if (status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN') {
        const errorMessage = formatUpstreamError(pollData, `视频任务失败：${status}`);
        saveVideoTaskRecord({ taskId, status, message: errorMessage });
        return res.status(500).json({ error: errorMessage });
      }
    }
    return res.status(504).json({ error: '视频任务超时' });
  } catch (err) {
    if (err?.name === 'AbortError' || err?.message?.includes('abort')) {
      return res.status(504).json({ error: '上游请求超时' });
    }
    return res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// 即梦视频生成 (Volcengine)
router.post('/jimeng-video', (req, res, next) => {
  upload.fields([
    { name: 'firstFrame', maxCount: 1 },
    { name: 'lastFrame', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) return handleMulterError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  const { apiKey, model, prompt, parameters } = req.body;
  const credentials = parseVolcengineCredentials(apiKey);
  if (apiKey && !credentials) return res.status(400).json({ error: 'Volcengine 凭证格式无效，请使用 AK:SK 格式' });
  if (!credentials) return res.status(400).json({ error: '请提供 Volcengine AK/SK' });
  if (!prompt || !prompt.trim()) return res.status(400).json({ error: '请输入视频描述' });

  const reqKey = normalizeVolcengineModel(model);
  let params;
  try { params = parameters ? JSON.parse(parameters) : {}; } catch (e) { params = {}; }

  const firstFrame = req.files?.firstFrame?.[0];
  const lastFrame = req.files?.lastFrame?.[0];

  // 即梦图生视频（720P/1080P/Pro）均通过 binary_data_base64 传首帧/首尾帧
  const supportsBinaryFrames = [
    'jimeng_i2v_first_v30_1080',
    'jimeng_i2v_first_tail_v30_1080',
    'jimeng_ti2v_v30_pro',
    'jimeng_i2v_first_v30',
    'jimeng_i2v_first_tail_v30',
  ].includes(reqKey);
  if (!supportsBinaryFrames && (firstFrame || lastFrame)) {
    return res.status(400).json({ error: `模型 ${reqKey} 不支持上传帧图片` });
  }

  const submitBody = { req_key: reqKey, prompt: prompt.trim() };
  if (Number.isInteger(params.seed)) submitBody.seed = params.seed;
  if (Number.isInteger(params.frames)) submitBody.frames = params.frames;
  if (params.aspect_ratio) submitBody.aspect_ratio = params.aspect_ratio;

  if (supportsBinaryFrames) {
    const isTailModel = reqKey === 'jimeng_i2v_first_tail_v30_1080' || reqKey === 'jimeng_i2v_first_tail_v30';
    if (firstFrame) {
      submitBody.binary_data_base64 = [firstFrame.buffer.toString('base64')];
      if (lastFrame && isTailModel) {
        submitBody.binary_data_base64.push(lastFrame.buffer.toString('base64'));
      }
    }
  }

  try {
    const baseUrl = `https://${VOLCENGINE_HOST}`;
    const submitQuery = { Action: 'CVSync2AsyncSubmitTask', Version: VOLCENGINE_VERSION };
    const submitBodyText = JSON.stringify(submitBody);
    const submitAuth = volcengineSign({
      accessKey: credentials.accessKey, secretKey: credentials.secretKey,
      sessionToken: credentials.sessionToken || '', bodyText: submitBodyText,
      queryParams: submitQuery, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
    });
    const submitRes = await fetchWithTimeout(`${baseUrl}/?${volcengineCanonicalQuery(submitQuery)}`, {
      method: 'POST', headers: submitAuth.headers, body: submitBodyText,
    }, VIDEO_GENERATION_REQUEST_TIMEOUT_MS);
    const submitData = await safeJson(submitRes, '上游返回了非 JSON 响应');
    if (submitData?.code !== 10000) throw new Error(submitData?.message || `Volcengine submit failed (${submitRes.status})`);
    const taskId = submitData?.data?.task_id;
    if (!taskId) throw new Error('Volcengine 提交成功但未返回 task_id');

    saveVideoTaskRecord({ taskId, provider: 'volcengine', model: reqKey, mode: 'text2video', status: 'PENDING', prompt: prompt.trim() });
    return res.json({ provider: 'volcengine', resultType: 'video', taskId, taskStatus: 'PENDING', model: reqKey });
  } catch (err) {
    return res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// 即梦动作模仿
router.post('/jimeng-motion', uploadMotion.fields([
  { name: 'motionImage', maxCount: 1 },
  { name: 'motionVideo', maxCount: 1 },
]), async (req, res) => {
  const { apiKey, model } = req.body;
  const credentials = parseVolcengineCredentials(apiKey);
  if (apiKey && !credentials) return res.status(400).json({ error: 'Volcengine 凭证格式无效，请使用 AK:SK 格式' });
  if (!credentials) return res.status(400).json({ error: '请提供 Volcengine AK/SK' });

  const imageFile = req.files?.motionImage?.[0];
  const videoFile = req.files?.motionVideo?.[0];
  if (!imageFile) return res.status(400).json({ error: '请上传人物图片' });
  if (!videoFile) return res.status(400).json({ error: '请上传模板视频' });

  const reqKey = normalizeVolcengineModel(model);

  try {
    const imageMeta = await saveUploadedImageAsPublicUrl(req, imageFile);
    const videoMeta = await saveUploadedImageAsPublicUrl(req, videoFile);
    const cleanupDelay = VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS;
    if (imageMeta.filePath) scheduleUploadedFileCleanup(imageMeta.filePath, cleanupDelay);
    if (videoMeta.filePath) scheduleUploadedFileCleanup(videoMeta.filePath, cleanupDelay);

    const submitBody = { req_key: reqKey };
    if (reqKey === 'jimeng_dreamactor_m20_gen_video') {
      submitBody.binary_data_base64 = [imageFile.buffer.toString('base64')];
      submitBody.video_url = videoMeta.publicUrl;
    } else {
      submitBody.image_url = imageMeta.publicUrl;
      submitBody.video_url = videoMeta.publicUrl;
    }

    const baseUrl = `https://${VOLCENGINE_HOST}`;
    const submitQuery = { Action: 'CVSync2AsyncSubmitTask', Version: VOLCENGINE_VERSION };
    const submitBodyText = JSON.stringify(submitBody);
    const submitAuth = volcengineSign({
      accessKey: credentials.accessKey, secretKey: credentials.secretKey,
      sessionToken: credentials.sessionToken || '', bodyText: submitBodyText,
      queryParams: submitQuery, host: VOLCENGINE_HOST, service: VOLCENGINE_SERVICE, region: VOLCENGINE_REGION,
    });
    const submitRes = await fetchWithTimeout(`${baseUrl}/?${volcengineCanonicalQuery(submitQuery)}`, {
      method: 'POST', headers: submitAuth.headers, body: submitBodyText,
    }, VIDEO_GENERATION_REQUEST_TIMEOUT_MS);
    const submitData = await safeJson(submitRes, '上游返回了非 JSON 响应');
    if (submitData?.code !== 10000) throw new Error(submitData?.message || `Volcengine submit failed (${submitRes.status})`);
    const taskId = submitData?.data?.task_id;
    if (!taskId) throw new Error('Volcengine 提交成功但未返回 task_id');

    saveVideoTaskRecord({ taskId, provider: 'volcengine', model: reqKey, mode: 'motion', status: 'PENDING', prompt: '动作模仿' });
    return res.json({ provider: 'volcengine', resultType: 'video', taskId, taskStatus: 'PENDING', model: reqKey });
  } catch (err) {
    return res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// Agnes 视频生成
router.post('/agnes-video', (req, res, next) => {
  uploadMotion.fields([
    { name: 'firstFrame', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) return handleMulterError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  try {
    const { apiKey, model, prompt, mode } = req.body;
    const progressMode = req.body.progressMode === true || req.body.progressMode === 'true';
    const selectedModel = model || 'agnes-video-2.5-flash';
    const resolvedApiKey = getApiKey('agnes', apiKey);
    if (!resolvedApiKey) return res.status(400).json({ error: '请提供 Agnes API Key' });
    if (!prompt || !prompt.trim()) return res.status(400).json({ error: '请输入视频描述' });

    let params;
    try { params = req.body.parameters ? JSON.parse(req.body.parameters) : {}; } catch (e) { params = {}; }

    const agnesBaseUrl = process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com';
    const timeoutMs = Number.parseInt(process.env.AGNES_TIMEOUT_MS || String(VIDEO_GENERATION_REQUEST_TIMEOUT_MS), 10);
    const isAgnes25 = selectedModel === 'agnes-video-2.5' || selectedModel === 'agnes-video-2.5-flash';

    let body;
    if (isAgnes25) {
      // 2.5 系列：mode + seconds(字符串 4-12) + size + aspect_ratio
      const seconds = Math.min(12, Math.max(4, Number.parseInt(params.duration, 10) || 5));
      body = {
        model: selectedModel,
        prompt: prompt.trim(),
        mode: 'text',
        seconds: String(seconds),
      };
      if (selectedModel === 'agnes-video-2.5-flash') {
        body.size = '720P';
      } else {
        body.size = ['720P', '1080P', '1K', '2K'].includes(params.resolution) ? params.resolution : '720P';
      }
      body.aspect_ratio = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(params.ratio) ? params.ratio : '16:9';
      if (params.seed !== undefined) body.seed = params.seed;
    } else {
      body = {
        model: selectedModel,
        prompt: prompt.trim(),
        height: params.height || 768,
        width: params.width || 1152,
        num_frames: params.frames || params.num_frames || 121,
        frame_rate: params.frame_rate || 24,
      };
      if (params.seed !== undefined) body.seed = params.seed;
      if (params.negative_prompt) body.negative_prompt = params.negative_prompt;
    }

    // 图生视频
    const firstFrame = req.files?.firstFrame?.[0];
    if (firstFrame) {
      const meta = await saveUploadedImageAsPublicUrl(req, firstFrame);
      scheduleUploadedFileCleanup(meta.filePath, timeoutMs + UPLOAD_FILE_CLEANUP_DELAY_MS);
      if (isAgnes25) {
        body.mode = 'reference';
        body.images = [meta.publicUrl];
      } else {
        body.image = meta.publicUrl;
      }
    }

    const submitRes = await fetchWithTimeout(
      `${agnesBaseUrl}/v1/videos`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${resolvedApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      timeoutMs
    );
    const submitData = await safeJson(submitRes, '上游返回了非 JSON 响应');
    if (!submitRes.ok) return res.status(submitRes.status).json({ error: submitData?.error?.message || submitData?.message || 'Agnes 视频提交失败' });

    const taskId = submitData.task_id || submitData.id;
    if (!taskId) return res.status(500).json({ error: 'Agnes 未返回 task_id' });
    const videoId = submitData.video_id || '';

    saveVideoTaskRecord({ taskId, videoId, provider: 'agnes', model: selectedModel, mode: mode || 'text2video', status: 'PENDING', prompt: prompt.trim() });

    if (progressMode) {
      return res.json({ provider: 'agnes', resultType: 'video', taskId, videoId, taskStatus: 'PENDING', model: selectedModel });
    }

    // 后端阻塞轮询
    for (let attempt = 0; attempt < DASHSCOPE_VIDEO_MAX_POLL_ATTEMPTS; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, DASHSCOPE_VIDEO_POLL_INTERVAL_MS));
      const result = await fetchAgnesVideoResult({ apiKey: resolvedApiKey, taskId, videoId, modelName: selectedModel });
      if (result.status === 'completed') {
        const videoUrl = extractAgnesVideoUrl(result);
        if (!videoUrl) return res.status(500).json({ error: `Agnes 任务完成但未返回视频 URL（响应字段：${Object.keys(result || {}).join(', ') || '空'}）` });
        saveVideoTaskRecord({ taskId, provider: 'agnes', model: selectedModel, status: 'SUCCEEDED', videoUrl });
        return res.json({ videoUrl, taskId, usage: null });
      }
      if (result.status === 'failed') {
        saveVideoTaskRecord({ taskId, provider: 'agnes', model: selectedModel, status: 'FAILED', error: result.error || '任务失败' });
        return res.status(500).json({ error: result.error || 'Agnes 视频生成失败' });
      }
    }
    return res.status(504).json({ error: 'Agnes 视频生成超时' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// AI778 按次视频生成（本站媒体协议，异步任务）
router.post('/ai778-video', (req, res, next) => {
  uploadMotion.fields([
    { name: 'firstFrame', maxCount: 1 },
    { name: 'lastFrame', maxCount: 1 },
    { name: 'r2vFiles', maxCount: 8 },
  ])(req, res, (err) => {
    if (err) return handleMulterError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  try {
    const { apiKey, model, prompt, mode } = req.body;
    if (!prompt || !prompt.trim()) return res.status(400).json({ error: '请输入视频描述' });
    if (!AI778_VIDEO_MODEL_IDS.includes(model)) return res.status(400).json({ error: '无效的模型' });
    const resolvedApiKey = getApiKey('ai778', apiKey);
    if (!resolvedApiKey) return res.status(400).json({ error: '请提供 AI778 API Key' });

    let params;
    try { params = req.body.parameters ? JSON.parse(req.body.parameters) : {}; } catch (e) { params = {}; }
    const ai778Params = (params.ai778Params && typeof params.ai778Params === 'object') ? params.ai778Params : undefined;

    const files = [
      ...(req.files?.firstFrame || []),
      ...(req.files?.lastFrame || []),
      ...(req.files?.r2vFiles || []),
    ].filter((file) => file.mimetype && file.mimetype.startsWith('image/'));
    const imageDataUrls = files
      .slice(0, 16)
      .map((file) => `data:${file.mimetype || 'image/png'};base64,${file.buffer.toString('base64')}`);

    const taskId = await submitAI778Media({
      apiKey: resolvedApiKey,
      model,
      prompt,
      imageDataUrls,
      extraParams: ai778Params,
    });
    saveVideoTaskRecord({
      taskId, provider: 'ai778', model, mode: mode || 'text2video',
      status: 'PENDING', prompt: prompt.trim(),
    });
    return res.json({ provider: 'ai778', resultType: 'video', taskId, taskStatus: 'PENDING', model });
  } catch (err) {
    return res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

// 中国电信星辰 AI 视频生成（异步任务，拉模式查询）
router.post('/teleai-video', (req, res, next) => {
  uploadMotion.fields([
    { name: 'firstFrame', maxCount: 1 },
    { name: 'lastFrame', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) return handleMulterError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  try {
    const { apiKey, model, prompt, mode, appId } = req.body;
    if (!prompt || !prompt.trim()) return res.status(400).json({ error: '请输入视频描述' });
    const selectedModel = model || 'Xing-Video2.0';
    if (!TELEAI_VIDEO_MODEL_IDS.includes(selectedModel)) return res.status(400).json({ error: '无效的模型' });
    const resolvedApiKey = getApiKey('teleai', apiKey);
    if (!resolvedApiKey) return res.status(400).json({ error: '请提供电信星辰AI API Key' });

    let params;
    try { params = req.body.parameters ? JSON.parse(req.body.parameters) : {}; } catch (e) { params = {}; }

    const uploadFrame = async (file) => {
      if (!file) return '';
      const meta = await saveUploadedImageAsPublicUrl(req, file);
      scheduleUploadedFileCleanup(meta.filePath, VIDEO_GENERATION_REQUEST_TIMEOUT_MS + UPLOAD_FILE_CLEANUP_DELAY_MS);
      return meta.publicUrl;
    };
    const firstFrameUrl = await uploadFrame(req.files?.firstFrame?.[0]);
    const lastFrameUrl = await uploadFrame(req.files?.lastFrame?.[0]);

    const result = await submitTeleaiVideo({
      apiKey: resolvedApiKey,
      appId: appId || params.appId || '',
      model: selectedModel,
      prompt: prompt.trim(),
      firstFrameUrl,
      lastFrameUrl,
      params,
    });
    saveVideoTaskRecord({
      taskId: result.taskId, provider: 'teleai', model: selectedModel, mode: mode || 'text2video',
      status: 'PENDING', prompt: prompt.trim(),
    });
    return res.json({ provider: 'teleai', resultType: 'video', taskId: result.taskId, taskStatus: 'PENDING', model: selectedModel });
  } catch (err) {
    return res.status(500).json({ error: formatUpstreamError(err.message) });
  }
});

module.exports = router;
