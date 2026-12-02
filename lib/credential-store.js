/**
 * 用户凭据加密存储（按访问密钥隔离）
 *
 * - 存储：SQLite 表 user_credentials，值为 AES-256-GCM 密文
 * - 隔离：user_id = sha256(访问密钥) 前 32 位；无访问控制时为 default
 * - 加密密钥：环境变量 CREDENTIAL_ENCRYPTION_KEY（64 位 hex 或 base64），
 *   未配置时生成 data/credential-key（权限 600），该文件丢失将无法解密已有凭据
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const { videoTaskDb } = require('./database');

const CREDENTIAL_PROVIDERS = ['dashscope', 'openai', 'agnes', 'ai778', 'teleai', 'teleaiAppId', 'volcengine'];

const requestContext = new AsyncLocalStorage();

const KEY_FILE = path.join(__dirname, '..', 'data', 'credential-key');

function loadEncryptionKey() {
  const envKey = typeof process.env.CREDENTIAL_ENCRYPTION_KEY === 'string'
    ? process.env.CREDENTIAL_ENCRYPTION_KEY.trim()
    : '';
  if (envKey) {
    const buf = /^[0-9a-fA-F]{64}$/.test(envKey) ? Buffer.from(envKey, 'hex') : Buffer.from(envKey, 'base64');
    if (buf.length === 32) return buf;
  }
  try {
    if (fs.existsSync(KEY_FILE)) {
      const buf = Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex');
      if (buf.length === 32) return buf;
    }
  } catch (err) { /* 回退到新生成的密钥 */ }
  const buf = crypto.randomBytes(32);
  try {
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(KEY_FILE, buf.toString('hex'), { mode: 0o600 });
  } catch (err) { /* 文件不可写时仅本次运行有效 */ }
  return buf;
}

const ENCRYPTION_KEY = loadEncryptionKey();

videoTaskDb.exec(`
  CREATE TABLE IF NOT EXISTS user_credentials (
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, provider)
  )
`);

const upsertStmt = videoTaskDb.prepare(`
  INSERT INTO user_credentials (user_id, provider, value, updated_at) VALUES (?, ?, ?, ?)
  ON CONFLICT(user_id, provider) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
`);
const deleteStmt = videoTaskDb.prepare('DELETE FROM user_credentials WHERE user_id = ? AND provider = ?');
const selectStmt = videoTaskDb.prepare('SELECT value FROM user_credentials WHERE user_id = ? AND provider = ?');
const listStmt = videoTaskDb.prepare('SELECT provider FROM user_credentials WHERE user_id = ?');

function encryptValue(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptValue(payload) {
  const parts = String(payload || '').split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(parts[1], 'base64'));
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch (err) {
    return '';
  }
}

// 访问密钥 → 稳定的用户标识（不落明文）
function buildUserId(accessKey) {
  const value = typeof accessKey === 'string' ? accessKey.trim() : '';
  if (!value) return 'default';
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 32);
}

function runWithUser(userId, fn) {
  return requestContext.run({ userId: userId || 'default' }, fn);
}

function getRequestUserId() {
  const store = requestContext.getStore();
  return (store && store.userId) || 'default';
}

function setCredential(userId, provider, value) {
  if (!CREDENTIAL_PROVIDERS.includes(provider)) return false;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  const owner = userId || 'default';
  if (!trimmed) {
    deleteStmt.run(owner, provider);
    return true;
  }
  upsertStmt.run(owner, provider, encryptValue(trimmed), Date.now());
  return true;
}

function getCredential(userId, provider) {
  if (!CREDENTIAL_PROVIDERS.includes(provider)) return '';
  const row = selectStmt.get(userId || 'default', provider);
  if (!row) return '';
  return decryptValue(row.value);
}

function getCurrentCredential(provider) {
  return getCredential(getRequestUserId(), provider);
}

function listCredentialStatus(userId) {
  const rows = listStmt.all(userId || 'default');
  const configured = new Set(rows.map((r) => r.provider));
  const providers = {};
  CREDENTIAL_PROVIDERS.forEach((p) => { providers[p] = configured.has(p); });
  return { providers };
}

module.exports = {
  CREDENTIAL_PROVIDERS,
  buildUserId,
  runWithUser,
  getRequestUserId,
  setCredential,
  getCredential,
  getCurrentCredential,
  listCredentialStatus,
};
