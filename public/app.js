/**
 * AI 图片生成器 - 前端交互逻辑
 * 支持文生图和图生图两种模式
 *
 * @copyright 2026 wenyinos. All rights reserved.
 * @license MIT
 * @see https://github.com/wenyinos/ai-image-generator
 */

const GENERATION_REQUEST_TIMEOUT_MS = 900000; // 与后端 config.js 默认值保持一致
const GENERATION_PROGRESS_POLL_INTERVAL_MS = 5000;
const GENERATION_PROGRESS_MAX_POLL_ATTEMPTS = 90;
const VIDEO_PROGRESS_MAX_POLL_ATTEMPTS = 0; // 0 表示不因前端轮询次数触发超时
const MAX_CONSECUTIVE_NETWORK_ERRORS = 5;
const NETWORK_ERROR_RETRY_DELAY_MS = 3000;
const FREE_TIER_QUOTA_ERROR_CODE = 'AllocationQuota.FreeTierOnly';
const FREE_TIER_QUOTA_ERROR_MESSAGE = '此模型额度已用尽，请更换其他模型';
const FOREGROUND_RECOVERY_MIN_INTERVAL_MS = 30000;
const AI778_SPECS_CACHE_KEY = 'ai778SpecsCache';
const AI778_SPECS_TTL_MS = 24 * 60 * 60 * 1000;

// DOM 元素引用
const providerSelect = document.getElementById('providerSelect');
const providerSelectI2I = document.getElementById('providerSelectI2I');
const modelSelect = document.getElementById('modelSelect');
const openaiCustomModelGroupT2I = document.getElementById('openaiCustomModelGroupT2I');
const openaiCustomModelT2I = document.getElementById('openaiCustomModelT2I');
const openaiCustomModelGroupI2I = document.getElementById('openaiCustomModelGroupI2I');
const openaiCustomModelI2I = document.getElementById('openaiCustomModelI2I');
const promptInput = document.getElementById('promptInput');
const generateBtn = document.getElementById('generateBtn');
const generateBtnI2I = document.getElementById('generateBtnI2I');
const generateBtnVideo = document.getElementById('generateBtnVideo');
const alertContainer = document.getElementById('alertContainer');
const placeholder = document.getElementById('placeholder');
const loading = document.getElementById('loading');
const resultImages = document.getElementById('resultImages');
const downloadBtn = document.getElementById('downloadBtn');
const downloadLink = document.getElementById('downloadLink');
const imageCount = document.getElementById('imageCount');
const imageParamsPanel = document.getElementById('imageParamsPanel');
const imageSize = document.getElementById('imageSize');
const genericSizeGroup = document.getElementById('genericSizeGroup');
const genericRatioGroup = document.getElementById('genericRatioGroup');
const imageRatio = document.getElementById('imageRatio');
const genericSeedGroup = document.getElementById('genericSeedGroup');
const seedInput = document.getElementById('seedInput');
const negativePrompt = document.getElementById('negativePrompt');
const promptExtend = document.getElementById('promptExtend');
const watermarkToggle = document.getElementById('watermarkToggle');
const volcengineParams = document.getElementById('volcengineParams');
const volcengineSize = document.getElementById('volcengineSize');
const volcengineSizeGroup = document.getElementById('volcengineSizeGroup');
const volcengineWidth = document.getElementById('volcengineWidth');
const volcengineHeight = document.getElementById('volcengineHeight');
const volcengineParamsHint = document.getElementById('volcengineParamsHint');
const volcengineWatermarkGroup = document.getElementById('volcengineWatermarkGroup');
const volcengineWatermarkToggle = document.getElementById('volcengineWatermarkToggle');
const imageStrength = document.getElementById('imageStrength');
const strengthValue = document.getElementById('strengthValue');
const image2imageParams = document.getElementById('image2imageParams');
const imageStrengthGroup = document.getElementById('imageStrengthGroup');
const upscaleParamsGroup = document.getElementById('upscaleParamsGroup');
const inpaintingParamsGroup = document.getElementById('inpaintingParamsGroup');
const upscaleResolution = document.getElementById('upscaleResolution');
const upscaleScale = document.getElementById('upscaleScale');
const upscaleScaleValue = document.getElementById('upscaleScaleValue');
const inpaintingSeed = document.getElementById('inpaintingSeed');
const materialProductParamsGroup = document.getElementById('materialProductParamsGroup');
const materialPodParamsGroup = document.getElementById('materialPodParamsGroup');
const materialProductEditPrompt = document.getElementById('materialProductEditPrompt');
const materialProductSeed = document.getElementById('materialProductSeed');
const materialProductWidth = document.getElementById('materialProductWidth');
const materialProductHeight = document.getElementById('materialProductHeight');
const materialPodEditPrompt = document.getElementById('materialPodEditPrompt');
const materialPodSeed = document.getElementById('materialPodSeed');
const materialPodWidth = document.getElementById('materialPodWidth');
const materialPodHeight = document.getElementById('materialPodHeight');
const materialPodLoraWeight = document.getElementById('materialPodLoraWeight');

// 图生图相关元素
const modelHintI2I = document.getElementById('modelHintI2I');
const modelHintT2I = document.getElementById('modelHintT2I');
const modelHintVideo = document.getElementById('modelHintVideo');
const modelSnapshotGroupT2I = document.getElementById('modelSnapshotGroupT2I');
const modelSnapshotT2I = document.getElementById('modelSnapshotT2I');
const modelSnapshotGroupI2I = document.getElementById('modelSnapshotGroupI2I');
const modelSnapshotI2I = document.getElementById('modelSnapshotI2I');
const modelSnapshotGroupVideo = document.getElementById('modelSnapshotGroupVideo');
const modelSnapshotVideo = document.getElementById('modelSnapshotVideo');
const modelSelectI2I = document.getElementById('modelSelectI2I');
const promptInputI2I = document.getElementById('promptInputI2I');
const uploadArea = document.getElementById('uploadArea');
const imageUpload = document.getElementById('imageUpload');
const imagePreview = document.getElementById('imagePreview');
const refsCountBadge = document.getElementById('refsCountBadge');
const previewImage = document.getElementById('previewImage');
const removeImageBtn = document.getElementById('removeImageBtn');
const maskUploadGroup = document.getElementById('maskUploadGroup');
const maskUploadArea = document.getElementById('maskUploadArea');
const maskImageUpload = document.getElementById('maskImageUpload');
const maskImagePreview = document.getElementById('maskImagePreview');
const maskPreviewImage = document.getElementById('maskPreviewImage');
const removeMaskImageBtn = document.getElementById('removeMaskImageBtn');
const templateUploadGroup = document.getElementById('templateUploadGroup');
const templateUploadArea = document.getElementById('templateUploadArea');
const templateImageUpload = document.getElementById('templateImageUpload');
const templateImagePreview = document.getElementById('templateImagePreview');
const templatePreviewImage = document.getElementById('templatePreviewImage');
const removeTemplateImageBtn = document.getElementById('removeTemplateImageBtn');
const volcengineLocalUploadHint = document.getElementById('volcengineLocalUploadHint');
const volcengineImageUrlsGroup = document.getElementById('volcengineImageUrlsGroup');

// 视频翻译相关
const videoTranslateGroup = document.getElementById('videoTranslateGroup');
const srcLanguage = document.getElementById('srcLanguage');
const targetLanguage = document.getElementById('targetLanguage');
const videoTranslateUrl = document.getElementById('videoTranslateUrl');

// 图片换装相关
const dressingParamsGroup = document.getElementById('dressingParamsGroup');
const dressingModelUrl = document.getElementById('dressingModelUrl');
const dressingGarmentUrl = document.getElementById('dressingGarmentUrl');
const dressingGarmentType = document.getElementById('dressingGarmentType');

// 智能绘图相关
const seededitParamsGroup = document.getElementById('seededitParamsGroup');
const seededitScale = document.getElementById('seededitScale');
const seededitScaleValue = document.getElementById('seededitScaleValue');

// 图像特效相关
const effectParamsGroup = document.getElementById('effectParamsGroup');
const effectTemplate = document.getElementById('effectTemplate');

// 视频编辑相关
const videoeditUploadGroup = document.getElementById('videoeditUploadGroup');
const videoeditVideo = document.getElementById('videoeditVideo');
const videoeditRefImage = document.getElementById('videoeditRefImage');

// 任务ID获取 - 视频
const fetchTaskIdInput = document.getElementById('fetchTaskIdInput');
const fetchTaskIdType = document.getElementById('fetchTaskIdType');
const fetchTaskIdProvider = document.getElementById('fetchTaskIdProvider');
const fetchTaskIdBtn = document.getElementById('fetchTaskIdBtn');

// 任务ID获取 - 文生图
const fetchTextImageTaskIdInput = document.getElementById('fetchTextImageTaskIdInput');
const fetchTextImageTaskIdType = document.getElementById('fetchTextImageTaskIdType');
const fetchTextImageTaskIdProvider = document.getElementById('fetchTextImageTaskIdProvider');
const fetchTextImageTaskIdBtn = document.getElementById('fetchTextImageTaskIdBtn');

// 任务ID获取 - 图生图
const fetchI2ITaskIdInput = document.getElementById('fetchI2ITaskIdInput');
const fetchI2ITaskIdType = document.getElementById('fetchI2ITaskIdType');
const fetchI2ITaskIdProvider = document.getElementById('fetchI2ITaskIdProvider');
const fetchI2ITaskIdBtn = document.getElementById('fetchI2ITaskIdBtn');

// r2v 参考生视频
const r2vUploadGroup = document.getElementById('r2vUploadGroup');
const r2vFiles = document.getElementById('r2vFiles');
const r2vFilesHint = document.getElementById('r2vFilesHint');

// 运镜模板
const recameraGroup = document.getElementById('recameraGroup');
const recameraTemplate = document.getElementById('recameraTemplate');
const recameraStrength = document.getElementById('recameraStrength');
const volcengineImageUrls = document.getElementById('volcengineImageUrls');
const videoMode = document.getElementById('videoMode');
const videoProvider = document.getElementById('videoProvider');
const videoModelSelect = document.getElementById('videoModelSelect');
const videoPromptInput = document.getElementById('videoPromptInput');
const videoFrameGroup = document.getElementById('videoFrameGroup');
const videoFirstFrame = document.getElementById('videoFirstFrame');
const videoLastFrame = document.getElementById('videoLastFrame');
const motionUploadGroup = document.getElementById('motionUploadGroup');
const motionImage = document.getElementById('motionImage');
const motionVideo = document.getElementById('motionVideo');
const videoDuration = document.getElementById('videoDuration');
const videoResolution = document.getElementById('videoResolution');
const videoRatio = document.getElementById('videoRatio');
const videoRatioGroup = document.getElementById('videoRatioGroup');
const videoTaskRecordsEl = document.getElementById('videoTaskRecords');
const videoTaskRecordsEmpty = document.getElementById('videoTaskRecordsEmpty');
const importVideoTaskRecordsBtn = document.getElementById('importVideoTaskRecordsBtn');
const textImageTaskRecordsPanel = document.getElementById('textImageTaskRecordsPanel');
const textImageTaskRecordsEl = document.getElementById('textImageTaskRecords');
const textImageTaskRecordsEmpty = document.getElementById('textImageTaskRecordsEmpty');
const imageTaskRecordsPanel = document.getElementById('imageTaskRecordsPanel');
const imageTaskRecordsEl = document.getElementById('imageTaskRecords');
const imageTaskRecordsEmpty = document.getElementById('imageTaskRecordsEmpty');

// 当前模式
let currentMode = 'text2image'; // 'text2image'、'image2image' 或 'video'
let uploadedImageFile = null;
// OpenAI / AI778 图生图的多参考图列表（提交时走多图字段，最多 16 张）
let uploadedImageRefs = [];
let uploadedMaskFile = null;
let uploadedTemplateFile = null;
let videoTaskRecords = [];
let textImageTaskRecords = [];
let imageTaskRecords = [];
let foregroundRecoveryNeeded = false;
let foregroundRecoveryPromise = null;
let lastForegroundRecoveryAt = 0;
let activeTaskContext = null;
// 统一凭证存储键（文生图 / 图生图 / 视频生成共用）
const SETTINGS_PROVIDERS = ['dashscope', 'volcengine', 'agnes', 'openai', 'ai778', 'teleai'];

// 旧版按模式拆分的存储键一次性迁移到统一键
function migrateLegacyApiKeys() {
  SETTINGS_PROVIDERS.forEach((p) => {
    if (!localStorage.getItem(`apiKey_${p}`)) {
      const legacy = loadCredential(`apiKeyI2I_${p}`)
        || (p === 'dashscope' ? loadCredential('apiKey_video_dashscope') : '');
      if (legacy) localStorage.setItem(`apiKey_${p}`, legacy);
    }
  });
  ['volcengineAk', 'volcengineSk'].forEach((k) => {
    if (!localStorage.getItem(k)) {
      const legacy = loadCredential(`${k}I2I`) || loadCredential(`${k}Video`);
      if (legacy) localStorage.setItem(k, legacy);
    }
  });
}
migrateLegacyApiKeys();

// 读取指定提供商的 API Key（火山引擎为 AK:SK 拼接）；留空则走服务端环境变量回退
function getStoredApiKey(provider) {
  if (provider === 'volcengine') {
    const ak = loadCredential('volcengineAk');
    const sk = loadCredential('volcengineSk');
    return ak && sk ? `${ak}:${sk}` : '';
  }
  return loadCredential(`apiKey_${provider}`);
}


const MODELS_T2I = {
  teleai: [
    { group: '📡 电信星辰AI', options: [
      { value: 'Xing-Image2.0', label: 'Xing-Image2.0（文生图）' },
    ] },
  ],
  dashscope: [
    { group: '💬 千问 Qwen-Image', options: [
      { value: 'qwen-image-3.0-pro', label: 'qwen-image-3.0-pro (最强)' },
      { value: 'qwen-image-3.0', label: 'qwen-image-3.0' },
      { value: 'qwen-image-2.1-pro', label: 'qwen-image-2.1-pro (均衡)' },
      { value: 'qwen-image-2.1-turbo', label: 'qwen-image-2.1-turbo (性价比)' },
      { value: 'qwen-image-2.0-pro', label: 'qwen-image-2.0-pro (擅长文字)' },
    ] },
    { group: '⭐ 万相 2.7 (最新)', options: [
      { value: 'wan2.7-image-pro', label: 'wan2.7-image-pro (最强, 支持4K)' },
      { value: 'wan2.7-image', label: 'wan2.7-image (快速)' },
    ] },
    { group: '🎨 万相 2.6', options: [
      { value: 'wan2.6-image', label: 'wan2.6-image (图文混排)' },
      { value: 'wan2.6-t2i', label: 'wan2.6-t2i (标准)' },
    ] },
  ],
  openai: [
    { group: '🤖 GPT', options: [
      { value: 'gpt-image-2', label: 'GPT Image 2 · ¥0.1/张' },
      { value: 'image2.5', label: 'GPT Image 2.5 (1K/2K) · ¥0.1/张' },
      { value: '__custom__', label: '自定义模型 ID…' },
    ] },
  ],
  ai778: [
    { group: '🎨 AI778 图片（按次计费）', options: [
      { value: 'tt-image-2.5', label: 'TT Image 2.5 · ¥0.0234/次起' },
      { value: 'tt-image-2', label: 'TT Image 2 · ¥0.0304/次起' },
      { value: 'tt-image-2.6', label: 'TT Image 2.6 · ¥0.0234/次起' },
      { value: 'muse-image', label: 'Muse Image · ¥0.0367/次起' },
      { value: 'banana-2.1', label: '纳米香蕉 2.1 按次 · ¥0.1169/次起' },
      { value: 'banana-pro', label: '纳米香蕉 Pro · ¥0.1275/次起' },
      { value: 'banana-2', label: '纳米香蕉 2 · ¥0.1063/次起' },
      { value: 'banana-3', label: '纳米香蕉 3 按次 · ¥0.1336/次起' },
      { value: 'doubao-seedream-5-5-261028', label: '即梦 5.5 · ¥0.1216/次起' },
      { value: 'doubao-seedream-5-0-pro-260628', label: '即梦 5.0 Pro · ¥0.2732/次起' },
      { value: 'gk-image-2.0', label: 'GK Image 2.0 · ¥0.2505/次起' },
      { value: 'mj_imagine', label: 'Midjourney · ¥0.425/次起' },
      { value: 'kling-image-v4', label: '可灵生图 4.0 · ¥0.5161/次起' },
      { value: 'kling-image-v4-long', label: '可灵生图 4.0 长图 · ¥1.9355/次起' },
      { value: 'wan2.7-image', label: '万相 2.7 图像 · ¥0.1518/次起' },
      { value: 'kling-v3-omni', label: '可灵-V3-Omni · ¥0.1822/次起' },
      { value: 'wan2.6-image', label: '万相 2.6 图像 · ¥0.1063/次起' },
      { value: 'kling-v3', label: '可灵-V3 · ¥0.1822/次起' },
    ] },
  ],
  volcengine: [
    { group: '🌋 即梦AI', options: [
      { value: 'jimeng-3.0', label: '即梦AI-文生图3.0' },
      { value: 'jimeng-3.1', label: '即梦AI-文生图3.1' },
      { value: 'jimeng-4.0', label: '即梦AI-图片生成4.0' },
      { value: 'jimeng-4.6', label: '即梦AI-图片生成4.6' },
    ] },
  ],
  agnes: [
    { group: '🤖 Agnes AI', options: [
      { value: 'agnes-image-2.5-flash', label: 'Agnes Image 2.5 Flash (最新)' },
      { value: 'agnes-image-2.1-flash', label: 'Agnes Image 2.1 Flash (推荐)' },
      { value: 'agnes-image-2.0-flash', label: 'Agnes Image 2.0 Flash' },
    ] },
  ],
};

const MODELS_I2I = {
  dashscope: [
    { group: '💬 千问 Qwen-Image', options: [
      { value: 'qwen-image-3.0-pro', label: 'qwen-image-3.0-pro (最强)' },
      { value: 'qwen-image-3.0', label: 'qwen-image-3.0' },
      { value: 'qwen-image-2.1-pro', label: 'qwen-image-2.1-pro (均衡)' },
      { value: 'qwen-image-2.1-turbo', label: 'qwen-image-2.1-turbo (性价比)' },
    ] },
    { group: '⭐ 万相 2.7 (推荐)', options: [
      { value: 'wan2.7-image', label: 'wan2.7-image (快速)' },
      { value: 'wan2.7-image-pro', label: 'wan2.7-image-pro (最强)' },
    ] },
    { group: '🎨 万相 2.6', options: [
      { value: 'wan2.6-image', label: 'wan2.6-image (图文混排)' },
    ] },
  ],
  openai: [
    { group: '🤖 GPT', options: [
      { value: 'gpt-image-2', label: 'GPT Image 2 · ¥0.1/张' },
      // image2.5 未列在图生图：中转的 image2.5 通道仅支持文生图（/images/generations），edits 会被拒
      { value: '__custom__', label: '自定义模型 ID…' },
    ] },
  ],
  ai778: [
    { group: '🎨 AI778 图片（按次计费）', options: [
      { value: 'tt-image-2.5', label: 'TT Image 2.5 · ¥0.0234/次起' },
      { value: 'tt-image-2', label: 'TT Image 2 · ¥0.0304/次起' },
      { value: 'tt-image-2.6', label: 'TT Image 2.6 · ¥0.0234/次起' },
      { value: 'muse-image', label: 'Muse Image · ¥0.0367/次起' },
      { value: 'banana-2.1', label: '纳米香蕉 2.1 按次 · ¥0.1169/次起' },
      { value: 'banana-pro', label: '纳米香蕉 Pro · ¥0.1275/次起' },
      { value: 'banana-2', label: '纳米香蕉 2 · ¥0.1063/次起' },
      { value: 'banana-3', label: '纳米香蕉 3 按次 · ¥0.1336/次起' },
      { value: 'doubao-seedream-5-5-261028', label: '即梦 5.5 · ¥0.1216/次起' },
      { value: 'doubao-seedream-5-0-pro-260628', label: '即梦 5.0 Pro · ¥0.2732/次起' },
      { value: 'gk-image-2.0', label: 'GK Image 2.0 · ¥0.2505/次起' },
      { value: 'mj_imagine', label: 'Midjourney · ¥0.425/次起' },
      { value: 'kling-image-v4', label: '可灵生图 4.0 · ¥0.5161/次起' },
      { value: 'kling-image-v4-long', label: '可灵生图 4.0 长图 · ¥1.9355/次起' },
      { value: 'wan2.7-image', label: '万相 2.7 图像 · ¥0.1518/次起' },
      { value: 'kling-v3-omni', label: '可灵-V3-Omni · ¥0.1822/次起' },
      { value: 'wan2.6-image', label: '万相 2.6 图像 · ¥0.1063/次起' },
      { value: 'kling-v3', label: '可灵-V3 · ¥0.1822/次起' },
    ] },
  ],
  volcengine: [
    { group: '🌋 即梦AI', options: [
      { value: 'jimeng-3.0-i2i', label: '即梦AI-图生图3.0' },
      { value: 'jimeng-material-product', label: '即梦AI-素材提取(商品提取)' },
      { value: 'jimeng-material-pod', label: '即梦AI-素材提取(POD按需定制)' },
      { value: 'jimeng-upscale', label: '即梦AI-智能超清' },
      { value: 'jimeng-inpainting', label: '即梦AI-交互编辑inpainting' },
      { value: 'jimeng-4.0', label: '即梦AI-图片生成4.0' },
      { value: 'jimeng-4.6', label: '即梦AI-图片生成4.6' },
    ] },
    { group: '✨ 即梦AI新功能', options: [
      { value: 'jimeng-seededit', label: '即梦AI-智能绘图(图生图)' },
      { value: 'jimeng-effect', label: '即梦AI-图像特效' },
      { value: 'jimeng-dressing', label: '即梦AI-图片换装' },
    ] },
    { group: '👤 即梦AI人像处理', options: [
      { value: 'jimeng-faceswap', label: '即梦AI-人像融合(多人)' },
      { value: 'jimeng-faceswap-ai', label: '即梦AI-人像融合(美颜)' },
      { value: 'jimeng-facepretty', label: '即梦AI-智能变美' },
    ] },
    { group: '🔧 即梦AI图像修复', options: [
      { value: 'jimeng-lqir', label: '即梦AI-智能画质增强' },
      { value: 'jimeng-nnsr2', label: '即梦AI-2倍超分' },
    ] },
  ],
  agnes: [
    { group: '🤖 Agnes AI', options: [
      { value: 'agnes-image-2.5-flash', label: 'Agnes Image 2.5 Flash (最新)' },
      { value: 'agnes-image-2.1-flash', label: 'Agnes Image 2.1 Flash (推荐)' },
      { value: 'agnes-image-2.0-flash', label: 'Agnes Image 2.0 Flash' },
    ] },
  ],
};

