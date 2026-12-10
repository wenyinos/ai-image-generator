/**
 * 配置常量和环境变量
 */

const path = require('path');
const dotenv = require('dotenv');

const DOTENV_PATH = path.join(__dirname, '..', '.env');
const dotenvResult = dotenv.config({ path: DOTENV_PATH });
const DOTENV_PARSED = dotenvResult.parsed || {};

const PORT = process.env.PORT || 3000;
const DEBUG = process.env.DEBUG === '1' || process.env.DEBUG === 'true';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_RELATIVE_DIR = 'uploads';
const UPLOADS_DIR = path.join(PUBLIC_DIR, UPLOADS_RELATIVE_DIR);
// 单库双表：video_tasks 与 image_tasks 共用同一个 SQLite 文件
const VIDEO_TASK_DB_PATH = process.env.VIDEO_TASK_DB_PATH || path.join(DATA_DIR, 'video-tasks.sqlite');
const ACCESS_COOKIE_SECRET_PATH = process.env.ACCESS_COOKIE_SECRET_PATH || path.join(path.dirname(VIDEO_TASK_DB_PATH), 'access-cookie-secret');

const UPLOAD_FILE_CLEANUP_DELAY_MS = 5 * 60 * 1000;
const UPLOAD_FILE_MAX_SIZE = 10 * 1024 * 1024; // 10MB
const MOTION_FILE_MAX_SIZE = 64 * 1024 * 1024; // 64MB

const GENERATION_MAX_POLL_ATTEMPTS = Number.parseInt(process.env.GENERATION_MAX_POLL_ATTEMPTS || '90', 10);
const GENERATION_POLL_INTERVAL_MS = Number.parseInt(process.env.GENERATION_POLL_INTERVAL_MS || '5000', 10);
const GENERATION_REQUEST_TIMEOUT_MS = Number.parseInt(process.env.GENERATION_REQUEST_TIMEOUT_MS || '900000', 10);
const VIDEO_GENERATION_MAX_POLL_ATTEMPTS = Number.parseInt(process.env.VIDEO_GENERATION_MAX_POLL_ATTEMPTS || '288', 10);
const VIDEO_GENERATION_REQUEST_TIMEOUT_MS = Number.parseInt(process.env.VIDEO_GENERATION_REQUEST_TIMEOUT_MS || '1800000', 10);

const DASHSCOPE_MAX_POLL_ATTEMPTS = GENERATION_MAX_POLL_ATTEMPTS;
const DASHSCOPE_POLL_INTERVAL_MS = GENERATION_POLL_INTERVAL_MS;
const DASHSCOPE_VIDEO_MAX_POLL_ATTEMPTS = VIDEO_GENERATION_MAX_POLL_ATTEMPTS;
const DASHSCOPE_VIDEO_POLL_INTERVAL_MS = GENERATION_POLL_INTERVAL_MS;
const I2I_REQUEST_TIMEOUT_MS = GENERATION_REQUEST_TIMEOUT_MS;

const FREE_TIER_QUOTA_ERROR_CODE = 'AllocationQuota.FreeTierOnly';
const FREE_TIER_QUOTA_ERROR_MESSAGE = '此模型额度已用尽，请更换其他模型';

const PLACEHOLDER_CREDENTIALS = new Set([
  'your_api_key_here',
  'your_dashscope_key',
  'your_volcengine_access_key',
  'your_volcengine_secret_key',
  'your_volcengine_session_token',
  'sk-...',
]);

// 访问控制配置
const FRONTEND_ACCESS_CONTROL_ENABLED = process.env.FRONTEND_ACCESS_CONTROL_ENABLED === '1' || process.env.FRONTEND_ACCESS_CONTROL_ENABLED === 'true';
const FRONTEND_ACCESS_KEY = typeof process.env.FRONTEND_ACCESS_KEY === 'string' ? process.env.FRONTEND_ACCESS_KEY.trim() : '';
// 简易多用户：FRONTEND_ACCESS_KEYS=a,b,c（逗号/换行分隔）；未配置时兼容单个 FRONTEND_ACCESS_KEY
const FRONTEND_ACCESS_KEYS = (() => {
  const raw = typeof process.env.FRONTEND_ACCESS_KEYS === 'string' ? process.env.FRONTEND_ACCESS_KEYS : '';
  const list = raw.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
  if (list.length > 0) return Array.from(new Set(list));
  return FRONTEND_ACCESS_KEY ? [FRONTEND_ACCESS_KEY] : [];
})();
const ACCESS_COOKIE_NAME = 'access_auth';
const ACCESS_AUTH_WINDOW_MS = Number.parseInt(process.env.ACCESS_AUTH_WINDOW_MS || '300000', 10);
const ACCESS_AUTH_MAX_ATTEMPTS = Number.parseInt(process.env.ACCESS_AUTH_MAX_ATTEMPTS || '8', 10);
const ACCESS_AUTH_LOCK_MS = Number.parseInt(process.env.ACCESS_AUTH_LOCK_MS || '900000', 10);

