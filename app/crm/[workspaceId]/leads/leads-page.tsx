'use client'

import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { addLead, bulkImportLeads, updateLeadStatus, deleteLead, addLeadRemark, assignLead, bulkAssignLeads, bulkArchiveLeads, bulkUpdateLeadStatus, createLeadReminder } from './actions'
import {
  CRM_LEAD_TEMPLATE_COLUMNS,
  downloadEmptyLeadsExcelTemplate,
  parseLeadsSpreadsheet,
  type BulkLeadRow,
} from '@/utils/crm-leads-excel'
import {
  Plus, Archive, ChevronDown, MessageSquare, CheckCircle2,
  X, History, User,
  CalendarClock, UsersRound, Search, ArrowUpRight, Info,
  Download, FileSpreadsheet, Upload, AlertCircle,
  Columns, LayoutGrid, List, MoreHorizontal
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { LeadActions, LeadContacts } from './lead-cells'
import { LeadDrawerPlaceholder } from '@/components/crm-skeleton'
import { CrmMetricContent, LeadSource, compactStatusLabel, statusDotColors, statusLabel } from '@/components/crm-lead-display'

const SOURCES = ['Website', 'Instagram', 'Facebook', 'LinkedIn', 'Twitter', 'Email', 'Phone', 'Referral', 'Walk-in', 'Other']
const primaryAction = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[#171717] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-50'
const leadColumns = 'lg:grid-cols-[28px_minmax(165px,1.1fr)_minmax(185px,1.15fr)_minmax(195px,1.4fr)_112px_124px_116px_28px] lg:gap-2'
const STATUSES = ['NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']

const LeadDrawerDetails = lazy(() => import('./lead-drawer-details'))

function FollowUpDate({ date }: { date?: string | null }) {
  if (!date) return null
  const due = new Date(`${date}T00:00:00`)
  if (Number.isNaN(due.getTime())) return null
  const isDue = due.getTime() <= new Date().setHours(0, 0, 0, 0)
  return (
    <time dateTime={date} className={`mt-1 flex items-center gap-1 font-mono text-[10px] ${isDue ? 'text-amber-800' : 'text-neutral-500'}`}>
      <CalendarClock className="size-3" />
      Follow-up {due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
    </time>
  )
}

function formatTimeAgo(dateStr?: string | null) {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  if (diff < 0) return 'Just now'
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function LeadsPage({
  workspaceId,
  leads,
  campaigns,
  notes = [],
  members = [],
  access,
}: {
  workspaceId: string
  leads: any[]
  campaigns: any[]
  notes?: any[]
  members?: any[]
  access: any
}) {
  const canAssignLeads = access.isSuperAdmin || ['SALES_MANAGER', 'CRM_ADMIN'].includes(access.role)
  const campaignNames = useMemo(() => new Map<string, string>(
    campaigns.map(({ id, name }) => [id, name] as const)
  ), [campaigns])
  const team = useMemo(() => {
    const people = members.filter(member => member.user_id)
    if (canAssignLeads && !people.some(member => member.user_id === access.userId)) {
      return [{ user_id: access.userId, name: 'You', status: 'ACTIVE' }, ...people]
    }
    return people
  }, [members, canAssignLeads, access.userId])
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [filterOwner, setFilterOwner] = useState(canAssignLeads ? 'ALL' : access.userId)
  const [filterDue, setFilterDue] = useState(false)
  const [showDeleted, setShowDeleted] = useState(false)
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table')
  const [page, setPage] = useState(1)
  const pageSize = 50
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([])
  const [bulkAssignOwnerId, setBulkAssignOwnerId] = useState('')
  const [bulkLeadStatus, setBulkLeadStatus] = useState('')

  // Use the refreshed lead after reassigning it from the drawer.
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null)
  const activeRemarkLead = activeLeadId ? leads.find(lead => lead.id === activeLeadId) : null
  const [customRemark, setCustomRemark] = useState('')
  const [newStatus, setNewStatus] = useState('')
  const [remarkLoading, setRemarkLoading] = useState(false)
  const [reminderLoading, setReminderLoading] = useState(false)
  const [reminderError, setReminderError] = useState('')

  // Bulk Excel Upload Modal State
  const bulkFileInputRef = useRef<HTMLInputElement>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkRows, setBulkRows] = useState<BulkLeadRow[]>([])
  const [bulkFileName, setBulkFileName] = useState('')
  const [bulkError, setBulkError] = useState('')
  const [bulkDefaultCampaign, setBulkDefaultCampaign] = useState<string>('')
  const [bulkUploading, setBulkUploading] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleSearchShortcut(event: KeyboardEvent) {
      if (showForm || bulkOpen || activeRemarkLead) return
      const target = event.target as HTMLElement | null
      const isTyping = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      } else if (event.key === '/' && !isTyping) {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleSearchShortcut)
    return () => window.removeEventListener('keydown', handleSearchShortcut)
  }, [showForm, bulkOpen, activeRemarkLead])

  function resetBulkState() {
    setBulkRows([])
    setBulkFileName('')
    setBulkError('')
    setBulkDefaultCampaign('')
    if (bulkFileInputRef.current) bulkFileInputRef.current.value = ''
  }

  async function handleBulkFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setBulkError('')
    setBulkRows([])
    setBulkFileName('')
    if (!file) return
    try {
      const parsed = await parseLeadsSpreadsheet(file)
      setBulkRows(parsed)
      setBulkFileName(file.name)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not read this Excel sheet.'
      setBulkError(message)
      toast.error(message)
    }
  }

  async function handleBulkImport() {
    if (bulkRows.length === 0) return
    setBulkError('')
    setBulkUploading(true)
    try {
      const result = await bulkImportLeads(workspaceId, bulkRows, {
        defaultCampaignId: bulkDefaultCampaign || undefined,
      })
      if (!result.ok) {
        setBulkError(result.error)
        toast.error(result.error.split('\n')[0] || 'Could not upload leads.')
        return
      }
      const msg = `${result.importedCount} lead${result.importedCount === 1 ? '' : 's'} uploaded successfully.`
      const unmatchedCount = result.unmatchedAssignees.reduce((total, assignee) => total + assignee.count, 0)
      const unmatchedNames = result.unmatchedAssignees.slice(0, 3).map(({ name }) => name).join(', ')
      const unmatchedMessage = unmatchedCount
        ? `${unmatchedCount} row${unmatchedCount === 1 ? '' : 's'} left unassigned: ${unmatchedNames}${result.unmatchedAssignees.length > 3 ? ', …' : ''}.`
        : ''
      toast.success(msg)
      if (unmatchedMessage) toast.warning(unmatchedMessage)
      setSuccess([msg, unmatchedMessage].filter(Boolean).join(' '))
      setBulkOpen(false)
      resetBulkState()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Bulk lead upload failed.'
      setBulkError(message)
      toast.error(message)
    } finally {
      setBulkUploading(false)
    }
  }

  function toggleLeadSelection(leadId: string) {
    setSelectedLeadIds((current) => current.includes(leadId) ? current.filter((id) => id !== leadId) : [...current, leadId])
  }

  function toggleCurrentPageSelection() {
    const currentIds = visibleLeads.map((lead) => lead.id)
    const allSelected = currentIds.length > 0 && currentIds.every((id) => selectedLeadIds.includes(id))
    setSelectedLeadIds((current) => allSelected
      ? current.filter((id) => !currentIds.includes(id))
      : [...new Set([...current, ...currentIds])])
  }

  function handleBulkAssign() {
    if (!selectedLeadIds.length || !bulkAssignOwnerId) return
    startTransition(async () => {
      try {
        const result = await bulkAssignLeads(workspaceId, selectedLeadIds, bulkAssignOwnerId)
        if (result.updatedCount) toast.success(`${result.updatedCount} lead${result.updatedCount === 1 ? '' : 's'} assigned successfully.`)
        else toast.info('Those leads are already assigned to this teammate.')
        setSelectedLeadIds([])
        setBulkAssignOwnerId('')
        setBulkLeadStatus('')
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not assign the selected leads.')
      }
    })
  }

  function handleBulkStatusChange() {
    if (!selectedLeadIds.length || !bulkLeadStatus || selectedLeadIds.length > 500) return
    startTransition(async () => {
      try {
        const result = await bulkUpdateLeadStatus(workspaceId, selectedLeadIds, bulkLeadStatus)
        if (result.updatedCount) toast.success(`${result.updatedCount} lead${result.updatedCount === 1 ? '' : 's'} updated.`)
        else toast.info('Those leads already have that status.')
        setSelectedLeadIds([])
        setBulkAssignOwnerId('')
        setBulkLeadStatus('')
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not update the selected leads.')
      }
    })
  }

  function handleBulkArchive() {
    if (!selectedLeadIds.length || selectedLeadIds.length > 500) return
    if (!confirm(`Archive ${selectedLeadIds.length} selected lead${selectedLeadIds.length === 1 ? '' : 's'}? You can still view them from the archive.`)) return
    startTransition(async () => {
      try {
        const result = await bulkArchiveLeads(workspaceId, selectedLeadIds)
        if (result.updatedCount) toast.success(`${result.updatedCount} lead${result.updatedCount === 1 ? '' : 's'} archived successfully.`)
        else toast.info('Those leads are already archived.')
        setSelectedLeadIds([])
        setBulkAssignOwnerId('')
        setBulkLeadStatus('')
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not archive the selected leads.')
      }
    })
  }

  const bulkInvalidRowsCount = bulkRows.filter((row) => !row.company_name.trim() || !row.contact_name.trim()).length

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setSuccess('')
    const formData = new FormData(e.currentTarget)

    const company = String(formData.get('company_name') ?? '').trim()
    const contact = String(formData.get('contact_name') ?? '').trim()
    if (!company || !contact) {
      setError('Company name and contact name are required.')
      return
    }

    startTransition(async () => {
      try {
        await addLead(workspaceId, formData)
        toast.success('Lead created successfully.')
        setSuccess('Lead added successfully!')
        setShowForm(false)
          ; (e.target as HTMLFormElement).reset()
      } catch (err: any) {
        toast.error(err.message ?? 'Failed to add lead.')
        setError(err.message ?? 'Failed to add lead.')
      }
    })
  }

  function handleStatusChange(leadId: string, status: string) {
    startTransition(async () => {
      try {
        await updateLeadStatus(workspaceId, leadId, status)
        toast.success('Lead status updated.')
      } catch (err: any) {
        toast.error(err.message ?? 'Failed to update lead status.')
        setError(err.message ?? 'Failed to update status.')
      }
    })
  }

  function handleAssignChange(leadId: string, ownerUserId: string) {
    startTransition(async () => {
      try {
        await assignLead(workspaceId, leadId, ownerUserId)
        toast.success('Lead assigned successfully.')
      } catch (err: any) {
        toast.error(err.message ?? 'Failed to assign lead.')
        setError(err.message ?? 'Failed to assign lead.')
      }
    })
  }

  function handleDelete(leadId: string) {
    if (!confirm('Archive this lead? You can still view it from the archive filter.')) return
    startTransition(async () => {
      try {
        await deleteLead(workspaceId, leadId)
        toast.success('Lead archived successfully.')
      } catch (err: any) {
        toast.error(err.message ?? 'Failed to archive lead.')
        setError(err.message ?? 'Failed to delete lead.')
      }
    })
  }

  async function handleSaveRemark(remarkTextToSave?: string) {
    if (!activeRemarkLead) return
    const text = (remarkTextToSave || customRemark).trim()
    const statusChanged = !!newStatus && newStatus !== activeRemarkLead.status
    if (!text && !statusChanged) return

    setRemarkLoading(true)
    setError('')
    try {
      if (text) await addLeadRemark(workspaceId, activeRemarkLead.id, text)
      if (statusChanged) {
        await updateLeadStatus(workspaceId, activeRemarkLead.id, newStatus)
      }
      setSuccess(text && statusChanged ? 'Note saved and lead status updated.' : text ? 'Note saved.' : 'Lead status updated.')
      toast.success(text && statusChanged ? 'Note saved and lead status updated.' : text ? 'Note saved.' : 'Lead status updated.')
      setCustomRemark('')
      setActiveLeadId(null)
      setNewStatus('')
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to save lead update.')
      setError(err.message ?? 'Failed to save remark.')
    } finally {
      setRemarkLoading(false)
    }
  }

  async function handleCreateReminder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeRemarkLead) return
    setReminderError('')
    const form = event.currentTarget
    const formData = new FormData(form)
    const dueAt = new Date(String(formData.get('due_at') ?? ''))
    if (Number.isNaN(dueAt.getTime())) {
      setReminderError('Choose a valid reminder date and time.')
      return
    }
    // datetime-local is browser-local; send a UTC timestamp to the server.
    formData.set('due_at', dueAt.toISOString())
    setReminderLoading(true)
    try {
      await createLeadReminder(workspaceId, activeRemarkLead.id, formData)
      setReminderError('')
      setSuccess('Reminder added to the assignee’s dashboard.')
      toast.success('Reminder added to the assignee’s dashboard.')
      setActiveLeadId(null)
      form.reset()
    } catch (err: any) {
      toast.error(err.message ?? 'Could not create this reminder.')
      setReminderError(err.message ?? 'Could not create this reminder.')
    } finally {
      setReminderLoading(false)
    }
  }

  // Helper to gather all remarks for a specific lead
  function getLeadRemarks(lead: any) {
    const leadNotes = (notes || []).filter(n => n.parent_type === 'LEAD' && n.parent_id === lead.id)
    if (leadNotes.length > 0) {
      return {
        latest: leadNotes[0],
        all: leadNotes,
      }
    }
    if (lead.notes) {
      return {
        latest: { body: lead.notes, created_at: lead.updated_at || lead.created_at, created_by_email: lead.updated_by_email || lead.created_by_email },
        all: [{ body: lead.notes, created_at: lead.updated_at || lead.created_at, created_by_email: lead.updated_by_email || lead.created_by_email }],
      }
    }
    return { latest: null, all: [] }
  }

  function openLead(lead: any) {
    setActiveLeadId(lead.id)
    setNewStatus(lead.status)
    setCustomRemark('')
    setError('')
    setReminderError('')
  }

  function openFromRow(event: React.MouseEvent<HTMLElement>, lead: any) {
    const target = event.target as HTMLElement
    if (!event.currentTarget.contains(target) || target.closest('button, a, input, [role="menuitem"]')) return
    if (!window.getSelection()?.toString()) openLead(lead)
  }

  function assigneeName(ownerId?: string | null) {
    if (!ownerId) return 'Unassigned'
    if (ownerId === access.userId) return 'You'
    const member = team.find(person => person.user_id === ownerId)
    return member?.name || member?.email || 'Assigned'
  }

  function renderAssignee(lead: any) {
    const name = assigneeName(lead.owner_user_id)
    if (!canAssignLeads) return <span className="text-xs text-neutral-600">{name}</span>
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={pending}
          aria-label={`Assignee for ${lead.company_name}, ${name}`}
          className="flex h-7 w-full min-w-0 items-center justify-between gap-1 rounded-md border border-[#EAEAEA] bg-white px-2 text-xs font-medium text-neutral-700 transition-colors hover:border-[#D4D4D4] disabled:opacity-60"
        >
          <span className="truncate" title={name}>{name}</span>
          <ChevronDown className="size-3 shrink-0 text-neutral-400" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-72 w-52 overflow-y-auto rounded-lg border-[#EAEAEA] bg-white p-1">
          {team.filter(member => member.status === 'ACTIVE').map(member => (
            <DropdownMenuItem
              key={member.user_id}
              onSelect={() => handleAssignChange(lead.id, member.user_id)}
              className="cursor-pointer rounded-md text-sm text-neutral-800 focus:bg-neutral-100"
            >
              <span className="truncate">{member.user_id === access.userId ? 'You' : member.name || member.email}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  const ownerLeads = useMemo(() => leads.filter(lead => {
    if (!canAssignLeads) return lead.owner_user_id === access.userId
    if (filterOwner === 'ALL') return true
    return filterOwner === 'UNASSIGNED' ? !lead.owner_user_id : lead.owner_user_id === filterOwner
  }), [leads, canAssignLeads, access.userId, filterOwner])

  const leadSummary = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 }
    let open = 0
    let due = 0
    let assigned = 0
    let unassigned = 0
    const today = new Date().setHours(0, 0, 0, 0)
    for (const lead of ownerLeads) {
      if (lead.status === 'DELETED') continue
      counts[lead.status] = (counts[lead.status] ?? 0) + 1
      counts.ALL = (counts.ALL ?? 0) + 1
      if (lead.owner_user_id) assigned += 1
      else unassigned += 1
      if (!['WON', 'LOST', 'DELETED', 'CONVERTED'].includes(lead.status)) {
        open += 1
        if (lead.next_follow_up && new Date(`${lead.next_follow_up}T00:00:00`).getTime() <= today) due += 1
      }
    }
    return { counts, open, due, assigned, unassigned }
  }, [ownerLeads])
  const assigneeSummaryLabel = !canAssignLeads
    ? 'My leads'
    : filterOwner === 'ALL'
      ? 'All assignees'
      : filterOwner === 'UNASSIGNED'
        ? 'Unassigned leads'
        : assigneeName(filterOwner)
  const filtered = useMemo(() => {
    const normalizedSearch = deferredSearch.trim().toLowerCase()
    const todayStart = new Date().setHours(0, 0, 0, 0)
    return ownerLeads.filter(lead => {
      const matchesArchive = showDeleted ? lead.status === 'DELETED' : lead.status !== 'DELETED'
      const matchSearch = !normalizedSearch ||
        lead.company_name?.toLowerCase().includes(normalizedSearch) ||
        lead.contact_name?.toLowerCase().includes(normalizedSearch) ||
        lead.email?.toLowerCase().includes(normalizedSearch) ||
        lead.phone?.toLowerCase().includes(normalizedSearch) ||
        lead.notes?.toLowerCase().includes(normalizedSearch)
      const isPipelineLead = !['WON', 'LOST', 'DELETED', 'CONVERTED'].includes(lead.status)
      const matchStatus = showDeleted || filterStatus === 'ALL'
        || (filterStatus === 'PIPELINE' ? isPipelineLead : lead.status === filterStatus)
      const matchDue = !filterDue || (isPipelineLead && Boolean(lead.next_follow_up) && new Date(`${lead.next_follow_up}T00:00:00`).getTime() <= todayStart)
      return matchesArchive && matchSearch && matchStatus && matchDue
    })
  }, [ownerLeads, deferredSearch, filterStatus, filterDue, showDeleted])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleLeads = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const openLeads = leadSummary.open
  const dueLeads = leadSummary.due
  const boardStatuses = showDeleted ? ['DELETED']
    : filterStatus === 'PIPELINE' || filterDue ? STATUSES.filter(status => !['WON', 'LOST'].includes(status))
      : filterStatus === 'ALL' ? [...STATUSES, 'CONVERTED'] : [filterStatus]
  const moreStages = ['NEGOTIATION', 'CONVERTED', 'LOST']
  const moreLabel = filterDue ? 'Due follow-ups' : moreStages.includes(filterStatus) ? compactStatusLabel(filterStatus) : 'More'
  const kpiCards = [
    { label: 'Total Leads', value: leadSummary.counts.ALL, detail: `${leadSummary.assigned} assigned · ${leadSummary.unassigned} unassigned`, filter: 'ALL' as const, icon: UsersRound, accent: 'bg-blue-50 text-blue-700' },
    { label: 'Pipeline', value: openLeads, detail: 'Active leads in progress', filter: 'PIPELINE' as const, icon: LayoutGrid, accent: 'bg-violet-50 text-violet-700' },
    { label: 'Won', value: leadSummary.counts.WON ?? 0, detail: 'Successfully closed leads', filter: 'WON' as const, icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-700' },
    { label: 'Due Follow-ups', value: dueLeads, detail: 'Today or overdue', filter: 'DUE' as const, icon: CalendarClock, accent: 'bg-amber-50 text-amber-700' },
  ]
  const renderBoard = () => <div className="grid min-h-[360px] auto-cols-[270px] grid-flow-col gap-3 overflow-x-auto p-3">
    {boardStatuses.map((status) => {
      const statusLeads = filtered.filter((lead) => lead.status === status)
      return <section key={status} aria-label={`${compactStatusLabel(status)} leads`} className="flex max-h-[calc(100dvh_-_26rem)] min-h-[320px] flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-[#FAFAFA]">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EAEAEA] bg-white px-3 py-2.5">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#404040]"><span className={`h-1.5 w-1.5 rounded-full ${statusDotColors[status] ?? 'bg-neutral-400'}`} />{compactStatusLabel(status)}</span>
          <span className="font-mono text-[11px] tabular-nums text-[#8A8A8A]">{statusLeads.length}</span>
        </header>
        <div className="flex-1 space-y-2 overflow-y-auto p-2">
          {statusLeads.map((lead) => {
            const { latest, all } = getLeadRemarks(lead)
            const ownerName = assigneeName(lead.owner_user_id)
            return <article key={lead.id} onClick={event => openFromRow(event, lead)} className="cursor-pointer rounded-lg border border-[#EAEAEA] bg-white p-3 transition-colors hover:border-[#D4D4D4]">
              <div className="flex items-start gap-2">
                {canAssignLeads && !showDeleted && <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#171717]" checked={selectedLeadIds.includes(lead.id)} onClick={(event) => event.stopPropagation()} onChange={() => toggleLeadSelection(lead.id)} aria-label={`Select ${lead.company_name}`} />}
                <button type="button" onClick={() => openLead(lead)} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4D4D4]">
                  <span className="block truncate text-sm font-semibold tracking-tight text-[#171717]">{lead.company_name}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#737373]">{lead.contact_name}</span>
                </button>
                {lead.status !== 'DELETED' && <LeadActions company={lead.company_name} disabled={pending} onArchive={() => handleDelete(lead.id)} />}
              </div>
              <div className="mt-2"><LeadContacts email={lead.email} phone={lead.phone} /></div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F0F0F0] pt-2 text-[11px] text-[#8A8A8A]">
                <LeadSource lead={lead} campaign={campaignNames.get(lead.campaign_id)} />
                <span className="max-w-[50%] truncate text-neutral-600">{ownerName}</span>
              </div>
              {latest && <button type="button" onClick={() => openLead(lead)} className="mt-2 flex w-full items-center gap-1.5 border-t border-[#F0F0F0] pt-2 text-left text-[11px] text-[#737373] hover:text-[#171717]">
                <MessageSquare className="h-3 w-3 shrink-0" /><span className="min-w-0 flex-1 truncate">{latest.body}</span>{all.length > 1 && <span className="font-mono tabular-nums">{all.length}</span>}
              </button>}
              <FollowUpDate date={lead.next_follow_up} />
            </article>
          })}
          {statusLeads.length === 0 && <p className="px-2 py-6 text-center text-xs text-[#A3A3A3]">No leads</p>}
        </div>
      </section>
    })}
  </div>

  function applySummaryFilter(filter: string) {
    setShowDeleted(false)
    setPage(1)
    setSelectedLeadIds([])
    if (filter === 'DUE') {
      setFilterStatus('ALL')
      setFilterDue((current) => !current)
      return
    }
    setFilterDue(false)
    setFilterStatus(filter)
  }

  return (
    <div className="crm-leads min-h-full min-w-0 space-y-3 pb-20">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.035em] text-[#171717]">Leads</h1>
          <p className="mt-1 max-w-[min(70vw,20rem)] truncate text-sm text-[#737373]" title={assigneeSummaryLabel}>{assigneeSummaryLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#EAEAEA] bg-white p-0.5" role="group" aria-label="Lead display mode">
            <button type="button" aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${viewMode === 'table' ? 'bg-[#F5F5F5] text-[#171717]' : 'text-[#737373] hover:bg-[#FAFAFA]'}`}><List className="h-3.5 w-3.5" />Table</button>
            <button type="button" aria-pressed={viewMode === 'board'} onClick={() => setViewMode('board')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${viewMode === 'board' ? 'bg-[#F5F5F5] text-[#171717]' : 'text-[#737373] hover:bg-[#FAFAFA]'}`}><Columns className="h-3.5 w-3.5" />Board</button>
          </div>
          {canAssignLeads && <button type="button" onClick={() => { resetBulkState(); setBulkOpen(true) }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm font-medium text-[#404040] transition-colors hover:border-[#D4D4D4] hover:bg-[#FAFAFA]"><Upload className="h-3.5 w-3.5" />Bulk upload</button>}
          <button type="button" aria-pressed={showDeleted} onClick={() => { setShowDeleted((current) => !current); setFilterDue(false); setPage(1); setSelectedLeadIds([]) }} className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${showDeleted ? 'border-[#D4D4D4] bg-[#F5F5F5] text-[#171717]' : 'border-[#EAEAEA] bg-white text-[#404040] hover:border-[#D4D4D4]'}`}><History className="h-3.5 w-3.5" />{showDeleted ? 'Hide archive' : 'Archive'}</button>
          <button type="button" onClick={() => { setShowForm(true); setError(''); setSuccess('') }} className={primaryAction}><Plus className="h-4 w-4" />Add lead</button>
        </div>
      </header>

      <section aria-label={`Lead KPIs for ${assigneeSummaryLabel}`} className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {kpiCards.map(({ label, value, detail, filter, icon: Icon, accent }) => {
          const active = !showDeleted && (filterDue ? filter === 'DUE' : filterStatus === filter)
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => applySummaryFilter(filter)}
              className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white px-3 py-2.5 text-left transition-colors hover:border-[#D4D4D4] aria-pressed:border-neutral-400 sm:px-4"
            >
              <CrmMetricContent label={label} icon={Icon} accent={accent} value={value ?? 0} detail={detail} />
            </button>
          )
        })}
      </section>

      {/* Alerts */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="h-4 w-4 cursor-pointer" /></button>
        </div>
      )}
      {success && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess('')}><X className="h-4 w-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Add Lead Form */}
      {showForm && (
        <Dialog open={showForm} onOpenChange={setShowForm}>
          <DialogContent className="crm-leads max-h-[92dvh] w-[calc(100%-2rem)] max-w-3xl gap-0 overflow-y-auto rounded-xl border-[#EAEAEA] bg-white p-0 shadow-xl">
            <div className="border-b border-[#EAEAEA] px-6 py-5 pr-14">
              <DialogTitle className="text-lg font-semibold tracking-tight text-[#171717]">Add lead</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-[#737373]">Fill in the details below to add a new lead.</DialogDescription>
            </div>
            <form onSubmit={handleAdd} className="px-6 pb-6 pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Company Name */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-company_name" className="text-[13px] font-medium text-neutral-700">Company / School Name <span className="text-red-500">*</span></label>
                  <input
                    id="add-lead-company_name"
                    name="company_name"
                    required
                    placeholder="e.g. Sunshine Playschool"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* Contact Name */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-contact_name" className="text-[13px] font-medium text-neutral-700">Contact Person <span className="text-red-500">*</span></label>
                  <input
                    id="add-lead-contact_name"
                    name="contact_name"
                    required
                    placeholder="e.g. Priya Sharma"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* Email */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-email" className="text-[13px] font-medium text-neutral-700">Email Address</label>
                  <input
                    id="add-lead-email"
                    name="email"
                    type="email"
                    placeholder="contact@example.com"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* Phone */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-phone" className="text-[13px] font-medium text-neutral-700">Phone Number</label>
                  <input
                    id="add-lead-phone"
                    name="phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* City / Location */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-city_location" className="text-[13px] font-medium text-neutral-700">City / Location</label>
                  <input
                    id="add-lead-city_location"
                    name="city_location"
                    type="text"
                    placeholder="e.g. Mumbai"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* Investment Budget */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-investment_budget" className="text-[13px] font-medium text-neutral-700">Investment Budget</label>
                  <input
                    id="add-lead-investment_budget"
                    name="investment_budget"
                    type="text"
                    placeholder="e.g. 15-20 Lakhs"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4]"
                  />
                </div>

                {/* Owns Property */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-owns_property" className="text-[13px] font-medium text-neutral-700">Do you own property?</label>
                  <select
                    id="add-lead-owns_property"
                    name="owns_property"
                    defaultValue=""
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 transition-colors focus:border-[#D4D4D4]"
                  >
                    <option value="" disabled>Select...</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                    <option value="Leased">Leased / Rented</option>
                  </select>
                </div>

                {/* Source */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-source" className="text-[13px] font-medium text-neutral-700">Lead Source</label>
                  <select
                    id="add-lead-source"
                    name="source"
                    defaultValue="Website"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 transition-colors focus:border-[#D4D4D4]"
                  >
                    {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                {/* Campaign */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="add-lead-campaign_id" className="text-[13px] font-medium text-neutral-700">Campaign (Optional)</label>
                  <select
                    id="add-lead-campaign_id"
                    name="campaign_id"
                    className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[14px] text-zinc-900 transition-colors focus:border-[#D4D4D4]"
                  >
                    <option value="">No Campaign</option>
                    {campaigns?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                {/* Assign To */}
                {canAssignLeads && (
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor="add-lead-owner_user_id" className="text-[13px] font-medium text-neutral-700">Assign To</label>
                    <Select name="owner_user_id" defaultValue={access.userId}>
                      <SelectTrigger id="add-lead-owner_user_id" className="h-10 border-[#EAEAEA] bg-white shadow-none">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-72 border-[#EAEAEA] bg-white text-neutral-800">
                        <SelectItem value={access.userId}>Assign to me</SelectItem>
                        {team.filter(member => member.status === 'ACTIVE' && member.user_id !== access.userId).map(member => (
                          <SelectItem key={member.user_id} value={member.user_id}>{member.name || member.email}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Initial Remarks / Notes */}
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="add-lead-notes" className="text-[13px] font-medium text-neutral-700">Initial Remark / Notes</label>
                  <textarea
                    id="add-lead-notes"
                    name="notes"
                    rows={2}
                    placeholder="e.g. Call not picked, scheduled follow up tomorrow at 11 AM..."
                    className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#D4D4D4] resize-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={pending}
                  className={primaryAction}
                >
                  {pending ? 'Saving...' : 'Save Lead'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="h-9 rounded-lg border border-[#EAEAEA] px-4 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <section aria-label="Lead filters" className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAEAEA] bg-white p-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 xl:min-w-[430px]">
          <div className="relative min-w-[min(100%,200px)] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8A8A]" />
            <input ref={searchInputRef} type="search" aria-label="Search leads" aria-keyshortcuts="/ Control+k Meta+k" placeholder="Search leads..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); setSelectedLeadIds([]) }} className="h-9 w-full rounded-lg border border-[#EAEAEA] bg-white pl-9 pr-16 text-sm text-[#171717] placeholder:text-[#A3A3A3] outline-none transition-colors focus:border-[#D4D4D4]" />
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-[#EAEAEA] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#737373]">⌘ K</kbd>
          </div>
          {canAssignLeads ? <div className="flex items-center gap-1.5">
            <label htmlFor="lead-assignee-filter" className="sr-only">Filter leads by assigned user</label>
            <Select value={filterOwner} onValueChange={(value) => { setFilterOwner(value); setPage(1); setSelectedLeadIds([]) }}>
              <SelectTrigger id="lead-assignee-filter" aria-label="Filter leads by assigned user" className="h-9 w-[190px] border-[#EAEAEA] bg-white text-sm shadow-none focus:ring-1 focus:ring-[#D4D4D4]"><UsersRound className="mr-2 h-3.5 w-3.5 shrink-0 text-[#737373]" /><SelectValue placeholder="All assignees" /></SelectTrigger>
              <SelectContent className="max-h-72 border-[#EAEAEA] bg-white text-neutral-800">
                <SelectItem value="ALL">All assignees</SelectItem>
                <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                {team.map((member) => <SelectItem key={member.user_id} value={member.user_id}>{(member.name || member.email || 'Teammate')}{member.status === 'ACTIVE' ? '' : ' · inactive'}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="group relative hidden shrink-0 sm:inline-flex">
              <button type="button" aria-label="About team lead visibility" className="grid h-9 w-8 place-items-center rounded-lg text-[#8A8A8A] transition-colors hover:bg-[#F5F5F5] hover:text-[#404040] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4D4D4]"><Info className="h-4 w-4" /></button>
              <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-30 mt-1 hidden w-64 rounded-lg border border-[#EAEAEA] bg-white p-2.5 text-xs leading-5 text-[#666] shadow-lg group-hover:block group-focus-within:block">Team view: all leads are visible. Use the assignee filter to narrow results; managers and admins can change ownership.</span>
            </span>
          </div> : <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#EAEAEA] bg-[#FAFAFA] px-3 text-sm text-[#666]"><User className="h-3.5 w-3.5" />My leads</span>}
        </div>
        {showDeleted ? (
          <span className="inline-flex h-8 items-center rounded-lg bg-neutral-100 px-3 text-xs font-medium text-neutral-700">Archived leads</span>
        ) : (
          <div className="flex w-full min-w-0 items-center gap-2 xl:w-auto xl:max-w-[calc(100%-440px)]">
            <div role="group" aria-label="Filter leads by status" className="flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-neutral-100 p-0.5">
              {['ALL', 'NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL', 'WON'].map(status => {
                const selected = filterStatus === status && !filterDue
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => applySummaryFilter(status)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors ${selected ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'}`}
                  >
                    {compactStatusLabel(status)}
                    <span className="font-mono text-[10px] text-neutral-500">{leadSummary.counts[status] ?? 0}</span>
                  </button>
                )
              })}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${moreLabel === 'More' ? 'border-[#EAEAEA] bg-white text-neutral-700 hover:border-[#D4D4D4]' : 'border-neutral-300 bg-neutral-100 text-neutral-950'}`}
              >
                <MoreHorizontal className="size-4" />{moreLabel}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="crm-leads w-52 border-[#EAEAEA] bg-white p-1">
                {moreStages.map(status => (
                  <DropdownMenuItem key={status} onSelect={() => applySummaryFilter(status)} className="cursor-pointer gap-2 rounded-md text-sm focus:bg-neutral-100">
                    <span className={`size-1.5 rounded-full ${statusDotColors[status]}`} />
                    {compactStatusLabel(status)}
                    <span className="ml-auto font-mono text-xs text-neutral-500">{leadSummary.counts[status] ?? 0}</span>
                  </DropdownMenuItem>
                ))}
                {canAssignLeads && (
                  <DropdownMenuItem
                    onSelect={() => { setFilterOwner('UNASSIGNED'); applySummaryFilter('ALL') }}
                    className="cursor-pointer gap-2 rounded-md text-sm focus:bg-neutral-100"
                  >
                    <span className="size-1.5 rounded-full bg-neutral-400" />Unassigned
                    {filterOwner === 'ALL' && <span className="ml-auto font-mono text-xs text-neutral-500">{leadSummary.unassigned}</span>}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => applySummaryFilter('DUE')} className="cursor-pointer gap-2 rounded-md text-sm focus:bg-neutral-100">
                  <span className="size-1.5 rounded-full bg-amber-500" />Due follow-ups
                  <span className="ml-auto font-mono text-xs text-neutral-500">{dueLeads}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </section>

      {canAssignLeads && !showDeleted && selectedLeadIds.length > 0 && <section aria-label="Bulk actions for selected leads" className="fixed inset-x-3 bottom-4 z-40 mx-auto flex w-[calc(100vw-1.5rem)] max-w-5xl lg:left-24 flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAEAEA] bg-white px-3 py-2.5 shadow-[0_14px_45px_rgba(0,0,0,0.12)] sm:inset-x-6 sm:w-auto sm:px-4">
        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#171717]"><span className="grid h-6 w-6 place-items-center rounded-md bg-[#F5F5F5] font-mono text-xs tabular-nums">{selectedLeadIds.length}</span>selected</span>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <label className="sr-only" htmlFor="bulk-lead-assignee">Assign selected leads to</label>
          <Select value={bulkAssignOwnerId || '__none__'} onValueChange={(value) => setBulkAssignOwnerId(value === '__none__' ? '' : value)}>
            <SelectTrigger id="bulk-lead-assignee" aria-label="Assign selected leads to" className="h-8 w-[155px] border-[#EAEAEA] bg-white text-xs shadow-none"><SelectValue placeholder="Choose assignee" /></SelectTrigger>
            <SelectContent className="max-h-72 border-[#EAEAEA] bg-white text-neutral-800">
              <SelectItem value="__none__">Choose assignee</SelectItem>
              {!members?.some((member) => member.user_id === access.userId && member.status === 'ACTIVE') && <SelectItem value={access.userId}>Assign to me</SelectItem>}
              {members?.filter((member) => member.status === 'ACTIVE' && member.user_id).map((member) => <SelectItem key={member.user_id} value={member.user_id}>{member.name || member.email}</SelectItem>)}
            </SelectContent>
          </Select>
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#0A0A0A] disabled:opacity-50" onClick={handleBulkAssign} disabled={pending || !bulkAssignOwnerId || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <UsersRound className="h-4 w-4" />}
            Assign
          </button>
          <label className="sr-only" htmlFor="bulk-lead-status">Change selected leads to status</label>
          <Select value={bulkLeadStatus || '__none__'} onValueChange={(value) => setBulkLeadStatus(value === '__none__' ? '' : value)}>
            <SelectTrigger id="bulk-lead-status" aria-label="Change selected leads to status" className="h-8 w-[145px] border-[#EAEAEA] bg-white text-xs shadow-none"><SelectValue placeholder="Change status" /></SelectTrigger>
            <SelectContent className="max-h-72 border-[#EAEAEA] bg-white text-neutral-800"><SelectItem value="__none__">Change status</SelectItem>{STATUSES.map((status) => <SelectItem key={status} value={status}>{compactStatusLabel(status)}</SelectItem>)}</SelectContent>
          </Select>
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium text-[#404040] hover:border-[#D4D4D4] disabled:opacity-50" onClick={handleBulkStatusChange} disabled={pending || !bulkLeadStatus || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <CheckCircle2 className="h-4 w-4" />}
            Change status
          </button>
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs font-medium text-[#404040] hover:border-[#D4D4D4] disabled:opacity-50" onClick={handleBulkArchive} disabled={pending || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <Archive className="h-4 w-4" />}
            Archive
          </button>
          <button type="button" className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-[#737373] hover:bg-[#F5F5F5] hover:text-[#171717]" onClick={() => { setSelectedLeadIds([]); setBulkAssignOwnerId(''); setBulkLeadStatus('') }} disabled={pending}>Clear</button>
          {selectedLeadIds.length > 500 && <p className="text-xs font-medium text-error sm:max-w-32">Assign, update, or archive up to 500 leads at a time.</p>}
        </div>
      </section>}

      {/* Lead table or board */}
      <div className="overflow-hidden rounded-xl border border-[#EAEAEA] bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
            <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500"><UsersRound className="h-4 w-4" /></span>
            <p className="text-sm font-semibold text-slate-900">{showDeleted ? 'Your archive is empty' : 'No matching leads'}</p>
            <p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">
              {search || filterStatus !== 'ALL' || filterOwner !== 'ALL' || filterDue ? 'Try a different search or filter.' : 'Use Add lead to start building your pipeline.'}
            </p>
          </div>
        ) : viewMode === 'board' ? renderBoard() : (
          <div className="max-h-[calc(100dvh_-_22rem)] min-h-[260px] overflow-auto [scrollbar-gutter:stable]">
            <div className="lg:min-w-[1050px]">
              {/* Table Header */}
              <div className="sticky top-0 z-20 border-b border-[#EAEAEA] bg-[#FAFAFA] text-[10px] font-semibold uppercase tracking-[0.11em] text-[#737373]">
                <div className="flex h-10 items-center gap-2 px-3 lg:hidden">
                  {canAssignLeads && !showDeleted && <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-[#171717]"
                    checked={visibleLeads.length > 0 && visibleLeads.every((lead) => selectedLeadIds.includes(lead.id))}
                    onChange={toggleCurrentPageSelection}
                    aria-label="Select all leads on this page"
                  />}
                  <span>Company / Contact</span>
                </div>
                <div className={`hidden px-4 py-2.5 lg:grid ${leadColumns}`}>
                  <div className="flex items-center justify-center">{canAssignLeads && !showDeleted && <input type="checkbox" className="h-4 w-4 accent-[#171717]" checked={visibleLeads.length > 0 && visibleLeads.every((lead) => selectedLeadIds.includes(lead.id))} onChange={toggleCurrentPageSelection} aria-label="Select all leads on this page" />}</div>
                  <span>Company / Contact</span>
                  <span>Email / Phone</span>
                  <span>Last Remark & Follow-up</span>
                  <span>Source</span>
                  <span>Assignee</span>
                  <span>Status</span>
                  <span></span>
                </div>
              </div>

              {/* Rows */}
              {visibleLeads.map(lead => {
                const { latest, all } = getLeadRemarks(lead)
                const timeAgo = formatTimeAgo(latest?.created_at || lead.updated_at)

                return (
                  <div
                    key={lead.id}
                    onClick={event => openFromRow(event, lead)}
                    className={`grid cursor-pointer grid-cols-2 items-center gap-x-3 gap-y-2 border-b border-[#F0F0F0] px-3 py-2 transition-colors last:border-b-0 hover:bg-[#FAFAFA] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_116px_28px] sm:px-4 ${leadColumns}`}
                  >
                    <div className="hidden items-center justify-center lg:flex">
                      {canAssignLeads && !showDeleted && <input type="checkbox" className="h-4 w-4 accent-[#171717]" checked={selectedLeadIds.includes(lead.id)} onChange={() => toggleLeadSelection(lead.id)} aria-label={`Select ${lead.company_name}`} />}
                    </div>
                    {/* Company + Contact */}
                    <div className="col-span-2 min-w-0 lg:col-span-1">
                      <div className="flex min-w-0 items-center gap-2">
                        {canAssignLeads && !showDeleted && <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-[#171717] lg:hidden"
                          checked={selectedLeadIds.includes(lead.id)}
                          onChange={() => toggleLeadSelection(lead.id)}
                          aria-label={`Select ${lead.company_name}`}
                        />}
                        <button
                          type="button"
                          onClick={() => openLead(lead)}
                          className="group/title flex min-h-6 min-w-0 max-w-full items-center gap-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4D4D4]"
                        >
                          <span className="truncate text-sm font-semibold tracking-tight text-[#171717] group-hover/title:text-[#404040]">{lead.company_name}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover/title:opacity-100" />
                        </button>
                      </div>
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                        <User className="h-3 w-3 shrink-0 text-slate-400" />
                        <p className="truncate text-xs text-slate-600">{lead.contact_name}</p>
                      </div>
                    </div>

                    {/* Email + Phone */}
                    <div className="col-span-2 min-w-0 lg:col-span-1">
                      <LeadContacts email={lead.email} phone={lead.phone} />
                    </div>

                    {/* Last Remark & Follow-up Activity */}
                    <div className="col-span-2 min-w-0 sm:col-span-4 lg:col-span-1">
                      <button
                        type="button"
                        onClick={() => openLead(lead)}
                        className={`flex min-h-7 w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-xs transition-colors hover:bg-neutral-100 hover:text-neutral-950 ${latest ? 'text-neutral-700' : 'text-neutral-500'}`}
                        title={latest?.body || 'Log remark or follow-up'}
                      >
                        {latest ? <MessageSquare className="size-3.5 shrink-0 text-neutral-400" /> : <Plus className="size-3.5 shrink-0" />}
                        <span className="min-w-0 flex-1 truncate">{latest?.body || 'Log remark / follow-up'}</span>
                        {latest && timeAgo && <span className="hidden shrink-0 font-mono text-[10px] text-neutral-500 2xl:inline">{timeAgo}</span>}
                        {latest && (
                          <span className="shrink-0 rounded border border-[#EAEAEA] bg-neutral-50 px-1.5 py-0.5 font-mono text-[10px] leading-3 text-neutral-600">
                            {all.length}<span className="sr-only"> remarks</span>
                          </span>
                        )}
                      </button>
                      <FollowUpDate date={lead.next_follow_up} />
                    </div>

                    {/* Source */}
                    <div className="min-w-0">
                      <LeadSource lead={lead} campaign={campaignNames.get(lead.campaign_id)} />
                    </div>

                    {/* Assignee dropdown */}
                    <div className="min-w-0">{renderAssignee(lead)}</div>

                    {/* Status dropdown */}
                    <div className="col-span-1">
                      {lead.status === 'DELETED' ? (
                        <span className="inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#EAEAEA] bg-[#FAFAFA] px-2 text-[11px] font-medium text-[#737373]"><span className={`h-1.5 w-1.5 rounded-full ${statusDotColors.DELETED}`} />Archived</span>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            disabled={pending}
                            aria-label={`Status for ${lead.company_name}, ${compactStatusLabel(lead.status)}`}
                            className="inline-flex min-h-7 max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#EAEAEA] bg-white px-2 text-[11px] font-medium text-[#404040] transition-colors hover:border-[#D4D4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4D4D4]"
                          >
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotColors[lead.status] ?? 'bg-neutral-400'}`} />
                            <span>{compactStatusLabel(lead.status)}</span><ChevronDown className="h-3 w-3 text-[#A3A3A3]" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-[140px] rounded-lg border border-[#EAEAEA] bg-white p-1 shadow-lg">
                            {STATUSES.map(s => (
                              <DropdownMenuItem key={s} onClick={() => handleStatusChange(lead.id, s)} className="cursor-pointer gap-2 rounded-md py-2 text-sm text-neutral-800 focus:bg-neutral-100">
                                <span className={`size-1.5 rounded-full ${statusDotColors[s]}`} />
                                {s === 'RNR' ? statusLabel(s) : compactStatusLabel(s)}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="col-span-1 flex items-center justify-end">
                      {lead.status !== 'DELETED' && <LeadActions company={lead.company_name} disabled={pending} onArchive={() => handleDelete(lead.id)} />}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
        {viewMode === 'table' && <div className="flex flex-col gap-2 border-t border-[#EAEAEA] bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <p className="font-mono text-xs tabular-nums text-neutral-500">{filtered.length === 0 ? '0 results' : `Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filtered.length)} of ${filtered.length} results`}</p>
          {pageCount > 1 && <div className="join">
            <button type="button" className="btn btn-sm join-item h-8 min-h-8" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage <= 1}>Previous</button>
            <span className="btn btn-sm join-item pointer-events-none h-8 min-h-8 font-mono tabular-nums">{currentPage} / {pageCount}</span>
            <button type="button" className="btn btn-sm join-item h-8 min-h-8" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={currentPage >= pageCount}>Next</button>
          </div>}
        </div>}
      </div>

      {/* ─── LEAD DETAILS DRAWER ─────────────────────────────────────────────────── */}
      <Sheet open={!!activeRemarkLead} onOpenChange={open => { if (!open) setActiveLeadId(null) }}>
        {activeRemarkLead && (
          <SheetContent
            side="right"
            overlayClassName="bg-[#102039]/25 backdrop-blur-[2px] motion-reduce:animate-none"
            className="crm-leads flex h-dvh w-full flex-col gap-0 overflow-hidden border-l border-[#EAEAEA] bg-white p-0 shadow-[-10px_0_42px_-16px_rgba(15,35,65,0.2)] data-[state=open]:duration-200 motion-reduce:animate-none sm:max-w-[38rem] [&>button]:grid [&>button]:size-8 [&>button]:place-items-center [&>button]:rounded-lg [&>button]:text-neutral-600 [&>button]:hover:bg-neutral-100"
          >
            <header className="flex max-h-[30dvh] shrink-0 items-center gap-3 overflow-y-auto border-b border-[#EAEAEA] py-4 pl-4 pr-14 sm:pl-6 sm:pr-16">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#EAF2FF] text-lg font-semibold text-[#1854A0]">
                {(activeRemarkLead.company_name || '?').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <SheetTitle className="break-words text-lg font-semibold leading-6 tracking-tight text-[#171717]">
                  {activeRemarkLead.company_name}
                </SheetTitle>
                <SheetDescription className="mt-0.5 break-words text-[13px] text-neutral-600">
                  {activeRemarkLead.contact_name}
                </SheetDescription>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
              <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-[#EAEAEA] px-4 py-3 sm:px-6">
                <LeadContacts email={activeRemarkLead.email} phone={activeRemarkLead.phone} expanded />
                <div className="min-w-0 max-w-full">
                  <span className="sr-only">Source</span>
                  <LeadSource lead={activeRemarkLead} campaign={campaignNames.get(activeRemarkLead.campaign_id)} />
                </div>
              </div>
              <Suspense fallback={
                <LeadDrawerPlaceholder
                  hasProperties={Boolean(activeRemarkLead.city_location || activeRemarkLead.investment_budget || activeRemarkLead.owns_property)}
                />
              }>
                <LeadDrawerDetails
                  key={activeRemarkLead.id}
                  lead={activeRemarkLead}
                  assignee={renderAssignee(activeRemarkLead)}
                  statuses={STATUSES}
                  newStatus={newStatus}
                  onStatusChange={setNewStatus}
                  remarks={getLeadRemarks(activeRemarkLead).all}
                  customRemark={customRemark}
                  onRemarkChange={setCustomRemark}
                  onSaveRemark={handleSaveRemark}
                  remarkLoading={remarkLoading}
                  nextFollowUp={<FollowUpDate date={activeRemarkLead.next_follow_up} />}
                  onCreateReminder={handleCreateReminder}
                  reminderLoading={reminderLoading}
                  reminderError={reminderError}
                />
              </Suspense>
            </div>
          </SheetContent>
        )}
      </Sheet>

      {/* ─── BULK EXCEL UPLOAD MODAL ────────────────────────────────────────────── */}
      {canAssignLeads && (
        <Dialog open={bulkOpen} onOpenChange={(open) => { setBulkOpen(open); if (!open) resetBulkState() }}>
          <DialogContent className="crm-leads flex max-h-[92dvh] w-[calc(100%-2rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-xl border-[#EAEAEA] bg-white p-0 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAEAEA] px-5 py-4 pr-14 sm:px-6 sm:pr-16">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <FileSpreadsheet className="h-5 w-5" />
                </span>
                <div>
                  <DialogTitle className="text-lg font-semibold tracking-tight text-slate-950">Bulk upload leads from Excel</DialogTitle>
                  <DialogDescription className="mt-0.5 text-xs leading-5 text-slate-600">
                    Download the empty Excel sheet to view the required columns, fill in your leads, and upload the file to import up to 500 leads at once.
                  </DialogDescription>
                </div>
              </div>
            </div>

            <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
              {/* Step 1: Download empty template */}
              <div className="rounded-xl border border-[#EAEAEA] bg-slate-50/70 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">1. Download empty Excel template</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Empty workbook pre-formatted with all CRM lead columns so you can see the exact column layout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      downloadEmptyLeadsExcelTemplate()
                      toast.success('Empty Excel template downloaded.')
                    }}
                    className="btn btn-outline btn-sm shrink-0 gap-2 border-[#EAEAEA] bg-white text-neutral-700 hover:border-[#D4D4D4] hover:bg-neutral-50"
                  >
                    <Download className="h-4 w-4" />
                    Download empty Excel (.xlsx)
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {CRM_LEAD_TEMPLATE_COLUMNS.map((col) => (
                    <span
                      key={col.key}
                      title={col.hint}
                      className={`badge badge-sm ${col.required ? 'badge-primary badge-soft font-semibold' : 'badge-ghost text-slate-600'}`}
                    >
                      {col.label}{col.required ? ' *' : ''}
                    </span>
                  ))}
                </div>
              </div>

              {/* Step 2: Upload Excel + Optional campaign default */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="crm-leads-excel-file" className="block text-sm font-semibold text-slate-900">
                    2. Upload filled Excel (.xlsx) or CSV (.csv)
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Columns marked with * are required. Put a teammate name or email in Assigned To; unmatched names and blank cells stay unassigned. Leave Status empty to default to NEW.
                  </p>
                  <input
                    ref={bulkFileInputRef}
                    id="crm-leads-excel-file"
                    type="file"
                    accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                    onChange={handleBulkFileChange}
                    disabled={bulkUploading}
                    className="file-input file-input-bordered mt-2.5 w-full bg-white text-sm"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <label htmlFor="bulk-default-campaign" className="block text-xs font-semibold text-slate-700">
                      Default campaign (when Campaign column is blank)
                    </label>
                    <select
                      id="bulk-default-campaign"
                      value={bulkDefaultCampaign}
                      onChange={(e) => setBulkDefaultCampaign(e.target.value)}
                      disabled={bulkUploading}
                      className="select select-bordered select-sm h-10 w-full bg-white text-xs font-medium"
                    >
                      <option value="">No Campaign</option>
                      {campaigns?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {bulkError && (
                <div role="alert" className="alert alert-error alert-soft items-start text-xs">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="whitespace-pre-line leading-5">{bulkError}</span>
                </div>
              )}

              {/* Step 3: Preview */}
              {bulkRows.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>
                        <span className="font-semibold text-slate-900">{bulkFileName}</span> · {bulkRows.length} lead{bulkRows.length === 1 ? '' : 's'} ready
                      </span>
                    </p>
                    {bulkInvalidRowsCount > 0 && (
                      <span className="badge badge-error badge-soft badge-sm">
                        {bulkInvalidRowsCount} row{bulkInvalidRowsCount === 1 ? '' : 's'} missing Company or Contact name
                      </span>
                    )}
                  </div>

                  <div className="max-h-60 overflow-auto rounded-xl border border-[#EAEAEA]">
                    <table className="table table-xs table-zebra">
                      <thead className="sticky top-0 bg-slate-100 text-[11px] text-slate-600">
                        <tr>
                          <th>Row</th>
                          <th>Company / School</th>
                          <th>Contact</th>
                          <th>Email</th>
                          <th>Phone</th>
                          <th>City</th>
                          <th>Source</th>
                          <th>Status</th>
                          <th>Assigned To</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkRows.slice(0, 15).map((row) => (
                          <tr key={row.rowNumber}>
                            <td className="text-slate-400">{row.rowNumber}</td>
                            <td className={row.company_name ? 'font-medium text-slate-900' : 'font-semibold text-error'}>
                              {row.company_name || 'Missing'}
                            </td>
                            <td className={row.contact_name ? 'text-slate-700' : 'font-semibold text-error'}>
                              {row.contact_name || 'Missing'}
                            </td>
                            <td className="font-medium text-[#245BB5]">{row.email || '—'}</td>
                            <td className="font-mono tabular-nums text-neutral-600">{row.phone || '—'}</td>
                            <td className="text-slate-600">{row.city_location || '—'}</td>
                            <td>
                              <LeadSource
                                lead={row}
                                campaign={campaignNames.get(row.campaign || bulkDefaultCampaign) ?? row.campaign}
                              />
                            </td>
                            <td>
                              <span className="badge badge-ghost badge-xs">{row.status || 'NEW'}</span>
                            </td>
                            <td className="text-slate-600">{row.assigned_to || 'Unassigned'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {bulkRows.length > 15 && (
                    <p className="text-[11px] text-slate-500">Showing first 15 of {bulkRows.length} rows.</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#EAEAEA] bg-slate-50 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={() => { setBulkOpen(false); resetBulkState() }}
                disabled={bulkUploading}
                className="btn btn-ghost btn-sm min-h-10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkImport}
                disabled={bulkUploading || bulkRows.length === 0 || bulkInvalidRowsCount > 0}
                className={primaryAction}
              >
                {bulkUploading ? <span className="loading loading-spinner loading-xs" /> : <Upload className="h-4 w-4" />}
                {bulkUploading
                  ? 'Uploading leads…'
                  : bulkRows.length > 0
                    ? `Upload ${bulkRows.length} lead${bulkRows.length === 1 ? '' : 's'}`
                    : 'Upload leads'}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