// 文生图模型提示文本
const T2I_MODEL_HINTS = {
  'wan2.7-image-pro': '万相2.7 Pro：最强画质，支持最高4K分辨率输出，适合高质量需求场景。',
  'wan2.7-image': '万相2.7：快速生成，最高2K，平衡速度与质量。',
  'wan2.6-image': '万相2.6：支持图文混排输入，适合需要文字渲染的场景。',
  'wan2.6-t2i': '万相2.6标准版：基础文生图能力。',
  'qwen-image-2.0-pro': '千问图片2.0 Pro：擅长文字渲染，支持中英文。',
  'qwen-image-2.1-pro': '千问图片2.1 Pro：速度/效果/成本最均衡，图生图最多 10 张参考图，支持透明通道。',
  'qwen-image-2.1-turbo': '千问图片2.1 Turbo：极致性价比，图生图最多 10 张参考图，支持透明通道。',
  'qwen-image-3.0': '千问图片3.0：支持图文指令，10px小字、12国语言清晰渲染，1K/2K。',
  'qwen-image-3.0-pro': '千问图片3.0 Pro：最强版，复杂版面/密集信息/微细节，支持2K。',
  'Xing-Image2.0': '电信星辰AI：文生图，支持 1~4 张、7 种比例与画面文字渲染。',
  'gpt-image-2': 'GPT Image 2：OpenAI 图像模型，支持文生图和图生图编辑。',
  'image2.5': 'GPT Image 2.5：支持 1K/2K 分辨率，兼顾质量与速度。',
  '__custom__': '自定义模型 ID：填写中转/上游支持的任意图像模型名，文生图与图生图通用。',
  'tt-image-2.5': 'AI778 按次：¥0.0234/次起，标准版/增强版，1K-4K，支持透明背景。',
  'tt-image-2': 'AI778 按次：¥0.0304/次起，旗舰图像模型，文生图+图片编辑。',
  'tt-image-2.6': 'AI778 按次：¥0.0234/次起，支持 SVG 矢量图与 GIF 小动图。',
  'muse-image': 'AI778 按次：¥0.0367/次起，16 种画幅，1K/2K 同价，最多 10 张参考图。',
  'banana-2.1': 'AI778 按次：¥0.1169/次起，1K/2K/4K，最多 14 张参考图，联网搜索生图。',
  'banana-pro': 'AI778 按次：¥0.1275/次起，专业旗舰，最高 4K，多语言海报与复杂排版。',
  'banana-2': 'AI778 按次：¥0.1063/次起，高速版，最高 4K，最多 14 张参考图。',
  'banana-3': 'AI778 按次：¥0.1336/次起，1K/2K/4K/8K，最多 10 张参考图，联网搜索生图。',
  'kling-image-v4': 'AI778 按次：¥0.5161/次起，可灵生图 4.0，2K/4K/8K，单图/组图。',
  'kling-image-v4-long': 'AI778 按次：¥1.9355/次起，可灵生图 4.0 长图，网页/电商长图，1K/2K。',
  'doubao-seedream-5-5-261028': 'AI778 按次：¥0.1216/次起，即梦 5.5，最多 10 张参考图，1K/1.5K/2K。',
  'doubao-seedream-5-0-pro-260628': 'AI778 按次：¥0.2732/次起，即梦 5.0 Pro，最多 10 张参考图，1K/2K。',
  'gk-image-2.0': 'AI778 按次：¥0.2505/次起，写实质感与人物一致性，1K/2K。',
  'mj_imagine': 'AI778 按次：¥0.425/次起，Midjourney，电影级审美，原生 2K。',
  'kling-v3-omni': 'AI778 按次：¥0.1822/次起，可灵 V3 Omni，支持多图参考与 4K。',
  'kling-v3': 'AI778 按次：¥0.1822/次起，可灵 V3，文生图+单图参考图生图。',
  'jimeng-3.0': '即梦文生图3.0：基础文生图。',
  'jimeng-3.1': '即梦文生图3.1：画质提升版。',
  'jimeng-4.0': '即梦图片生成4.0：高质量生成。',
  'jimeng-4.6': '即梦图片生成4.6：最新版本，画质最佳。',
  'agnes-image-2.5-flash': 'Agnes Image 2.5 Flash：最新一代，支持 1K-4K 档位与多图合成。',
  'agnes-image-2.1-flash': 'Agnes Image 2.1 Flash：推荐，高性能图像生成。',
  'agnes-image-2.0-flash': 'Agnes Image 2.0 Flash：基础版图像生成。',
};

// 视频模型提示文本
const VIDEO_MODEL_HINTS = {
  'happyhorse-1.1-t2v': 'HappyHorse 1.1 文生视频：推荐模型，高质量视频生成。',
  'happyhorse-1.0-t2v': 'HappyHorse 1.0 文生视频：基础版。',
  'happyhorse-1.1-r2v': 'HappyHorse 1.1 参考生视频：最多上传9张参考图，保持主体和场景风格一致。',
  'happyhorse-1.1-i2v': 'HappyHorse 1.1 图生视频：上传首帧图片生成视频。',
  'happyhorse-1.0-r2v': 'HappyHorse 1.0 参考生视频：最多上传9张参考图。',
  'happyhorse-1.0-i2v': 'HappyHorse 1.0 图生视频：基础版。',
  'wan2.7-t2v': '万相2.7 文生视频：支持文生视频。',
  'wan2.7-i2v': '万相2.7 图生视频：支持首帧/首尾帧。',
  'wan2.7-r2v': '万相2.7 参考生视频：支持图片+视频参考，最多5个。',
  'wan2.6-t2v': '万相2.6 文生视频。',
  'wan2.6-i2v-flash': '万相2.6 图生视频快速版。',
  'wan2.7-videoedit': '万相2.7 视频编辑：上传视频+参考图，用文字指令编辑视频元素。',
  'wan3.0-video': '万相3.0 视频：all-in-one，支持文/图生视频、参考、编辑、复刻、驱动，最长30秒。',
  'wan3.0-video-prime': '万相3.0 视频高速版：能力对齐 wan3.0-video，支持文/图生视频、视频生视频，最长30秒，端到端速度显著提升。',
  'jimeng-video-translate': '视频翻译2.0：上传视频URL，选择源语言和目标语言，保留口型和声音翻译。',
  'Xing-Video2.0': '电信星辰AI 视频：文生视频 / 首帧 / 尾帧，480P/720P，5-15 秒。',
  'jimeng-motion-2.0': '动作模仿2.0：支持多人、非真人，上传人物图+模板视频。',
  'jimeng-motion-1.0': '动作模仿1.0：单人动作模仿。',
  'agnes-video-2.5': 'Agnes Video 2.5：新一代模型，支持 4-12 秒、720P-2K、多宽高比。',
  'agnes-video-2.5-flash': 'Agnes Video 2.5 Flash：新一代快速版，720P 输出。',
  'vo3.1': 'AI778 按次：¥0.3795/条起；分辨率不影响价格。',
  'viduq3': 'AI778 按次：¥0.3029/条起；分辨率倍率 540P×1 / 720P×1.66 / 1080P×2。',
  'wan2.6-cankaosheng': 'AI778 按次：¥0.4144/条起；1080P 倍率 ×1.6667。',
  'wan2.6-shouzheng': 'AI778 按次：¥0.4782/条起；1080P 倍率 ×1.6667。',
  'viduq3-cankaosheng': 'AI778 按次：¥0.5222/条起；分辨率倍率 540P×0.5 / 720P×1 / 1080P×1.5。',
  'gk-video-3': 'AI778 按次：¥0.6072/条起；720P，6/10 秒。',
  'pixverse-c1-cankaosheng': 'AI778 按次：¥0.6912/条起；分辨率倍率 360P×8 / 540P×10 / 720P×13 / 1080P×24（基础价按最低档折算，实际以起价为准）。',
  'pixverse-c1-shouweizhen': 'AI778 按次：¥0.6912/条起；分辨率倍率 360P×8 / 540P×10 / 720P×13 / 1080P×24（基础价按最低档折算，实际以起价为准）。',
  'omni_flash-10s-fl': 'AI778 按次：¥0.7742/条起；分辨率不影响价格。',
  'omni_flash-10s': 'AI778 按次：¥0.7742/条起；分辨率不影响价格。',
  'viduq2-cankaosheng': 'AI778 按次：¥0.9138/条起；分辨率倍率 540P/720P×1 / 1080P×2。',
  'wan2.7-cankaosheng': 'AI778 按次：¥1.3662/条起；1080P 倍率 ×1.6667。',
  'wan2.7-shouweizhen': 'AI778 按次：¥1.3662/条起；1080P 倍率 ×1.6667。',
  'wan2.7-xuxie': 'AI778 按次：¥1.3662/条起；1080P 倍率 ×1.6667。',
  'magi-2-anci': 'AI778 按次：¥2.7324/条起；1080P，5 秒，支持图片/视频/音频素材。',
  'kling-v3-omni-cankao': 'AI778 按次：¥3.0345/条起；分辨率不影响价格。',
  'kling-v3-omni-shouweizhen': 'AI778 按次：¥3.0345/条起；分辨率不影响价格。',
  'kling-v3-video': 'AI778 按次：¥3.414/条起；分辨率不影响价格。',
  'seedance-2.0-anci': 'AI778 按次：¥5.8443/条起；分辨率不影响价格（一口价按条）。',
  'seedance-2.5-anci': 'AI778 按次：¥12.5235/条起；720p，5-12 秒，文生/参考生。',
};

const VIDEO_MODELS = {
  text2video: [
    { value: 'happyhorse-1.1-t2v', label: 'happyhorse-1.1-t2v（推荐）' },
    { value: 'happyhorse-1.0-t2v', label: 'happyhorse-1.0-t2v' },
    { value: 'wan3.0-video-prime', label: 'wan3.0-video-prime（文生视频）' },
    { value: 'wan3.0-video', label: 'wan3.0-video（文生视频）' },
    { value: 'wan2.7-t2v', label: 'wan2.7-t2v（文生视频2.7）' },
    { value: 'wan2.6-t2v', label: 'wan2.6-t2v（文生视频2.6）' },
  ],
  image2video: [
    { value: 'happyhorse-1.1-i2v', label: 'happyhorse-1.1-i2v（图生视频）' },
    { value: 'happyhorse-1.0-i2v', label: 'happyhorse-1.0-i2v' },
    { value: 'wan3.0-video-prime', label: 'wan3.0-video-prime（图生视频）' },
    { value: 'wan3.0-video', label: 'wan3.0-video（图生视频）' },
    { value: 'wan2.7-i2v', label: 'wan2.7-i2v（图生视频2.7）' },
    { value: 'wan2.6-i2v-flash', label: 'wan2.6-i2v-flash' },
  ],
  r2v: [
    { value: 'happyhorse-1.1-r2v', label: 'happyhorse-1.1-r2v（推荐，最多9图）' },
    { value: 'happyhorse-1.0-r2v', label: 'happyhorse-1.0-r2v（最多9图）' },
    { value: 'wan2.7-r2v', label: 'wan2.7-r2v（支持图片+视频）' },
  ],
  videoedit: [
    { value: 'wan2.7-videoedit', label: 'wan2.7-videoedit（视频编辑）' },
  ],
};

// 即梦视频模型列表（按模式区分）
// 即梦视频 3.0 系列（Pro / 720P / 1080P / 运镜）已被官方标注「下线中」，入口不再提供
const JIMENG_VIDEO_MODELS = {
  text2video: [],
  image2video: [],
};

// 即梦动作模仿模型列表
const JIMENG_MOTION_MODELS = [
  { value: 'jimeng-motion-2.0', label: '动作模仿2.0（多人/非真人）' },
  { value: 'jimeng-motion-1.0', label: '动作模仿1.0' },
];

// AI778 按次视频模型（价格单位：元/条起；倍率为分辨率档位相对基础价的系数）
const AI778_VIDEO_MODELS = [
  { value: 'vo3.1', label: 'VO3.1 · ¥0.3795/条起 · 分辨率同价' },
  { value: 'viduq3', label: 'Vidu Q3 · ¥0.3029/条起 · 1080P×2' },
  { value: 'wan2.6-cankaosheng', label: '万相 2.6 参考生 · ¥0.4144/条起 · 1080P×1.67' },
  { value: 'wan2.6-shouzheng', label: '万相 2.6 首帧 · ¥0.4782/条起 · 1080P×1.67' },
  { value: 'viduq3-cankaosheng', label: 'Vidu Q3 参考生 · ¥0.5222/条起 · 1080P×1.5' },
  { value: 'gk-video-3', label: 'GK-video-3 · ¥0.6072/条起 · 720P 同价' },
  { value: 'pixverse-c1-cankaosheng', label: 'Pix C1 参考生 · ¥0.6912/条起 · 1080P×24' },
  { value: 'pixverse-c1-shouweizhen', label: 'Pix C1 首尾帧 · ¥0.6912/条起 · 1080P×24' },
  { value: 'omni_flash-10s-fl', label: 'Omni Flash 首尾帧 · ¥0.7742/条起 · 分辨率同价' },
  { value: 'omni_flash-10s', label: 'Omni Flash 10秒 · ¥0.7742/条起 · 分辨率同价' },
  { value: 'viduq2-cankaosheng', label: 'Vidu Q2 参考生 · ¥0.9138/条起 · 1080P×2' },
  { value: 'wan2.7-cankaosheng', label: '万相 2.7 参考生 · ¥1.3662/条起 · 1080P×1.67' },
  { value: 'wan2.7-shouweizhen', label: '万相 2.7 首尾帧 · ¥1.3662/条起 · 1080P×1.67' },
  { value: 'wan2.7-xuxie', label: '万相 2.7 视频续写 · ¥1.3662/条起 · 1080P×1.67' },
  { value: 'magi-2-anci', label: 'MAGI 2 按次 · ¥2.7324/条起 · 1080P 同价' },
  { value: 'kling-v3-omni-cankao', label: '可灵-Omni 参考生 · ¥3.0345/条起 · 分辨率同价' },
  { value: 'kling-v3-omni-shouweizhen', label: '可灵-Omni 首尾帧 · ¥3.0345/条起 · 分辨率同价' },
  { value: 'kling-v3-video', label: '可灵-V3-video · ¥3.414/条起 · 分辨率同价' },
  { value: 'seedance-2.0-anci', label: 'SD 2.0 按次 · ¥5.8443/条起 · 分辨率同价' },
  { value: 'seedance-2.5-anci', label: 'SD 2.5 按次 · ¥12.5235/条起 · 分辨率同价' },
];

// 各模型支持的尺寸选项
// Agnes 档位式尺寸模型（1K-4K + ratio）；2.0 仍为历史精确尺寸写法
const AGNES_PRESET_MODELS = ['agnes-image-2.1-flash', 'agnes-image-2.5-flash'];
const AGNES_IMAGE_RATIOS = ['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'];
// 电信星辰AI 文生图支持的比例（官方 7 档，无 21:9）
const TELEAI_IMAGE_RATIOS = ['1:1', '9:16', '16:9', '4:3', '3:4', '2:3', '3:2'];

const MODEL_SIZES = {
  // 万相 2.7
  'wan2.7-image-pro': ['1K', '2K', '4K'],
  'wan2.7-image': ['1K', '2K'],
  // 万相 2.6
  'wan2.6-image': ['1024*1024', '1280*1280', '1024*768', '768*1024', '1280*720', '720*1280'],
  // wan2.6-t2i 总像素约束 [1280*1280, 1440*1440]，官方推荐尺寸（默认 1280*1280）
  'wan2.6-t2i': ['1280*1280', '1104*1472', '1472*1104', '960*1696', '1696*960'],
  // 千问 Qwen-Image
  'qwen-image-2.0-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-2.1-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-2.1-turbo': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  // Agnes (档位式)
  'agnes-image-2.5-flash': ['1K', '2K', '3K', '4K'],
  'agnes-image-2.1-flash': ['1K', '2K', '3K', '4K'],
  // Volcengine Jimeng
  'jimeng-3.0': ['1K', '2K', '4K'],
  'jimeng-3.1': ['1K', '2K', '4K'],
  'jimeng-3.0-i2i': ['1K', '2K', '4K'],
  'jimeng-4.0': ['1K', '2K', '4K'],
  'jimeng-4.6': ['1K', '2K', '4K'],
  // GPT (OpenAI)
  'gpt-image-2': ['1024x1024', '1536x1024', '1024x1536'],
  'image2.5': ['1K', '2K'],
};

const MODEL_SIZES_I2I = {
  'qwen-image-2.1-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-2.1-turbo': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'wan2.7-image-pro': ['1K', '2K'],
  'wan2.7-image': ['1K', '2K'],
  'wan2.6-image': ['1024*1024', '1280*1280', '1024*768', '768*1024', '1280*720', '720*1280'],
  // Agnes (档位式)
  'agnes-image-2.5-flash': ['1K', '2K', '3K', '4K'],
  'agnes-image-2.1-flash': ['1K', '2K', '3K', '4K'],
  'jimeng-3.0-i2i': ['1K', '2K', '4K'],
  'jimeng-material-product': ['1K', '2K', '4K'],
  'jimeng-material-pod': ['1K', '2K', '4K'],
  'jimeng-upscale': [],
  'jimeng-inpainting': [],
  'jimeng-4.0': ['1K', '2K', '4K'],
  'jimeng-4.6': ['1K', '2K', '4K'],
  // GPT (OpenAI)
  'gpt-image-2': ['1024x1024', '1536x1024', '1024x1536'],
  'image2.5': ['1K', '2K'],
};

// DashScope 模型快照拼接：选择模型 + 输入快照日期 → 拼接为 model-snapshot
function applyModelSnapshot(model, provider, inputEl) {
  if (provider === 'dashscope' && inputEl) {
    const snap = inputEl.value.trim();
    if (snap) return `${model}-${snap}`;
  }
  return model;
}

function getModelStorageKey(mode, provider) {
  if (mode === 'video') return `model_video_${provider || 'dashscope'}`;
  return mode === 'image2image' ? `modelI2I_${provider}` : `model_${provider}`;
}

/**
 * 从存储读取凭证（优先从 localStorage 读取）
 * @param {string} key - 存储键
 * @returns {string} 存储的值
 */
function loadCredential(key) {
  return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
}

function renderModelOptions(selectElement, groups, selectedValue) {
  if (!selectElement) return;
  selectElement.innerHTML = '';
  if (!Array.isArray(groups)) return;
  groups.forEach((group) => {
    if (!Array.isArray(group.options) || group.options.length === 0) return;
    const optgroup = document.createElement('optgroup');
    optgroup.label = group.group;
    group.options.forEach((item) => {
      const option = document.createElement('option');
      option.value = item.value;
      option.textContent = item.label;
      optgroup.appendChild(option);
    });
    selectElement.appendChild(optgroup);
  });

  const availableValues = groups.flatMap(group => group.options.map(option => option.value));
  if (availableValues.length === 0) {
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '暂无可用模型';
    placeholder.disabled = true;
    selectElement.appendChild(placeholder);
  }
  if (selectedValue && availableValues.includes(selectedValue)) {
    selectElement.value = selectedValue;
  }
}

// OpenAI 渠道：模型选择为「自定义模型 ID」时显示输入框
const OPENAI_CUSTOM_MODEL = '__custom__';

function updateOpenaiCustomModelVisibility() {
  const t2iCustom = providerSelect && providerSelect.value === 'openai'
    && modelSelect && modelSelect.value === OPENAI_CUSTOM_MODEL;
  if (openaiCustomModelGroupT2I) openaiCustomModelGroupT2I.classList.toggle('d-none', !t2iCustom);
  const i2iCustom = providerSelectI2I && providerSelectI2I.value === 'openai'
    && document.getElementById('modelSelectI2I') && document.getElementById('modelSelectI2I').value === OPENAI_CUSTOM_MODEL;
  if (openaiCustomModelGroupI2I) openaiCustomModelGroupI2I.classList.toggle('d-none', !i2iCustom);
}

function getOpenaiCustomModel(valueInputElement) {
  return valueInputElement ? valueInputElement.value.trim() : '';
}