// API 基础地址
const BASE_URL = 'https://dashscope.aliyuncs.com/api/v1';

// 中国电信星辰 AI（天翼AI 开放平台）
const TELEAI_BASE_URL = (process.env.TELEAI_BASE_URL || 'https://api-maas.teleai.com.cn').replace(/\/$/, '');
const TELEAI_API_KEY = process.env.TELEAI_API_KEY || '';
const TELEAI_APP_ID = process.env.TELEAI_APP_ID || '';
const TELEAI_IMAGE_MODELS = [
  { id: 'Xing-Image2.0', label: 'Xing-Image2.0', taskId: 10001 },
];
const TELEAI_IMAGE_MODEL_IDS = TELEAI_IMAGE_MODELS.map((m) => m.id);
const TELEAI_VIDEO_MODELS = [
  { id: 'Xing-Video2.0', label: 'Xing-Video2.0', apiModel: 'Xing-Video2.1' },
];
const TELEAI_VIDEO_MODEL_IDS = TELEAI_VIDEO_MODELS.map((m) => m.id);

// OpenAI (GPT 图片)
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_DEFAULT_MODEL = 'gpt-image-2';
const OPENAI_MODEL_ALIASES = {
  'gpt-image-2': 'gpt-image-2',
  'image2.5': 'image2.5',
};

// AI778 (七七八AI，本站媒体协议，按次计费)
const AI778_BASE_URL = process.env.AI778_BASE_URL || 'https://api.lk888.ai/v1';
const AI778_API_KEY = process.env.AI778_API_KEY || '';
const AI778_POLL_INTERVAL_MS = 5000;
// 价格来自 https://ai778.cc/api/pricing（按次计费，最低价/次起）
const AI778_MODELS = [
  { id: 'tt-image-2.5', label: 'TT Image 2.5', price: '0.0234', params: {} },
  { id: 'tt-image-2', label: 'TT Image 2', price: '0.0304', params: { size: 'auto' } },
  { id: 'tt-image-2.6', label: 'TT Image 2.6', price: '0.0234', params: {} },
  { id: 'muse-image', label: 'Muse Image', price: '0.0367', params: { aspect_ratio: '1:1', resolution: '1K' } },
  { id: 'banana-2.1', label: '纳米香蕉 2.1 按次', price: '0.1169', params: { aspectRatio: '1:1', imageSize: '1K' } },
  { id: 'banana-pro', label: '纳米香蕉 Pro', price: '0.1275', params: { aspectRatio: '1:1', imageSize: '1K' } },
  { id: 'banana-2', label: '纳米香蕉 2', price: '0.1063', params: { aspectRatio: '1:1', imageSize: '1K' } },
  { id: 'banana-3', label: '纳米香蕉 3 按次', price: '0.1336', params: { aspectRatio: '1:1', imageSize: '1K' } },
  { id: 'doubao-seedream-5-5-261028', label: '即梦 5.5', price: '0.1216', params: { size: '1K' } },
  { id: 'doubao-seedream-5-0-pro-260628', label: '即梦 5.0 Pro', price: '0.2732', params: {} },
  { id: 'gk-image-2.0', label: 'GK Image 2.0', price: '0.2505', params: { aspect_ratio: '1:1', resolution: '1k' } },
  { id: 'mj_imagine', label: 'Midjourney', price: '0.425', params: { botType: 'MID_JOURNEY', aspectRatio: '1:1' } },
  { id: 'kling-image-v4', label: '可灵生图 4.0', price: '0.5161', params: { resolution: '2K' } },
  { id: 'kling-image-v4-long', label: '可灵生图 4.0 长图', price: '1.9355', params: { skill: 'webpage', resolution: '1K', length: 'short' } },
  { id: 'wan2.7-image', label: '万相 2.7 图像', price: '0.1518', params: { quality: 'standard', size: '1:1' } },
  { id: 'kling-v3-omni', label: '可灵-V3-Omni', price: '0.1822', params: { aspect_ratio: '1:1', resolution: '1k' } },
  { id: 'wan2.6-image', label: '万相 2.6 图像', price: '0.1063', params: { size: '1:1' } },
  { id: 'kling-v3', label: '可灵-V3', price: '0.1822', params: { aspect_ratio: '1:1', resolution: '1k' } },
];
const AI778_MODEL_IDS = AI778_MODELS.map((m) => m.id);

