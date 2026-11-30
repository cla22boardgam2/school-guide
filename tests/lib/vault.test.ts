import { describe, expect, it } from 'vitest'
import { checkKey, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, type AccountSecret } from '../../src/lib/vault'

const secret: AccountSecret = { username: 'school01', password: 'P@ss!한글', memo: '' }

describe('vault', () => {
  it('round trips', async () => {
    const key = await deriveKey('잠금비번', newSalt())
    const enc = await encryptJson(key, secret)
    expect(await decryptJson<AccountSecret>(key, enc.secret, enc.iv)).toEqual(secret)
  })

  it('ciphertext hides plaintext', async () => {
    const key = await deriveKey('잠금비번', newSalt())
    const enc = await encryptJson(key, secret)
    expect(enc.secret).not.toContain('P@ss')
    expect(atob(enc.secret)).not.toContain('school01')
  })

  it('fresh iv each time', async () => {
    const key = await deriveKey('잠금비번', newSalt())
    const a = await encryptJson(key, secret)
    const b = await encryptJson(key, secret)
    expect(a.iv).not.toBe(b.iv)
  })

  it('wrong password rejected', async () => {
    const salt = newSalt()
    const keyA = await deriveKey('A-password', salt)
    const keyB = await deriveKey('B-password', salt)
    const v = await makeVerifier(keyA)
    expect(await checkKey(keyB, v.verifier, v.iv)).toBe(false)
    expect(await checkKey(keyA, v.verifier, v.iv)).toBe(true)
  })

  it('decrypt with wrong key throws', async () => {
    const salt = newSalt()
    const keyA = await deriveKey('A-password', salt)
    const keyB = await deriveKey('B-password', salt)
    const enc = await encryptJson(keyA, secret)
    await expect(decryptJson(keyB, enc.secret, enc.iv)).rejects.toThrow()
  })
})
