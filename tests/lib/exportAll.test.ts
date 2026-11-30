import JSZip from 'jszip'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildExportZip, exportAll } from '../../src/lib/exportAll'
import { fake } from '../helpers/mockSupabase'

vi.mock('../../src/lib/supabase', () => import('../helpers/mockSupabase'))

beforeEach(() => fake.reset())

async function open(blob: Blob) {
  return JSZip.loadAsync(await blob.arrayBuffer())
}

describe('buildExportZip', () => {
  it('contains data.json with accounts still encrypted', async () => {
    const blob = await buildExportZip({
      tables: { accounts: [{ id: 'a', site_name: '나이스', secret: 'CIPHER==', iv: 'IV==' }] },
      files: [],
    })
    const zip = await open(blob)
    const data = JSON.parse(await zip.file('data.json')!.async('string'))
    expect(data.accounts[0].secret).toBe('CIPHER==')
    expect(typeof data.exported_at).toBe('string')
  })

  it('keeps korean file names under files/<log id>/', async () => {
    const blob = await buildExportZip({ tables: {}, files: [{ logId: 'l1', name: '계획서.hwp', blob: new Blob(['hwp']) }] })
    const zip = await open(blob)
    expect(zip.file('files/l1/계획서.hwp')).not.toBeNull()
    expect(await zip.file('files/l1/계획서.hwp')!.async('string')).toBe('hwp')
  })

  it('renames duplicate names in the same log', async () => {
    const blob = await buildExportZip({
      tables: {},
      files: [
        { logId: 'l1', name: '계획서.hwp', blob: new Blob(['1']) },
        { logId: 'l1', name: '계획서.hwp', blob: new Blob(['2']) },
      ],
    })
    const zip = await open(blob)
    expect(await zip.file('files/l1/계획서 (2).hwp')!.async('string')).toBe('2')
  })
})

describe('exportAll', () => {
  it('collects every table and file and saves a dated zip', async () => {
    fake.seed('approval_lines', [{ name: '공가' }])
    fake.seed('accounts', [{ site_name: '나이스', secret: 'C', iv: 'I' }])
    const [log] = fake.seed('work_logs', [{ title: 't', date: '2026-11-30', tags: [] }])
    fake.seed('work_files', [{ work_log_id: log.id, file_name: '계획서.hwp', storage_path: 'u1/x/1.hwp', size: 3 }])
    fake.files['u1/x/1.hwp'] = new Blob(['abc'])

    let saved: { blob: Blob; name: string } | null = null
    const result = await exportAll((blob, name) => {
      saved = { blob, name }
    })
    expect(saved!.name).toMatch(/^학교길라잡이-백업-\d{4}-\d{2}-\d{2}\.zip$/)
    const zip = await open(saved!.blob)
    const data = JSON.parse(await zip.file('data.json')!.async('string'))
    expect(Object.keys(data)).toEqual(
      expect.arrayContaining(['approval_lines', 'contacts', 'accounts', 'supplies', 'work_logs', 'work_files', 'diary', 'user_settings']),
    )
    expect(data.approval_lines[0].name).toBe('공가')
    expect(zip.file(`files/${log.id}/계획서.hwp`)).not.toBeNull()
    expect(result.missing).toEqual([])
  })

  it('exports more than 1000 diary rows', async () => {
    fake.seed('diary', Array.from({ length: 1200 }, (_, i) => ({ date: 'd' + i, content: 'c' })))
    let saved: Blob | null = null
    await exportAll((b) => {
      saved = b
    })
    const zip = await open(saved!)
    expect(JSON.parse(await zip.file('data.json')!.async('string')).diary).toHaveLength(1200)
  })

  it('reports files it could not download but still saves', async () => {
    const [log] = fake.seed('work_logs', [{ title: 't', date: '2026-11-30', tags: [] }])
    fake.seed('work_files', [{ work_log_id: log.id, file_name: '없는파일.pdf', storage_path: 'u1/x/gone.pdf', size: 3 }])
    let saved = false
    const result = await exportAll(() => {
      saved = true
    })
    expect(saved).toBe(true)
    expect(result.missing).toEqual(['없는파일.pdf'])
  })
})
