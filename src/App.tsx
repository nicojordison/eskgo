import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown,
  ChevronRight, CircleHelp, CreditCard, Ellipsis, Eye, EyeOff,
  Home, LogOut, Plus, Receipt, Settings2, Sparkles, Target, Trash2, Wallet, X,
} from 'lucide-react'
import { FixedBills } from './FixedBills'
import { DailyExpenses } from './DailyExpenses'
import { ExpenseHistory, type ExpenseEvent } from './ExpenseHistory'
import { AuthScreen } from './features/auth/AuthScreen'
import { InvoiceScreen } from './features/invoice/InvoiceScreen'
import { AssistantScreen } from './features/assistant/AssistantScreen'
import type { CardData, Goal, Transaction } from './types/finance'
import { supabase } from './services/supabase/client'

type View = 'fixed' | 'daily' | 'auth' | 'home' | 'cards' | 'goals' | 'invoice' | 'assistant'

const currency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
const parseMoney = (value: string) => Number(value.replace(/\./g, '').replace(',', '.'))
const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
function dateInputValue(label: string | undefined, today: string) {
  if (label && /^\d{4}-\d{2}-\d{2}$/.test(label)) return label
  const now = new Date(`${today}T12:00:00`)
  if (!label || label.startsWith('Hoje')) return today
  if (label.startsWith('Ontem')) { now.setDate(now.getDate() - 1); return localDateValue(now) }
  const match = label.match(/^(\d{1,2})\s+([a-zç]{3})/i)
  const month = match ? monthNames.indexOf(match[2].toLowerCase()) : -1
  if (match && month >= 0) return localDateValue(new Date(now.getFullYear(), month, Number(match[1]), 12))
  return today
}
function localDateValue(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
const startingTransactions: Transaction[] = [
  { id: 1, name: 'Mercado Pão de Açúcar', category: 'Alimentação', date: 'Hoje, 10:42', amount: -184.72, mark: 'P', card: 'Principal' },
  { id: 2, name: 'Netflix', category: 'Assinaturas', date: 'Hoje, 08:15', amount: -44.90, mark: 'N', card: 'Salário' },
  { id: 3, name: 'Uber', category: 'Transporte', date: 'Ontem, 19:30', amount: -32.80, mark: 'U', card: 'Principal' },
  { id: 4, name: 'Restaurante Cora', category: 'Alimentação', date: 'Ontem, 13:05', amount: -86.00, mark: 'C', card: 'Viagem' },
]
const initialCards: CardData[] = [
  { id: 1, name: 'Principal', last4: '4552', total: 1284, color: 'lilac', limit: 3000, due: 8 },
  { id: 2, name: 'Salário', last4: '6917', total: 640, color: 'peach', limit: 2500, due: 12 },
  { id: 3, name: 'Viagem', last4: '1180', total: 98, color: 'teal', limit: 1800, due: 27 },
]
const initialGoals: Goal[] = [
  { id: 1, name: 'Viagem ao Japão', saved: 13600, target: 20000, date: 'Dez 2027' },
  { id: 2, name: 'Reserva', saved: 7200, target: 10000 },
  { id: 3, name: 'Curso', saved: 2700, target: 3000 },
  { id: 4, name: 'Carro novo', saved: 9600, target: 40000 },
]

export default function App() {
  const [view, setView] = useState<View>('auth')
  const [viewHistory, setViewHistory] = useState<View[]>([])
  const [userName, setUserName] = useState('Vinícius')
  const [transactions, setTransactions] = useState<Transaction[]>(supabase ? [] : startingTransactions)
  const [cards, setCards] = useState(initialCards)
  const [goals, setGoals] = useState(initialGoals)
  const [sheet, setSheet] = useState<'expense' | 'card' | 'card-edit' | 'goal' | 'goal-edit' | 'save' | 'contribution-edit' | 'budget' | 'account' | 'transaction' | 'history' | 'allExpenses' | null>(null)
  const [activeTransaction, setActiveTransaction] = useState<Transaction | null>(null)
  const [activeCard, setActiveCard] = useState<CardData | null>(null)
  const [activeGoal, setActiveGoal] = useState<Goal | null>(null)
  const [contributions, setContributions] = useState<{id:string|number;goalId:string|number;amount:number;date:string}[]>(initialGoals.map((goal) => ({ id: goal.id, goalId: goal.id, amount: goal.saved, date: 'Saldo inicial' })))
  const [activeContribution, setActiveContribution] = useState<{id:string|number;goalId:string|number;amount:number;date:string} | null>(null)
  const [selectedCard, setSelectedCard] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [toast, setToast] = useState('')
  const [saveGoal, setSaveGoal] = useState<Goal | null>(null)
  const [localHistory, setLocalHistory] = useState<ExpenseEvent[]>([])
  const [saving, setSaving] = useState(false)
  const [expenseError, setExpenseError] = useState('')
  const [expenseCategories,setExpenseCategories] = useState<string[]>(['Alimentação','Moradia','Transporte','Lazer','Assinaturas','Saúde','Outros'])
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUserName(data.session.user.user_metadata?.name || data.session.user.email?.split('@')[0] || 'Vinícius')
        setAuthenticated(true)
        setView('home')
      }
    })
  }, [])

  useEffect(() => { setExpenseError('') }, [sheet])
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600) }
  const hydrateRemote = async () => {
      if (!supabase) return
      const {data: session} = await supabase.auth.getUser()
      if (!session.user) return
      const owner = session.user.id
      const categoryResult = await supabase.from('categories').select('name').eq('kind','expense')
      if (!categoryResult.error && categoryResult.data) setExpenseCategories([...new Set(['Alimentação','Moradia','Transporte','Lazer',...categoryResult.data.map(c=>c.name)])])
      const [cardsResult, goalsResult, transactionsResult] = await Promise.all([
        supabase.from('cards').select('*').eq('user_id', owner).order('created_at'),
        supabase.from('goals').select('*, goal_contributions(*)').eq('user_id', owner).order('created_at'),
        supabase.from('transactions').select('*, categories(name), cards(name)').eq('user_id', owner).order('occurred_at', { ascending: false }),
      ])
      if (cardsResult.error || goalsResult.error || transactionsResult.error) notify(`Falha ao sincronizar Supabase: ${cardsResult.error?.message || goalsResult.error?.message || transactionsResult.error?.message}`)
      const remoteCards = cardsResult.data
      const remoteGoals = goalsResult.data
      const remoteTransactions = transactionsResult.data
      if (remoteCards?.length || remoteGoals?.length || remoteTransactions?.length) notify(`Supabase sincronizado: ${remoteTransactions?.length || 0} lançamentos`)
      if (remoteCards?.length) setCards(remoteCards.map((card) => ({ id: card.id, name: card.name, last4: card.last_four, total: 0, color: 'lilac', limit: Number(card.credit_limit), due: card.due_day })))
      if (remoteGoals?.length) setGoals(remoteGoals.map((goal) => ({ id: goal.id, name: goal.name, saved: (goal.goal_contributions || []).reduce((sum: number, item: { amount: number }) => sum + Number(item.amount), 0), target: Number(goal.target_amount), date: goal.target_date || undefined })))
      if (remoteTransactions) setTransactions(remoteTransactions.map((tx) => ({ id: tx.id, name: tx.description, category: tx.category_label || tx.categories?.name || 'Outros', date: tx.occurred_at, amount: Number(tx.amount), mark: tx.description[0]?.toUpperCase() || '•', card: tx.payment_source || tx.cards?.name || 'Dinheiro / Pix', method: tx.payment_method || undefined })))
  }

  useEffect(() => {
    if (authenticated) void hydrateRemote()
  }, [authenticated])

  const spendingDelta = useMemo(() => transactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0) - startingTransactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0), [transactions])
  const monthTotal = 2340 + spendingDelta
  const balance = 14500 - spendingDelta
  const openExpense = () => { setActiveTransaction(null); setSheet('expense') }
  async function changeExpense(tx: Transaction, action: ExpenseEvent['action']) {
    if (saving || (action === 'deleted' && !window.confirm('Excluir este gasto e manter o registro no histórico?'))) return
    setSaving(true)
    setExpenseError('')
    try {
      let saved = tx
      if (supabase) {
        const { data, error } = await supabase.auth.getUser()
        if (error || !data.user) throw new Error('Entre novamente para salvar.')
        const owner = data.user.id
        const cardId = cards.find(card => card.name === tx.card && typeof card.id === 'string')?.id
        const values = { description: tx.name, occurred_at: tx.date, amount: tx.amount,
          category_label: tx.category, payment_source: tx.card, payment_method: tx.method,
          card_id: cardId ?? null }
        const table = supabase.from('transactions')
        const operation = action === 'created' ? table.insert({ ...values, user_id: owner })
          : action === 'edited' ? table.update({ ...values, ...(activeTransaction?.category !== tx.category ? {category_id: null} : {}) }).eq('id', tx.id).eq('user_id', owner)
          : table.delete().eq('id', tx.id).eq('user_id', owner)
        const result = await operation.select('id').single()
        if (result.error) throw new Error('Não foi possível confirmar a alteração no banco. Confira sua conexão e tente novamente.')
        saved = { ...tx, id: result.data.id }
      } else {
        setLocalHistory(rows => [{id: Date.now(), action, recorded_at: new Date().toISOString(),
          snapshot: {description: tx.name, occurred_at: tx.date, amount: tx.amount}}, ...rows])
      }
      setTransactions(rows => {
        const rest = rows.filter(row => row.id !== saved.id)
        return action === 'deleted' ? rest : [saved, ...rest].sort((a,b) => b.date.localeCompare(a.date))
      })
      const previous = action === 'created' ? null : activeTransaction
      setCards(rows => rows.map(card => ({...card, total: Math.max(0, card.total
        - (previous?.card === card.name ? Math.abs(previous.amount) : 0)
        + (action !== 'deleted' && saved.card === card.name ? Math.abs(saved.amount) : 0))})))
      setSheet(null)
      setActiveTransaction(null)
      notify(action === 'created' ? 'Gasto adicionado' : action === 'edited' ? 'Gasto atualizado' : 'Gasto excluído')
    } catch (error) { setExpenseError(error instanceof Error ? error.message : 'Falha ao salvar o gasto.') }
    finally { setSaving(false) }
  }
  const addInvoiceTransactions = (rows: Transaction[]) => {
    const stamp = Date.now()
    const added = rows.map((row, index) => ({ ...row, id: stamp + index }))
    setTransactions((current) => [...added, ...current])
    setCards((current) => current.map((card) => card.name === 'Principal' ? { ...card, total: card.total + added.filter((row) => row.card === card.name).reduce((sum, row) => sum + Math.abs(row.amount), 0) } : card))
    setViewHistory([])
    setView('home')
    notify(`${rows.length} lançamentos adicionados à home`)
  }
  const navigate = (next: View) => { setViewHistory((history) => [...history, view]); setView(next); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const goBack = () => { const previous = viewHistory[viewHistory.length - 1]; setViewHistory((history) => history.slice(0, -1)); setView(previous ?? 'home'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const goHome = () => { setViewHistory([]); setView('home'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const enterDemo = async (name: string, email: string, password: string, mode: 'login' | 'signup') => {
    if (!supabase) { setUserName(name); setAuthenticated(true); setViewHistory([]); setView('home'); return }
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { name } } })
    if (result.error) return result.error.message
    if (mode === 'signup' && !result.data.session) return 'Confira seu e-mail para confirmar o cadastro.'
    if (!result.data.user) return 'Não foi possível criar a sessão.'
    setUserName(name || result.data.user.email?.split('@')[0] || 'Vinícius'); await hydrateRemote(); setAuthenticated(true); setViewHistory([]); setView('home')
  }

  if (view === 'auth' || !authenticated) return <AuthScreen onEnter={enterDemo} />

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={goHome} aria-label="Eskgo, início"><span className="brand-mark">e</span><span>eskgo</span></button>
      <nav className="desktop-nav" aria-label="Navegação principal">
        <button className={view === 'home' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('home')}>Visão geral</button>
        <button className={view === 'daily' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('daily')}>Gastos diários</button>
        <button className={view === 'fixed' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('fixed')}>Contas fixas</button>
        <button className={view === 'goals' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('goals')}>Metas</button>
        <button className={view === 'cards' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('cards')}>Cartões</button>
      </nav>
      <button className="profile-button" onClick={() => setSheet('account')} aria-label="Abrir conta">
        <span className="avatar">{userName[0]?.toLocaleUpperCase('pt-BR')}</span><span className="profile-copy"><small>Bem-vindo de volta,</small><strong>{userName}</strong></span><ChevronDown size={15} className="profile-chevron" />
      </button>
    </header>

    <main className="main-content">
      {view === 'home' && <>
        <div className="welcome-row"><div><p className="eyebrow">SÁBADO, 21 DE NOVEMBRO</p><h1>Olá, {userName} <span className="wave">✳</span></h1><p className="welcome-sub">Aqui está um resumo do seu dinheiro.</p></div><button className="account-mobile" onClick={() => setSheet('account')} aria-label="Conta"><span className="avatar">{userName[0]?.toLocaleUpperCase('pt-BR')}</span></button></div>
        <section className="hero-grid">
          <div className="balance-card">
            <div className="balance-top"><span className="brand-word">eskgo<span className="brand-dot">.</span></span><button className="icon-button on-hero" onClick={() => setHidden(!hidden)} aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'}>{hidden ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
            <div className="balance-label">Seu saldo</div><div className="balance-value">{hidden ? '••••••' : currency(balance)}</div>
            <div className="balance-bottom"><span><i className="live-dot" /> Atualizado agora</span><span className="hero-arrow"><ArrowUpRight size={16} /> +8,4% este mês</span></div>
            <div className="hero-orb orb-one"/><div className="hero-orb orb-two"/>
          </div>
          <div className="month-card panel">
            <div className="section-heading compact"><div><p className="eyebrow">FINANÇAS · NOVEMBRO</p><h2>Este mês</h2></div><button className="round-button" onClick={() => navigate('goals')} aria-label="Ver metas"><ChevronRight size={18}/></button></div>
            <div className="month-amount">{currency(monthTotal)}</div><p className="month-compare"><span className="compare-pill">↓ 12%</span> em relação a outubro</p>
            <div className="month-bars" aria-label="Gastos por semana"><span style={{height:'42%'}}/><span style={{height:'65%'}}/><span style={{height:'54%'}}/><span style={{height:'82%'}}/><span style={{height:'58%'}}/><span style={{height:'72%'}}/><span style={{height:'39%'}}/><span style={{height:'68%'}}/><span style={{height:'49%'}}/><span style={{height:'89%'}}/><span style={{height:'60%'}}/><span className="bar-current" style={{height:'34%'}}/></div>
            <div className="month-caption"><span>01 nov</span><span>Hoje, 21 nov</span></div>
          </div>
        </section>

        <div className="shortcut-row">
          <button className="shortcut primary" onClick={openExpense}><span className="shortcut-icon"><Plus size={20}/></span><span>Adicionar gasto</span><ArrowUpRight size={16} className="shortcut-end"/></button>
          <button className="shortcut" onClick={() => navigate('daily')}><span className="shortcut-icon peach-icon"><Receipt size={19}/></span><span>Gastos diários</span><ChevronRight size={16} className="shortcut-end"/></button>
          <button className="shortcut" onClick={() => navigate('cards')}><span className="shortcut-icon lilac-icon"><CreditCard size={19}/></span><span>Meus cartões</span><ChevronRight size={16} className="shortcut-end"/></button>
          <button className="shortcut" onClick={() => navigate('goals')}><span className="shortcut-icon peach-icon"><Target size={19}/></span><span>Minhas metas</span><ChevronRight size={16} className="shortcut-end"/></button>
        </div>

        <section className="home-lower">
          <div className="panel transactions-panel">
            <div className="section-heading"><div><p className="eyebrow">SEU DINHEIRO EM MOVIMENTO</p><h2>Transações recentes</h2></div><button className="text-link" onClick={() => setSheet('allExpenses')}>Ver todas <ArrowUpRight size={14}/></button></div>
            <div className="transaction-list">{transactions.slice(0, 5).map((tx) => <TransactionRow key={tx.id} tx={tx} onClick={() => { setActiveTransaction(tx); setSheet('transaction') }} />)}</div>
            {transactions.length === 0 && <div className="empty-state"><span className="empty-icon"><Wallet size={22}/></span><strong>Seu mês começa aqui</strong><p>Adicione o primeiro gasto para acompanhar seu dinheiro.</p><button className="button-lime small" onClick={openExpense}>Adicionar gasto</button></div>}
          </div>
          <div className="side-stack">
            <div className="panel categories-panel"><div className="section-heading"><div><p className="eyebrow">VISÃO DO MÊS</p><h2>Onde você gastou</h2></div><span className="more-dot"><Ellipsis size={20}/></span></div>
              <CategoryBar name="Moradia" value="R$ 980" percent={82} color="lime"/><CategoryBar name="Alimentação" value="R$ 720" percent={64} color="lilac"/><CategoryBar name="Transporte" value="R$ 390" percent={42} color="peach"/>
              <button className="category-foot" onClick={() => navigate('daily')}>Ver orçamento do mês <ArrowUpRight size={14}/></button>
            </div>
            <button className="goal-peek" onClick={() => navigate('goals')}><div className="goal-peek-icon"><Target size={21}/></div><div className="goal-peek-copy"><span>SEU FOCO</span><strong>Viagem ao Japão</strong><small>68% da meta alcançada</small></div><div className="mini-ring"><span>68%</span></div></button>
            <button className="assistant-insight" onClick={() => navigate('assistant')}><span className="assistant-insight-icon"><Sparkles size={17}/></span><span><small>INSIGHT DO ESKGO</small><b>R$ 120 a mais para sua viagem</b><em>Entenda seus gastos com o assistente</em></span><ArrowRight size={16}/></button>
          </div>
        </section>
      </>}

      {view === 'cards' && <section className="page-view"><PageHeading kicker="SUA CARTEIRA" title="Cartões" subtitle="Seus cartões, organizados em um só lugar." action={<button className="button-lime" onClick={() => { setActiveCard(null); setSheet('card') }}><Plus size={18}/> Novo cartão</button>} />
        <div className="cards-layout"><div className="wallet-stack">{cards.map((card, index) => <button key={card.id} className={`wallet-card ${card.color} ${selectedCard === index ? 'selected' : ''}`} onClick={() => setSelectedCard(index)} style={{ zIndex: cards.length - index, transform: `translateY(${index * 26}px) scale(${1 - index * 0.035})` }}><div className="wallet-card-top"><span className="brand-word">eskgo<span className="brand-dot">.</span></span><span className="card-chip"/></div><span className="wallet-card-label">{card.name}</span><strong>{currency(card.total)}</strong><div className="wallet-card-bottom"><span>•••• {card.last4}</span><span>VENCE EM {card.due} DIAS</span></div></button>)}</div>
          <div className="panel card-details"><p className="eyebrow">FATURA ATUAL</p><h2>{cards[selectedCard]?.name}</h2><div className="detail-total">{currency(cards[selectedCard]?.total ?? 0)}</div><div className="limit-caption"><span>Limite usado</span><strong>{Math.round(((cards[selectedCard]?.total ?? 0) / (cards[selectedCard]?.limit ?? 1)) * 100)}%</strong></div><div className="progress-track"><span style={{width:`${Math.min(((cards[selectedCard]?.total ?? 0) / (cards[selectedCard]?.limit ?? 1)) * 100, 100)}%`}}/></div><p className="detail-muted">de {currency(cards[selectedCard]?.limit ?? 0)} de limite</p><div className="due-row"><CalendarDays size={18}/><span>Próximo vencimento</span><strong>Em {cards[selectedCard]?.due} dias</strong></div><div className="sheet-actions"><button className="outline-button" onClick={() => { setActiveCard(cards[selectedCard]); setSheet('card-edit') }}><Settings2 size={17}/> Editar</button><button className="outline-button delete-action" onClick={() => { const card=cards[selectedCard]; const linked=transactions.some((tx)=>tx.card===card?.name); if(linked){notify('Este cartão tem lançamentos; arquive-o após migrar os vínculos.');return} setCards((current)=>current.filter((item)=>item.id!==card?.id));setSelectedCard(0);notify('Cartão removido') }}><Trash2 size={16}/> Excluir</button></div></div></div>
        <section className="panel upcoming-panel"><div className="section-heading"><div><p className="eyebrow">ORGANIZAÇÃO</p><h2>Próximas faturas</h2></div><span className="upcoming-label">NOVEMBRO</span></div>{cards.map((card) => <div className="upcoming-row" key={card.id}><span className={`tiny-card ${card.color}`}><CreditCard size={16}/></span><div><strong>{card.name}</strong><small>•••• {card.last4} · vence em {card.due} dias</small></div><b>{currency(card.total)}</b></div>)}</section>
      </section>}

      {view === 'goals' && <section className="page-view"><PageHeading kicker="SEU PLANO, NO SEU TEMPO" title="Metas" subtitle="Acompanhe o mês e tudo o que você está construindo." action={<button className="button-lime" onClick={() => setSheet('goal')}><Plus size={18}/> Nova meta</button>} />
        <div>
          <div className="panel savings-panel"><div className="section-heading"><div><p className="eyebrow">UM POUCO DE CADA VEZ</p><h2>Guardando para</h2></div><button className="round-button" onClick={() => setSheet('goal')} aria-label="Nova meta"><Plus size={19}/></button></div>
            {goals.map((goal, index) => { const pct = Math.min(Math.round(goal.saved / goal.target * 100), 100); return <div className={index === 0 ? 'featured-goal' : 'saving-row'} key={goal.id}><div className="saving-top"><span className="goal-emoji">{['✈','◉','✳','⌂'][index % 4]}</span><div className="saving-info"><strong>{goal.name}</strong><small>{goal.date || `${currency(goal.saved)} guardados`}</small></div><span className="saving-pct">{pct}%</span></div><div className="progress-track"><span style={{width:`${pct}%`}}/></div><div className="sheet-actions"><button className="outline-button" onClick={() => { setActiveGoal(goal); setSheet('goal-edit') }}>Editar meta</button><button className="outline-button delete-action" onClick={() => { if(window.confirm(`Excluir a meta “${goal.name}” e seu histórico de contribuições?`)){setGoals((current)=>current.filter((item)=>item.id!==goal.id));setContributions((current)=>current.filter((item)=>item.goalId!==goal.id));notify('Meta excluída')} }}>Excluir</button><button className="button-lime small" onClick={() => { setSaveGoal(goal); setSheet('save') }}><Plus size={15}/> Guardar</button></div><div className="contribution-list"><small>Histórico de valores guardados</small>{contributions.filter((item)=>item.goalId===goal.id).map((item)=><div key={item.id}><span>{item.date}</span><strong>{currency(item.amount)}</strong><button className="text-link" onClick={()=>{setActiveContribution(item);setSheet('contribution-edit')}}>Editar</button><button className="text-link delete-action" onClick={()=>{if(window.confirm('Excluir esta contribuição?')){setContributions((current)=>current.filter((row)=>row.id!==item.id));setGoals((current)=>current.map((g)=>g.id===goal.id?{...g,saved:Math.max(0,g.saved-item.amount)}:g));notify('Contribuição removida')}}}>Excluir</button></div>)}</div>{index === 0 && <div className="featured-bottom"><div><strong>{currency(goal.saved)}</strong><small>de {currency(goal.target)}</small></div></div>}</div> })}
          </div></div>
        <button className="assistant-insight goals-insight" onClick={() => navigate('assistant')}><span className="assistant-insight-icon"><Sparkles size={19}/></span><span><small>ASSISTENTE ESKGO · SEU PRÓXIMO PASSO</small><b>Cancelando duas assinaturas, você guarda mais R$ 320.</b><em>Ver a análise com seus dados <ArrowRight size={14}/></em></span><div className="insight-number">+R$ 320</div></button>
      </section>}

      {view === 'fixed' && <FixedBills onPayment={async (name,amount,date,id)=>{
        const tx:Transaction={id,name,amount:-amount,date,category:'Contas fixas',card:'Dinheiro / Pix',mark:name[0]||'C'}
        if(supabase){
          const {data,error}=await supabase.auth.getUser()
          if(error||!data.user) throw Error('Sessão expirada')
          const marker='fixed-bill:'+id; const existing=await supabase.from('transactions').select('id').eq('user_id',data.user.id).eq('notes',marker).maybeSingle()
          if(existing.error) throw existing.error
          if(existing.data?.id){tx.id=existing.data.id;setTransactions(rows=>rows.some(row=>String(row.id)===String(tx.id))?rows:[tx,...rows]);return String(tx.id)}
          const result=await supabase.from('transactions').insert({user_id:data.user.id,description:name,amount:-amount,occurred_at:date,category_label:'Contas fixas',payment_source:tx.card,notes:marker}).select('id').single()
          if(result.error) throw result.error
          tx.id=result.data.id
        }
        setTransactions(rows=>[tx,...rows])
        return String(tx.id)
      }} onUndo={async id=>{
        if(supabase){
          const {data,error}=await supabase.auth.getUser()
          if(error||!data.user) throw Error('Sessão expirada')
          const result=await supabase.from('transactions').delete().eq('id',id).eq('user_id',data.user.id).select('id').single()
          if(result.error) throw result.error
        }
        setTransactions(rows=>rows.filter(tx=>String(tx.id)!==id))
      }}/>}
      {view === 'daily' && <DailyExpenses transactions={transactions} onAdd={openExpense}
        onDetail={tx => { setActiveTransaction(tx); setSheet('transaction') }}/>}
      {view === 'invoice' && <InvoiceScreen onBack={goBack} onConfirm={addInvoiceTransactions}/>}
      {view === 'assistant' && <AssistantScreen onBack={goBack} monthTotal={monthTotal} onToast={notify}/>}
    </main>

    {!['invoice', 'assistant'].includes(view) && <nav className="mobile-nav" aria-label="Navegação móvel"><button className={view === 'home' ? 'mobile-nav-item selected' : 'mobile-nav-item'} onClick={goHome}><Home size={19}/><span>Início</span></button><button className={view === 'daily' ? 'mobile-nav-item selected' : 'mobile-nav-item'} onClick={()=>navigate('daily')}><Receipt size={20}/><span>Gastos diários</span></button><button className={view === 'fixed' ? 'mobile-nav-item selected' : 'mobile-nav-item'} onClick={()=>navigate('fixed')}><CalendarDays size={19}/><span>Contas fixas</span></button><button className={view === 'goals' ? 'mobile-nav-item selected' : 'mobile-nav-item'} onClick={()=>navigate('goals')}><Target size={19}/><span>Metas</span></button><button className={view === 'cards' ? 'mobile-nav-item selected' : 'mobile-nav-item'} onClick={()=>navigate('cards')}><CreditCard size={19}/><span>Cartões</span></button></nav>}
    {toast && <div className="toast"><span className="toast-check"><Check size={14}/></span>{toast}</div>}
    {sheet && <Sheet onClose={() => { if (!saving) setSheet(null) }}>
      {sheet === 'allExpenses' && <div className="sheet-content"><SheetHead kicker="GASTOS" title="Todos os lançamentos" onClose={() => setSheet(null)}/>
        <button className="outline-button" onClick={() => setSheet('history')}>Histórico de alterações</button>
        {!transactions.length && <p>Nenhum gasto registrado.</p>}
        {transactions.map(tx => <TransactionRow key={tx.id} tx={tx} onClick={() => {setActiveTransaction(tx); setSheet('transaction')}}/>)}</div>}
      {sheet === 'history' && <div className="sheet-content"><SheetHead kicker="GASTOS" title="Histórico de alterações" onClose={() => setSheet('allExpenses')}/><ExpenseHistory local={localHistory}/></div>}
      {expenseError && (sheet === 'expense' || sheet === 'transaction') && <p role="alert">{expenseError}</p>}
      {sheet === 'expense' && <ExpenseForm categories={expenseCategories} onCreateCategory={async (name) => {
        if (supabase) {
          const {data,error}=await supabase.auth.getUser(); if(error || !data.user) throw Error('Entre novamente.')
          const result=await supabase.from('categories').insert({name,kind:'expense',user_id:data.user.id}).select('id').single()
          if(result.error) throw Error('Não foi possível criar a categoria.')
        }
        setExpenseCategories(current=>[...new Set([...current,name])])
      }} cards={cards} initial={activeTransaction ?? undefined} onCancel={() => setSheet(null)} busy={saving} onSave={tx => void changeExpense(tx, activeTransaction ? 'edited' : 'created')}/>}
      {sheet === 'card' && <CardForm onCancel={() => setSheet(null)} onSave={async (card) => { let id: string | number = Date.now(); if (supabase) { const { data: user } = await supabase.auth.getUser(); if (user.user) { const { data, error } = await supabase.from('cards').insert({ user_id: user.user.id, name: card.name, last_four: card.last4, credit_limit: card.limit, closing_day: 1, due_day: card.due }).select().single(); if (error) notify(`Não foi possível salvar no Supabase: ${error.message}`); if (data) id = data.id } } setCards((current) => [...current, { ...card, id, total: 0, color: ['lilac','peach','teal'][current.length % 3] }]); setSheet(null); notify('Cartão adicionado') }}/>} 
      {sheet === 'card-edit' && activeCard && <CardForm initial={activeCard} onCancel={() => setSheet(null)} onSave={(card) => { setCards((current) => current.map((item)=>item.id===activeCard.id?{...item,...card}:item)); setSheet(null); notify('Cartão atualizado') }}/>} 
      {sheet === 'goal' && <GoalForm onCancel={() => setSheet(null)} onSave={async (goal) => { let id: string | number = Date.now(); if (supabase) { const { data: user } = await supabase.auth.getUser(); if (user.user) { const { data, error } = await supabase.from('goals').insert({ user_id: user.user.id, name: goal.name, target_amount: goal.target, target_date: goal.date ? new Date(goal.date).toISOString().slice(0, 10) : null }).select().single(); if (error) notify(`Não foi possível salvar no Supabase: ${error.message}`); if (data) id = data.id } } setGoals((current) => [...current, { ...goal, id }]); setContributions((current)=>[...current,{id,goalId:id,amount:0,date:'Saldo inicial'}]); setSheet(null); notify('Meta criada') }}/>} 
      {sheet === 'goal-edit' && activeGoal && <GoalForm initial={activeGoal} onCancel={() => setSheet(null)} onSave={(goal) => { setGoals((current)=>current.map((item)=>item.id===activeGoal.id?{...item,...goal,saved:item.saved}:item)); setSheet(null); notify('Meta atualizada') }}/>} 
      {sheet === 'save' && saveGoal && <SaveForm goal={saveGoal} onCancel={() => setSheet(null)} onSave={async (amount) => { const id=Date.now(); if (supabase && typeof saveGoal.id === 'string') { const { data: user } = await supabase.auth.getUser(); if (user.user) { const { error } = await supabase.from('goal_contributions').insert({ user_id: user.user.id, goal_id: saveGoal.id, amount, contributed_at: new Date().toISOString().slice(0, 10) }); if (error) notify(`Não foi possível salvar no Supabase: ${error.message}`) } } setContributions((current)=>[...current,{id,goalId:saveGoal.id,amount,date:new Date().toLocaleDateString('pt-BR')}]); setGoals((current) => current.map((goal) => goal.id === saveGoal.id ? { ...goal, saved: goal.saved + amount } : goal)); setSheet(null); notify('Contribuição registrada') }}/>} 
      {sheet === 'contribution-edit' && activeContribution && <SaveForm goal={goals.find((g)=>g.id===activeContribution.goalId)!} initialAmount={activeContribution.amount} title="Editar contribuição" onCancel={() => setSheet(null)} onSave={(amount) => { setContributions((current)=>current.map((row)=>row.id===activeContribution.id?{...row,amount}:row));setGoals((current)=>current.map((g)=>g.id===activeContribution.goalId?{...g,saved:Math.max(0,g.saved-activeContribution.amount+amount)}:g));setSheet(null);notify('Contribuição atualizada') }}/>} 
      {sheet === 'account' && <div className="sheet-content"><div className="sheet-grab"/><div className="sheet-title-row"><div><p className="eyebrow">SUA CONTA</p><h2>Seu espaço</h2></div><button className="icon-button" onClick={() => setSheet(null)}><X size={20}/></button></div><div className="account-card"><span className="avatar large">{userName[0]?.toLocaleUpperCase('pt-BR')}</span><div><strong>{userName}</strong><small>conta conectada ao Supabase</small></div></div><button className="account-option" onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={18}/> : <EyeOff size={18}/>}<span>{hidden ? 'Mostrar saldo' : 'Ocultar saldo'}</span><ChevronRight size={17}/></button><button className="account-option" onClick={() => notify('Tudo certo por aqui')}><CircleHelp size={18}/><span>Ajuda</span><ChevronRight size={17}/></button><button className="account-option logout" onClick={async () => { if (supabase) await supabase.auth.signOut(); setTransactions(supabase ? [] : startingTransactions); setLocalHistory([]); setSheet(null); setAuthenticated(false); setViewHistory([]); setView('auth'); notify('Você saiu da sua conta') }}><LogOut size={18}/><span>Sair da conta</span><ChevronRight size={17}/></button><p className="account-version">Eskgo · versão 1.0</p></div>}
      {sheet === 'transaction' && activeTransaction && <div className="sheet-content"><div className="sheet-grab"/><div className="sheet-title-row"><div><p className="eyebrow">DETALHE DA COMPRA</p><h2>{activeTransaction.name}</h2></div><button className="icon-button" onClick={() => setSheet(null)}><X size={20}/></button></div><div className="tx-detail-amount">− {currency(Math.abs(activeTransaction.amount))}</div><div className="tx-detail-lines"><div><span>Categoria</span><strong>{activeTransaction.category}</strong></div><div><span>Cartão</span><strong>{activeTransaction.card}</strong></div><div><span>Data</span><strong>{activeTransaction.date}</strong></div></div><div className="sheet-actions"><button className="outline-button" onClick={() => setSheet('expense')}><Settings2 size={16}/> Editar gasto</button><button className="outline-button delete-action" disabled={saving} onClick={() => void changeExpense(activeTransaction, 'deleted')}><Trash2 size={16}/> Apagar</button></div></div>}
    </Sheet>}
  </div>
}

