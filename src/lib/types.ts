export type RowBase = { id: string; created_at: string; updated_at: string }

export type ApprovalStep = { role: string; type: '결재' | '협조' }

export type ApprovalLine = RowBase & {
  name: string
  steps: ApprovalStep[]
  memo: string
  favorite: boolean
  sort_order: number
}

export type Contact = RowBase & {
  department: string
  name: string
  role: string
  extension: string
  memo: string
  favorite: boolean
}

/** secret / iv 는 base64 */
export type Account = RowBase & {
  site_name: string
  url: string
  secret: string
  iv: string
}

export type Supply = RowBase & {
  name: string
  location: string
  manager: string
  manager_ext: string
  memo: string
}

export type WorkLog = RowBase & {
  date: string
  title: string
  memo: string
  tags: string[]
}

export type WorkFile = RowBase & {
  work_log_id: string
  file_name: string
  storage_path: string
  size: number
}

export type DiaryEntry = RowBase & {
  date: string
  content: string
}

export type UserSettings = {
  user_id: string
  seeded: boolean
  vault_salt: string | null
  vault_verifier: string | null
  vault_iv: string | null
}
