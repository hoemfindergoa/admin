import Link from 'next/link'
import { Search, ArrowUpRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function CrmSearchResults({ data, query }: { data: any; query: string }) {
  const search = query.trim().toLowerCase()
  const base = `/crm/${data.access.workspaceId}`
  const groups = [
    { type: 'Lead', href: `${base}/leads`, rows: data.leads.filter((item: any) => `${item.company_name} ${item.contact_name} ${item.email ?? ''} ${item.phone ?? ''}`.toLowerCase().includes(search)).map((item: any) => ({ id: item.id, title: item.company_name, subtitle: `${item.contact_name} · ${item.status.toLowerCase()}` })) },
    { type: 'Activity', href: `${base}/activities`, rows: data.activities.filter((item: any) => `${item.subject} ${item.details ?? ''} ${item.kind}`.toLowerCase().includes(search)).map((item: any) => ({ id: item.id, title: item.subject, subtitle: `${item.kind.toLowerCase()} · ${item.due_at ? new Date(item.due_at).toLocaleDateString() : 'no due date'}` })) },
  ]
  const count = groups.reduce((sum, group) => sum + group.rows.length, 0)
  return <div className="mx-auto max-w-4xl space-y-5 pb-16"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-indigo-600">Workspace search</p><h1 className="mt-1 text-3xl font-semibold">Search results</h1><p className="mt-1 text-sm text-slate-500">{search ? `${count} records match “${query}”.` : 'Search leads and activities by name, email, company, or activity.'}</p></div><form action={`${base}/search`} className="flex gap-2 rounded-xl border bg-white p-3"><Input name="q" defaultValue={query} placeholder="Search the CRM" autoFocus className="h-10 border-0 shadow-none focus-visible:ring-0" /><Button className="h-10 bg-indigo-600 hover:bg-indigo-700"><Search className="mr-2 h-4 w-4" />Search</Button></form>{!search ? <div className="rounded-xl border bg-white p-10 text-center"><Search className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-3 text-sm text-slate-500">Search across leads and activities.</p></div> : groups.map((group) => <section key={group.type} className="overflow-hidden rounded-xl border bg-white"><div className="flex items-center justify-between border-b px-5 py-3"><h2 className="text-sm font-semibold">{group.type}s</h2><span className="text-xs text-slate-400">{group.rows.length} found</span></div>{group.rows.length ? <div className="divide-y">{group.rows.map((item: any) => <Link key={item.id} href={group.href} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50"><div><p className="text-sm font-medium">{item.title}</p><p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p></div><ArrowUpRight className="h-4 w-4 text-slate-400" /></Link>)}</div> : <p className="px-5 py-4 text-xs text-slate-400">No matches</p>}</section>)}</div>
}