function TransactionRow({ tx, onClick }: { tx: Transaction; onClick: () => void }) {
  return <button className="transaction-row" onClick={onClick}><span className={`merchant-mark mark-${tx.mark.toLowerCase()}`}>{tx.mark}</span><span className="transaction-info"><strong>{tx.name}</strong><small>{tx.category} <i/> {tx.date}</small></span><span className="transaction-amount">− {currency(Math.abs(tx.amount))}</span><ChevronRight size={16} className="transaction-chevron"/></button>
}
function CategoryBar({ name, value, percent, color }: { name:string; value:string; percent:number; color:string }) { return <div className="category-item"><div className="category-top"><span>{name}</span><strong>{value}</strong></div><div className="progress-track"><span className={`fill-${color}`} style={{width:`${percent}%`}}/></div></div> }
function PageHeading({ kicker, title, subtitle, action }: { kicker:string; title:string; subtitle:string; action:React.ReactNode }) { return <div className="page-heading"><div><p className="eyebrow">{kicker}</p><h1>{title}</h1><p className="welcome-sub">{subtitle}</p></div>{action}</div> }
function Sheet({ children, onClose }: { children:React.ReactNode; onClose:() => void }) { return <div className="sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="sheet" role="dialog" aria-modal="true">{children}</section></div> }
function SheetHead({ kicker, title, onClose }: { kicker:string; title:string; onClose:() => void }) { return <><div className="sheet-grab"/><div className="sheet-title-row"><div><p className="eyebrow">{kicker}</p><h2>{title}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Fechar"><X size={20}/></button></div></> }
function ExpenseForm({ categories: availableCategories, onCreateCategory, cards, initial, busy, onCancel, onSave }: { categories:string[]; onCreateCategory:(name:string)=>Promise<void>; cards:CardData[]; initial?:Transaction; busy:boolean; onCancel:() => void; onSave:(tx:Transaction) => void }) {
  const [date, setDate] = useState(dateInputValue(initial?.date, localDateValue(new Date())))
  const [category, setCategory] = useState(initial?.category ?? 'Alimentação')
  const [name, setName] = useState(initial?.name ?? '')
  const [card, setCard] = useState(initial?.card ?? 'Inter')
  const [method, setMethod] = useState(initial?.method ?? 'Pix')
  const [amount, setAmount] = useState(initial ? Math.abs(initial.amount).toFixed(2).replace('.', ',') : '')
  const sources = new Set([card, 'Inter','Nubank','PicPay','PicPay - Comida','PicPay - Reserva','PicPay - Viagem','PicPay - Quitar dívida','Dinheiro', ...cards.map(item => item.name)])
  const categories = new Set([...availableCategories,category])
  const [newCategory,setNewCategory] = useState('')
  const [creating,setCreating] = useState(false)
  const [categoryError,setCategoryError] = useState('')
  const [categoryBusy,setCategoryBusy] = useState(false)
  async function createCategory() {
    const value=newCategory.trim()
    if (!value) return
    const existing=[...categories].find(c=>c.toLocaleLowerCase('pt-BR')===value.toLocaleLowerCase('pt-BR'))
    setCategoryBusy(true);setCategoryError('')
    try {
      if (!existing) await onCreateCategory(value)
      setCategory(existing || value);setCreating(false);setNewCategory('')
    } catch {setCategoryError('Não foi possível criar a categoria. Tente novamente.')}
    finally {setCategoryBusy(false)}
  }
  return <form className="sheet-content" onSubmit={event => {
    event.preventDefault()
    const value = parseMoney(amount)
    if (!name.trim() || !Number.isFinite(value) || value <= 0) {
      const field = event.currentTarget.elements.namedItem(!name.trim() ? 'description' : 'amount') as HTMLInputElement
      field.setCustomValidity(!name.trim() ? 'Informe a descrição.' : 'Informe um valor maior que zero.'); field.reportValidity(); return
    }
    onSave({id: initial?.id ?? Date.now(), name:name.trim(), mark:name.trim()[0].toUpperCase(), date, category, card, method, amount:-value})
  }}>
    <SheetHead kicker="LANÇAMENTO" title={initial ? 'Editar gasto' : 'Adicionar gasto'} onClose={() => {if (!busy) onCancel()}}/>
    <label className="field-label">Data<input className="text-field" required type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
    <label className="field-label">Categoria<select className="text-field" value={category} onChange={e => {if(e.target.value==='__new__') setCreating(true); else {setCategory(e.target.value);setCreating(false)}}}>{[...categories].map(x => <option key={x}>{x}</option>)}<option value="__new__">＋ Adicionar categoria</option></select></label>
    {creating && <div className="category-create"><label className="field-label">Nome da categoria<input className="text-field" maxLength={60} value={newCategory} onChange={e=>setNewCategory(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void createCategory()}}}/></label>
      {categoryError && <p role="alert">{categoryError}</p>}
      <div className="sheet-actions"><button type="button" className="outline-button" onClick={()=>setCreating(false)}>Cancelar</button><button type="button" className="button-lime" disabled={categoryBusy || !newCategory.trim()} onClick={()=>void createCategory()}>Criar categoria</button></div></div>}
    <label className="field-label">Descrição<input className="text-field" name="description" required value={name} onChange={e => {e.target.setCustomValidity(''); setName(e.target.value)}}/></label>
    <label className="field-label">Pago com<select className="text-field" value={card} onChange={e => setCard(e.target.value)}>{[...sources].map(x => <option key={x}>{x}</option>)}</select></label>
    <label className="field-label">Modalidade<select className="text-field" value={method} onChange={e => setMethod(e.target.value)}>{['Pix','Débito automático no cartão virtual','Débito','Crédito','Dinheiro'].map(x => <option key={x}>{x}</option>)}</select></label>
    <label className="field-label">Valor da compra (R$)<input className="text-field" name="amount" required inputMode="decimal" pattern="([0-9]+|[0-9]{1,3}(\.[0-9]{3})+)(,[0-9]{1,2})?" placeholder="0,00" value={amount} onChange={e => {e.target.setCustomValidity(''); setAmount(e.target.value)}}/></label>
    <div className="sheet-actions"><button type="button" disabled={busy} className="outline-button" onClick={onCancel}>Cancelar</button><button disabled={busy} className="button-lime">{busy ? 'Salvando…' : 'Salvar gasto'}</button></div>
  </form>
}
function CardForm({ initial, onCancel, onSave }: { initial?:CardData; onCancel:() => void; onSave:(card:Omit<CardData,'id'|'total'|'color'|'due'> & {due:number}) => void }) { const [name,setName]=useState(initial?.name??''); const [last4,setLast4]=useState(initial?.last4??''); const [limit,setLimit]=useState(initial?String(initial.limit).replace('.',','):''); const [due,setDue]=useState(String(initial?.due??8)); return <form className="sheet-content" onSubmit={(e)=>{e.preventDefault();const parsedLimit=parseMoney(limit);if(!name.trim()||parsedLimit<=0)return;onSave({name:name.trim(),last4,limit:parsedLimit,due:Number(due)})}}><SheetHead kicker="SUA CARTEIRA" title={initial?'Editar cartão':'Novo cartão'} onClose={onCancel}/><label className="field-label">Apelido do cartão<input className="text-field" placeholder="Ex.: Principal" value={name} onChange={(e)=>setName(e.target.value)} required/></label><div className="form-row"><label className="field-label">Final do cartão<input className="text-field" maxLength={4} inputMode="numeric" placeholder="4552" value={last4} onChange={(e)=>setLast4(e.target.value)} required/></label><label className="field-label">Limite total<input className="text-field" inputMode="decimal" placeholder="3.000,00" value={limit} onChange={(e)=>setLimit(e.target.value)} required/></label></div><label className="field-label">Vence em (dias)<input className="text-field" inputMode="numeric" value={due} onChange={(e)=>setDue(e.target.value)}/></label><div className="sheet-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="button-lime" type="submit">{initial?'Salvar alterações':'Salvar cartão'} <ArrowUpRight size={17}/></button></div></form> }
function GoalForm({ initial, onCancel, onSave }: { initial?:Goal; onCancel:() => void; onSave:(goal:Omit<Goal,'id'>) => void }) { const [name,setName]=useState(initial?.name??''); const [target,setTarget]=useState(initial?String(initial.target).replace('.',','):''); const [date,setDate]=useState(initial?.date??''); return <form className="sheet-content" onSubmit={(e)=>{e.preventDefault();const parsedTarget=parseMoney(target);if(!name.trim()||parsedTarget<=0)return;onSave({name:name.trim(),saved:initial?.saved??0,target:parsedTarget,date:date||undefined})}}><SheetHead kicker="SEU PRÓXIMO PASSO" title={initial?'Editar meta':'Criar uma meta'} onClose={onCancel}/><label className="field-label">O que você está planejando?<input className="text-field" placeholder="Ex.: viagem, reserva..." value={name} onChange={(e)=>setName(e.target.value)} required/></label><div className="form-row"><label className="field-label">Valor que quer juntar<input className="text-field" inputMode="decimal" placeholder="10.000,00" value={target} onChange={(e)=>setTarget(e.target.value)} required/></label><label className="field-label">Até quando?<input className="text-field" placeholder="Dez 2027" value={date} onChange={(e)=>setDate(e.target.value)}/></label></div><div className="sheet-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="button-lime" type="submit">{initial?'Salvar alterações':'Criar meta'} <ArrowUpRight size={17}/></button></div></form> }
function SaveForm({ goal, initialAmount, title, onCancel, onSave }: { goal:Goal; initialAmount?:number; title?:string; onCancel:() => void; onSave:(amount:number) => void }) { const [amount,setAmount]=useState(String(initialAmount??500).replace('.',',')); return <form className="sheet-content" onSubmit={(e)=>{e.preventDefault();const value=parseMoney(amount);if(value>0)onSave(value)}}><SheetHead kicker={title?'HISTÓRICO DA META':'GUARDANDO PARA'} title={title??goal.name} onClose={onCancel}/><p className="save-context">Você já guardou <strong>{currency(goal.saved)}</strong> de {currency(goal.target)}.</p><label className="field-label">Valor da contribuição<div className="amount-field"><span>R$</span><input inputMode="decimal" value={amount} onChange={(e)=>setAmount(e.target.value)} required/></div></label><div className="sheet-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="button-lime" type="submit">{title?'Salvar alterações':'Guardar valor'} <Check size={17}/></button></div></form> }
