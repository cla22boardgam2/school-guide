import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

type Opts = { orderBy?: string; ascending?: boolean }

export type TableApi<T> = {
  rows: T[]
  loading: boolean
  error: string | null
  reload(): Promise<void>
  add(v: Partial<T>): Promise<T>
  addMany(vs: Partial<T>[]): Promise<void>
  update(id: string, v: Partial<T>): Promise<void>
  remove(id: string): Promise<void>
}

export function useTable<T extends { id: string }>(table: string, opts: Opts = {}): TableApi<T> {
  const { orderBy, ascending = true } = opts
  const [rows, setRows] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchRows = useCallback(async () => {
    let q = supabase.from(table).select('*')
    if (orderBy) q = q.order(orderBy, { ascending })
    const { data, error } = await q
    if (error) {
      setError(error.message)
    } else {
      setError(null)
      setRows((data ?? []) as T[])
    }
    setLoading(false)
  }, [table, orderBy, ascending])

  const reload = useCallback(async () => {
    setLoading(true)
    await fetchRows()
  }, [fetchRows])

  useEffect(() => {
    void fetchRows()
  }, [fetchRows])

  const add = useCallback(
    async (v: Partial<T>) => {
      const { data, error } = await supabase.from(table).insert(v as never).select().single()
      if (error) throw new Error(error.message)
      await fetchRows()
      return data as T
    },
    [table, fetchRows],
  )

  const addMany = useCallback(
    async (vs: Partial<T>[]) => {
      if (vs.length === 0) return
      const { error } = await supabase.from(table).insert(vs as never)
      if (error) throw new Error(error.message)
      await fetchRows()
    },
    [table, fetchRows],
  )

  const update = useCallback(
    async (id: string, v: Partial<T>) => {
      const { error } = await supabase.from(table).update(v as never).eq('id', id)
      if (error) throw new Error(error.message)
      await fetchRows()
    },
    [table, fetchRows],
  )

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw new Error(error.message)
      await fetchRows()
    },
    [table, fetchRows],
  )

  return { rows, loading, error, reload, add, addMany, update, remove }
}
