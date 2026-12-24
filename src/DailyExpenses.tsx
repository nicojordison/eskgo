import { useEffect, useState } from 'react'
import { supabase } from './services/supabase/client'
import type { Transaction } from './types/finance'

const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', {style:'currency', currency:'BRL'})
const cents = (value: number) => Math.round(value * 100)
const today = new Date()
const currentMonth = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0')].join('-')
const usual = ['Alimentação','Moradia','Transporte','Lazer']
type Budget = {name: string; id: string; limit: number}
type Model = {rows: Transaction[]; budgets: Budget[]; owner: string}

async function readMonth(month: string, end: number): Promise<Model> {
  if (!supabase) throw Error('Configure o Supabase para consultar os gastos.')
  const auth = await supabase.auth.getUser()
  if (!auth.data.user) throw Error('Entre novamente para consultar os gastos.')
  const owner = auth.data.user.id
  const period = month + '-01'
  const budgets = await supabase.from('budgets').select('category_id, limit_amount,categories(name)')
    .eq('user_id',owner).eq('period',period)
  if (budgets.error) throw budgets.error
  const rows: Transaction[] = []
  for (let offset=0; ; offset+=500) {
    const result = await supabase.from('transactions').select('*,categories(name),cards(name)')
      .eq('user_id',owner).lt('amount',0).gte('occurred_at',period).lte('occurred_at',month+'-'+end)
      .order('occurred_at',{ascending:false}).order('id').range(offset,offset+499)
    if (result.error) throw result.error
    for (const tx of result.data) rows.push({id:tx.id, name:tx.description, mark:tx.description[0],
      category:tx.category_label || tx.categories?.name || 'Outros', date:tx.occurred_at,
      amount:Number(tx.amount), card:tx.payment_source || tx.cards?.name || 'Dinheiro / Pix', method:tx.payment_method})
    if (result.data.length<500) break
  }
  return {owner, rows, budgets:budgets.data.map(b => ({id:b.category_id, name:(b.categories as unknown as {name:string})?.name || 'Outros',limit:cents(b.limit_amount)}))}
}

export function DailyExpenses({transactions,onDetail,onAdd}: {transactions:Transaction[];onDetail:(tx:Transaction)=>void;onAdd:()=>void}) {
  const [month,setMonth] = useState(currentMonth)
  const [available,setAvailable] = useState<string[]>([])
  const [revision,refresh] = useState(0)
  const [model,setModel] = useState<Model|null>(null)
  const [error,setError] = useState('')
  const [year,number] = month.split('-').map(Number)
  const end = new Date(year,number,0).getDate()
  useEffect(() => {
    let active = true
    setError(''); setModel(null)
    readMonth(month,end).then(data => {if(active) setModel(data)}).catch(() => {
      if(active) setError('Não foi possível consultar este mês.')
    })
    return () => {active=false}
  },[month,end,transactions,revision])

  useEffect(()=>{
    if (!supabase) return
    let active=true
    supabase.from('categories').select('name').eq('kind','expense').then(({data})=>{if(active && data) setAvailable(data.map(c=>c.name))})
    return ()=>{active=false}
  },[transactions])
  const rows = model?.rows ?? []
  const sum = (items:Transaction[])=>items.reduce((n,r)=>n-cents(r.amount),0)
  const budgets = model?.budgets ?? []
  const names = [...new Set([...usual,...available,...rows.map(r=>r.category),...budgets.map(b=>b.name)])]
  const [picker,setPicker] = useState(false)
  const [pickerYear,setPickerYear] = useState(year)
  const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
  const colors = ['#e5ffb5','#d8ccfa','#84c6bf','#ffcda9','#a6baff','#efb3df']
  const max = Math.max(1,...names.map(name=>sum(rows.filter(r=>r.category===name))))
  return <section className="page-view daily">
    <div className="page-heading"><h1>Gastos diários</h1></div>
    <div className="daily-toolbar"><div className="month-picker">
      <span className="field-label">Mês/Ano</span>
      <button className="text-field month-trigger" aria-expanded={picker} onClick={()=>{setPicker(!picker);setPickerYear(year)}}>{months[number-1]}/{year}<span>⌄</span></button>
      {picker && <div className="month-menu"><div><button onClick={()=>setPickerYear(y=>y-1)} aria-label="Ano anterior">‹</button><strong>{pickerYear}</strong><button onClick={()=>setPickerYear(y=>y+1)} aria-label="Próximo ano">›</button><button onClick={()=>setPicker(false)}>Fechar</button></div>
        {months.map((m,i)=><button key={m} className={i+1===number && year===pickerYear?'selected':''} onClick={()=>{setMonth(pickerYear+'-'+String(i+1).padStart(2,'0'));setPicker(false)}}>{m}</button>)}</div>}
    </div><button className="button-lime" onClick={onAdd}>＋ Adicionar gasto</button></div>
    {error && <p role="alert">{error} {!model && <button onClick={()=>refresh(n=>n+1)}>Tentar novamente</button>}</p>}
    {!model && !error && <p role="status">Carregando gastos…</p>}
    {model && <>
      <section className="panel consolidated-panel"><h2>Visão consolidada</h2>
        <div className="consolidated-grid">{names.map((name,i)=>{
          const used=sum(rows.filter(r=>r.category===name))
          return <div className="consolidated-category" key={name}><strong>{name}</strong><small>{money(used)} gastos</small>
            <div className="consolidated-track" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={max} aria-valuenow={used}><span style={{width:(used/max*100)+'%',background:colors[i%colors.length]}}/></div></div>
        })}</div>
      </section>
      <section className="panel transactions-panel"><h2>Lançamentos</h2>
        {!rows.length && <p className="detail-muted">Nenhum gasto neste mês.</p>}
        {rows.map(tx=><button className="transaction-row" key={tx.id} onClick={()=>onDetail(tx)}>
          <span className="transaction-info"><strong>{tx.name}</strong><small>{tx.date.split('-').reverse().join('/')} · {tx.category} · {[tx.card,tx.method].filter(Boolean).join(' · ')}</small></span>
          <strong>{money(-cents(tx.amount))}</strong></button>)}
      </section>
    </>}
  </section>
}
