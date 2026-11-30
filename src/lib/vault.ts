// 사이트 계정 암호화: PBKDF2-SHA256(310000회) → AES-GCM 256
// 잠금 비밀번호는 어디에도 저장하지 않는다.

export type AccountSecret = { username: string; password: string; memo: string }

const ITERATIONS = 310000
const VERIFIER_TEXT = 'school-guide-vault-v1'

const enc = new TextEncoder()
const dec = new TextDecoder()

function toB64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n))
}

export function newSalt(): string {
  return toB64(randomBytes(16))
}

export async function deriveKey(password: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations: ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptText(key: CryptoKey, text: string): Promise<{ secret: string; iv: string }> {
  const iv = randomBytes(12)
  const buf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text))
  return { secret: toB64(new Uint8Array(buf)), iv: toB64(iv) }
}

async function decryptText(key: CryptoKey, secret: string, iv: string): Promise<string> {
  const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(secret))
  return dec.decode(buf)
}

export function encryptJson(key: CryptoKey, data: unknown): Promise<{ secret: string; iv: string }> {
  return encryptText(key, JSON.stringify(data))
}

export async function decryptJson<T>(key: CryptoKey, secret: string, iv: string): Promise<T> {
  return JSON.parse(await decryptText(key, secret, iv)) as T
}

export async function makeVerifier(key: CryptoKey): Promise<{ verifier: string; iv: string }> {
  const r = await encryptText(key, VERIFIER_TEXT)
  return { verifier: r.secret, iv: r.iv }
}

export async function checkKey(key: CryptoKey, verifier: string, iv: string): Promise<boolean> {
  try {
    return (await decryptText(key, verifier, iv)) === VERIFIER_TEXT
  } catch {
    return false
  }
}
