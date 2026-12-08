// 테스트용 메모리 Supabase. 실제 동작(행이 바뀌는지)을 검사하기 위해 쓴다.
type Row = Record<string, unknown>
type Result = { data: unknown; error: { message: string } | null }

let idSeq = 0
const newId = () => `id-${++idSeq}`

export class FakeSupabase {
  tables: Record<string, Row[]> = {}
  files: Record<string, Blob> = {}
  session: { user: { id: string; email: string } } | null = { user: { id: 'u1', email: 't@school.kr' } }
  failSelect: string | null = null
  failSignIn = false
  failUpdateUser: { message: string; code?: string } | null = null
  signInCalls: { email: string; password: string }[] = []
  updateUserCalls: { password?: string }[] = []
  calls: { table: string; action: string; payload?: unknown }[] = []
  storageCalls: { action: string; args: unknown[] }[] = []
  private authListeners: ((ev: string, s: unknown) => void)[] = []

  reset() {
    this.tables = {}
    this.files = {}
    this.session = { user: { id: 'u1', email: 't@school.kr' } }
    this.failSelect = null
    this.failSignIn = false
    this.failUpdateUser = null
    this.signInCalls = []
    this.updateUserCalls = []
    this.calls = []
    this.storageCalls = []
    this.authListeners = []
  }

  seed(table: string, rows: Row[]) {
    this.tables[table] = rows.map((r) => ({ id: newId(), created_at: '', updated_at: '', ...r }))
    return this.tables[table]
  }

  rows(table: string): Row[] {
    return (this.tables[table] ??= [])
  }

  from(table: string) {
    return new Query(this, table)
  }

  auth = {
    getSession: async () => ({ data: { session: this.session }, error: null }),
    onAuthStateChange: (cb: (ev: string, s: unknown) => void) => {
      this.authListeners.push(cb)
      return { data: { subscription: { unsubscribe: () => {} } } }
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      this.signInCalls.push({ email, password })
      if (this.failSignIn) return { data: { session: null }, error: { message: 'Invalid login credentials' } }
      this.session = { user: { id: 'u1', email } }
      this.authListeners.forEach((cb) => cb('SIGNED_IN', this.session))
      return { data: { session: this.session }, error: null }
    },
    updateUser: async (attrs: { password?: string }) => {
      this.updateUserCalls.push(attrs)
      if (this.failUpdateUser) return { data: { user: null }, error: this.failUpdateUser }
      return { data: { user: this.session?.user ?? null }, error: null }
    },
    signOut: async () => {
      this.session = null
      this.authListeners.forEach((cb) => cb('SIGNED_OUT', null))
      return { error: null }
    },
  }

  storage = {
    from: (_bucket: string) => ({
      upload: async (path: string, file: Blob) => {
        this.storageCalls.push({ action: 'upload', args: [path] })
        this.files[path] = file
        return { data: { path }, error: null }
      },
      remove: async (paths: string[]) => {
        this.storageCalls.push({ action: 'remove', args: [paths] })
        paths.forEach((p) => delete this.files[p])
        return { data: [], error: null }
      },
      createSignedUrl: async (path: string, expires: number, opts?: { download?: string }) => {
        this.storageCalls.push({ action: 'createSignedUrl', args: [path, expires, opts] })
        return { data: { signedUrl: `https://signed/${path}` }, error: null }
      },
      download: async (path: string) => {
        this.storageCalls.push({ action: 'download', args: [path] })
        const f = this.files[path]
        return f ? { data: f, error: null } : { data: null, error: { message: 'not found' } }
      },
    }),
  }
}

class Query implements PromiseLike<Result> {
  private action: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private payload: unknown
  private filters: [string, unknown][] = []
  private orders: { col: string; asc: boolean }[] = []
  private singleMode: 'single' | 'maybe' | null = null
  private returning = false
  private onConflict: string | undefined
  private db: FakeSupabase
  private table: string

