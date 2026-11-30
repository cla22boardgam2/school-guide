import { supabase } from '../../lib/supabase'
import type { WorkFile } from '../../lib/types'

export const MAX_FILE_BYTES = 20 * 1024 * 1024
export const BUCKET = 'work-files'

/** Supabase Storage 는 한글 경로를 거부하므로 ASCII 경로를 만들고, 원래 이름은 표에 저장한다. */
export function makeStoragePath(userId: string, logId: string, fileName: string): string {
  const m = fileName.match(/\.([A-Za-z0-9]{1,10})$/)
  const ext = m ? '.' + m[1].toLowerCase() : ''
  return `${userId}/${logId}/${crypto.randomUUID()}${ext}`
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

export async function uploadWorkFile(userId: string, logId: string, file: File): Promise<WorkFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error('20MB가 넘는 파일은 올릴 수 없어요')
  const path = makeStoragePath(userId, logId, file.name)
  const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
  if (up.error) throw new Error(up.error.message)
  const { data, error } = await supabase
    .from('work_files')
    .insert({ work_log_id: logId, file_name: file.name, storage_path: path, size: file.size } as never)
    .select()
    .single()
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw new Error(error.message)
  }
  return data as WorkFile
}

export async function downloadWorkFile(f: WorkFile): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.storage_path, 60, { download: f.file_name })
  if (error || !data) throw new Error(error?.message ?? '주소를 만들지 못했어요')
  const a = document.createElement('a')
  a.href = data.signedUrl
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function removeStorageFiles(files: WorkFile[]): Promise<void> {
  if (files.length === 0) return
  const { error } = await supabase.storage.from(BUCKET).remove(files.map((f) => f.storage_path))
  if (error) throw new Error(error.message)
}
