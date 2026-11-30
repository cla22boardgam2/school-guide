import { supabase } from './supabase'

const PAGE = 1000 // Supabase(PostgREST)는 한 번에 최대 1000행만 준다

/** 1000행이 넘어도 전부 가져온다. */
export async function selectAll<T>(
  table: string,
  orderBy?: string,
  ascending = true,
  tieBreaker: string | null = 'id',
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select('*')
    if (orderBy) q = q.order(orderBy, { ascending })
    if (tieBreaker && orderBy !== tieBreaker) q = q.order(tieBreaker, { ascending: true })
    const { data, error } = await q.range(from, from + PAGE - 1)
    if (error) return { data: null, error }
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < PAGE) return { data: out, error: null }
  }
}