  constructor(db: FakeSupabase, table: string) {
    this.db = db
    this.table = table
  }

  select(_cols?: string) {
    if (this.action !== 'select') this.returning = true
    return this
  }
  insert(v: unknown) {
    this.action = 'insert'
    this.payload = v
    return this
  }
  update(v: unknown) {
    this.action = 'update'
    this.payload = v
    return this
  }
  upsert(v: unknown, opts?: { onConflict?: string }) {
    this.action = 'upsert'
    this.payload = v
    this.onConflict = opts?.onConflict
    return this
  }
  delete() {
    this.action = 'delete'
    return this
  }
  eq(col: string, v: unknown) {
    this.filters.push([col, v])
    return this
  }
  in(col: string, vs: unknown[]) {
    this.filters.push([col, { in: vs }])
    return this
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending ?? true })
    return this
  }
  limit(_n: number) {
    return this
  }
  range(from: number, to: number) {
    this.rangeFrom = from
    this.rangeTo = to
    return this
  }
  private rangeFrom = 0
  private rangeTo: number | null = null
  maybeSingle() {
    this.singleMode = 'maybe'
    return this
  }
  single() {
    this.singleMode = 'single'
    return this
  }

  private match(r: Row) {
    return this.filters.every(([c, v]) =>
      v && typeof v === 'object' && 'in' in (v as object) ? (v as { in: unknown[] }).in.includes(r[c]) : r[c] === v,
    )
  }

  private run(): Result {
    const rows = this.db.rows(this.table)
    this.db.calls.push({ table: this.table, action: this.action, payload: this.payload })
    if (this.action === 'select') {
      if (this.db.failSelect) return { data: null, error: { message: this.db.failSelect } }
      let out = rows.filter((r) => this.match(r))
      if (this.orders.length) {
        const cmp = (x: unknown, y: unknown) => ((x as never) > (y as never) ? 1 : (x as never) < (y as never) ? -1 : 0)
        out = [...out].sort((a, b) => {
          for (const { col, asc } of this.orders) {
            const c = cmp(a[col], b[col]) * (asc ? 1 : -1)
            if (c) return c
          }
          return 0
        })
      }
      // 실제 PostgREST 처럼 한 번에 최대 1000행
      const end = this.rangeTo === null ? this.rangeFrom + 1000 : Math.min(this.rangeTo + 1, this.rangeFrom + 1000)
      out = out.slice(this.rangeFrom, end)
      return this.finish(out)
    }
    if (this.action === 'insert') {
      const list = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Row[]
      const added = list.map((v) => ({ id: newId(), user_id: 'u1', created_at: '', updated_at: '', ...v }))
      rows.push(...added)
      return this.finish(added)
    }
    if (this.action === 'upsert') {
      const list = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Row[]
      const key = this.onConflict ?? 'id'
      const out = list.map((v) => {
        const keys = key.split(',')
        const existing = rows.find((r) => keys.every((k) => v[k] !== undefined && r[k] === v[k]))
        if (existing) return Object.assign(existing, v)
        const n = { id: newId(), created_at: '', updated_at: '', ...v }
        rows.push(n)
        return n
      })
      return this.finish(out)
    }
    if (this.action === 'update') {
      const hit = rows.filter((r) => this.match(r))
      hit.forEach((r) => Object.assign(r, this.payload))
      return this.finish(hit)
    }
    // delete
    const keep = rows.filter((r) => !this.match(r))
    const gone = rows.filter((r) => this.match(r))
    this.db.tables[this.table] = keep
    return this.finish(gone)
  }

  private finish(out: Row[]): Result {
    if (this.action !== 'select' && !this.returning && !this.singleMode) return { data: null, error: null }
    if (this.singleMode === 'maybe') return { data: out[0] ?? null, error: null }
    if (this.singleMode === 'single') return out[0] ? { data: out[0], error: null } : { data: null, error: { message: 'no rows' } }
    return { data: out, error: null }
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, bad)
  }
}