// AI778 按次计费视频模型（价格来自 /v1/skills/models/{name}/pricing 的 min_price，单位 元/条起）
const AI778_VIDEO_MODELS = [
  { id: 'vo3.1', label: 'VO3.1', price: '0.3795' },
  { id: 'viduq3', label: 'Vidu Q3', price: '0.3029' },
  { id: 'wan2.6-cankaosheng', label: '万相 2.6 参考生', price: '0.4144' },
  { id: 'wan2.6-shouzheng', label: '万相 2.6 首帧', price: '0.4782' },
  { id: 'viduq3-cankaosheng', label: 'Vidu Q3 参考生', price: '0.5222' },
  { id: 'gk-video-3', label: 'GK-video-3', price: '0.6072' },
  { id: 'pixverse-c1-cankaosheng', label: 'Pix C1 参考生', price: '0.6912' },
  { id: 'pixverse-c1-shouweizhen', label: 'Pix C1 首尾帧', price: '0.6912' },
  { id: 'omni_flash-10s-fl', label: 'Omni Flash 首尾帧', price: '0.7742' },
  { id: 'omni_flash-10s', label: 'Omni Flash 10秒', price: '0.7742' },
  { id: 'viduq2-cankaosheng', label: 'Vidu Q2 参考生', price: '0.9138' },
  { id: 'wan2.7-cankaosheng', label: '万相 2.7 参考生', price: '1.3662' },
  { id: 'wan2.7-shouweizhen', label: '万相 2.7 首尾帧', price: '1.3662' },
  { id: 'wan2.7-xuxie', label: '万相 2.7 视频续写', price: '1.3662' },
  { id: 'magi-2-anci', label: 'MAGI 2 按次', price: '2.7324' },
  { id: 'kling-v3-omni-cankao', label: '可灵-Omni 参考生', price: '3.0345' },
  { id: 'kling-v3-omni-shouweizhen', label: '可灵-Omni 首尾帧', price: '3.0345' },
  { id: 'kling-v3-video', label: '可灵-V3-video', price: '3.414' },
  { id: 'seedance-2.0-anci', label: 'SD 2.0 按次', price: '5.8443' },
  { id: 'seedance-2.5-anci', label: 'SD 2.5 按次', price: '12.5235' },
];
const AI778_VIDEO_MODEL_IDS = AI778_VIDEO_MODELS.map((m) => m.id);
// 从 AI778 官方 /v1/skills/models/{name} 生成的必填默认值与常用参数枚举
const AI778_MODEL_SPECS = require('./ai778-model-specs.json');

// HTTP 代理（OpenAI 等外网 API 可能需要代理访问）
const HTTP_PROXY = process.env.HTTP_PROXY || process.env.HTTPS_PROXY || process.env.ALL_PROXY || '';

// 是否信任反向代理头（X-Forwarded-For / X-Forwarded-Host / Forwarded）。
// 仅在反向代理后部署时开启（TRUST_PROXY=1）；直连部署保持关闭，防止伪造头绕过限流。
const TRUST_PROXY = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';

const VOLCENGINE_HOST = process.env.VOLCENGINE_HOST || 'visual.volcengineapi.com';
const VOLCENGINE_REGION = process.env.VOLCENGINE_REGION || 'cn-north-1';
const VOLCENGINE_SERVICE = process.env.VOLCENGINE_SERVICE || 'cv';
const VOLCENGINE_VERSION = '2022-08-31';

// Agnes AI
const AGNES_BASE_URL = process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com';
const AGNES_API_KEY = process.env.AGNES_API_KEY || '';