function renderVideoModelOptions() {
  const provider = videoProvider ? videoProvider.value : 'dashscope';
  const mode = videoMode ? videoMode.value : 'text2video';
  const isMotion = mode === 'motion';
  const isTranslate = mode === 'translate';
  const savedModel = localStorage.getItem(getModelStorageKey('video', provider));

  if (isMotion) {
    renderModelOptions(videoModelSelect, [{ group: '即梦动作模仿', options: JIMENG_MOTION_MODELS }], savedModel);
  } else if (isTranslate) {
    renderModelOptions(videoModelSelect, [{ group: '视频翻译', options: [{ value: 'jimeng-video-translate', label: '视频翻译 2.0' }] }], savedModel);
  } else if (mode === 'videoedit') {
    renderModelOptions(videoModelSelect, [{ group: '视频编辑', options: [{ value: 'wan2.7-videoedit', label: 'wan2.7-videoedit（视频编辑）' }] }], savedModel);
  } else if (mode === 'r2v') {
    renderModelOptions(videoModelSelect, [{ group: '参考生视频', options: [
      { value: 'happyhorse-1.1-r2v', label: 'happyhorse-1.1-r2v（推荐，最多9图）' },
      { value: 'happyhorse-1.0-r2v', label: 'happyhorse-1.0-r2v（最多9图）' },
      { value: 'wan2.7-r2v', label: 'wan2.7-r2v（最多5个参考）' },
    ] }], savedModel);
  } else if (provider === 'agnes') {
    renderModelOptions(videoModelSelect, [{ group: 'Agnes AI 视频模型', options: [
      { value: 'agnes-video-2.5-flash', label: 'Agnes Video 2.5 Flash (最新)' },
      { value: 'agnes-video-2.5', label: 'Agnes Video 2.5' },
    ] }], savedModel);
  } else if (provider === 'ai778') {
    renderModelOptions(videoModelSelect, [{ group: 'AI778 视频（按次计费）', options: AI778_VIDEO_MODELS }], savedModel);
  } else if (provider === 'teleai') {
    renderModelOptions(videoModelSelect, [{ group: '电信星辰AI 视频模型', options: [
      { value: 'Xing-Video2.0', label: 'Xing-Video2.0（文生/首帧/尾帧）' },
    ] }], savedModel);
  } else if (provider === 'volcengine') {
    const jimengModels = JIMENG_VIDEO_MODELS[mode] || JIMENG_VIDEO_MODELS.text2video;
    renderModelOptions(videoModelSelect, [{ group: '即梦AI视频模型', options: jimengModels }], savedModel);
  } else {
    renderModelOptions(videoModelSelect, [{ group: '阿里云百炼视频模型', options: VIDEO_MODELS[mode] || [] }], savedModel);
  }
  updateVideoParamOptions();
  if (modelHintVideo && videoModelSelect) {
    modelHintVideo.textContent = VIDEO_MODEL_HINTS[videoModelSelect.value] || '';
  }
}

function renderSelectOptions(selectEl, values, labelFn) {
  if (!selectEl) return;
  const prev = selectEl.value;
  selectEl.innerHTML = '';
  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = labelFn(value);
    selectEl.appendChild(option);
  });
  if (values.includes(prev)) selectEl.value = prev;
}

// 视频参数下拉按 provider/模型动态化：火山分辨率由模型名决定（隐藏）、Agnes 2.5 支持 1K/2K 与 21:9、火山时长仅 5/10 秒
function updateVideoParamOptions() {
  if (!videoModelSelect || !videoProvider) return;
  const provider = videoProvider.value;
  const model = videoModelSelect.value;
  const isAgnes25 = provider === 'agnes' && (model === 'agnes-video-2.5' || model === 'agnes-video-2.5-flash');
  const isAgnesFlash = provider === 'agnes' && model === 'agnes-video-2.5-flash';
  const isDashscope = provider === 'dashscope';
  const isHappyhorse = isDashscope && model.startsWith('happyhorse-');
  const isWan30Video = isDashscope && model.startsWith('wan3.0-video');

  const isTeleaiVideo = provider === 'teleai';
  const durations = isTeleaiVideo
    ? [5, 6, 8, 10, 12, 15]
    : (provider === 'volcengine' ? [5, 10] : (isAgnes25 ? [4, 5, 6, 8, 10, 12] : [5, 10, 15]));
  renderSelectOptions(videoDuration, durations, (value) => `${value} 秒`);

  // happyhorse / wan3.0-video 官方支持 480P
  const is480pCapable = isDashscope && (model.startsWith('happyhorse-') || isWan30Video);
  const resolutions = isTeleaiVideo
    ? ['720P', '480P']
    : (isAgnesFlash
      ? ['720P']
      : (isAgnes25 ? ['720P', '1080P', '1K', '2K'] : (is480pCapable ? ['480P', '720P', '1080P'] : ['720P', '1080P'])));
  renderSelectOptions(videoResolution, resolutions, (value) => value);

  let ratios;
  if (isTeleaiVideo) {
    ratios = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'];
  } else if (provider === 'volcengine' || isAgnes25) {
    ratios = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'];
  } else if (isHappyhorse) {
    ratios = ['16:9', '9:16', '1:1', '4:3', '3:4', '4:5', '5:4', '9:21', '21:9'];
  } else if (isWan30Video) {
    ratios = ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];
  } else {
    ratios = ['16:9', '9:16', '1:1', '4:3', '3:4'];
  }
  renderSelectOptions(videoRatio, ratios, (value) => value);
}

function setImageApiKeyMeta(provider) {
  // OpenAI / AI778 图生图开放多选上传（多参考图）；其他渠道保持单图
  if (imageUpload) imageUpload.multiple = provider === 'openai' || provider === 'ai778';
  if (provider !== 'openai' && provider !== 'ai778' && uploadedImageRefs.length > 0) {
    uploadedImageRefs = [];
    updateRefsBadge();
  }
  const hasUploadedImage = !!uploadedImageFile || uploadedImageRefs.length > 0;
  if (provider === 'volcengine') {
    modelHintI2I.textContent = '即梦AI 4.0/4.6 支持参考图与多图生成';
  }

  if (provider === 'volcengine') {
    const i2iModel = modelSelectI2I.value;
    if (i2iModel === 'jimeng-upscale') {
      modelHintI2I.textContent = '智能超清：上传 1 张原图；可选 4K/8K，scale 越高细节增强越明显。';
    } else if (i2iModel === 'jimeng-inpainting') {
      modelHintI2I.textContent = '交互编辑：上传 2 张图（原图 + Mask）；Mask 白色区域为重绘区，prompt 可填“删除”或编辑指令。';
    } else if (i2iModel === 'jimeng-material-product') {
      modelHintI2I.textContent = '素材提取(商品提取)：上传 1 张图；prompt 作为提取/编辑指令。';
    } else if (i2iModel === 'jimeng-material-pod') {
      modelHintI2I.textContent = '素材提取(POD按需定制)：上传 1 张图；可配 seed/宽高/lora_weight。';
    } else {
      modelHintI2I.textContent = '即梦图生图：支持本地上传参考图，也支持 image_urls（HTTP/HTTPS）输入。';
    }
  }

  // 图生图模式：上传参考图并输入提示词即可生成（非火山时）
  if (provider === 'openai') {
    modelHintI2I.textContent = 'GPT 图生图：可一次上传多张参考图（最多 16 张，走官方 edits 的多图引用 image[]）。';
  } else if (provider === 'ai778') {
    modelHintI2I.textContent = 'AI778 图生图：可一次上传最多 16 张参考图（按次计费，失败自动退款）。';
  } else if (provider !== 'volcengine') {
    modelHintI2I.textContent = '图生图模式：上传参考图并输入提示词即可生成。';
  }
  if (provider === 'volcengine') {
    volcengineImageUrlsGroup.classList.remove('d-none');
    if (volcengineLocalUploadHint) volcengineLocalUploadHint.classList.remove('d-none');
    if (hasUploadedImage) {
      imagePreview.classList.remove('d-none');
      uploadArea.classList.add('d-none');
    } else {
      imagePreview.classList.add('d-none');
      uploadArea.classList.remove('d-none');
    }
  } else {
    volcengineImageUrlsGroup.classList.add('d-none');
    if (volcengineLocalUploadHint) volcengineLocalUploadHint.classList.add('d-none');
    if (hasUploadedImage) {
      imagePreview.classList.remove('d-none');
      uploadArea.classList.add('d-none');
    } else {
      imagePreview.classList.add('d-none');
      uploadArea.classList.remove('d-none');
    }
  }

  const isInpainting = provider === 'volcengine' && modelSelectI2I.value === 'jimeng-inpainting';
  if (maskUploadGroup) maskUploadGroup.classList.toggle('d-none', !isInpainting);
  if (!isInpainting) {
    uploadedMaskFile = null;
    if (maskImageUpload) maskImageUpload.value = '';
    if (maskImagePreview) maskImagePreview.classList.add('d-none');
    if (maskUploadArea) maskUploadArea.classList.remove('d-none');
  }
}

function updateImageRatioGroup() {
  updateSharedParamVisibility();
  if (!genericRatioGroup) return;
  const activeProvider = currentMode === 'image2image'
    ? (providerSelectI2I ? providerSelectI2I.value : '')
    : (providerSelect ? providerSelect.value : '');
  const activeModel = currentMode === 'image2image'
    ? (modelSelectI2I ? modelSelectI2I.value : '')
    : (modelSelect ? modelSelect.value : '');
  const isAgnes = activeProvider === 'agnes' && AGNES_PRESET_MODELS.includes(activeModel);
  const isTeleai = activeProvider === 'teleai';
  const show = currentMode !== 'video' && (isAgnes || isTeleai);
  genericRatioGroup.classList.toggle('d-none', !show);
  if (show && imageRatio) {
    const ratios = isTeleai ? TELEAI_IMAGE_RATIOS : AGNES_IMAGE_RATIOS;
    const ratioKey = ratios.join(',');
    if (imageRatio.dataset.ratioSet !== ratioKey) {
      const prev = imageRatio.value;
      imageRatio.innerHTML = '';
      ratios.forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        imageRatio.appendChild(option);
      });
      imageRatio.value = ratios.includes(prev) ? prev : ratios[0];
      imageRatio.dataset.ratioSet = ratioKey;
    }
  }
}

// 官方文档未收录 negative_prompt / prompt_extend 的模型（wan2.7 图像系列、HappyHorse 视频系列、wan3.0-video）：
// 隐藏对应控件，避免设置了却不生效的误导
function updateSharedParamVisibility() {
  const provider = currentMode === 'video'
    ? (videoProvider ? videoProvider.value : '')
    : (currentMode === 'image2image' ? providerSelectI2I.value : providerSelect.value);
  const model = currentMode === 'video'
    ? (videoModelSelect ? videoModelSelect.value : '')
    : (currentMode === 'image2image' ? modelSelectI2I.value : modelSelect.value);
  const hideNegative = provider === 'dashscope'
    && (model.startsWith('wan2.7-image') || model.startsWith('happyhorse-') || model.startsWith('wan3.0-video'));
  const hideExtend = provider === 'dashscope'
    && (model.startsWith('wan2.7-image') || model.startsWith('happyhorse-'));
  const negativeGroup = negativePrompt ? negativePrompt.closest('.col-md-6') : null;
  const extendGroup = promptExtend ? promptExtend.closest('.form-check') : null;
  if (negativeGroup) negativeGroup.classList.toggle('d-none', hideNegative);
  if (extendGroup) extendGroup.classList.toggle('d-none', hideExtend);
}

function restoreImageSizeSelection() {
  const saved = localStorage.getItem('imageSize');
  if (saved && Array.from(imageSize.options).some((option) => option.value === saved)) {
    imageSize.value = saved;
  }
}

function updateSizeOptions() {
  const model = modelSelect.value;
  const sizes = MODEL_SIZES[model] || [];
  imageSize.innerHTML = '<option value="auto">自动 (模型默认)</option>';
  sizes.forEach((size) => {
    const option = document.createElement('option');
    option.value = size;
    option.textContent = size;
    imageSize.appendChild(option);
  });
  imageSize.disabled = sizes.length === 0;
  restoreImageSizeSelection();
  updateImageRatioGroup();
}

function updateSizeOptionsI2I() {
  // imageSize is shared between T2I and I2I modes; tab switch handlers call
  // the appropriate update function, so this intentionally overwrites options.
  const model = modelSelectI2I.value;
  const sizes = MODEL_SIZES_I2I[model] || [];
  imageSize.innerHTML = '<option value="auto">自动 (模型默认)</option>';
  sizes.forEach((size) => {
    const option = document.createElement('option');
    option.value = size;
    option.textContent = size;
    imageSize.appendChild(option);
  });
  imageSize.disabled = sizes.length === 0;
  restoreImageSizeSelection();
  updateImageRatioGroup();
}

function updateTextProviderState() {
  const provider = providerSelect.value;
  const modelStorageKey = getModelStorageKey('text2image', provider);
  const savedModel = localStorage.getItem(modelStorageKey);
  renderModelOptions(modelSelect, MODELS_T2I[provider], savedModel);
  updateSizeOptions();
  updateOpenaiCustomModelVisibility();
  localStorage.setItem('provider', provider);
  if (modelSnapshotGroupT2I) modelSnapshotGroupT2I.classList.toggle('d-none', provider !== 'dashscope');
  renderActiveAI778Params();
}

function updateImageProviderState() {
  const provider = providerSelectI2I.value;
  const modelStorageKey = getModelStorageKey('image2image', provider);
  const savedModel = localStorage.getItem(modelStorageKey);
  renderModelOptions(modelSelectI2I, MODELS_I2I[provider], savedModel);
  setImageApiKeyMeta(provider);
  updateOpenaiCustomModelVisibility();
  if (currentMode === 'image2image') {
    updateSizeOptionsI2I();
  }
  localStorage.setItem('providerI2I', provider);
  if (modelSnapshotGroupI2I) modelSnapshotGroupI2I.classList.toggle('d-none', provider !== 'dashscope');
  renderActiveAI778Params();
}

// ---- AI778 动态参数控件 ----

let AI778_SPECS = null;

function renderAI778Params(container, model) {
  if (!container) return;
  const spec = AI778_SPECS ? AI778_SPECS[model] : null;
  if (!spec) {
    container.innerHTML = '';
    container.classList.add('d-none');
    return;
  }
  const items = (spec.params || []).filter((item) => !item.needsInput && item.type !== 'upload');
  const needsExternalInput = (spec.params || []).some((item) => item.needsInput);
  if (items.length === 0 && !needsExternalInput) {
    container.innerHTML = '';
    container.classList.add('d-none');
    return;
  }
  container.innerHTML = '';
  if (needsExternalInput) {
    const warning = document.createElement('div');
    warning.className = 'col-12';
    warning.innerHTML = '<div class="alert alert-warning py-2 mb-0 small">该模型需要视频/音频素材输入，当前页面仅支持图片参考，需补充对应素材后才能调用。</div>';
    container.appendChild(warning);
  }
  items.forEach((item) => {
    const col = document.createElement('div');
    col.className = 'col-md-4';
    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = item.label || item.name;
    let control;
    if (Array.isArray(item.options) && item.options.length > 0) {
      control = document.createElement('select');
      control.className = 'form-select';
      if (!item.required) {
        const auto = document.createElement('option');
        auto.value = '';
        auto.textContent = '自动 (模型默认)';
        control.appendChild(auto);
      }
      item.options.forEach((option) => {
        const opt = document.createElement('option');
        opt.value = option.value;
        opt.textContent = option.label || option.value;
        if (option.unavailable) opt.disabled = true;
        control.appendChild(opt);
      });
      if (item.default !== undefined) {
        control.value = item.default;
      } else if (item.required) {
        const firstAvailable = item.options.find((option) => !option.unavailable);
        if (firstAvailable) control.value = firstAvailable.value;
      } else {
        control.value = '';
      }
    } else {
      control = document.createElement('input');
      control.className = 'form-control';
      control.placeholder = 'auto';
      if (item.default !== undefined) control.value = item.default;
    }
    control.dataset.ai778Param = item.name;
    col.append(label, control);
    container.appendChild(col);
  });
  container.classList.remove('d-none');
}

function collectAI778Params(container) {
  const result = {};
  if (!container) return result;
  container.querySelectorAll('[data-ai778-param]').forEach((element) => {
    if (element.value !== '') result[element.dataset.ai778Param] = element.value;
  });
  return result;
}

function renderActiveAI778Params() {
  const imageContainer = document.getElementById('ai778ParamsImage');
  const videoContainer = document.getElementById('ai778ParamsVideo');
  if (currentMode === 'video') {
    // 视频模式完全隔离：不渲染任何图片参数
    renderAI778Params(imageContainer, '');
    renderAI778Params(
      videoContainer,
      videoProvider && videoProvider.value === 'ai778' && videoModelSelect ? videoModelSelect.value : ''
    );
    return;
  }
  const isI2I = currentMode === 'image2image';
  const provider = isI2I ? providerSelectI2I.value : providerSelect.value;
  const model = isI2I ? modelSelectI2I.value : modelSelect.value;
  renderAI778Params(imageContainer, provider === 'ai778' ? model : '');
  // 图片模式完全隔离：不渲染任何视频参数
  renderAI778Params(videoContainer, '');
}

// 统一的模式切换入口：手动点击、刷新恢复标签页、程序化切换都只走这里
function applyModeUi(mode) {
  currentMode = mode;
  const isVideo = mode === 'video';
  const isI2I = mode === 'image2image';
  if (generateBtn) generateBtn.classList.toggle('d-none', isI2I || isVideo);
  if (generateBtnI2I) generateBtnI2I.classList.toggle('d-none', !isI2I);
  if (generateBtnVideo) generateBtnVideo.classList.toggle('d-none', !isVideo);
  if (imageParamsPanel) imageParamsPanel.classList.toggle('d-none', isVideo);
  if (image2imageParams) image2imageParams.classList.toggle('d-none', !isI2I);
  if (mode === 'text2image') updateSizeOptions();
  if (isI2I) updateSizeOptionsI2I();
  updateVolcengineUiState();
  updateVideoUiState();
  renderActiveAI778Params();
}

async function loadAI778Specs() {
  try {
    const raw = localStorage.getItem(AI778_SPECS_CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && cached.specs && Date.now() - cached.ts < AI778_SPECS_TTL_MS) {
        AI778_SPECS = cached.specs;
        renderActiveAI778Params();
        return;
      }
    }
  } catch (err) { /* 缓存损坏时重新拉取 */ }
  try {
    const res = await fetch('/api/ai778-model-specs');
    if (!res.ok) return;
    AI778_SPECS = await res.json();
    try {
      localStorage.setItem(AI778_SPECS_CACHE_KEY, JSON.stringify({ ts: Date.now(), specs: AI778_SPECS }));
    } catch (err) { /* 存储空间不足时忽略 */ }
    renderActiveAI778Params();
  } catch (err) {
    AI778_SPECS = null;
  }
}

function getActiveProvider() {
  if (currentMode === 'video') return 'dashscope';
  return currentMode === 'image2image' ? providerSelectI2I.value : providerSelect.value;
}

function updateVolcengineUiState() {
  const isVolcengine = getActiveProvider() === 'volcengine';
  const i2iModel = modelSelectI2I ? modelSelectI2I.value : '';
  const activeModel = currentMode === 'image2image' ? i2iModel : (modelSelect ? modelSelect.value : '');
  const isSpecialVolcI2I = currentMode === 'image2image' && isVolcengine
    && (i2iModel === 'jimeng-upscale'
      || i2iModel === 'jimeng-inpainting'
      || i2iModel === 'jimeng-material-product'
      || i2iModel === 'jimeng-material-pod');
  // jimeng-3.0/3.1 与 jimeng-3.0-i2i 不支持面积 size，仅 width/height（文档核实）
  const isNoAreaSizeModel = ['jimeng-3.0', 'jimeng-3.1', 'jimeng-3.0-i2i'].includes(activeModel);
  const isI2IV30 = activeModel === 'jimeng-3.0-i2i';
  const isT2IV3 = activeModel === 'jimeng-3.0' || activeModel === 'jimeng-3.1';
  if (genericSizeGroup) genericSizeGroup.classList.toggle('d-none', isVolcengine);
  if (genericSeedGroup) genericSeedGroup.classList.toggle('d-none', isVolcengine);
  if (volcengineParams) volcengineParams.classList.toggle('d-none', !isVolcengine || isSpecialVolcI2I);
  if (volcengineSizeGroup) volcengineSizeGroup.classList.toggle('d-none', isNoAreaSizeModel);
  if (volcengineWatermarkGroup) volcengineWatermarkGroup.classList.toggle('d-none', !isVolcengine);
  if (volcengineWidth && volcengineHeight) {
    const min = isT2IV3 || isI2IV30 ? '512' : '1024';
    const max = isI2IV30 ? '2016' : (isT2IV3 ? '2048' : '8192');
    const placeholder = isI2IV30 ? '例如 1328' : (isT2IV3 ? '例如 1024' : '例如 2048');
    volcengineWidth.min = min;
    volcengineHeight.min = min;
    volcengineWidth.max = max;
    volcengineHeight.max = max;
    volcengineWidth.placeholder = placeholder;
    volcengineHeight.placeholder = placeholder;
  }
  if (volcengineParamsHint) {
    volcengineParamsHint.textContent = isNoAreaSizeModel
      ? '该模型不支持面积 size 参数，请使用 width/height（需同时填写才生效）；留空则按模型默认尺寸生成。'
      : '即梦文档要求 size 与 width/height 二选一；若同时提供 width/height，则优先使用宽高。';
  }
  updateImageRatioGroup();
}

