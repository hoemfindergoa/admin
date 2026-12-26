"use client"

import { useMemo, useState } from 'react'
import { Package, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { schoolForm } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { KitOrderCard, KitOrderStatus, type KitOrder } from './kit-order-card'

const filters = ['ALL', 'PENDING', 'ACCEPTED', 'DISPATCHING', 'DELIVERED', 'CANCELLED']

interface KitOrdersListProps {
  orders: (Omit<KitOrder, 'organizations'> & { organizations: KitOrder['organizations'] | { name: string }[] })[]
  isAdmin?: boolean
}

export function KitOrdersList({ orders, isAdmin = true }: KitOrdersListProps) {
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string>()

  const matching = useMemo(() => {
    // Supabase's untyped join can represent the same franchise as a row or a one-row array.
    const normalized = orders.map(order => ({
      ...order,
      organizations: Array.isArray(order.organizations) ? order.organizations[0] ?? null : order.organizations,
    }))
    if (!search.trim()) return normalized
    const query = search.toLowerCase()
    return normalized.filter(order =>
      order.organizations?.name?.toLowerCase().includes(query) || order.id.toLowerCase().includes(query)
    )
  }, [orders, search])

  const filteredOrders = filter === 'ALL' ? matching : matching.filter(order => order.status === filter)
  const selected = filteredOrders.find(order => order.id === selectedId) ?? filteredOrders[0]

  if (!orders.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
        <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-blue-50 text-[#1556ad]">
          <Package aria-hidden="true" className="size-6" />
        </span>
        <h2 className="text-lg font-semibold tracking-tight text-slate-950">No orders yet</h2>
        <p className="mt-1 text-[13px] text-slate-500">Student kit orders will appear here.</p>
      </div>
    )
  }

  return (
    <section aria-label="Kit orders" className="@container flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2.5 @min-[965px]:flex-row @min-[965px]:items-center @min-[965px]:justify-between">
        <Tabs value={filter} onValueChange={setFilter} className={cn('min-w-0', !isAdmin && 'w-full')}>
          <TabsList aria-label="Filter orders by status" className="grid h-auto grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs @min-[370px]:grid-cols-3 @min-[680px]:flex">
            {filters.map(status => {
              const count = status === 'ALL' ? matching.length : matching.filter(order => order.status === status).length
              return (
                <TabsTrigger
                  key={status}
                  value={status}
                  className="group h-8 min-w-0 cursor-pointer gap-1 rounded-[8px] px-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 focus-visible:ring-blue-600 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-800 data-[state=active]:shadow-none @min-[370px]:gap-1.5 @min-[370px]:px-2 @min-[370px]:text-xs @min-[680px]:flex-1"
                >
                  {status[0]}{status.slice(1).toLowerCase()}
                  <span className="truncate text-[11px] text-slate-500 tabular-nums group-data-[state=active]:text-blue-700" title={String(count)}>{count}</span>
                </TabsTrigger>
              )
            })}
          </TabsList>
        </Tabs>
        {isAdmin && (
          <div className="relative shrink-0 @min-[965px]:w-[268px]">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Search franchise or order ID"
              placeholder="Search franchise or order ID…"
              value={search}
              onChange={event => setSearch(event.target.value)}
              className={cn(schoolForm.control, 'pl-9')}
            />
          </div>
        )}
      </div>

      {!selected ? (
        <p role="status" className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-sm text-slate-600">
          No orders match the current filters.
        </p>
      ) : !isAdmin ? (
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[1120px]:grid-cols-2">
          {filteredOrders.map(order => <KitOrderCard key={order.id} order={order} isAdmin={false} />)}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[880px]:grid-cols-[clamp(260px,25%,350px)_minmax(0,1fr)]">
          <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs @min-[880px]:block">
            <h2 className="flex items-center justify-between border-b border-slate-200 px-4 py-3 text-sm font-semibold">
              Orders
              <span className="text-xs font-medium text-slate-500 tabular-nums" aria-live="polite">{filteredOrders.length} of {orders.length}</span>
            </h2>
            <ul aria-label="Select an order" className="max-h-[max(17rem,calc(100dvh-22rem))] divide-y divide-slate-100 overflow-y-auto overscroll-contain [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
              {filteredOrders.map(order => {
                const active = order.id === selected.id
                return (
                  <li key={order.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedId(order.id)}
                      className={cn(
                        'relative flex w-full cursor-pointer flex-col gap-1.5 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600',
                        active ? 'bg-[#EDF5FF] text-[#084895]' : 'text-slate-800 hover:bg-slate-50'
                      )}
                    >
                      {active && <span aria-hidden="true" className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-[#1556ad]" />}
                      <span className="w-full truncate text-[13px] font-semibold" title={order.organizations?.name}>{order.organizations?.name || 'Unknown franchise'}</span>
                      <span className="flex w-full flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-xs text-slate-500">#{order.id.slice(0, 8).toUpperCase()}</span>
                        <KitOrderStatus status={order.status} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="min-w-0 @min-[880px]:hidden">
            <Select value={selected.id} onValueChange={setSelectedId}>
              <SelectTrigger aria-label="Choose an order" className={schoolForm.control}><SelectValue /></SelectTrigger>
              <SelectContent className={schoolForm.menu}>
                {filteredOrders.map(order => (
                  <SelectItem key={order.id} value={order.id}>
                    #{order.id.slice(0, 8).toUpperCase()} · {order.organizations?.name || 'Unknown franchise'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Keep local price and payment drafts when switching between orders. */}
          {filteredOrders.map(order => (
            <KitOrderCard key={order.id} order={order} isAdmin active={order.id === selected.id} />
          ))}
        </div>
      )}
    </section>
  )
}