// Volcengine 模型别名映射
const VOLCENGINE_MODEL_ALIASES = {
  'jimeng-3.0': process.env.VOLCENGINE_JIMENG_30_REQ_KEY || 'jimeng_t2i_v30',
  'jimeng-3.1': process.env.VOLCENGINE_JIMENG_31_REQ_KEY || 'jimeng_t2i_v31',
  'jimeng-3.0-i2i': process.env.VOLCENGINE_JIMENG_I2I_30_REQ_KEY || 'jimeng_i2i_v30',
  'jimeng-material-pod': process.env.VOLCENGINE_JIMENG_MATERIAL_POD_REQ_KEY || 'i2i_material_extraction',
  'jimeng-material-product': process.env.VOLCENGINE_JIMENG_MATERIAL_PRODUCT_REQ_KEY || 'jimeng_i2i_extract_tiled_images',
  'jimeng-upscale': process.env.VOLCENGINE_JIMENG_UPSCALE_REQ_KEY || 'jimeng_i2i_seed3_tilesr_cvtob',
  'jimeng-inpainting': process.env.VOLCENGINE_JIMENG_INPAINT_REQ_KEY || 'jimeng_image2image_dream_inpaint',
  'jimeng-4.0': process.env.VOLCENGINE_JIMENG_40_REQ_KEY || 'jimeng_t2i_v40',
  'jimeng-4.6': process.env.VOLCENGINE_JIMENG_46_REQ_KEY || 'jimeng_seedream46_cvtob',
  // 即梦视频 3.0 系列（jimeng_t2v_v30* / jimeng_i2v_*_v30*）官方已标注「下线中」，不再登记
  // 动作模仿
  'jimeng-motion-1.0': 'jimeng_dream_actor_m1_gen_video_cv',
  'jimeng-motion-2.0': 'jimeng_dreamactor_m20_gen_video',
  // 视频翻译
  'jimeng-video-translate': 'video_translate_v2_cvtob',
  // 图片换装
  'jimeng-dressing': 'dressing_diffusionV2',
  'jimeng-dressing-v1': 'dressing_diffusion',
  // 智能绘图
  'jimeng-seededit': 'seededit_v3.0',
  // 图像特效
  'jimeng-effect': 'i2i_multi_style_zx2x',
  // 人像融合
  'jimeng-faceswap': 'face_swap3_6',
  'jimeng-faceswap-ai': 'faceswap_ai',
  // 智能变美
  'jimeng-facepretty': 'FacePretty',
  // 图像修复与增强
  'jimeng-lqir': 'lens_lqir',
  'jimeng-nnsr2': 'lens_nnsr2_pic_common',
};

// 图像特效模板列表
const IMAGE_EFFECT_TEMPLATES = [
  { value: 'felt_3d_polaroid', label: '毛毡3D拍立得' },
  { value: 'my_world', label: '像素世界风' },
  { value: 'my_world_universal', label: '像素世界-万物通用版' },
  { value: 'plastic_bubble_figure', label: '塑料泡罩人偶' },
  { value: 'plastic_bubble_figure_cartoon_text', label: '塑料泡罩人偶-文字卡头版' },
  { value: 'furry_dream_doll', label: '毛茸茸梦幻娃娃' },
  { value: 'micro_landscape_mini_world', label: '迷你世界玩偶风' },
  { value: 'micro_landscape_mini_world_professional', label: '微型景观小世界-职业版' },
  { value: 'acrylic_ornaments', label: '亚克力挂饰' },
  { value: 'felt_keychain', label: '毛毡钥匙扣' },
  { value: 'lofi_pixel_character_mini_card', label: 'Lofi像素人物小卡' },
  { value: 'angel_figurine', label: '天使形象手办' },
  { value: 'lying_in_fluffy_belly', label: '躺在毛茸茸肚皮里' },
  { value: 'glass_ball', label: '玻璃球' },
  { value: 'earphone_case_style', label: '耳机盒' },
  { value: 'electronic_pet_egg_style', label: '电子宠物蛋' },
  { value: 'patchwork_collage_style', label: '拼贴缝布' },
  { value: 'claw_machine_style', label: '抓娃娃机' },
  { value: 'car_miniature_ornaments', label: '车内微缩摆件' },
  { value: 'graduation_photo', label: '毕业照' },
  { value: 'birthday_photo_gorgeous', label: '生日照-华丽' },
  { value: 'birthday_photo_red', label: '生日照-红色' },
  { value: 'birthday_photo_party', label: '生日照-派对' },
];

