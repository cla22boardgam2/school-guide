import JSZip from 'jszip'
import { BUCKET } from '../features/worklogs/files'
import { todayLocal } from './date'
import { supabase } from './supabase'
import type { WorkFile } from './types'

export const EXPORT_TABLES = [
  'approval_lines',
  'contacts',
  'accounts',
  'supplies',
  'work_logs',
  'work_files',
  'diary',
  'user_settings',
] as const

export type ExportFile = { logId: string; name: string; blob: Blob }

function uniqueName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 2; ; i++) {
    const n = `${stem} (${i})${ext}`
    if (!taken.has(n)) return n
  }
}

/** data.json (사이트 계정은 암호화된 그대로) + files/<업무기록 id>/<원래 파일명> */
export async function buildExportZip(data: { tables: Record<string, unknown[]>; files: ExportFile[] }): Promise<Blob> {
  const zip = new JSZip()
  zip.file('data.json', JSON.stringify({ exported_at: new Date().toISOString(), ...data.tables }, null, 2))
  const taken = new Map<string, Set<string>>()
  for (const f of data.files) {
    const set = taken.get(f.logId) ?? new Set<string>()
    taken.set(f.logId, set)
    const name = uniqueName(f.name.replace(/[\\/]/g, '_'), set)
    set.add(name)
    zip.file(`files/${f.logId}/${name}`, f.blob)
  }
  return zip.generateAsync({ type: 'blob' })
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function exportAll(save: (blob: Blob, name: string) => void = saveBlob): Promise<{ missing: string[] }> {
  const tables: Record<string, unknown[]> = {}
  for (const t of EXPORT_TABLES) {
    const { data, error } = await supabase.from(t).select('*')
    if (error) throw new Error(`${t}: ${error.message}`)
    tables[t] = data ?? []
  }
  const files: ExportFile[] = []
  const missing: string[] = []
  for (const f of tables.work_files as WorkFile[]) {
    const { data, error } = await supabase.storage.from(BUCKET).download(f.storage_path)
    if (error || !data) missing.push(f.file_name)
    else files.push({ logId: f.work_log_id, name: f.file_name, blob: data })
  }
  const blob = await buildExportZip({ tables, files })
  save(blob, `학교길라잡이-백업-${todayLocal()}.zip`)
  return { missing }
}