function updateI2ISpecialParamState() {
  const provider = providerSelectI2I ? providerSelectI2I.value : '';
  const model = modelSelectI2I ? modelSelectI2I.value : '';
  const isVolcengine = provider === 'volcengine';
  const isUpscale = isVolcengine && model === 'jimeng-upscale';
  const isInpainting = isVolcengine && model === 'jimeng-inpainting';
  const isMaterialProduct = isVolcengine && model === 'jimeng-material-product';
  const isMaterialPod = isVolcengine && model === 'jimeng-material-pod';
  const isSeededit = isVolcengine && model === 'jimeng-seededit';
  const isEffect = isVolcengine && model === 'jimeng-effect';
  const isDressing = isVolcengine && model === 'jimeng-dressing';
  const isFaceSwap = isVolcengine && (model === 'jimeng-faceswap' || model === 'jimeng-faceswap-ai');
  const isNewFeature = isSeededit || isEffect || isDressing || isFaceSwap;

  if (imageStrengthGroup) imageStrengthGroup.classList.toggle('d-none', isUpscale || isInpainting || isMaterialProduct || isMaterialPod || isNewFeature);
  if (upscaleParamsGroup) upscaleParamsGroup.classList.toggle('d-none', !isUpscale);
  if (inpaintingParamsGroup) inpaintingParamsGroup.classList.toggle('d-none', !isInpainting);
  if (materialProductParamsGroup) materialProductParamsGroup.classList.toggle('d-none', !isMaterialProduct);
  if (materialPodParamsGroup) materialPodParamsGroup.classList.toggle('d-none', !isMaterialPod);
  if (seededitParamsGroup) seededitParamsGroup.classList.toggle('d-none', !isSeededit);
  if (effectParamsGroup) effectParamsGroup.classList.toggle('d-none', !isEffect);
  if (dressingParamsGroup) dressingParamsGroup.classList.toggle('d-none', !isDressing);
  const isFaceSwapOrDressing = isFaceSwap || isDressing;
  if (templateUploadGroup) templateUploadGroup.classList.toggle('d-none', !isFaceSwapOrDressing);
  if (!isFaceSwapOrDressing) {
    uploadedTemplateFile = null;
    if (templateImageUpload) templateImageUpload.value = '';
    if (templateImagePreview) templateImagePreview.classList.add('d-none');
    if (templateUploadArea) templateUploadArea.classList.remove('d-none');
  }
  // 新功能模型提示文本
  if (isSeededit) modelHintI2I.textContent = '智能绘图：上传参考图 + 文字描述，按指令编辑图片（如换背景、改颜色）。';
  else if (isEffect) modelHintI2I.textContent = '图像特效：上传单人照片，选择特效模板生成创意图片。';
  else if (isDressing) modelHintI2I.textContent = '图片换装：上传模特图URL和服装图URL，自动换装。';
  else if (model === 'jimeng-faceswap' || model === 'jimeng-faceswap-ai') modelHintI2I.textContent = '人像融合：上传素材图（含人脸）+ 模板图，将素材人脸融合到模板中。';
  else if (model === 'jimeng-facepretty') modelHintI2I.textContent = '智能变美：上传含人脸的照片，自动美颜处理。支持单人或多人。';
  else if (model === 'jimeng-lqir' || model === 'jimeng-nnsr2') modelHintI2I.textContent = '图像修复：上传图片，智能画质增强或超分辨率处理。';
}

function updateVideoUiState() {
  const isVideo = currentMode === 'video';
  // 视频模式强制隐藏所有图片模式专属 UI，避免任何调用路径混入
  if (isVideo) {
    if (imageParamsPanel) imageParamsPanel.classList.add('d-none');
    if (image2imageParams) image2imageParams.classList.add('d-none');
    if (generateBtn) generateBtn.classList.add('d-none');
    if (generateBtnI2I) generateBtnI2I.classList.add('d-none');
  }
  const isImageVideo = videoMode && videoMode.value === 'image2video';
  const isMotion = videoMode && videoMode.value === 'motion';
  const isTranslate = videoMode && videoMode.value === 'translate';
  const isVideoedit = videoMode && videoMode.value === 'videoedit';
  const isR2V = videoMode && videoMode.value === 'r2v';
  if (imageParamsPanel) imageParamsPanel.classList.toggle('d-none', isVideo);
  const selectedVideoModel = videoModelSelect ? videoModelSelect.value : '';
  const isVolcengineVideoProvider = videoProvider && videoProvider.value === 'volcengine';
  const isAi778VideoProvider = videoProvider && videoProvider.value === 'ai778';
  const isTeleaiVideoProvider = videoProvider && videoProvider.value === 'teleai';
  // Agnes 2.5 系列在图生视频参考模式同样支持宽高比
  const isAgnes25Selected = videoProvider && videoProvider.value === 'agnes'
    && ['agnes-video-2.5', 'agnes-video-2.5-flash'].includes(selectedVideoModel);
  const isRecamera = isImageVideo && selectedVideoModel === 'jimeng-v3.0-recamera';
  if (videoFrameGroup) videoFrameGroup.classList.toggle('d-none', !isImageVideo || isRecamera);
  if (r2vUploadGroup) r2vUploadGroup.classList.toggle('d-none', !isR2V);
  if (recameraGroup) recameraGroup.classList.toggle('d-none', !isRecamera);
  if (isR2V && r2vFiles) {
    const r2vModel = videoModelSelect ? videoModelSelect.value : '';
    const isWan27R2V = r2vModel === 'wan2.7-r2v';
    r2vFiles.accept = isWan27R2V
      ? 'image/jpeg,image/jpg,image/png,image/bmp,image/webp,video/mp4,video/quicktime'
      : 'image/jpeg,image/jpg,image/png,image/bmp,image/webp';
    if (r2vFilesHint) {
      r2vFilesHint.textContent = isWan27R2V
        ? '最多5个（图片+视频合计）：图片（JPG/PNG/BMP/WebP，最大20MB）或视频（MP4/MOV，1-30秒，最大100MB）'
        : '最多9张图片：JPG/PNG/BMP/WebP，最大 20MB';
    }
  }
  if (videoRatioGroup) videoRatioGroup.classList.toggle('d-none', (isImageVideo && !isAgnes25Selected) || isMotion || isTranslate || isVideoedit || isAi778VideoProvider);
  if (motionUploadGroup) motionUploadGroup.classList.toggle('d-none', !isMotion);
  if (videoTranslateGroup) videoTranslateGroup.classList.toggle('d-none', !isTranslate);
  if (videoeditUploadGroup) videoeditUploadGroup.classList.toggle('d-none', !isVideoedit);
  if (generateBtnVideo) generateBtnVideo.classList.toggle('d-none', !isVideo);
  if (textImageTaskRecordsPanel) textImageTaskRecordsPanel.classList.toggle('d-none', currentMode !== 'text2image');
  if (imageTaskRecordsPanel) imageTaskRecordsPanel.classList.toggle('d-none', currentMode !== 'image2image');
  const videoPromptGroup = document.getElementById('videoPromptInput')?.closest('.mb-3');
  if (videoPromptGroup) videoPromptGroup.classList.toggle('d-none', isMotion || isTranslate);
  const videoDurationGroup = document.getElementById('videoDuration')?.closest('.col-md-4');
  if (videoDurationGroup) videoDurationGroup.classList.toggle('d-none', isMotion || isTranslate || isVideoedit || isAi778VideoProvider);
  const videoResolutionGroup = document.getElementById('videoResolution')?.closest('.col-md-4');
  // 即梦视频分辨率由所选模型决定（720P/1080P/Pro）；AI778 参数由动态控件提供，均隐藏通用下拉
  if (videoResolutionGroup) videoResolutionGroup.classList.toggle('d-none', isMotion || isTranslate || isVolcengineVideoProvider || isAi778VideoProvider);
  if (videoProvider) {
    const dashscopeOption = videoProvider.querySelector('option[value="dashscope"]');
    const volcengineOption = videoProvider.querySelector('option[value="volcengine"]');
    const agnesOption = videoProvider.querySelector('option[value="agnes"]');
    const ai778Option = videoProvider.querySelector('option[value="ai778"]');
    const teleaiOption = videoProvider.querySelector('option[value="teleai"]');
    const agnesSupported = videoMode && (videoMode.value === 'text2video' || videoMode.value === 'image2video');
    const ai778Supported = videoMode && !isMotion && !isTranslate && !isVideoedit;
    const teleaiSupported = agnesSupported;
    if (dashscopeOption) dashscopeOption.hidden = isMotion || isTranslate;
    if (volcengineOption) volcengineOption.hidden = isVideoedit || isR2V;
    if (agnesOption) agnesOption.hidden = !agnesSupported;
    if (ai778Option) ai778Option.hidden = !ai778Supported;
    if (teleaiOption) teleaiOption.hidden = !teleaiSupported;
    if ((isMotion || isTranslate) && videoProvider.value === 'dashscope') {
      videoProvider.value = 'volcengine';
      updateVideoProviderState();
    }
    if ((isVideoedit || isR2V) && videoProvider.value === 'volcengine') {
      videoProvider.value = 'dashscope';
      updateVideoProviderState();
    }
    if (!agnesSupported && videoProvider.value === 'agnes') {
      videoProvider.value = 'dashscope';
      updateVideoProviderState();
    }
    if (!ai778Supported && videoProvider.value === 'ai778') {
      videoProvider.value = agnesSupported ? 'agnes' : 'dashscope';
      updateVideoProviderState();
    }
    if (!teleaiSupported && videoProvider.value === 'teleai') {
      videoProvider.value = 'dashscope';
      updateVideoProviderState();
    }
  }
  updateSharedParamVisibility();
}

// 从 localStorage 恢复用户设置；历史渠道不在当前选项中时回退默认值
function restoreProviderSelection(selectElement, storageKey, fallback) {
  if (!selectElement) return;
  const saved = localStorage.getItem(storageKey);
  const valid = saved && Array.from(selectElement.options).some((option) => option.value === saved);
  selectElement.value = valid ? saved : fallback;
}

restoreProviderSelection(providerSelect, 'provider', 'ai778');
restoreProviderSelection(providerSelectI2I, 'providerI2I', 'ai778');
if (videoMode && localStorage.getItem('videoMode')) videoMode.value = localStorage.getItem('videoMode');
restoreProviderSelection(videoProvider, 'videoProvider', 'agnes');

if (localStorage.getItem('imageCount')) {
  imageCount.value = localStorage.getItem('imageCount');
}
if (localStorage.getItem('imageSize')) {
  restoreImageSizeSelection();
}
if (imageRatio && localStorage.getItem('imageRatio') && AGNES_IMAGE_RATIOS.includes(localStorage.getItem('imageRatio'))) {
  imageRatio.value = localStorage.getItem('imageRatio');
}
if (localStorage.getItem('promptExtend') !== null) {
  promptExtend.checked = localStorage.getItem('promptExtend') === 'true';
}
if (localStorage.getItem('watermark') !== null) {
  watermarkToggle.checked = localStorage.getItem('watermark') === 'true';
}

if (openaiCustomModelT2I) {
  openaiCustomModelT2I.value = localStorage.getItem('openaiCustomModelT2I') || '';
  openaiCustomModelT2I.addEventListener('input', () => {
    localStorage.setItem('openaiCustomModelT2I', openaiCustomModelT2I.value.trim());
  });
}
if (openaiCustomModelI2I) {
  openaiCustomModelI2I.value = localStorage.getItem('openaiCustomModelI2I') || '';
  openaiCustomModelI2I.addEventListener('input', () => {
    localStorage.setItem('openaiCustomModelI2I', openaiCustomModelI2I.value.trim());
  });
}

updateTextProviderState();
updateImageProviderState();
updateVolcengineUiState();
updateI2ISpecialParamState();
renderVideoModelOptions();
updateVideoUiState();
loadAI778Specs();

// 切换事件
providerSelect.addEventListener('change', () => {
  updateTextProviderState();
  updateVolcengineUiState();
  if (modelHintT2I && modelSelect) modelHintT2I.textContent = T2I_MODEL_HINTS[modelSelect.value] || '输入描述即可生成图片。';
});
providerSelectI2I.addEventListener('change', () => {
  updateImageProviderState();
  updateVolcengineUiState();
  updateI2ISpecialParamState();
});
if (videoMode) {
  videoMode.addEventListener('change', () => {
    localStorage.setItem('videoMode', videoMode.value);
    renderVideoModelOptions();
    updateVideoUiState();
    if (modelHintVideo && videoModelSelect) {
      modelHintVideo.textContent = VIDEO_MODEL_HINTS[videoModelSelect.value] || '';
    }
  });
}
if (videoModelSelect) {
  videoModelSelect.addEventListener('change', () => {
    const provider = videoProvider ? videoProvider.value : 'dashscope';
    localStorage.setItem(getModelStorageKey('video', provider), videoModelSelect.value);
    if (modelHintVideo) modelHintVideo.textContent = VIDEO_MODEL_HINTS[videoModelSelect.value] || '';
    updateVideoUiState();
    updateVideoParamOptions();
    renderAI778Params(document.getElementById('ai778ParamsVideo'), provider === 'ai778' ? videoModelSelect.value : '');
  });
}

function updateVideoProviderState() {
  const provider = videoProvider ? videoProvider.value : 'dashscope';
  const isVolcengine = provider === 'volcengine';
  const isMotion = videoMode && videoMode.value === 'motion';
  const isImageVideo = videoMode && videoMode.value === 'image2video';
  if (modelSnapshotGroupVideo) modelSnapshotGroupVideo.classList.toggle('d-none', provider !== 'dashscope');

  // 渲染模型列表
  const savedModel = localStorage.getItem(getModelStorageKey('video', provider));
  if (isMotion) {
    // 动作模仿模式：强制使用即梦AI
    renderModelOptions(videoModelSelect, [{ group: '即梦动作模仿', options: JIMENG_MOTION_MODELS }], savedModel);
    if (videoProvider) videoProvider.value = 'volcengine';
  } else if (provider === 'agnes') {
    // Agnes 视频模型
    renderModelOptions(videoModelSelect, [{ group: 'Agnes AI 视频模型', options: [
      { value: 'agnes-video-2.5-flash', label: 'Agnes Video 2.5 Flash (最新)' },
      { value: 'agnes-video-2.5', label: 'Agnes Video 2.5' },
    ] }], savedModel);
  } else if (provider === 'ai778') {
    renderModelOptions(videoModelSelect, [{ group: 'AI778 视频（按次计费）', options: AI778_VIDEO_MODELS }], savedModel);
  } else if (provider === 'teleai') {
    renderModelOptions(videoModelSelect, [{ group: '电信星辰AI 视频模型', options: [
      { value: 'Xing-Video2.0', label: 'Xing-Video2.0（文生/首帧/尾帧）' },
    ] }], savedModel);
  } else if (isVolcengine) {
    const videoModeKey = isImageVideo ? 'image2video' : 'text2video';
    renderModelOptions(videoModelSelect, [{ group: '即梦AI视频模型', options: JIMENG_VIDEO_MODELS[videoModeKey] }], savedModel);
  } else {
    const mode = videoMode ? videoMode.value : 'text2video';
    if (mode === 'videoedit') {
      renderModelOptions(videoModelSelect, [{ group: '视频编辑', options: [{ value: 'wan2.7-videoedit', label: 'wan2.7-videoedit（视频编辑）' }] }], savedModel);
    } else if (mode === 'r2v') {
      renderModelOptions(videoModelSelect, [{ group: '参考生视频', options: [
        { value: 'happyhorse-1.1-r2v', label: 'happyhorse-1.1-r2v（推荐，最多9图）' },
        { value: 'happyhorse-1.0-r2v', label: 'happyhorse-1.0-r2v（最多9图）' },
        { value: 'wan2.7-r2v', label: 'wan2.7-r2v（支持图片+视频）' },
      ] }], savedModel);
    } else {
      renderModelOptions(videoModelSelect, [{ group: '阿里云百炼视频模型', options: VIDEO_MODELS[mode] || [] }], savedModel);
    }
  }

  // 更新图生视频帧图片提示
  if (videoFrameGroup) {
    const lastFrameLabel = videoFrameGroup.querySelector('label[for="videoLastFrame"]');
    if (lastFrameLabel) {
      lastFrameLabel.textContent = isVolcengine ? '尾帧图片（首尾帧模式可选）' : '尾帧图片（仅 2.7 可选）';
    }
  }

  updateVideoParamOptions();
  renderAI778Params(document.getElementById('ai778ParamsVideo'), provider === 'ai778' && videoModelSelect ? videoModelSelect.value : '');
  // 分辨率/宽高比随 provider 显隐变化，切换后立即刷新（自动降级切换也走这里）
  updateVideoUiState();
}

if (videoProvider) {
  videoProvider.addEventListener('change', () => {
    localStorage.setItem('videoProvider', videoProvider.value);
    updateVideoProviderState();
    if (modelHintVideo && videoModelSelect) {
      modelHintVideo.textContent = VIDEO_MODEL_HINTS[videoModelSelect.value] || '';
    }
  });
}

// 更新视频提供商状态
updateVideoProviderState();