// 视频翻译语种列表
const VIDEO_TRANSLATE_LANGUAGES = [
  { value: 'zh', label: '中文' },
  { value: 'en', label: '英语' },
  { value: 'ja', label: '日语' },
  { value: 'ko', label: '韩语' },
  { value: 'fr', label: '法语' },
  { value: 'de', label: '德语' },
  { value: 'es', label: '西班牙语' },
  { value: 'pt', label: '葡萄牙语' },
  { value: 'ru', label: '俄语' },
  { value: 'ar', label: '阿拉伯语' },
  { value: 'hi', label: '印地语' },
  { value: 'id', label: '印尼语' },
  { value: 'it', label: '意大利语' },
  { value: 'nl', label: '荷兰语' },
  { value: 'tr', label: '土耳其语' },
  { value: 'pl', label: '波兰语' },
  { value: 'sv', label: '瑞典语' },
  { value: 'fil', label: '菲律宾语' },
  { value: 'ms', label: '马来语' },
  { value: 'ro', label: '罗马尼亚语' },
  { value: 'uk', label: '乌克兰语' },
  { value: 'el', label: '希腊语' },
  { value: 'cs', label: '捷克语' },
  { value: 'da', label: '丹麦语' },
  { value: 'fi', label: '芬兰语' },
  { value: 'bg', label: '保加利亚语' },
  { value: 'hr', label: '克罗地亚语' },
  { value: 'sk', label: '斯洛伐克语' },
  { value: 'ta', label: '泰米尔语' },
];

// 使用同步调用协议的模型列表
const SYNC_MODELS = new Set([
  'wan2.7-image-pro',
  'wan2.7-image',
  'wan2.6-image',
  'qwen-image-2.0-pro',
  'qwen-image-2.1-pro',
  'qwen-image-2.1-turbo',
  'qwen-image-3.0',
  'qwen-image-3.0-pro',
]);

// API 端点路径
const SYNC_ENDPOINT = '/services/aigc/multimodal-generation/generation';
const ASYNC_ENDPOINT = '/services/aigc/text2image/image-synthesis';
// 千问/万相图像 generation 异步任务端点（X-DashScope-Async: enable 提交，轮询 /tasks/{id}）
const IMAGE_GENERATION_ASYNC_ENDPOINT = '/services/aigc/image-generation/generation';
const VIDEO_ENDPOINT = '/services/aigc/video-generation/video-synthesis';
const TASK_ENDPOINT = '/tasks/';

// 视频模型列表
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

// 模型默认配置
const MODEL_CONFIG = {
  'wan2.7-image-pro': { size: '2K', type: 'wan' },
  'wan2.7-image': { size: '2K', type: 'wan' },
  'wan2.6-image': { size: '1024*1024', type: 'wan' },
  'wan2.6-t2i': { size: '1280*1280', type: 'wan' },
  'qwen-image-2.0-pro': { size: '2048*2048', type: 'qwen' },
  'qwen-image-2.1-pro': { size: '2048*2048', type: 'qwen' },
  'qwen-image-2.1-turbo': { size: '2048*2048', type: 'qwen' },
  'qwen-image-3.0': { size: '2048*2048', type: 'qwen' },
  'qwen-image-3.0-pro': { size: '2048*2048', type: 'qwen' },
  'agnes-image-2.0-flash': { size: '1024x768', type: 'agnes' },
  'agnes-image-2.1-flash': { size: '1K', type: 'agnes' },
  'agnes-image-2.5-flash': { size: '1K', type: 'agnes' },
  'gpt-image-2': { size: '1024x1024', type: 'openai' },
  'image2.5': { size: '1K', type: 'openai' },
};

// 各模型允许的 size 白名单
const ALLOWED_SIZES_BY_MODEL = {
  'wan2.7-image-pro': ['1K', '2K', '4K'],
  'wan2.7-image': ['1K', '2K'],
  'wan2.6-image': ['1024*1024', '1280*1280', '1024*768', '768*1024', '1280*720', '720*1280'],
  // wan2.6-t2i 总像素约束 [1280*1280, 1440*1440]，官方推荐尺寸如下（默认 1280*1280）
  'wan2.6-t2i': ['1280*1280', '1104*1472', '1472*1104', '960*1696', '1696*960'],
  'qwen-image-2.0-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-2.1-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-2.1-turbo': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'qwen-image-3.0-pro': ['1024*1024', '2048*2048', '1664*928', '928*1664', '1472*1104', '1104*1472'],
  'agnes-image-2.0-flash': ['1024x1024', '1024x768', '768x1024', '1280x720', '720x1280', '1152x896', '896x1152'],
  'agnes-image-2.1-flash': ['1K', '2K', '3K', '4K'],
  'agnes-image-2.5-flash': ['1K', '2K', '3K', '4K'],
  'gpt-image-2': ['1024x1024', '1536x1024', '1024x1536'],
  'image2.5': ['1K', '2K'],
};

