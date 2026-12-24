import { useEffect, useState } from 'react'
import { supabase } from './services/supabase/client'

const labels = { created: 'Adicionado', edited: 'Editado', deleted: 'Excluído' }
export type ExpenseEvent = {
  id: number
  action: keyof typeof labels
  recorded_at: string
  snapshot: { description: string; occurred_at: string; amount: number }
}

export function ExpenseHistory({ local }: { local: ExpenseEvent[] }) {
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<ExpenseEvent[]>([])
  const [status, setStatus] = useState('Carregando…')
  useEffect(() => {
    let current = true
    async function load() {
      setStatus('Carregando…')
      try {
        const client = supabase
        let events = local.slice(page * 30, page * 30 + 31)
        if (client) {
          const { data: auth, error } = await client.auth.getUser()
          if (error || !auth.user) throw new Error('Entre novamente.')
          const result = await client.from('expense_history').select('id,action,recorded_at,snapshot')
            .eq('user_id', auth.user.id).order('id', { ascending: false }).range(page * 30, page * 30 + 30)
          if (result.error) throw result.error
          events = result.data as ExpenseEvent[]
        }
        if (current) { setRows(events); setStatus(events.length ? '' : 'Nenhuma alteração registrada.') }
      } catch { if (current) setStatus('Não foi possível carregar o histórico. Feche e abra novamente.') }
    }
    void load()
    return () => { current = false }
  }, [local, page])
  if (status) return <p role="status">{status}</p>
  return <><ul>{rows.slice(0, 30).map(event => <li key={event.id}>
    <strong>{labels[event.action]} · {event.snapshot.description}</strong>
    <p>{Number(event.snapshot.amount).toLocaleString('pt-BR', {style:'currency',currency:'BRL'})} · Compra em {event.snapshot.occurred_at}</p>
    <small>{new Date(event.recorded_at).toLocaleString('pt-BR')}</small>
  </li>)}</ul><div className="sheet-actions"><button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
  <button disabled={rows.length <= 30} onClick={() => setPage(page + 1)}>Próxima</button></div></>
}