if (importVideoTaskRecordsBtn) {
  importVideoTaskRecordsBtn.addEventListener('click', async () => {
    let legacyRecords = [];
    try {
      legacyRecords = JSON.parse(localStorage.getItem('videoTaskRecords') || '[]');
    } catch (err) {
      legacyRecords = [];
    }
    if (!Array.isArray(legacyRecords) || legacyRecords.length === 0) {
      showAlert('未发现浏览器旧任务记录', 'warning');
      return;
    }
    try {
      const res = await fetch('/api/video-task-records/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: legacyRecords }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '导入失败');
      await loadVideoTaskRecords();
      showAlert(`已导入 ${data.imported || 0} 条旧任务记录`, 'success');
    } catch (err) {
      showAlert(`导入失败: ${err.message}`);
    }
  });
}

async function fetchTaskById(inputEl, typeEl, providerEl) {
  const taskId = inputEl ? inputEl.value.trim() : '';
  if (!taskId) { showAlert('请输入任务ID'); return; }
  const provider = providerEl ? providerEl.value : 'dashscope';
  const resultType = typeEl ? typeEl.value : 'image';
  const endpoint = provider === 'volcengine' ? '/api/volcengine-task-status'
    : provider === 'agnes' ? '/api/agnes-task-status'
    : provider === 'ai778' ? '/api/ai778-task-status'
    : provider === 'teleai' ? '/api/teleai-task-status'
    : '/api/dashscope-task-status';
  const isVolcengine = provider === 'volcengine';
  const apiKey = getStoredApiKey(provider);
  setLoading(true, '正在查询任务状态...');
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, taskId, resultType, appId: loadCredential('teleaiAppId') }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '查询失败');
    const status = data.taskStatus || 'UNKNOWN';
    if (status === 'SUCCEEDED') {
      if (data.videoUrl) {
        displayVideos([data.videoUrl]);
        upsertVideoTaskRecord({ taskId, provider, model: data.model || '', mode: 'fetch', status: 'SUCCEEDED', videoUrl: data.videoUrl, createdAt: Date.now() });
        showAlert('视频获取成功', 'success');
      } else if (data.imageUrls && data.imageUrls.length > 0) {
        displayImages(data.imageUrls);
        showAlert('图片获取成功', 'success');
      } else {
        showAlert('任务已完成但未返回内容', 'warning');
      }
    } else if (status === 'FAILED' || status === 'CANCELED') {
      showAlert(`任务已${status === 'FAILED' ? '失败' : '取消'}：${data.message || '无详细信息'}`);
    } else {
      showAlert(`任务状态：${getTaskStatusText(status)}，请稍后再试`, 'warning');
    }
  } catch (err) {
    showAlert(`查询失败: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

if (fetchTaskIdBtn) {
  fetchTaskIdBtn.addEventListener('click', () => fetchTaskById(fetchTaskIdInput, fetchTaskIdType, fetchTaskIdProvider));
}
if (fetchTextImageTaskIdBtn) {
  fetchTextImageTaskIdBtn.addEventListener('click', () => fetchTaskById(fetchTextImageTaskIdInput, fetchTextImageTaskIdType, fetchTextImageTaskIdProvider));
}
if (fetchI2ITaskIdBtn) {
  fetchI2ITaskIdBtn.addEventListener('click', () => fetchTaskById(fetchI2ITaskIdInput, fetchI2ITaskIdType, fetchI2ITaskIdProvider));
}

modelSelect.addEventListener('change', () => {
  const provider = providerSelect.value;
  updateSizeOptions();
  updateOpenaiCustomModelVisibility();
  updateVolcengineUiState();
  localStorage.setItem(getModelStorageKey('text2image', provider), modelSelect.value);
  if (modelHintT2I) modelHintT2I.textContent = T2I_MODEL_HINTS[modelSelect.value] || '输入描述即可生成图片。';
  renderActiveAI778Params();
});

modelSelectI2I.addEventListener('change', () => {
  const provider = providerSelectI2I.value;
  updateSizeOptionsI2I();
  updateOpenaiCustomModelVisibility();
  localStorage.setItem(getModelStorageKey('image2image', provider), modelSelectI2I.value);
  setImageApiKeyMeta(provider);
  updateVolcengineUiState();
  updateI2ISpecialParamState();
  renderActiveAI778Params();
});

// 保存参数偏好到 localStorage
imageCount.addEventListener('change', () => {
  localStorage.setItem('imageCount', imageCount.value);
});

if (imageRatio) {
  imageRatio.addEventListener('change', () => {
    localStorage.setItem('imageRatio', imageRatio.value);
  });
}

promptExtend.addEventListener('change', () => {
  localStorage.setItem('promptExtend', promptExtend.checked);
});

watermarkToggle.addEventListener('change', () => {
  localStorage.setItem('watermark', watermarkToggle.checked);
});

// API Key 显示/隐藏切换
function bindPasswordToggle(buttonEl, inputEl) {
  if (!buttonEl || !inputEl) return;
  buttonEl.addEventListener('click', () => {
    const isPassword = inputEl.type === 'password';
    inputEl.type = isPassword ? 'text' : 'password';
    buttonEl.innerHTML = `<i class="bi bi-eye${isPassword ? '-slash' : ''}"></i>`;
  });
}

// 设置页：按提供商统一保存 API Key（文生图 / 图生图 / 视频生成共用）
// 设置页：凭据加密保存到服务端（按访问密钥隔离）；输入框不回显明文
const CREDENTIAL_API = '/api/credentials';
const CREDENTIAL_MIGRATION_FLAG = 'credentialsServerMigratedV1';
const credentialSaveTimers = new Map();

function saveServerCredential(provider, value) {
  return fetch(CREDENTIAL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, value }),
  }).then((res) => {
    if (!res.ok) throw new Error('凭据保存失败');
    return res.json();
  });
}

function scheduleCredentialSave(timerKey, provider, value) {
  clearTimeout(credentialSaveTimers.get(timerKey));
  credentialSaveTimers.set(timerKey, setTimeout(() => {
    saveServerCredential(provider, value).catch((err) => {
      showAlert(`保存失败: ${err.message}`);
    });
  }, 600));
}

async function refreshCredentialStatus() {
  try {
    const res = await fetch(CREDENTIAL_API);
    if (!res.ok) return;
    const { providers = {} } = await res.json();
    const fieldMap = {
      settingsDashscopeKey: 'dashscope',
      settingsOpenaiKey: 'openai',
      settingsAi778Key: 'ai778',
      settingsAgnesKey: 'agnes',
      settingsTeleaiKey: 'teleai',
      settingsTeleaiAppId: 'teleaiAppId',
    };
    Object.entries(fieldMap).forEach(([id, provider]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (providers[provider]) {
        el.placeholder = '已加密保存（留空保持不变）';
      } else {
        el.placeholder = id === 'settingsTeleaiAppId' ? 'X-APP-ID' : '未配置';
      }
    });
    const akEl = document.getElementById('settingsVolcengineAk');
    const skEl = document.getElementById('settingsVolcengineSk');
    const volcText = providers.volcengine ? '已加密保存（留空保持不变）' : null;
    if (akEl) akEl.placeholder = volcText || 'AK...';
    if (skEl) skEl.placeholder = volcText || 'SK...';
  } catch (err) { /* 忽略：未登录或网络异常时保持默认占位 */ }
}

// 旧版本地 Key 一次性迁移到服务端；全部成功后才清除本地副本
async function migrateLocalCredentials() {
  if (localStorage.getItem(CREDENTIAL_MIGRATION_FLAG)) return;
  const payloads = [];
  ['dashscope', 'openai', 'agnes', 'ai778', 'teleai'].forEach((provider) => {
    const value = localStorage.getItem(`apiKey_${provider}`);
    if (value) payloads.push({ provider, value });
  });
  const ak = localStorage.getItem('volcengineAk');
  const sk = localStorage.getItem('volcengineSk');
  if (ak && sk) payloads.push({ provider: 'volcengine', value: `${ak}:${sk}` });
  const appId = localStorage.getItem('teleaiAppId');
  if (appId) payloads.push({ provider: 'teleaiAppId', value: appId });
  if (payloads.length === 0) {
    localStorage.setItem(CREDENTIAL_MIGRATION_FLAG, '1');
    return;
  }
  try {
    for (const item of payloads) {
      await saveServerCredential(item.provider, item.value);
    }
    ['dashscope', 'openai', 'agnes', 'ai778', 'teleai'].forEach((provider) => {
      localStorage.removeItem(`apiKey_${provider}`);
    });
    localStorage.removeItem('volcengineAk');
    localStorage.removeItem('volcengineSk');
    localStorage.removeItem('teleaiAppId');
    localStorage.setItem(CREDENTIAL_MIGRATION_FLAG, '1');
  } catch (err) {
    // 保留本地副本，下次打开再试
  }
}

document.querySelectorAll('.settings-api-key-input').forEach((el) => {
  const provider = el.dataset.provider;
  el.value = '';
  el.addEventListener('input', () => {
    scheduleCredentialSave(`key_${provider}`, provider, el.value.trim());
  });
});
document.querySelectorAll('.settings-cred-input').forEach((el) => {
  el.value = '';
  const credKey = el.dataset.cred;
  if (credKey === 'teleaiAppId') {
    el.addEventListener('input', () => {
      scheduleCredentialSave('teleaiAppId', 'teleaiAppId', el.value.trim());
    });
  }
});
// 火山 AK/SK 需同时填写，组合为 AK:SK 保存
const volcengineAkInput = document.getElementById('settingsVolcengineAk');
const volcengineSkInput = document.getElementById('settingsVolcengineSk');
function scheduleVolcengineCredentialSave() {
  const ak = volcengineAkInput ? volcengineAkInput.value.trim() : '';
  const sk = volcengineSkInput ? volcengineSkInput.value.trim() : '';
  if (!ak || !sk) return;
  scheduleCredentialSave('volcengine', 'volcengine', `${ak}:${sk}`);
}
if (volcengineAkInput) volcengineAkInput.addEventListener('input', scheduleVolcengineCredentialSave);
if (volcengineSkInput) volcengineSkInput.addEventListener('input', scheduleVolcengineCredentialSave);

migrateLocalCredentials().then(refreshCredentialStatus);
document.querySelectorAll('.settings-toggle-visibility').forEach((btn) => {
  bindPasswordToggle(btn, document.getElementById(btn.dataset.target));
});

// 设置/历史页只显示各自内容：隐藏/恢复三个生成模式共享的参数与结果区
const settingsTabEl = document.getElementById('settings-tab');
if (settingsTabEl) {
  const enterNonGenMode = () => document.body.classList.add('settings-active');
  settingsTabEl.addEventListener('shown.bs.tab', enterNonGenMode);
  const historyTabEl = document.getElementById('history-tab');
  if (historyTabEl) {
    historyTabEl.addEventListener('shown.bs.tab', () => { enterNonGenMode(); loadHistoryRecords(); });
  }
  ['text2image-tab', 'image2image-tab', 'video-tab'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('shown.bs.tab', () => document.body.classList.remove('settings-active'));
  });
}

// ---------- 生成内容历史与存储备份 ----------

// 当前生成上下文：供历史上报补充模型/提供商信息
let currentGenContext = { provider: '', model: '' };

function reportHistory(type, url) {
  if (!url || (!url.startsWith('http') && !url.startsWith('data:'))) return;
  fetch('/api/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, url, provider: currentGenContext.provider, model: currentGenContext.model }),
  }).then(async (res) => {
    if (!res.ok) console.warn('历史记录上报失败：', (await res.json().catch(() => ({}))).error || res.status);
  }).catch((e) => console.warn('历史记录上报失败：', e.message));
}

// ---------- 存储备份配置（设置页弹窗） ----------

const storageConfigBtn = document.getElementById('storageConfigBtn');
const storageStatusText = document.getElementById('storageStatusText');
const storageConfigModalEl = document.getElementById('storageConfigModal');
const storagePresetSelect = document.getElementById('storagePresetSelect');
const storageEndpointInput = document.getElementById('storageEndpointInput');
const storageRegionInput = document.getElementById('storageRegionInput');
const storageBucketInput = document.getElementById('storageBucketInput');
const storageAkInput = document.getElementById('storageAkInput');
const storageSkInput = document.getElementById('storageSkInput');
const storagePathStyleCheck = document.getElementById('storagePathStyleCheck');
const storageSaveBtn = document.getElementById('storageSaveBtn');
const storageDisableBtn = document.getElementById('storageDisableBtn');
const storageConfigAlert = document.getElementById('storageConfigAlert');
let storagePresets = {};
let storageModalInstance = null;

function showStorageAlert(message, type = 'danger') {
  storageConfigAlert.innerHTML = `<div class="alert alert-${type} py-2 mb-0">${escapeHtml(message)}</div>`;
}

function applyStoragePresetMeta(preset, cfg = {}) {
  const def = storagePresets[preset] || {};
  if (!cfg.endpoint) storageEndpointInput.placeholder = def.endpointPlaceholder || '';
  if (!cfg.region) storageRegionInput.value = def.region || '';
  storagePathStyleCheck.checked = cfg.pathStyle !== undefined ? !!cfg.pathStyle : !!def.pathStyle;
}

async function refreshStorageStatus() {
  try {
    const res = await fetch('/api/storage-config/view');
    const data = await res.json();
    storagePresets = data.presets || {};
    applyStoragePresetMeta(storagePresetSelect.value, data.config || {});
    const cfg = data.config;
    if (cfg.configured) {
      const state = cfg.enabled
        ? `已启用：${cfg.presetLabel} · 桶 ${cfg.bucket}`
        : `已配置但已停用：${cfg.presetLabel} · 桶 ${cfg.bucket}`;
      storageStatusText.textContent = state;
      storageDisableBtn.classList.toggle('d-none', !cfg.enabled);
    } else {
      storageStatusText.textContent = '未配置 — 生成内容不会备份，可对接 Cloudflare R2 / AWS S3 / OSS / COS / MinIO。';
      storageDisableBtn.classList.add('d-none');
    }
  } catch (e) {
    console.warn('读取存储配置失败：', e.message);
  }
}

if (storageConfigBtn) {
  storageConfigBtn.addEventListener('click', async () => {
    storageConfigAlert.innerHTML = '';
    await refreshStorageStatus();
    try {
      const res = await fetch('/api/storage-config/view');
      const { config } = await res.json();
      if (config.configured) {
        storagePresetSelect.value = config.preset || 'custom';
        storageEndpointInput.value = config.endpoint || '';
        storageEndpointInput.placeholder = '';
        storageRegionInput.value = config.region || '';
        storageBucketInput.value = config.bucket || '';
        storagePathStyleCheck.checked = !!config.pathStyle;
      }
    } catch { /* 打开弹窗时回填失败不阻塞 */ }
    if (!storageModalInstance) storageModalInstance = new bootstrap.Modal(storageConfigModalEl);
    storageModalInstance.show();
  });
}

if (storagePresetSelect) {
  storagePresetSelect.addEventListener('change', () => {
    storageEndpointInput.value = '';
    applyStoragePresetMeta(storagePresetSelect.value);
  });
}

if (storageSaveBtn) {
  storageSaveBtn.addEventListener('click', async () => {
    const payload = {
      preset: storagePresetSelect.value,
      endpoint: storageEndpointInput.value.trim(),
      region: storageRegionInput.value.trim(),
      bucket: storageBucketInput.value.trim(),
      accessKeyId: storageAkInput.value.trim(),
      secretAccessKey: storageSkInput.value.trim(),
      pathStyle: storagePathStyleCheck.checked,
    };
    if (!payload.endpoint || !payload.bucket || !payload.accessKeyId || !payload.secretAccessKey) {
      showStorageAlert('Endpoint、Bucket、Access Key ID、Secret Access Key 均为必填');
      return;
    }
    storageSaveBtn.disabled = true;
    storageSaveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>正在验证连接...';
    try {
      const res = await fetch('/api/storage-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存失败');
      showStorageAlert('连接验证通过，备份已启用', 'success');
      storageSkInput.value = '';
      await refreshStorageStatus();
      setTimeout(() => storageModalInstance && storageModalInstance.hide(), 800);
    } catch (e) {
      showStorageAlert(`验证失败：${e.message}`);
    } finally {
      storageSaveBtn.disabled = false;
      storageSaveBtn.innerHTML = '<i class="bi bi-plug me-1"></i>测试并保存';
    }
  });
}

if (storageDisableBtn) {
  storageDisableBtn.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/storage-config/disable', { method: 'POST' });
      if (!res.ok) throw new Error('停用失败');
      showStorageAlert('备份已停用', 'warning');
      await refreshStorageStatus();
    } catch (e) {
      showStorageAlert(e.message);
    }
  });
}

// ---------- 数据库优化（设置页） ----------

const dbOptimizeBtn = document.getElementById('dbOptimizeBtn');
const dbOptimizeResult = document.getElementById('dbOptimizeResult');

if (dbOptimizeBtn) {
  dbOptimizeBtn.addEventListener('click', async () => {
    if (!window.confirm('将清理数据库中遗留的图片/视频数据并压缩数据库文件。\n已转存到存储桶的内容不受影响；未备份成功的历史数据清理后将无法找回。\n\n确定继续？')) return;
    const originalHtml = dbOptimizeBtn.innerHTML;
    dbOptimizeBtn.disabled = true;
    dbOptimizeBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>优化中...';
    dbOptimizeResult.innerHTML = '';
    try {
      const res = await fetch('/api/history/optimize', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const sizeText = (bytes) => {
        const n = Number(bytes || 0);
        return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(0, Math.round(n / 1024))} KB`;
      };
      const cleaned = data.historyRows + data.imageRows + data.videoRows;
      let msg = cleaned > 0
        ? `已清理 ${cleaned} 条记录中的媒体数据（约 ${sizeText(data.freedBytes)}），数据库 ${sizeText(data.fileSizeBefore)} → ${sizeText(data.fileSizeAfter)}。`
        : `未发现库内残留的图片/视频数据。数据库 ${sizeText(data.fileSizeBefore)} → ${sizeText(data.fileSizeAfter)}。`;
      if (data.nonBackedUpHistory > 0) {
        msg += ` 其中 ${data.nonBackedUpHistory} 条历史未备份成功，数据已无法找回。`;
      }
      dbOptimizeResult.innerHTML = `<div class="alert alert-success py-2 mb-0">${escapeHtml(msg)}</div>`;
    } catch (e) {
      dbOptimizeResult.innerHTML = `<div class="alert alert-danger py-2 mb-0">${escapeHtml(`优化失败：${e.message}`)}</div>`;
    } finally {
      dbOptimizeBtn.disabled = false;
      dbOptimizeBtn.innerHTML = originalHtml;
    }
  });
}

// ---------- 历史页 ----------

const historyListEl = document.getElementById('historyList');
const historyEmptyEl = document.getElementById('historyEmpty');
const historyFilterGroup = document.getElementById('historyFilterGroup');
const historyFromInput = document.getElementById('historyFromInput');
const historyToInput = document.getElementById('historyToInput');
const historyDateClearBtn = document.getElementById('historyDateClearBtn');
const historyPageSizeSelect = document.getElementById('historyPageSizeSelect');
const historyPrevBtn = document.getElementById('historyPrevBtn');
const historyNextBtn = document.getElementById('historyNextBtn');
const historyPageInfo = document.getElementById('historyPageInfo');
const historyPagerEl = document.getElementById('historyPager');

const historyState = { page: 1, pageSize: 20, type: '', from: '', to: '' };
let historyTotal = 0;
let historyLoadSeq = 0;

function historyPageCount() {
  return Math.max(1, Math.ceil(historyTotal / historyState.pageSize));
}

async function loadHistoryRecords() {
  const seq = ++historyLoadSeq;
  const params = new URLSearchParams({
    limit: String(historyState.pageSize),
    offset: String((historyState.page - 1) * historyState.pageSize),
  });
  if (historyState.type) params.set('type', historyState.type);
  if (historyState.from) params.set('from', historyState.from);
  if (historyState.to) params.set('to', historyState.to);
  try {
    const res = await fetch(`/api/history?${params}`);
    const data = await res.json();
    if (seq !== historyLoadSeq) return; // 已发起更新的筛选，丢弃过期响应
    if (!res.ok) throw new Error(data.error || '加载失败');
    historyTotal = data.total || 0;
    if (historyState.page > historyPageCount()) {
      historyState.page = historyPageCount();
      return loadHistoryRecords();
    }
    renderHistoryRecords(data.records || []);
    historyPageInfo.textContent = `共 ${historyTotal.toLocaleString('zh-CN')} 条记录 · 第 ${historyState.page} / ${historyPageCount()} 页`;
    historyPrevBtn.disabled = historyState.page <= 1;
    historyNextBtn.disabled = historyState.page >= historyPageCount();
    historyPagerEl.classList.toggle('d-none', historyTotal === 0);
  } catch (e) {
    if (seq === historyLoadSeq) showAlert(`加载历史记录失败：${e.message}`);
  }
}