// 各模型允许的宽高比白名单（与档位式 size 配合，如 Agnes 2.1/2.5）
const ALLOWED_RATIOS_BY_MODEL = {
  'agnes-image-2.1-flash': ['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'],
  'agnes-image-2.5-flash': ['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'],
};

// 允许的 provider 和 model 白名单
const ALLOWED_PROVIDERS = ['dashscope', 'volcengine', 'agnes', 'openai', 'ai778', 'teleai'];
const ALLOWED_MODELS = Object.keys(MODEL_CONFIG);

// MIME 类型映射
const MIME_EXTENSION_MAP = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
};

module.exports = {
  DOTENV_PATH,
  DOTENV_PARSED,
  PORT,
  DEBUG,
  PUBLIC_DIR,
  DATA_DIR,
  UPLOADS_RELATIVE_DIR,
  UPLOADS_DIR,
  VIDEO_TASK_DB_PATH,
  ACCESS_COOKIE_SECRET_PATH,
  UPLOAD_FILE_CLEANUP_DELAY_MS,
  UPLOAD_FILE_MAX_SIZE,
  MOTION_FILE_MAX_SIZE,
  GENERATION_MAX_POLL_ATTEMPTS,
  GENERATION_POLL_INTERVAL_MS,
  GENERATION_REQUEST_TIMEOUT_MS,
  VIDEO_GENERATION_MAX_POLL_ATTEMPTS,
  VIDEO_GENERATION_REQUEST_TIMEOUT_MS,
  DASHSCOPE_MAX_POLL_ATTEMPTS,
  DASHSCOPE_POLL_INTERVAL_MS,
  DASHSCOPE_VIDEO_MAX_POLL_ATTEMPTS,
  DASHSCOPE_VIDEO_POLL_INTERVAL_MS,
  I2I_REQUEST_TIMEOUT_MS,
  FREE_TIER_QUOTA_ERROR_CODE,
  FREE_TIER_QUOTA_ERROR_MESSAGE,
  PLACEHOLDER_CREDENTIALS,
  FRONTEND_ACCESS_CONTROL_ENABLED,
  FRONTEND_ACCESS_KEY,
  FRONTEND_ACCESS_KEYS,
  ACCESS_COOKIE_NAME,
  ACCESS_AUTH_WINDOW_MS,
  ACCESS_AUTH_MAX_ATTEMPTS,
  ACCESS_AUTH_LOCK_MS,
  BASE_URL,
  OPENAI_BASE_URL,
  OPENAI_API_KEY,
  OPENAI_DEFAULT_MODEL,
  OPENAI_MODEL_ALIASES,
  AI778_BASE_URL,
  AI778_API_KEY,
  AI778_POLL_INTERVAL_MS,
  AI778_MODELS,
  AI778_MODEL_IDS,
  AI778_VIDEO_MODELS,
  AI778_VIDEO_MODEL_IDS,
  AI778_MODEL_SPECS,
  TELEAI_BASE_URL,
  TELEAI_API_KEY,
  TELEAI_APP_ID,
  TELEAI_IMAGE_MODELS,
  TELEAI_IMAGE_MODEL_IDS,
  TELEAI_VIDEO_MODELS,
  TELEAI_VIDEO_MODEL_IDS,
  HTTP_PROXY,
  TRUST_PROXY,
  VOLCENGINE_HOST,
  VOLCENGINE_REGION,
  VOLCENGINE_SERVICE,
  VOLCENGINE_VERSION,
  VOLCENGINE_MODEL_ALIASES,
  AGNES_BASE_URL,
  AGNES_API_KEY,
  IMAGE_EFFECT_TEMPLATES,
  VIDEO_TRANSLATE_LANGUAGES,
  SYNC_MODELS,
  SYNC_ENDPOINT,
  ASYNC_ENDPOINT,
  IMAGE_GENERATION_ASYNC_ENDPOINT,
  VIDEO_ENDPOINT,
  TASK_ENDPOINT,
  VIDEO_MODELS,
  MODEL_CONFIG,
  ALLOWED_SIZES_BY_MODEL,
  ALLOWED_RATIOS_BY_MODEL,
  ALLOWED_PROVIDERS,
  ALLOWED_MODELS,
  MIME_EXTENSION_MAP,
};
