import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_FILE_BYTES, downloadWorkFile, makeStoragePath, uploadWorkFile } from '../../../src/features/worklogs/files'
import type { WorkFile } from '../../../src/lib/types'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

beforeEach(() => fake.reset())

function sizedFile(name: string, size: number) {
  const f = new File(['x'], name)
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('work files', () => {
  it('storage path is ascii with lowercase ext', () => {
    expect(makeStoragePath('u1', 'l1', '체험학습 계획서.HWP')).toMatch(/^u1\/l1\/[0-9a-f-]{36}\.hwp$/)
  })

  it('path without extension', () => {
    const p = makeStoragePath('u1', 'l1', '메모')
    expect(p).toMatch(/^u1\/l1\/[0-9a-f-]{36}$/)
  })

  it('ignores non-ascii extension', () => {
    expect(makeStoragePath('u1', 'l1', '파일.한글')).toMatch(/^u1\/l1\/[0-9a-f-]{36}$/)
  })

  it('max is 20MB', () => {
    expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024)
  })

  it('rejects big file before uploading', async () => {
    await expect(uploadWorkFile('u1', 'l1', sizedFile('big.pdf', MAX_FILE_BYTES + 1))).rejects.toThrow('20MB가 넘는 파일은 올릴 수 없어요')
    expect(fake.storageCalls).toEqual([])
    expect(fake.rows('work_files')).toEqual([])
  })

  it('uploads and keeps original name', async () => {
    const row = await uploadWorkFile('u1', 'l1', sizedFile('체험학습 계획서.HWP', 1234))
    expect(row.file_name).toBe('체험학습 계획서.HWP')
    expect(row.size).toBe(1234)
    expect(row.work_log_id).toBe('l1')
    expect(Object.keys(fake.files)).toEqual([row.storage_path])
    expect(fake.rows('work_files')).toHaveLength(1)
  })

  it('download fetches the blob and saves it under the original korean name', async () => {
    fake.files['u1/l1/x.hwp'] = new Blob(['hwp'])
    const f = { id: 'f', created_at: '', updated_at: '', work_log_id: 'l1', file_name: '체험학습 계획서(안).hwp', storage_path: 'u1/l1/x.hwp', size: 1 } as WorkFile
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    let saved = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved = this.download
    })
    await downloadWorkFile(f)
    expect(fake.storageCalls[0]).toEqual({ action: 'download', args: ['u1/l1/x.hwp'] })
    expect(saved).toBe('체험학습 계획서(안).hwp')
  })
})