function formatHistoryTime(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatHistorySize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function renderHistoryBadge(record) {
  switch (record.backupStatus) {
    case 'success': {
      const size = formatHistorySize(record.sizeBytes);
      return `<span class="badge bg-success"><i class="bi bi-cloud-check"></i> 已备份${size ? ` ${size}` : ''}</span>`;
    }
    case 'pending':
      return '<span class="badge bg-warning"><i class="bi bi-hourglass-split"></i> 备份中</span>';
    case 'failed':
      return `<span class="badge bg-danger" title="${escapeHtml(record.backupError)}"><i class="bi bi-cloud-slash"></i> 备份失败</span>`;
    default:
      return '<span class="badge bg-secondary">未启用备份</span>';
  }
}

function renderHistoryRecords(records) {
  historyListEl.innerHTML = '';
  records.forEach((record) => {
    const isImage = record.type === 'image';
    const item = document.createElement('div');
    item.className = 'border rounded p-2 mb-2 d-flex align-items-center gap-2 flex-wrap';
    item.innerHTML = `
      <span class="badge ${isImage ? 'bg-primary' : 'bg-info'}">
        <i class="bi ${isImage ? 'bi-image' : 'bi-camera-video'}"></i> ${isImage ? '图片' : '视频'}
      </span>
      <span class="text-muted small">${escapeHtml(formatHistoryTime(record.createdAt))}</span>
      <span class="small">${escapeHtml([record.provider, record.model].filter(Boolean).join(' · ') || '未知模型')}</span>
      ${renderHistoryBadge(record)}
      <div class="ms-auto d-flex gap-2">
        ${record.sourceUrl && record.sourceUrl.startsWith('http') ? `<a class="btn btn-sm btn-outline-secondary" href="${escapeHtml(record.sourceUrl)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> 原始链接</a>` : ''}
        ${record.backupStatus === 'success' ? `<a class="btn btn-sm btn-outline-primary" href="/api/history/${encodeURIComponent(record.id)}/download"><i class="bi bi-download"></i> 下载${isImage ? '图片' : '视频'}</a>` : ''}
        <button class="btn btn-sm btn-outline-danger history-delete-btn" type="button" data-id="${escapeHtml(record.id)}" data-backedup="${record.backupStatus === 'success' ? '1' : ''}"><i class="bi bi-trash"></i> 删除</button>
      </div>`;
    historyListEl.appendChild(item);
  });
  historyEmptyEl.classList.toggle('d-none', historyListEl.children.length > 0);
}

if (historyFilterGroup) {
  historyFilterGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    historyFilterGroup.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    historyState.type = btn.dataset.filter;
    historyState.page = 1;
    loadHistoryRecords();
  });
}

// 日期筛选与分页控件
if (historyFromInput) {
  historyFromInput.addEventListener('change', () => {
    historyState.from = historyFromInput.value || '';
    historyState.page = 1;
    loadHistoryRecords();
  });
}
if (historyToInput) {
  historyToInput.addEventListener('change', () => {
    historyState.to = historyToInput.value || '';
    historyState.page = 1;
    loadHistoryRecords();
  });
}
if (historyDateClearBtn) {
  historyDateClearBtn.addEventListener('click', () => {
    historyFromInput.value = '';
    historyToInput.value = '';
    historyState.from = '';
    historyState.to = '';
    historyState.page = 1;
    loadHistoryRecords();
  });
}
if (historyPageSizeSelect) {
  historyPageSizeSelect.addEventListener('change', () => {
    historyState.pageSize = Number.parseInt(historyPageSizeSelect.value, 10) || 20;
    historyState.page = 1;
    loadHistoryRecords();
  });
}
if (historyPrevBtn) {
  historyPrevBtn.addEventListener('click', () => {
    if (historyState.page <= 1) return;
    historyState.page -= 1;
    loadHistoryRecords();
  });
}
if (historyNextBtn) {
  historyNextBtn.addEventListener('click', () => {
    if (historyState.page >= historyPageCount()) return;
    historyState.page += 1;
    loadHistoryRecords();
  });
}

// 删除历史记录：已备份的会同时删除存储桶文件
if (historyListEl) {
  historyListEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('.history-delete-btn');
    if (!btn || btn.disabled) return;
    const id = btn.dataset.id;
    const willAlsoDeleteFile = btn.dataset.backedup === '1';
    const confirmed = window.confirm(willAlsoDeleteFile
      ? '确定删除这条记录吗？存储桶中已备份的文件将一并删除，且不可恢复。'
      : '确定删除这条记录吗？');
    if (!confirmed) return;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
    try {
      const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '删除失败');
      loadHistoryRecords();
    } catch (err) {
      showAlert(`删除失败：${err.message}`);
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-trash"></i> 删除';
    }
  });
}

refreshStorageStatus();

/**
 * 转义 HTML 特殊字符，防止 XSS
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return String(str);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFriendlyErrorMessage(error, fallback = '生成失败', forceFailurePrefix = false) {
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
    collectCode(error.error?.code);
    collectMessage(error.message);
    collectMessage(error.error?.message);
  }
  const values = [...codes, ...messages];
  if (values.some(value => value.includes(FREE_TIER_QUOTA_ERROR_CODE))) {
    return FREE_TIER_QUOTA_ERROR_MESSAGE;
  }
  if (values.some(value => value.includes(FREE_TIER_QUOTA_ERROR_MESSAGE))) {
    return FREE_TIER_QUOTA_ERROR_MESSAGE;
  }
  const stripPrefix = value => String(value || '').replace(/^(?:生成失败[:：]\s*)+/, '').trim();
  const code = stripPrefix(codes.find(Boolean) || '');
  const message = stripPrefix(messages.find(value => stripPrefix(value) !== code) || fallback);
  if (!forceFailurePrefix && !code && !messages.some(value => /^生成失败[:：]/.test(value))) {
    return message || fallback;
  }
  if (code && message && message !== code) return `生成失败：${code} - ${message}`;
  if (code) return `生成失败：${code}`;
  return message && message !== '生成失败' ? `生成失败：${message}` : '生成失败';
}

function saveVideoTaskRecords() {
  videoTaskRecords = videoTaskRecords.slice(0, 20);
}

async function loadVideoTaskRecords() {
  if (!videoTaskRecordsEl) return;
  try {
    const res = await fetch('/api/video-task-records?limit=100');
    const data = await res.json();
    if (res.ok && Array.isArray(data.records)) {
      videoTaskRecords = data.records;
      renderVideoTaskRecords();
    }
  } catch (err) {
    renderVideoTaskRecords();
  }
}

function upsertVideoTaskRecord(record) {
  if (!record?.taskId) return;
  const existingIndex = videoTaskRecords.findIndex(item => item.taskId === record.taskId);
  const nextRecord = {
    ...(existingIndex >= 0 ? videoTaskRecords[existingIndex] : {}),
    ...record,
    updatedAt: Date.now(),
  };
  if (existingIndex >= 0) {
    videoTaskRecords.splice(existingIndex, 1);
  }
  videoTaskRecords.unshift(nextRecord);
  saveVideoTaskRecords();
  renderVideoTaskRecords();
}

function upsertImageTaskRecord(record) {
  if (!record?.id) return;
  const existingIndex = imageTaskRecords.findIndex(item => item.id === record.id);
  const nextRecord = {
    ...(existingIndex >= 0 ? imageTaskRecords[existingIndex] : {}),
    ...record,
    updatedAt: Date.now(),
  };
  if (existingIndex >= 0) {
    imageTaskRecords.splice(existingIndex, 1);
  }
  imageTaskRecords.unshift(nextRecord);
  renderImageTaskRecords('image2image');
}

function renderVideoTaskRecords() {
  if (!videoTaskRecordsEl || !videoTaskRecordsEmpty) return;
  videoTaskRecordsEmpty.classList.toggle('d-none', videoTaskRecords.length > 0);
  videoTaskRecordsEl.innerHTML = videoTaskRecords.map((record) => {
    const createdAt = record.createdAt ? new Date(record.createdAt).toLocaleString() : '';
    const statusText = getTaskStatusText(record.status);
    const params = `${record.mode === 'image2video' ? '图生视频' : '文生视频'} · ${record.duration || '-'}秒 · ${record.resolution || '-'}`;
    const usage = record.usage?.output_video_duration || record.usage?.duration || '';
    const usageText = usage ? ` · 输出${usage}秒` : '';
    const link = record.videoUrl
      ? `<a href="${escapeHtml(record.videoUrl)}" target="_blank" class="btn btn-sm btn-outline-primary ms-2">打开</a>`
      : '';
    return `
      <div class="list-group-item">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div class="text-break">
            <div class="fw-semibold">${escapeHtml(record.model || '')}</div>
            <div class="text-muted">${escapeHtml(params)} · ${escapeHtml(statusText)}${escapeHtml(usageText)}</div>
            <div class="text-muted">任务ID：${escapeHtml(record.taskId)}</div>
          </div>
          <div class="text-end flex-shrink-0">
            <div class="text-muted">${escapeHtml(createdAt)}</div>
            ${link}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

loadVideoTaskRecords();

async function loadImageTaskRecords(mode) {
  const targetList = mode === 'image2image' ? imageTaskRecordsEl : textImageTaskRecordsEl;
  if (!targetList) return;
  try {
    const res = await fetch(`/api/image-task-records?mode=${encodeURIComponent(mode)}&limit=100`);
    const data = await res.json();
    if (res.ok && Array.isArray(data.records)) {
      if (mode === 'image2image') {
        imageTaskRecords = data.records;
      } else {
        textImageTaskRecords = data.records;
      }
      renderImageTaskRecords(mode);
    }
  } catch (err) {
    renderImageTaskRecords(mode);
  }
}

function renderImageTaskRecords(mode) {
  const records = mode === 'image2image' ? imageTaskRecords : textImageTaskRecords;
  const listEl = mode === 'image2image' ? imageTaskRecordsEl : textImageTaskRecordsEl;
  const emptyEl = mode === 'image2image' ? imageTaskRecordsEmpty : textImageTaskRecordsEmpty;
  if (!listEl || !emptyEl) return;
  emptyEl.classList.toggle('d-none', records.length > 0);
  listEl.innerHTML = records.map((record) => {
    const createdAt = record.createdAt ? new Date(record.createdAt).toLocaleString() : '';
    const statusText = getTaskStatusText(record.status);
    const count = Array.isArray(record.imageUrls) ? record.imageUrls.length : 0;
    const preview = count > 0
      ? `<a href="${escapeHtml(record.imageUrls[0])}" target="_blank" class="btn btn-sm btn-outline-primary ms-2">打开</a>`
      : '';
    return `
      <div class="list-group-item">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div class="text-break">
            <div class="fw-semibold">${escapeHtml(record.model || '')}</div>
            <div class="text-muted">${escapeHtml(record.provider || '')} · ${escapeHtml(statusText)} · ${count || '-'}张</div>
            ${record.taskId ? `<div class="text-muted">任务ID：${escapeHtml(record.taskId)}</div>` : ''}
          </div>
          <div class="text-end flex-shrink-0">
            <div class="text-muted">${escapeHtml(createdAt)}</div>
            ${preview}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

loadImageTaskRecords('text2image');
loadImageTaskRecords('image2image');

/**
 * 显示提示信息
 * @param {string} message - 提示内容
 * @param {string} type - 提示类型 (danger/success)
 */
function showAlert(message, type = 'danger') {
  const safeType = escapeHtml(type);
  const safeMessage = escapeHtml(type === 'danger' ? getFriendlyErrorMessage(message, '操作失败') : message);
  alertContainer.innerHTML = `
    <div class="alert alert-${safeType} alert-dismissible fade show" role="alert">
      ${safeMessage}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>
  `;
}

/**
 * 设置加载状态
 * @param {boolean} isLoading - 是否加载中
 * @param {string} message - 可选的加载提示消息
 */
function setLoading(isLoading, message = '正在生成图片，请稍候...') {
  const imageContainer = document.getElementById('imageContainer');
  
  generateBtn.disabled = isLoading;
  generateBtnI2I.disabled = isLoading;
  if (generateBtnVideo) generateBtnVideo.disabled = isLoading;
  placeholder.classList.toggle('d-none', isLoading);
  loading.classList.toggle('d-none', !isLoading);
  resultImages.classList.toggle('d-none', isLoading);
  
  // 加载时隐藏灰色背景框
  if (isLoading) {
    imageContainer.classList.add('has-images');
  }

  // 更新加载提示文本
  const loadingText = loading.querySelector('p');
  if (loadingText) {
    loadingText.textContent = message;
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function formatElapsed(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  return minutes > 0 ? `${minutes}分${restSeconds}秒` : `${restSeconds}秒`;
}

function getTaskStatusText(status) {
  const labels = {
    PENDING: '排队中',
    RUNNING: '生成中',
    SUCCEEDED: '已完成',
    FAILED: '失败',
    CANCELED: '已取消',
    UNKNOWN: '状态未知',
  };
  return labels[status] || status || '查询中';
}

async function pollActiveTaskOnce() {
  if (!activeTaskContext) return;
  const { endpoint, payload, resultType, onTaskUpdate } = activeTaskContext;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return;
    const status = data.taskStatus || 'PENDING';
    if (onTaskUpdate) onTaskUpdate(data, status);
    if (status === 'SUCCEEDED') {
      activeTaskContext = null;
      if (resultType === 'video') {
        if (data.videoUrl) displayVideos([data.videoUrl]);
      } else {
        if (Array.isArray(data.imageUrls) && data.imageUrls.length > 0) {
          displayImages(data.imageUrls);
        }
      }
      setLoading(false);
    }
  } catch {
    // 静默处理，主轮询循环负责错误处理
  }
}

async function pollGenerationTask({ endpoint, payload, resultType, title, maxAttempts = GENERATION_PROGRESS_MAX_POLL_ATTEMPTS, onTaskUpdate }) {
  const startedAt = Date.now();
  let attempt = 0;
  activeTaskContext = { endpoint, payload, resultType, title, onTaskUpdate };
  let consecutiveErrors = 0;
  try {
    while (!maxAttempts || attempt < maxAttempts) {
      await sleep(GENERATION_PROGRESS_POLL_INTERVAL_MS);
      let res; let data;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        data = await res.json();
      } catch (netErr) {
        consecutiveErrors += 1;
        const elapsed = formatElapsed(Date.now() - startedAt);
        if (consecutiveErrors >= MAX_CONSECUTIVE_NETWORK_ERRORS) {
          throw new Error(`网络请求连续 ${consecutiveErrors} 次失败（已等待 ${elapsed}）：${netErr.message || '连接中断'}。请检查网络后重试。`);
        }
        setLoading(true, `${title}：网络异常（${netErr.message || '连接中断'}），第${consecutiveErrors}次重试...`);
        await sleep(NETWORK_ERROR_RETRY_DELAY_MS);
        continue;
      }
      consecutiveErrors = 0;

      if (!res.ok) {
        throw new Error(getFriendlyErrorMessage(data.error || data, '查询任务失败', true));
      }

      const status = data.taskStatus || 'PENDING';
      const progressText = typeof data.progress === 'number' && data.progress >= 0 ? ` (${data.progress}%)` : '';
      setLoading(true, `${title}：${getTaskStatusText(status)}${progressText}，已等待 ${formatElapsed(Date.now() - startedAt)}，任务ID ${data.taskId || payload.taskId}`);
      if (onTaskUpdate) onTaskUpdate(data, status);

      if (status === 'SUCCEEDED') {
        if (!activeTaskContext) return;
        if (resultType === 'video') {
          if (!data.videoUrl) throw new Error('任务完成但未返回视频 URL');
          displayVideos([data.videoUrl]);
        } else {
          if (!Array.isArray(data.imageUrls) || data.imageUrls.length === 0) {
            throw new Error('任务完成但未返回图片 URL');
          }
          displayImages(data.imageUrls);
        }
        return;
      }
      if (status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN') {
        throw new Error(getFriendlyErrorMessage(data.message || data, `任务状态异常：${status}`, true));
      }
      attempt += 1;
    }
    throw new Error('任务查询超时');
  } finally {
    activeTaskContext = null;
  }
}

async function handleGenerationResult(data, { apiKey, model, resultType, title, mode, onTaskUpdate }) {
  currentGenContext.model = data.model || model || currentGenContext.model;
  if (data.taskId) {
    const endpoint = data.provider === 'volcengine' ? '/api/volcengine-task-status'
      : data.provider === 'agnes' ? '/api/agnes-task-status'
      : data.provider === 'ai778' ? '/api/ai778-task-status'
      : data.provider === 'teleai' ? '/api/teleai-task-status'
      : '/api/dashscope-task-status';
    setLoading(true, `${title}：${getTaskStatusText(data.taskStatus)}，任务ID ${data.taskId}`);
    await pollGenerationTask({
      endpoint,
      payload: {
        apiKey,
        taskId: data.taskId,
        videoId: data.videoId,
        model: data.model || model,
        resultType,
        mode,
        queryAction: data.queryAction,
        appId: loadCredential('teleaiAppId'),
      },
      resultType,
      title,
      maxAttempts: resultType === 'video' ? VIDEO_PROGRESS_MAX_POLL_ATTEMPTS : GENERATION_PROGRESS_MAX_POLL_ATTEMPTS,
      onTaskUpdate,
    });
    return;
  }
  if (resultType === 'video') {
    displayVideos([data.videoUrl]);
  } else {
    displayImages(data.imageUrls);
  }
}

function validateVolcengineSizeAndRatio({ model, size, width, height }) {
  const isJimengT2IV3 = model === 'jimeng-3.0' || model === 'jimeng-3.1';
  const isJimengI2IV30 = model === 'jimeng-3.0-i2i';

  const minArea = isJimengT2IV3 ? 512 * 512 : (isJimengI2IV30 ? 512 * 512 : 1024 * 1024);
  const maxArea = isJimengT2IV3 ? 2048 * 2048 : 4096 * 4096;
  const minRatio = isJimengT2IV3 ? (1 / 3) : (1 / 16);
  const maxRatio = isJimengT2IV3 ? 3 : 16;
  const minEdge = isJimengI2IV30 ? 512 : 1;
  const maxEdge = isJimengI2IV30 ? 2016 : Number.MAX_SAFE_INTEGER;

  if (size !== undefined) {
    if (!Number.isInteger(size) || size < minArea || size > maxArea) {
      if (isJimengT2IV3) {
        return `${model} 参数错误：size 需在 262144 到 4194304 之间。`;
      }
      return 'Volcengine 参数错误：size 需在 1048576 到 16777216 之间。';
    }
  }

  const hasWidth = width !== undefined;
  const hasHeight = height !== undefined;
  if (hasWidth !== hasHeight) {
    return 'Volcengine 参数错误：width 和 height 必须同时填写。';
  }

  if (hasWidth && hasHeight) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      return 'Volcengine 参数错误：width/height 必须为正整数。';
    }
    if ((width < minEdge || width > maxEdge) || (height < minEdge || height > maxEdge)) {
      if (isJimengI2IV30) {
        return 'jimeng-3.0-i2i 参数错误：width/height 需在 512 到 2016 之间。';
      }
      return 'Volcengine 参数错误：width/height 超出允许范围。';
    }
    const area = width * height;
    if (area < minArea || area > maxArea) {
      if (isJimengT2IV3) {
        return `${model} 参数错误：width*height 需在 262144 到 4194304 之间。`;
      }
      return 'Volcengine 参数错误：width*height 需在 1048576 到 16777216 之间。';
    }
    const ratio = width / height;
    if (ratio < minRatio || ratio > maxRatio) {
      if (isJimengT2IV3) {
        return `${model} 参数错误：宽高比需在 1/3 到 3 之间。`;
      }
      return 'Volcengine 参数错误：宽高比需在 1/16 到 16 之间。';
    }
  }

  return null;
}

function validateVolcengineImageUrls(urls, model) {
  if (!Array.isArray(urls)) return null;
  if (model === 'jimeng-3.0-i2i' && urls.length !== 1) {
    return 'Volcengine 参数错误：jimeng-3.0-i2i 必须且仅支持 1 张参考图 URL。';
  }
  if (model === 'jimeng-upscale' && urls.length !== 1) {
    return 'Volcengine 参数错误：jimeng-upscale 必须且仅支持 1 张参考图 URL。';
  }
  if (model === 'jimeng-material-product' && urls.length !== 1) {
    return 'Volcengine 参数错误：jimeng-material-product 必须且仅支持 1 张参考图 URL。';
  }
  if (model === 'jimeng-material-pod' && urls.length !== 1) {
    return 'Volcengine 参数错误：jimeng-material-pod 必须且仅支持 1 张参考图 URL。';
  }
  if (model === 'jimeng-inpainting' && urls.length !== 2) {
    return 'Volcengine 参数错误：jimeng-inpainting 需要 2 张参考图 URL（原图+mask图）。';
  }
  const maxCount = (model === 'jimeng-4.0' || model === 'jimeng-3.0-i2i') ? 10 : 14;
  if (urls.length > maxCount) {
    return `Volcengine 参数错误：${model} 最多支持 ${maxCount} 张参考图 URL。`;
  }
  return null;
}

/**
 * 展示生成的图片 (支持多张网格布局)
 * @param {string[]} imageUrls - 图片 URL 数组
 */
function displayImages(imageUrls) {
  // 上报历史（后端按配置决定是否转存到存储桶）
  (imageUrls || []).forEach((url) => reportHistory('image', url));
  // 隐藏 placeholder 和加载状态，显示图片容器
  const imageContainer = document.getElementById('imageContainer');
  imageContainer.classList.add('has-images');
  placeholder.classList.add('d-none');
  loading.classList.add('d-none');

  resultImages.innerHTML = '';
  const count = imageUrls.length;
  const gridClass = count <= 4 ? `grid-${count}` : 'grid-4';
  resultImages.className = `result-images-grid ${gridClass}`;

  // 初始化预览模态框
  const previewModal = new bootstrap.Modal(document.getElementById('imagePreviewModal'));
  const modalImage = document.getElementById('modalPreviewImage');
  const modalDownloadLink = document.getElementById('modalDownloadLink');

  imageUrls.forEach((url, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'image-wrapper';

    const img = document.createElement('img');
    img.alt = `生成的图片 ${index + 1}`;
    img.loading = 'lazy';

    // 图片加载错误处理
    img.onerror = () => {
      wrapper.innerHTML = `
        <div class="d-flex flex-column align-items-center justify-content-center bg-light rounded" style="min-height: 200px;">
          <i class="bi bi-image text-muted fs-1"></i>
          <small class="text-muted mt-2">图片加载失败</small>
          <a href="${url}" target="_blank" class="btn btn-sm btn-outline-primary mt-2">
            <i class="bi bi-box-arrow-up-right"></i> 在新窗口打开
          </a>
        </div>
      `;
    };

    // 图片加载成功后添加点击预览
    img.onload = () => {
      img.addEventListener('click', () => {
        modalImage.src = url;
        setupDownloadLink(url, `generated-image-${index + 1}.png`);
        previewModal.show();
      });
    };

    img.src = url;
    wrapper.appendChild(img);
    resultImages.appendChild(wrapper);
  });

  resultImages.classList.remove('d-none');
  downloadBtn.classList.remove('d-none');
  setupDownloadLink(imageUrls[0], 'generated-image-1.png');
}

function setupDownloadLink(url, filename) {
  downloadLink.href = '#';
  downloadLink.onclick = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(url, '_blank');
    }
  };
}

function displayVideos(videoUrls) {
  // 上报历史（后端按配置决定是否转存到存储桶）
  (videoUrls || []).forEach((url) => reportHistory('video', url));
  const imageContainer = document.getElementById('imageContainer');
  imageContainer.classList.add('has-images');
  placeholder.classList.add('d-none');
  loading.classList.add('d-none');
  resultImages.innerHTML = '';
  resultImages.className = 'w-100';

  videoUrls.forEach((url) => {
    const video = document.createElement('video');
    video.className = 'w-100 rounded bg-dark';
    video.controls = true;
    video.src = url;
    resultImages.appendChild(video);
  });

  resultImages.classList.remove('d-none');
  downloadBtn.classList.remove('d-none');
  setupDownloadLink(videoUrls[0], 'generated-video.mp4');
}

// 生成按钮点击事件
generateBtn.addEventListener('click', async () => {
  const provider = providerSelect.value;
  const apiKey = getStoredApiKey(provider);
  let model = applyModelSnapshot(modelSelect.value, provider, modelSnapshotT2I);
  if (provider === 'openai' && model === OPENAI_CUSTOM_MODEL) {
    model = getOpenaiCustomModel(openaiCustomModelT2I);
    if (!model) {
      showAlert('请输入自定义模型 ID');
      return;
    }
  }
  currentGenContext = { provider, model };
  const prompt = promptInput.value.trim();
  const n = parseInt(imageCount.value, 10);
  const genericSize = imageSize.value === 'auto' ? undefined : imageSize.value;
  const volcengineSizeVal = volcengineSize && volcengineSize.value !== 'auto' ? parseInt(volcengineSize.value, 10) : undefined;
  const volcengineWidthVal = volcengineWidth && volcengineWidth.value ? parseInt(volcengineWidth.value, 10) : undefined;
  const volcengineHeightVal = volcengineHeight && volcengineHeight.value ? parseInt(volcengineHeight.value, 10) : undefined;
  const size = provider === 'volcengine' ? volcengineSizeVal : genericSize;
  const seed = seedInput.value ? parseInt(seedInput.value, 10) : undefined;
  const negativePromptVal = negativePrompt.value.trim() || undefined;
  const promptExtendVal = promptExtend.checked;
  const watermarkVal = provider === 'volcengine'
    ? (volcengineWatermarkToggle ? volcengineWatermarkToggle.checked : false)
    : watermarkToggle.checked;

  if (!prompt) {
    showAlert('请输入图片描述');
    return;
  }

  if (provider === 'volcengine' && !!loadCredential('volcengineAk') !== !!loadCredential('volcengineSk')) {
    showAlert('Volcengine AK/SK 需同时填写，或同时留空使用服务端环境变量（请在"设置"页修改）。');
    return;
  }

  if (provider === 'volcengine') {
    const volcParamErr = validateVolcengineSizeAndRatio({
      model,
      size,
      width: volcengineWidthVal,
      height: volcengineHeightVal,
    });
    if (volcParamErr) {
      showAlert(volcParamErr);
      return;
    }
  }

  if (!(await ensureForegroundRecoveredBeforeGenerate())) return;

  localStorage.setItem(getModelStorageKey('text2image', provider), model);
  if (genericSize) localStorage.setItem('imageSize', imageSize.value);

  alertContainer.innerHTML = '';
  setLoading(true);
  downloadBtn.classList.add('d-none');

  // 生成阶段等待提示：同步模型（响应不带 taskId）也能看到“已等待 X”；
  // 一旦进入任务轮询（activeTaskContext 已设置），文案由轮询接管。
  const t2iElapsedStartedAt = Date.now();
  let t2iElapsedTimer = null;
  const t2iStopTimer = () => {
    if (t2iElapsedTimer) {
      clearInterval(t2iElapsedTimer);
      t2iElapsedTimer = null;
    }
  };
  t2iElapsedTimer = setInterval(() => {
    if (activeTaskContext) return;
    setLoading(true, `正在生成图片（已等待 ${formatElapsed(Date.now() - t2iElapsedStartedAt)}）...`);
  }, 1000);

  try {
    const res = await fetch('/api/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        apiKey,
        model,
        prompt,
        progressMode: true,
        parameters: {
          n,
          size,
          ratio: provider === 'teleai'
            ? (imageRatio ? imageRatio.value : undefined)
            : (provider === 'agnes' && AGNES_PRESET_MODELS.includes(model) ? (imageRatio ? imageRatio.value : undefined) : undefined),
          appId: provider === 'teleai' ? loadCredential('teleaiAppId') : undefined,
          width: provider === 'volcengine' ? volcengineWidthVal : undefined,
          height: provider === 'volcengine' ? volcengineHeightVal : undefined,
          seed,
          negative_prompt: negativePromptVal,
          prompt_extend: promptExtendVal,
          watermark: watermarkVal,
          ai778Params: provider === 'ai778' ? collectAI778Params(document.getElementById('ai778ParamsImage')) : undefined,
        },
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
    }

    await handleGenerationResult(data, {
      apiKey,
      model,
      resultType: 'image',
      title: '图片生成',
      mode: 'text2image',
      onTaskUpdate: () => loadImageTaskRecords('text2image'),
    });
    await loadImageTaskRecords('text2image');
    t2iStopTimer();
    setLoading(false);
  } catch (err) {
    t2iStopTimer();
    setLoading(false);
    showAlert(`生成失败: ${err.message}`);
  }
});

if (generateBtnVideo) {
  generateBtnVideo.addEventListener('click', async () => {
    const provider = videoProvider ? videoProvider.value : 'dashscope';
    const mode = videoMode.value;
    const apiKey = getStoredApiKey(provider);
    const model = applyModelSnapshot(videoModelSelect.value, provider, modelSnapshotVideo);
    currentGenContext = { provider, model };
    const prompt = videoPromptInput.value.trim();
    const firstFrame = videoFirstFrame.files[0];
    const lastFrame = videoLastFrame.files[0];
    const motionImageFile = motionImage.files[0];
    const motionVideoFile = motionVideo.files[0];
    const seed = seedInput.value ? parseInt(seedInput.value, 10) : undefined;

    // 视频编辑模式
    if (mode === 'videoedit') {
      const videoFile = videoeditVideo ? videoeditVideo.files[0] : null;
      const refImageFile = videoeditRefImage ? videoeditRefImage.files[0] : null;
      if (!videoFile) { showAlert('请上传待编辑的视频'); return; }
      if (!prompt) { showAlert('请输入视频编辑指令'); return; }
      if (!(await ensureForegroundRecoveredBeforeGenerate())) return;
      localStorage.setItem(getModelStorageKey('video', provider), model);
      alertContainer.innerHTML = '';
      setLoading(true, '正在提交视频编辑任务...');
      downloadBtn.classList.add('d-none');
      const fd = new FormData();
      fd.append('apiKey', apiKey);
      fd.append('mode', 'videoedit');
      fd.append('model', model);
      fd.append('prompt', prompt);
      fd.append('progressMode', 'true');
      fd.append('videoFile', videoFile);
      if (refImageFile) fd.append('refImage', refImageFile);
      fd.append('parameters', JSON.stringify({
        resolution: videoResolution ? videoResolution.value : '720P',
        prompt_extend: promptExtend.checked,
        watermark: watermarkToggle.checked,
        seed,
      }));
      let activeVideoTaskId = '';
      try {
        const res = await fetch('/api/generate-video', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
        if (data.taskId) {
          activeVideoTaskId = data.taskId;
          upsertVideoTaskRecord({ taskId: data.taskId, provider: 'dashscope', model, mode: 'videoedit', status: data.taskStatus || 'PENDING', createdAt: Date.now() });
        }
        await handleGenerationResult(data, {
          apiKey, model, resultType: 'video', title: '视频编辑',
          onTaskUpdate: (taskData, status) => { upsertVideoTaskRecord({ taskId: taskData.taskId || activeVideoTaskId, status, videoUrl: taskData.videoUrl, usage: taskData.usage }); },
        });
        setLoading(false);
      } catch (err) {
        if (activeVideoTaskId) {
          const existingRecord = videoTaskRecords.find(item => item.taskId === activeVideoTaskId);
          if (!['FAILED', 'CANCELED', 'UNKNOWN'].includes(existingRecord?.status)) {
            upsertVideoTaskRecord({ taskId: activeVideoTaskId, status: 'FAILED', error: err.message });
          }
        }
        setLoading(false);
        showAlert(`生成失败: ${err.message}`);
      }
      return;
    }

    // 视频翻译模式
    if (mode === 'translate') {
      const videoUrl = videoTranslateUrl ? videoTranslateUrl.value.trim() : '';
      const srcLang = srcLanguage ? srcLanguage.value : '';
      const targetLang = targetLanguage ? targetLanguage.value : '';
      if (!videoUrl) { showAlert('请输入待翻译视频 URL'); return; }
      if (!srcLang) { showAlert('请选择原始语种'); return; }
      if (!targetLang) { showAlert('请选择目标语种'); return; }
      if (!(await ensureForegroundRecoveredBeforeGenerate())) return;
      localStorage.setItem(getModelStorageKey('video', provider), model);
      alertContainer.innerHTML = '';
      setLoading(true, '正在提交视频翻译任务...');
      downloadBtn.classList.add('d-none');
      let activeVideoTaskId = '';
      try {
        const res = await fetch('/api/volcengine-video-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey, videoUrl, srcLanguage: srcLang, targetLanguage: targetLang }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
        if (data.taskId) {
          activeVideoTaskId = data.taskId;
          upsertVideoTaskRecord({ taskId: data.taskId, provider, model, mode: 'translate', status: data.taskStatus || 'PENDING', createdAt: Date.now() });
        }
        await handleGenerationResult(data, {
          apiKey, model, resultType: 'video', title: '视频翻译',
          onTaskUpdate: (taskData, status) => {
            upsertVideoTaskRecord({ taskId: taskData.taskId || activeVideoTaskId, status, videoUrl: taskData.videoUrl, usage: taskData.usage });
          },
        });
        setLoading(false);
      } catch (err) {
        if (activeVideoTaskId) {
          const existingRecord = videoTaskRecords.find(item => item.taskId === activeVideoTaskId);
          if (!['FAILED', 'CANCELED', 'UNKNOWN'].includes(existingRecord?.status)) {
            upsertVideoTaskRecord({ taskId: activeVideoTaskId, status: 'FAILED', error: err.message });
          }
        }
        setLoading(false);
        showAlert(`生成失败: ${err.message}`);
      }
      return;
    }

    // 动作模仿模式
    if (mode === 'motion') {
      if (!motionImageFile) { showAlert('请上传人物图片'); return; }
      if (!motionVideoFile) { showAlert('请上传模板视频'); return; }
      if (!(await ensureForegroundRecoveredBeforeGenerate())) return;
      localStorage.setItem(getModelStorageKey('video', provider), model);
      alertContainer.innerHTML = '';
      setLoading(true, '正在生成动作模仿视频，请耐心等待...');
      downloadBtn.classList.add('d-none');

      const formData = new FormData();
      formData.append('apiKey', apiKey);
      formData.append('model', model);
      formData.append('motionImage', motionImageFile);
      formData.append('motionVideo', motionVideoFile);

      let activeVideoTaskId = '';
      try {
        const res = await fetch('/api/jimeng-motion', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
        if (data.taskId) {
          activeVideoTaskId = data.taskId;
          upsertVideoTaskRecord({ taskId: data.taskId, provider, model, mode: 'motion', status: data.taskStatus || 'PENDING', createdAt: Date.now() });
        }
        await handleGenerationResult(data, {
          apiKey, model, resultType: 'video', title: '动作模仿',
          onTaskUpdate: (taskData, status) => {
            upsertVideoTaskRecord({ taskId: taskData.taskId || activeVideoTaskId, status, videoUrl: taskData.videoUrl, usage: taskData.usage });
          },
        });
        setLoading(false);
      } catch (err) {
        if (activeVideoTaskId) {
          const existingRecord = videoTaskRecords.find(item => item.taskId === activeVideoTaskId);
          if (!['FAILED', 'CANCELED', 'UNKNOWN'].includes(existingRecord?.status)) {
            upsertVideoTaskRecord({ taskId: activeVideoTaskId, status: 'FAILED', error: err.message });
          }
        }
        setLoading(false);
        showAlert(`生成失败: ${err.message}`);
      }
      return;
    }

    // 文生视频/图生视频/参考生视频模式
    const r2vFileList = r2vFiles ? Array.from(r2vFiles.files) : [];
    if (!prompt) {
      showAlert('请输入视频描述');
      return;
    }
    if (mode === 'r2v' && r2vFileList.length === 0) {
      showAlert('参考生视频需要上传至少1个参考图片或视频');
      return;
    }
    if (mode === 'image2video' && !firstFrame && (provider === 'dashscope' || provider === 'ai778')) {
      showAlert('图生视频需要上传首帧图片');
      return;
    }

    if (!(await ensureForegroundRecoveredBeforeGenerate())) return;

    localStorage.setItem(getModelStorageKey('video', provider), model);
    alertContainer.innerHTML = '';
    setLoading(true, '正在生成视频，请耐心等待...');
    downloadBtn.classList.add('d-none');

    const isRecameraModel = model === 'jimeng-v3.0-recamera';
    const isAgnes25Video = provider === 'agnes' && (model === 'agnes-video-2.5' || model === 'agnes-video-2.5-flash');
    const videoParams = {
      duration: parseInt(videoDuration.value, 10),
      resolution: videoResolution.value,
      ratio: (mode === 'text2video' || isAgnes25Video) ? videoRatio.value : undefined,
      seed,
      negative_prompt: negativePrompt.value.trim() || undefined,
      prompt_extend: promptExtend.checked,
      watermark: watermarkToggle.checked,
      frames: provider === 'volcengine' ? (parseInt(videoDuration.value, 10) === 10 ? 241 : 121) : undefined,
      aspect_ratio: provider === 'volcengine' && mode === 'text2video' ? videoRatio.value : undefined,
      template_id: isRecameraModel && recameraTemplate ? recameraTemplate.value : undefined,
      camera_strength: isRecameraModel && recameraStrength ? recameraStrength.value : undefined,
      ai778Params: provider === 'ai778' ? collectAI778Params(document.getElementById('ai778ParamsVideo')) : undefined,
      appId: provider === 'teleai' ? loadCredential('teleaiAppId') : undefined,
    };
    const formData = new FormData();
    formData.append('apiKey', apiKey);
    formData.append('mode', mode);
    formData.append('model', model);
    formData.append('prompt', prompt);
    formData.append('progressMode', 'true');
    if (mode === 'r2v' && r2vFileList.length > 0) {
      r2vFileList.forEach((file) => formData.append('r2vFiles', file));
    } else {
      if (firstFrame) formData.append('firstFrame', firstFrame);
      if (lastFrame) formData.append('lastFrame', lastFrame);
    }
    formData.append('parameters', JSON.stringify(videoParams));

    const apiEndpoint = provider === 'volcengine' ? '/api/jimeng-video'
      : provider === 'agnes' ? '/api/agnes-video'
      : provider === 'ai778' ? '/api/ai778-video'
      : provider === 'teleai' ? '/api/teleai-video'
      : '/api/generate-video';
    let activeVideoTaskId = '';
    try {
      const res = await fetch(apiEndpoint, { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      }
      if (data.taskId) {
        activeVideoTaskId = data.taskId;
        upsertVideoTaskRecord({
          taskId: data.taskId,
          provider,
          model,
          mode,
          duration: videoParams.duration,
          resolution: videoParams.resolution,
          ratio: videoParams.ratio,
          status: data.taskStatus || 'PENDING',
          createdAt: Date.now(),
        });
      }
      await handleGenerationResult(data, {
        apiKey,
        model,
        resultType: 'video',
        title: '视频生成',
        onTaskUpdate: (taskData, status) => {
          upsertVideoTaskRecord({
            taskId: taskData.taskId || activeVideoTaskId,
            status,
            videoUrl: taskData.videoUrl,
            usage: taskData.usage,
          });
        },
      });
      setLoading(false);
    } catch (err) {
      if (activeVideoTaskId) {
        const existingRecord = videoTaskRecords.find(item => item.taskId === activeVideoTaskId);
        if (!['FAILED', 'CANCELED', 'UNKNOWN'].includes(existingRecord?.status)) {
          upsertVideoTaskRecord({ taskId: activeVideoTaskId, status: 'FAILED', error: err.message });
        }
      }
      setLoading(false);
      showAlert(`生成失败: ${err.message}`);
    }
  });
}

// 快捷键 Ctrl+Enter 触发生成
promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.ctrlKey) {
    generateBtn.click();
  }
});
if (videoPromptInput) {
  videoPromptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      generateBtnVideo.click();
    }
  });
}

// ========== 图生图相关功能 ==========

// 模式切换统一由下方 modeTabs 的 shown.bs.tab 处理：
// 手动点击与刷新后程序化恢复标签页都会同步 currentMode 与按钮/面板状态

// 参考图强度滑块
if (imageStrength) {
  imageStrength.addEventListener('input', () => {
    strengthValue.textContent = imageStrength.value;
  });
}
if (upscaleScale) {
  upscaleScale.addEventListener('input', () => {
    if (upscaleScaleValue) upscaleScaleValue.textContent = upscaleScale.value;
  });
}
if (seededitScale) {
  seededitScale.addEventListener('input', () => {
    if (seededitScaleValue) seededitScaleValue.textContent = seededitScale.value;
  });
}

// 图片上传功能
uploadArea.addEventListener('click', () => {
  imageUpload.click();
});

imageUpload.addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length > 0) {
    handleImageFiles(files);
  }
});

// 拖拽上传
uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files || []).filter((file) => file.type.startsWith('image/'));
  if (!files.length) return;
  if (imageUpload.multiple && files.length > 1) {
    handleImageFiles(files);
  } else {
    handleImageFile(files[0]);
  }
});

/**
 * 压缩图片文件
 * @param {File} file - 原始图片文件
 * @param {number} maxWidth - 最大宽度 (默认 1536)
 * @param {number} quality - JPEG 质量 (默认 0.8)
 * @returns {Promise<File>} - 压缩后的图片文件
 */
function compressImage(file, maxWidth = 1536, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxWidth && file.size < 2 * 1024 * 1024) {
        resolve(file);
        return;
      }

      let newWidth = img.width;
      let newHeight = img.height;
      if (img.width > maxWidth) {
        newWidth = maxWidth;
        newHeight = (img.height / img.width) * maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = newWidth;
      canvas.height = newHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, newWidth, newHeight);

      // PNG 保留透明通道，JPEG 压缩体积更小
      const isPng = file.type === 'image/png';
      const outputType = isPng ? 'image/png' : 'image/jpeg';

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('图片压缩失败'));
            return;
          }
          const ext = isPng ? '.png' : '.jpg';
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const compressedFile = new File([blob], `${baseName}${ext}`, {
            type: outputType,
            lastModified: Date.now(),
          });
          resolve(compressedFile);
        },
        outputType,
        quality
      );
    };
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * 处理图片文件
 * @param {File} file - 图片文件
 */
async function handleImageFile(file) {
  // 检查文件大小 (10MB)
  if (file.size > 10 * 1024 * 1024) {
    showAlert('图片文件大小不能超过10MB');
    return;
  }

  try {
    // 对于大于 1MB 的图片,先压缩再上传 (降低阈值，避免大图导致超时)
    if (file.size > 1 * 1024 * 1024) {
      console.log(`图片较大 (${(file.size / 1024 / 1024).toFixed(2)}MB),正在压缩...`);
      uploadedImageFile = await compressImage(file, 1536, 0.8);
      console.log(`压缩后大小: ${(uploadedImageFile.size / 1024 / 1024).toFixed(2)}MB`);
    } else {
      uploadedImageFile = file;
    }

    // 预览图片 (使用原始文件)
    const reader = new FileReader();
    reader.onload = (e) => {
      previewImage.src = e.target.result;
      imagePreview.classList.remove('d-none');
      uploadArea.classList.add('d-none');
    };
    reader.readAsDataURL(file);
  } catch (err) {
    showAlert(`图片处理失败: ${err.message}`);
  }
}

/**
 * 处理上传文件列表：单文件沿用单图流程；多文件（OpenAI / AI778 图生图开放多选）全部作为多参考图
 * @param {File[]} files - 图片文件列表
 */
async function handleImageFiles(files) {
  if (files.length === 1) {
    uploadedImageRefs = [];
    updateRefsBadge();
    return handleImageFile(files[0]);
  }
  const accepted = [];
  let skipped = 0;
  for (const file of files.slice(0, 16)) {
    if (file.size > 10 * 1024 * 1024) {
      skipped += 1;
      continue;
    }
    try {
      accepted.push(file.size > 1024 * 1024 ? await compressImage(file, 1536, 0.8) : file);
    } catch (err) {
      skipped += 1;
    }
  }
  if (!accepted.length) {
    showAlert('参考图处理失败，请重试');
    return;
  }
  if (files.length > 16) showAlert('最多支持 16 张参考图，已保留前 16 张');
  else if (skipped > 0) showAlert(`有 ${skipped} 张图片超过 10MB 或处理失败，已跳过`);
  uploadedImageRefs = accepted;
  uploadedImageFile = null;
  const reader = new FileReader();
  reader.onload = (e) => {
    previewImage.src = e.target.result;
    imagePreview.classList.remove('d-none');
    uploadArea.classList.add('d-none');
    updateRefsBadge();
  };
  reader.readAsDataURL(accepted[0]);
}

function updateRefsBadge() {
  if (!refsCountBadge) return;
  const count = uploadedImageRefs.length;
  refsCountBadge.classList.toggle('d-none', count < 2);
  refsCountBadge.textContent = `共 ${count} 张参考图`;
}

async function handleMaskImageFile(file) {
  if (file.size > 10 * 1024 * 1024) {
    showAlert('Mask 图片文件大小不能超过10MB');
    return;
  }

  try {
    if (file.size > 1 * 1024 * 1024) {
      uploadedMaskFile = await compressImage(file, 1536, 0.8);
    } else {
      uploadedMaskFile = file;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      maskPreviewImage.src = e.target.result;
      maskImagePreview.classList.remove('d-none');
      maskUploadArea.classList.add('d-none');
    };
    reader.readAsDataURL(file);
  } catch (err) {
    showAlert(`Mask 图片处理失败: ${err.message}`);
  }
}

// 移除图片
if (removeImageBtn) {
  removeImageBtn.addEventListener('click', () => {
    uploadedImageFile = null;
    uploadedImageRefs = [];
    updateRefsBadge();
    imageUpload.value = '';
    imagePreview.classList.add('d-none');
    uploadArea.classList.remove('d-none');
  });
}

if (maskUploadArea) {
  maskUploadArea.addEventListener('click', () => {
    maskImageUpload.click();
  });

  maskUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    maskUploadArea.classList.add('dragover');
  });

  maskUploadArea.addEventListener('dragleave', () => {
    maskUploadArea.classList.remove('dragover');
  });

  maskUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    maskUploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleMaskImageFile(file);
    }
  });
}

if (maskImageUpload) {
  maskImageUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleMaskImageFile(file);
  });
}

// 模板图上传（人像融合/智能变美）- 复用 inpainting 模式
async function handleTemplateImageFile(file) {
  if (file.size > 10 * 1024 * 1024) {
    showAlert('模板图片文件大小不能超过10MB');
    return;
  }
  try {
    if (file.size > 1 * 1024 * 1024) {
      uploadedTemplateFile = await compressImage(file, 1536, 0.8);
    } else {
      uploadedTemplateFile = file;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      templatePreviewImage.src = e.target.result;
      templateImagePreview.classList.remove('d-none');
      templateUploadArea.classList.add('d-none');
    };
    reader.readAsDataURL(file);
  } catch (err) {
    showAlert(`模板图片处理失败: ${err.message}`);
  }
}

if (templateUploadArea) {
  templateUploadArea.addEventListener('click', () => {
    templateImageUpload.click();
  });
  templateUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    templateUploadArea.classList.add('dragover');
  });
  templateUploadArea.addEventListener('dragleave', () => {
    templateUploadArea.classList.remove('dragover');
  });
  templateUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    templateUploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleTemplateImageFile(file);
    }
  });
}

if (templateImageUpload) {
  templateImageUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleTemplateImageFile(file);
  });
}

if (removeTemplateImageBtn) {
  removeTemplateImageBtn.addEventListener('click', () => {
    uploadedTemplateFile = null;
    if (templateImageUpload) templateImageUpload.value = '';
    if (templateImagePreview) templateImagePreview.classList.add('d-none');
    if (templateUploadArea) templateUploadArea.classList.remove('d-none');
  });
}

if (removeMaskImageBtn) {
  removeMaskImageBtn.addEventListener('click', () => {
    uploadedMaskFile = null;
    if (maskImageUpload) maskImageUpload.value = '';
    if (maskImagePreview) maskImagePreview.classList.add('d-none');
    if (maskUploadArea) maskUploadArea.classList.remove('d-none');
  });
}

// 图生图生成按钮点击
generateBtnI2I.addEventListener('click', async () => {
  const provider = providerSelectI2I.value;
  const apiKey = getStoredApiKey(provider);
  let model = applyModelSnapshot(modelSelectI2I.value, provider, modelSnapshotI2I);
  if (provider === 'openai' && model === OPENAI_CUSTOM_MODEL) {
    model = getOpenaiCustomModel(openaiCustomModelI2I);
    if (!model) {
      showAlert('请输入自定义模型 ID');
      return;
    }
  }
  currentGenContext = { provider, model };
  const prompt = promptInputI2I.value.trim();
  const n = parseInt(imageCount.value, 10);
  const genericSize = imageSize.value === 'auto' ? undefined : imageSize.value;
  const volcengineSizeVal = volcengineSize && volcengineSize.value !== 'auto' ? parseInt(volcengineSize.value, 10) : undefined;
  const volcengineWidthVal = volcengineWidth && volcengineWidth.value ? parseInt(volcengineWidth.value, 10) : undefined;
  const volcengineHeightVal = volcengineHeight && volcengineHeight.value ? parseInt(volcengineHeight.value, 10) : undefined;
  const size = provider === 'volcengine' ? volcengineSizeVal : genericSize;
  const seed = seedInput.value ? parseInt(seedInput.value, 10) : undefined;
  const negativePromptVal = negativePrompt.value.trim() || undefined;
  const promptExtendVal = promptExtend.checked;
  const watermarkVal = provider === 'volcengine'
    ? (volcengineWatermarkToggle ? volcengineWatermarkToggle.checked : false)
    : watermarkToggle.checked;
  const imageStrengthVal = parseFloat(imageStrength.value);
  const upscaleResolutionVal = upscaleResolution ? upscaleResolution.value : '4k';
  const upscaleScaleVal = upscaleScale ? parseInt(upscaleScale.value, 10) : 50;
  const inpaintingSeedVal = inpaintingSeed && inpaintingSeed.value !== ''
    ? parseInt(inpaintingSeed.value, 10)
    : undefined;
  const materialProductSeedVal = materialProductSeed && materialProductSeed.value !== ''
    ? parseInt(materialProductSeed.value, 10)
    : undefined;
  const materialProductWidthVal = materialProductWidth && materialProductWidth.value !== ''
    ? parseInt(materialProductWidth.value, 10)
    : undefined;
  const materialProductHeightVal = materialProductHeight && materialProductHeight.value !== ''
    ? parseInt(materialProductHeight.value, 10)
    : undefined;
  const materialPodSeedVal = materialPodSeed && materialPodSeed.value !== ''
    ? parseInt(materialPodSeed.value, 10)
    : undefined;
  const materialPodWidthVal = materialPodWidth && materialPodWidth.value !== ''
    ? parseInt(materialPodWidth.value, 10)
    : undefined;
  const materialPodHeightVal = materialPodHeight && materialPodHeight.value !== ''
    ? parseInt(materialPodHeight.value, 10)
    : undefined;
  const materialPodLoraWeightVal = materialPodLoraWeight && materialPodLoraWeight.value !== ''
    ? parseFloat(materialPodLoraWeight.value)
    : undefined;
  const modelSpecificSeed = provider === 'volcengine' && model === 'jimeng-inpainting'
    ? inpaintingSeedVal
    : seed;
  const isMaterialProduct = provider === 'volcengine' && model === 'jimeng-material-product';
  const isMaterialPod = provider === 'volcengine' && model === 'jimeng-material-pod';
  const materialEditPromptVal = isMaterialProduct
    ? ((materialProductEditPrompt && materialProductEditPrompt.value.trim()) || prompt || undefined)
    : ((materialPodEditPrompt && materialPodEditPrompt.value.trim()) || prompt || undefined);
  const materialLoraWeightVal = isMaterialPod ? materialPodLoraWeightVal : undefined;
  const modelSpecificWidth = isMaterialProduct
    ? materialProductWidthVal
    : (isMaterialPod ? materialPodWidthVal : volcengineWidthVal);
  const modelSpecificHeight = isMaterialProduct
    ? materialProductHeightVal
    : (isMaterialPod ? materialPodHeightVal : volcengineHeightVal);
  const modelSpecificSeedFinal = isMaterialProduct
    ? materialProductSeedVal
    : (isMaterialPod ? materialPodSeedVal : modelSpecificSeed);
  const modelSpecificSize = (isMaterialProduct || isMaterialPod) ? undefined : size;

  if (provider !== 'volcengine' && !uploadedImageFile && !((provider === 'openai' || provider === 'ai778') && uploadedImageRefs.length > 0)) {
    showAlert('请上传参考图片');
    return;
  }
  if (provider === 'volcengine' && model === 'jimeng-inpainting' && !uploadedMaskFile) {
    showAlert('jimeng-inpainting 需要上传第二张 Mask 图片。');
    return;
  }

  if (provider === 'volcengine' && !!loadCredential('volcengineAk') !== !!loadCredential('volcengineSk')) {
    showAlert('Volcengine AK/SK 需同时填写，或同时留空使用服务端环境变量（请在"设置"页修改）。');
    return;
  }

  if (provider === 'volcengine' && (Number.isNaN(imageStrengthVal) || imageStrengthVal < 0 || imageStrengthVal > 1)) {
    showAlert('参考图强度需在 0 到 1 之间。');
    return;
  }

  if (!(await ensureForegroundRecoveredBeforeGenerate())) return;

  localStorage.setItem(getModelStorageKey('image2image', provider), model);

  // 智能绘图(图生图 SeedEdit)
  if (provider === 'volcengine' && model === 'jimeng-seededit') {
    if (!prompt) { showAlert('请填写编辑指令（如：背景换成海边）'); return; }
    const seededitScaleVal = seededitScale ? parseFloat(seededitScale.value) : 0.5;
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交智能绘图任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    fd.append('prompt', prompt);
    fd.append('scale', String(seededitScaleVal));
    if (seedInput.value) fd.append('seed', seedInput.value);
    if (uploadedImageFile) fd.append('image', uploadedImageFile);
    else {
      const urls = (volcengineImageUrls?.value || '').split(/[\n,\s]+/).map(v => v.trim()).filter(v => /^https?:\/\//i.test(v));
      if (urls.length === 0) { showAlert('请上传参考图或填写图片 URL'); return; }
      fd.append('imageUrl', urls[0]);
    }
    let activeTaskId = '';
    try {
      const res = await fetch('/api/volcengine-seededit', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.taskId) {
        activeTaskId = data.taskId;
        upsertImageTaskRecord({ id: data.taskId, taskId: data.taskId, mode: 'text2image', provider, model, status: 'PENDING', createdAt: Date.now() });
      }
      await handleGenerationResult({ ...data, queryAction: data.queryAction || 'CVSync2AsyncGetResult' }, {
        apiKey, model, resultType: 'image', title: '智能绘图',
        onTaskUpdate: (taskData, status) => { upsertImageTaskRecord({ id: activeTaskId, taskId: activeTaskId, status, imageUrls: taskData.imageUrls }); },
      });
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  // 图像特效
  if (provider === 'volcengine' && model === 'jimeng-effect') {
    if (!effectTemplate || !effectTemplate.value) { showAlert('请选择特效模板'); return; }
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交图像特效任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    fd.append('templateId', effectTemplate.value);
    if (uploadedImageFile) fd.append('image', uploadedImageFile);
    else {
      const urls = (volcengineImageUrls?.value || '').split(/[\n,\s]+/).map(v => v.trim()).filter(v => /^https?:\/\//i.test(v));
      if (urls.length === 0) { showAlert('请上传参考图或填写图片 URL'); return; }
      fd.append('imageUrl', urls[0]);
    }
    if (volcengineWidth && volcengineWidth.value) fd.append('width', volcengineWidth.value);
    if (volcengineHeight && volcengineHeight.value) fd.append('height', volcengineHeight.value);
    let activeTaskId = '';
    try {
      const res = await fetch('/api/volcengine-effect', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.taskId) {
        activeTaskId = data.taskId;
        upsertImageTaskRecord({ id: data.taskId, taskId: data.taskId, mode: 'text2image', provider, model, status: 'PENDING', createdAt: Date.now() });
      }
      await handleGenerationResult({ ...data, queryAction: data.queryAction || 'CVSync2AsyncGetResult' }, {
        apiKey, model, resultType: 'image', title: '图像特效',
        onTaskUpdate: (taskData, status) => { upsertImageTaskRecord({ id: activeTaskId, taskId: activeTaskId, status, imageUrls: taskData.imageUrls }); },
      });
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  // 图片换装
  if (provider === 'volcengine' && model === 'jimeng-dressing') {
    if (!uploadedImageFile) { showAlert('请上传模特图'); return; }
    if (!uploadedTemplateFile) { showAlert('请上传服装图'); return; }
    const garmentType = dressingGarmentType ? dressingGarmentType.value : 'full';
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交图片换装任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    fd.append('images', uploadedImageFile);
    fd.append('images', uploadedTemplateFile);
    fd.append('garmentType', garmentType);
    let activeTaskId = '';
    try {
      const res = await fetch('/api/volcengine-dressing', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.taskId) {
        activeTaskId = data.taskId;
        upsertImageTaskRecord({ id: data.taskId, taskId: data.taskId, mode: 'text2image', provider, model, status: 'PENDING', createdAt: Date.now() });
      }
      await handleGenerationResult({ ...data, queryAction: data.queryAction || 'CVGetResult' }, {
        apiKey, model, resultType: 'image', title: '图片换装',
        onTaskUpdate: (taskData, status) => { upsertImageTaskRecord({ id: activeTaskId, taskId: activeTaskId, status, imageUrls: taskData.imageUrls }); },
      });
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  // 人像融合
  if (provider === 'volcengine' && (model === 'jimeng-faceswap' || model === 'jimeng-faceswap-ai')) {
    if (!uploadedImageFile) { showAlert('请上传素材图（含人脸）'); return; }
    if (!uploadedTemplateFile) { showAlert('请上传模板图'); return; }
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交人像融合任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    fd.append('model', model);
    fd.append('images', uploadedImageFile);
    fd.append('images', uploadedTemplateFile);
    try {
      const res = await fetch('/api/volcengine-faceswap', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.imageUrls && data.imageUrls.length > 0) {
        displayImages(data.imageUrls);
        upsertImageTaskRecord({ id: Date.now().toString(), mode: 'image2image', provider: 'volcengine', model, status: 'SUCCEEDED', imageUrls: data.imageUrls });
      }
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  // 智能变美
  if (provider === 'volcengine' && model === 'jimeng-facepretty') {
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交智能变美任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    if (uploadedImageFile) fd.append('image', uploadedImageFile);
    else {
      const urls = (volcengineImageUrls?.value || '').split(/[\n,\s]+/).map(v => v.trim()).filter(v => /^https?:\/\//i.test(v));
      if (urls.length > 0) fd.append('imageUrl', urls[0]);
    }
    fd.append('beautyLevel', '1.0');
    try {
      const res = await fetch('/api/volcengine-facepretty', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.imageData) {
        displayImages([`data:image/png;base64,${data.imageData}`]);
      }
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  // 图像修复与增强
  if (provider === 'volcengine' && (model === 'jimeng-lqir' || model === 'jimeng-nnsr2')) {
    alertContainer.innerHTML = '';
    setLoading(true, '正在提交图像修复任务...');
    downloadBtn.classList.add('d-none');
    const fd = new FormData();
    fd.append('apiKey', apiKey);
    fd.append('model', model);
    if (uploadedImageFile) fd.append('image', uploadedImageFile);
    else {
      const urls = (volcengineImageUrls?.value || '').split(/[\n,\s]+/).map(v => v.trim()).filter(v => /^https?:\/\//i.test(v));
      if (urls.length > 0) fd.append('imageUrl', urls[0]);
    }
    try {
      const res = await fetch('/api/volcengine-restoration', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
      if (data.imageUrls && data.imageUrls.length > 0) {
        displayImages(data.imageUrls);
        upsertImageTaskRecord({ id: Date.now().toString(), mode: 'image2image', provider: 'volcengine', model, status: 'SUCCEEDED', imageUrls: data.imageUrls });
      }
      setLoading(false);
    } catch (err) { setLoading(false); showAlert(`生成失败: ${err.message}`); }
    return;
  }

  alertContainer.innerHTML = '';
  setLoading(true, '正在上传图片，请稍候...');
  downloadBtn.classList.add('d-none');

  // 构建表单数据
  const formData = new FormData();
  formData.append('provider', provider);
  if ((provider === 'openai' || provider === 'ai778') && uploadedImageRefs.length > 0) {
    uploadedImageRefs.forEach((file) => formData.append('imageRefs', file));
  } else if (uploadedImageFile) {
    formData.append('image', uploadedImageFile);
  }
  if (provider === 'volcengine' && model === 'jimeng-inpainting' && uploadedMaskFile) {
    formData.append('imageMask', uploadedMaskFile);
  }
  formData.append('apiKey', apiKey);
  formData.append('model', model);
  formData.append('progressMode', (provider === 'volcengine' || provider === 'dashscope') ? 'true' : 'false');
  if (prompt) formData.append('prompt', prompt);
  if (provider === 'volcengine' && volcengineImageUrls) {
    const urls = volcengineImageUrls.value
      .split(/[\n,\s]+/)
      .map(v => v.trim())
      .filter(v => /^https?:\/\//i.test(v));
    const volcParamErr = validateVolcengineSizeAndRatio({
      model,
      size: modelSpecificSize,
      width: modelSpecificWidth,
      height: modelSpecificHeight,
    });
    if (!isMaterialProduct && !isMaterialPod && volcParamErr) {
      showAlert(volcParamErr);
      return;
    }
    const shouldValidateUrls = urls.length > 0 || !uploadedImageFile;
    if (shouldValidateUrls) {
      const volcUrlErr = validateVolcengineImageUrls(urls, model);
      if (volcUrlErr) {
        showAlert(volcUrlErr);
        return;
      }
    }
    formData.append('imageUrls', JSON.stringify(urls));
  } else if (provider === 'volcengine') {
    const volcParamErr = validateVolcengineSizeAndRatio({
      model,
      size: modelSpecificSize,
      width: modelSpecificWidth,
      height: modelSpecificHeight,
    });
    if (!isMaterialProduct && !isMaterialPod && volcParamErr) {
      showAlert(volcParamErr);
      return;
    }
  }
  if ((isMaterialProduct || isMaterialPod) && !materialEditPromptVal) {
    showAlert('素材提取模型必须填写提取指令（image_edit_prompt）。');
    return;
  }
  if ((isMaterialProduct || isMaterialPod) && ((modelSpecificWidth !== undefined) !== (modelSpecificHeight !== undefined))) {
    showAlert('素材提取模型的 width 和 height 需要同时填写或同时留空。');
    return;
  }
  if (isMaterialPod && materialLoraWeightVal !== undefined && (Number.isNaN(materialLoraWeightVal) || materialLoraWeightVal < 0 || materialLoraWeightVal > 1)) {
    showAlert('POD 的 lora_weight 需在 0 到 1 之间。');
    return;
  }
  formData.append('parameters', JSON.stringify({
    n,
    size: modelSpecificSize,
    ratio: provider === 'agnes' && AGNES_PRESET_MODELS.includes(model) ? (imageRatio ? imageRatio.value : undefined) : undefined,
    width: provider === 'volcengine' ? modelSpecificWidth : undefined,
    height: provider === 'volcengine' ? modelSpecificHeight : undefined,
    seed: modelSpecificSeedFinal,
    negative_prompt: negativePromptVal,
    prompt_extend: promptExtendVal,
    watermark: watermarkVal,
    image_strength: imageStrengthVal,
    upscale_resolution: provider === 'volcengine' && model === 'jimeng-upscale' ? upscaleResolutionVal : undefined,
    upscale_scale: provider === 'volcengine' && model === 'jimeng-upscale' ? upscaleScaleVal : undefined,
    inpainting_seed: provider === 'volcengine' && model === 'jimeng-inpainting' ? inpaintingSeedVal : undefined,
    image_edit_prompt: isMaterialProduct || isMaterialPod ? materialEditPromptVal : undefined,
    edit_prompt: isMaterialProduct ? materialEditPromptVal : undefined,
    lora_weight: isMaterialPod ? materialLoraWeightVal : undefined,
    ai778Params: provider === 'ai778' ? collectAI778Params(document.getElementById('ai778ParamsImage')) : undefined,
  }));

  try {
    // 使用 XMLHttpRequest 以便监听上传进度
    const xhr = new XMLHttpRequest();

    // 上传完成后进入生成阶段：持续显示“已等待”时长，避免一直停在 100%
    let uploadFinished = false;
    let uploadFinishedAt = 0;
    let generatingTimer = null;
    const stopGeneratingTimer = () => {
      if (generatingTimer) {
        clearInterval(generatingTimer);
        generatingTimer = null;
      }
    };

    // 上传进度
    xhr.upload.addEventListener('progress', (e) => {
      if (!e.lengthComputable) return;
      const percent = Math.round((e.loaded / e.total) * 100);
      if (uploadFinished) return;
      if (percent >= 100) {
        uploadFinished = true;
        uploadFinishedAt = Date.now();
        setLoading(true, '上传完成，AI 正在生成（已等待 0 秒）...');
        generatingTimer = setInterval(() => {
          setLoading(true, `上传完成，AI 正在生成（已等待 ${formatElapsed(Date.now() - uploadFinishedAt)}）...`);
        }, 1000);
      } else {
        setLoading(true, `正在上传图片 (${percent}%)...`);
      }
    });

    // 请求完成
    xhr.addEventListener('load', async () => {
      stopGeneratingTimer();
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          await handleGenerationResult(data, {
            apiKey,
            model,
            resultType: 'image',
            title: '图生图',
            mode: 'image2image',
            onTaskUpdate: () => loadImageTaskRecords('image2image'),
          });
          await loadImageTaskRecords('image2image');
          setLoading(false);
        } catch (err) {
          setLoading(false);
          showAlert(`解析响应失败: ${err.message}`);
        }
      } else {
        setLoading(false);
        try {
          // 先检查响应是否为 JSON 格式
          const contentType = xhr.getResponseHeader('Content-Type');
          if (!contentType || !contentType.includes('application/json')) {
            // 服务器返回了非 JSON 响应（可能是 HTML 错误页面）
            throw new Error(`服务器错误 (HTTP ${xhr.status})`);
          }

          const data = JSON.parse(xhr.responseText);
          throw new Error(getFriendlyErrorMessage(data.error || data, '生成失败', true));
        } catch (err) {
          showAlert(`生成失败: ${err.message}`);
        }
      }
    });

    // 请求错误
    xhr.addEventListener('error', () => {
      stopGeneratingTimer();
      setLoading(false);
      showAlert('网络错误,请检查网络连接后重试');
    });

    // 请求超时
    xhr.addEventListener('timeout', () => {
      stopGeneratingTimer();
      setLoading(false);
      showAlert('请求超时,图片可能较大,请稍后重试');
    });

    xhr.open('POST', '/api/image-to-image');
    xhr.timeout = GENERATION_REQUEST_TIMEOUT_MS;
    xhr.send(formData);
  } catch (err) {
    if (typeof stopGeneratingTimer === 'function') stopGeneratingTimer();
    setLoading(false);
    showAlert(`生成失败: ${err.message}`);
  }
});

// 图生图快捷键
if (promptInputI2I) {
  promptInputI2I.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      generateBtnI2I.click();
    }
  });
}

function isGenerationActive() {
  return generateBtn.disabled || generateBtnI2I.disabled || (generateBtnVideo && generateBtnVideo.disabled);
}

async function recoverForegroundState({ force = false } = {}) {
  if (!force && !foregroundRecoveryNeeded) return true;
  if (!force && Date.now() - lastForegroundRecoveryAt < FOREGROUND_RECOVERY_MIN_INTERVAL_MS) return true;
  if (isGenerationActive()) return true;
  if (foregroundRecoveryPromise) return foregroundRecoveryPromise;

  foregroundRecoveryPromise = (async () => {
    try {
      const res = await fetch('/health', { cache: 'no-store', credentials: 'same-origin' });
      const redirectedToUnlock = res.redirected && new URL(res.url).pathname === '/unlock';
      if (redirectedToUnlock || res.status === 401) {
        window.location.href = '/unlock';
        return false;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      updateTextProviderState();
      updateImageProviderState();
      updateVolcengineUiState();
      updateI2ISpecialParamState();
      renderVideoModelOptions();
      updateVideoUiState();
      await Promise.allSettled([
        loadVideoTaskRecords(),
        loadImageTaskRecords('text2image'),
        loadImageTaskRecords('image2image'),
      ]);
      foregroundRecoveryNeeded = false;
      lastForegroundRecoveryAt = Date.now();
      return true;
    } catch (err) {
      showAlert('服务连接异常，请刷新页面后重试', 'warning');
      return false;
    } finally {
      foregroundRecoveryPromise = null;
    }
  })();

  return foregroundRecoveryPromise;
}

function ensureForegroundRecoveredBeforeGenerate() {
  if (!foregroundRecoveryNeeded && !foregroundRecoveryPromise) return Promise.resolve(true);
  return recoverForegroundState({ force: true });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    foregroundRecoveryNeeded = true;
    return;
  }
  // 普通切回标签页不重新拉取列表；仅在生成进行中/有活跃任务时恢复一次
  if (isGenerationActive() || activeTaskContext) {
    recoverForegroundState({ force: true });
  }
  pollActiveTaskOnce();
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  foregroundRecoveryNeeded = true;
  recoverForegroundState({ force: true });
  pollActiveTaskOnce();
});

// 刷新后恢复上次使用的标签页（避免总是回到文生图）
const TAB_STORAGE_KEY = 'aig-active-tab';
const modeTabsEl = document.getElementById('modeTabs');
if (modeTabsEl) {
  modeTabsEl.addEventListener('shown.bs.tab', (e) => {
    const tabId = e.target.id;
    if (tabId === 'text2image-tab') {
      applyModeUi('text2image');
    } else if (tabId === 'image2image-tab') {
      applyModeUi('image2image');
    } else if (tabId === 'video-tab') {
      applyModeUi('video');
    }
    try {
      localStorage.setItem(TAB_STORAGE_KEY, tabId);
    } catch (err) {
      /* 隐私模式下忽略 */
    }
  });
  let savedTabId = null;
  try {
    savedTabId = localStorage.getItem(TAB_STORAGE_KEY);
  } catch (err) {
    savedTabId = null;
  }
  if (savedTabId && savedTabId !== 'text2image-tab') {
    const savedTabBtn = document.getElementById(savedTabId);
    if (savedTabBtn && modeTabsEl.contains(savedTabBtn)) {
      new bootstrap.Tab(savedTabBtn).show();
    }
  }
}

// 初始化时统一应用一次当前模式，确保按钮/面板状态与 currentMode 一致
applyModeUi(currentMode);
