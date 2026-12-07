'use client'

import { useDeferredValue, useMemo, useRef, useState, useTransition } from 'react'
import { addLead, bulkImportLeads, updateLeadStatus, deleteLead, addLeadRemark, assignLead, bulkAssignLeads, bulkArchiveLeads, bulkUpdateLeadStatus, createLeadReminder } from './actions'
import {
  CRM_LEAD_TEMPLATE_COLUMNS,
  downloadEmptyLeadsExcelTemplate,
  parseLeadsSpreadsheet,
  type BulkLeadRow,
} from '@/utils/crm-leads-excel'
import {
  Globe, Instagram, Facebook, Mail, Smartphone, Linkedin, Twitter,
  Plus, Trash2, Archive, ChevronDown, MessageSquare, Clock, CheckCircle2,
  X, History, User, Send,
  CalendarClock, UsersRound, BellPlus, Search, ArrowUpRight, Info,
  Download, FileSpreadsheet, Upload, AlertCircle
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'

const SOURCES = ['Website', 'Instagram', 'Facebook', 'LinkedIn', 'Twitter', 'Email', 'Phone', 'Referral', 'Walk-in', 'Other']
const STATUSES = ['NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']

function statusLabel(status: string) {
  return status === 'RNR' ? 'RNR · Not responding' : status.toLowerCase().replace('_', ' ')
}

function displayLeadPhone(phone?: string | null) {
  return (phone ?? '').replace(/^\s*p:\s*/i, '').trim()
}

const statusColors: Record<string, string> = {
  NEW: 'badge-info',
  CONTACTED: 'badge-warning',
  RNR: 'badge-error',
  QUALIFIED: 'badge-success',
  PROPOSAL: 'badge-secondary',
  NEGOTIATION: 'badge-warning',
  WON: 'badge-success',
  LOST: 'badge-error',
}

const PRESET_REMARKS = [
  { text: 'Follow-up taken - discussed details', label: 'Follow-up taken', color: 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100' },
  { text: 'Call not picked / Unreachable', label: 'Call not picked', color: 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100' },
  { text: 'No response to call/message', label: 'No response', color: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100' },
  { text: 'Busy - requested call back later', label: 'Call later', color: 'border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100' },
  { text: 'WhatsApp message sent with details', label: 'WhatsApp sent', color: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
  { text: 'Interested - demo / meeting requested', label: 'Interested / demo', color: 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100' },
  { text: 'Not interested / Not relevant now', label: 'Not interested', color: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100' },
]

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

function SourceIcon({ source }: { source?: string }) {
  const s = (source ?? '').toLowerCase()
  if (s.includes('instagram')) return <Instagram className="h-3.5 w-3.5 text-pink-500" />
  if (s.includes('facebook')) return <Facebook className="h-3.5 w-3.5 text-blue-600" />
  if (s.includes('linkedin')) return <Linkedin className="h-3.5 w-3.5 text-blue-700" />
  if (s.includes('twitter')) return <Twitter className="h-3.5 w-3.5 text-sky-500" />
  if (s.includes('email')) return <Mail className="h-3.5 w-3.5 text-amber-500" />
  if (s.includes('phone')) return <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
  return <Globe className="h-3.5 w-3.5 text-blue-500" />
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
  const [page, setPage] = useState(1)
  const pageSize = 50
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([])
  const [bulkAssignOwnerId, setBulkAssignOwnerId] = useState('')
  const [bulkLeadStatus, setBulkLeadStatus] = useState('')

  // Remarks Modal State
  const [activeRemarkLead, setActiveRemarkLead] = useState<any | null>(null)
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
      setActiveRemarkLead(null)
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
      setActiveRemarkLead(null)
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
    setActiveRemarkLead(lead)
    setNewStatus(lead.status)
    setCustomRemark('')
    setError('')
    setReminderError('')
  }

  const leadSummary = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 }
    let open = 0
    let due = 0
    let fresh = 0
    const today = new Date().setHours(0, 0, 0, 0)
    for (const lead of leads) {
      counts[lead.status] = (counts[lead.status] ?? 0) + 1
      if (lead.status !== 'DELETED') {
        counts.ALL += 1
        if (!lead.owner_user_id) counts.UNASSIGNED = (counts.UNASSIGNED ?? 0) + 1
      }
      if (!['WON', 'LOST', 'DELETED', 'CONVERTED'].includes(lead.status)) {
        open += 1
        if (lead.next_follow_up && new Date(`${lead.next_follow_up}T00:00:00`).getTime() <= today) due += 1
      }
      if (lead.status === 'NEW') fresh += 1
    }
    return { counts, open, due, fresh }
  }, [leads])
  const filtered = useMemo(() => {
    const normalizedSearch = deferredSearch.trim().toLowerCase()
    const todayStart = new Date().setHours(0, 0, 0, 0)
    return leads.filter(lead => {
      const matchesArchive = showDeleted ? lead.status === 'DELETED' : lead.status !== 'DELETED'
      const matchSearch = !normalizedSearch ||
        lead.company_name?.toLowerCase().includes(normalizedSearch) ||
        lead.contact_name?.toLowerCase().includes(normalizedSearch) ||
        lead.email?.toLowerCase().includes(normalizedSearch) ||
        lead.phone?.toLowerCase().includes(normalizedSearch) ||
        lead.notes?.toLowerCase().includes(normalizedSearch)
      const isPipelineLead = !['WON', 'LOST', 'DELETED', 'CONVERTED'].includes(lead.status)
      const matchStatus = showDeleted || filterStatus === 'ALL'
        || (filterStatus === 'PIPELINE' ? isPipelineLead : filterStatus === 'UNASSIGNED' ? !lead.owner_user_id : lead.status === filterStatus)
      const matchOwner = canAssignLeads
        ? filterOwner === 'ALL' || (filterOwner === 'UNASSIGNED' ? !lead.owner_user_id : lead.owner_user_id === filterOwner)
        : lead.owner_user_id === access.userId
      const matchDue = !filterDue || (isPipelineLead && Boolean(lead.next_follow_up) && new Date(`${lead.next_follow_up}T00:00:00`).getTime() <= todayStart)
      return matchesArchive && matchSearch && matchStatus && matchOwner && matchDue
    })
  }, [leads, deferredSearch, filterStatus, filterOwner, filterDue, showDeleted, canAssignLeads, access.userId])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleLeads = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const openLeads = leadSummary.open
  const newLeads = leadSummary.fresh
  const dueLeads = leadSummary.due

  function applySummaryFilter(filter: 'ALL' | 'PIPELINE' | 'NEW' | 'DUE') {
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
    <div className="space-y-2 pb-5">
      {/* Compact page navbar */}
      <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <h1 className="mr-1 text-lg font-semibold tracking-tight text-slate-950">Leads</h1>
          {[
            { key: 'ALL' as const, label: 'All', value: leadSummary.counts.ALL, active: !showDeleted && filterStatus === 'ALL' && !filterDue },
            { key: 'PIPELINE' as const, label: 'Pipeline', value: openLeads, active: !showDeleted && filterStatus === 'PIPELINE' },
            { key: 'NEW' as const, label: 'New', value: newLeads, active: !showDeleted && filterStatus === 'NEW' && !filterDue },
            { key: 'DUE' as const, label: 'Due', value: dueLeads, active: !showDeleted && filterDue },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.active}
              onClick={() => applySummaryFilter(item.key)}
              className={`badge badge-md h-8 cursor-pointer gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors ${item.active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
            >
              {item.label}: <span className={item.active ? 'text-white/75' : 'text-slate-400'}>{item.value}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={showDeleted}
            onClick={() => { setShowDeleted(!showDeleted); setFilterDue(false); setPage(1); setSelectedLeadIds([]) }}
            className={`btn btn-outline btn-sm h-8 min-h-8 gap-1.5 px-2.5 ${showDeleted ? 'border-error/30 bg-error/5 text-error hover:bg-error/10' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
          >
            <History className="h-3.5 w-3.5" />
            {showDeleted ? 'Hide archive' : 'Archive'}
          </button>
          {canAssignLeads && (
            <button
              type="button"
              onClick={() => { resetBulkState(); setBulkOpen(true) }}
              className="btn btn-outline btn-sm h-8 min-h-8 gap-1.5 border-slate-200 bg-white px-2.5 text-slate-600 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Bulk upload
            </button>
          )}
          <button
            onClick={() => { setShowForm(!showForm); setError(''); setSuccess('') }}
            className="btn btn-primary btn-sm h-8 min-h-8 gap-1.5 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            Add lead
          </button>
        </div>
      </div>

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
        <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="border-b border-zinc-100 bg-zinc-50/50 px-6 py-4">
            <h2 className="text-[15px] font-bold text-zinc-900">New Lead</h2>
            <p className="text-[13px] text-zinc-500">Fill in the details below to add a new lead.</p>
          </div>
          <form onSubmit={handleAdd} className="p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Company Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Company / School Name <span className="text-red-500">*</span></label>
                <input
                  name="company_name"
                  required
                  placeholder="e.g. Sunshine Playschool"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* Contact Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Contact Person <span className="text-red-500">*</span></label>
                <input
                  name="contact_name"
                  required
                  placeholder="e.g. Priya Sharma"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* Email */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Email Address</label>
                <input
                  name="email"
                  type="email"
                  placeholder="contact@example.com"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* Phone */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Phone Number</label>
                <input
                  name="phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* City / Location */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">City / Location</label>
                <input
                  name="city_location"
                  type="text"
                  placeholder="e.g. Mumbai"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* Investment Budget */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Investment Budget</label>
                <input
                  name="investment_budget"
                  type="text"
                  placeholder="e.g. 15-20 Lakhs"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              {/* Owns Property */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Do you own property?</label>
                <select
                  name="owns_property"
                  defaultValue=""
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                >
                  <option value="" disabled>Select...</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                  <option value="Leased">Leased / Rented</option>
                </select>
              </div>

              {/* Source */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Lead Source</label>
                <select
                  name="source"
                  defaultValue="Website"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                >
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {/* Campaign */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-zinc-700">Campaign (Optional)</label>
                <select
                  name="campaign_id"
                  className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                >
                  <option value="">No Campaign</option>
                  {campaigns?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Assign To */}
              {(access.isSuperAdmin || ['SALES_MANAGER', 'CRM_ADMIN'].includes(access.role)) && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-zinc-700">Assign To</label>
                  <select
                    name="owner_user_id"
                    defaultValue={access.userId}
                    className="h-10 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[14px] text-zinc-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  >
                    <option value={access.userId}>Assign to Me</option>
                    {members?.filter(m => m.status === 'ACTIVE' && m.user_id !== access.userId).map(m => (
                      <option key={m.user_id} value={m.user_id}>{m.name || m.email}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Initial Remarks / Notes */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-[13px] font-semibold text-zinc-700">Initial Remark / Notes</label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="e.g. Call not picked, scheduled follow up tomorrow at 11 AM..."
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all resize-none"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-black px-6 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60 transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              >
                {pending ? 'Saving...' : 'Save Lead'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-10 rounded-full border border-zinc-200 px-6 text-[14px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search and pipeline filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-2">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative w-full sm:w-56 sm:shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Search leads"
              placeholder="Search leads..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); setSelectedLeadIds([]) }}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex w-full shrink-0 items-center gap-1 sm:w-auto">
            {canAssignLeads ? (
              <>
                <label htmlFor="lead-assignee-filter" className="sr-only">Filter leads by assigned user</label>
                <select
                  id="lead-assignee-filter"
                  aria-label="Filter leads by assigned user"
                  className="select select-sm h-9 min-h-9 w-full border border-slate-200 bg-white text-sm sm:w-44"
                  value={filterOwner}
                  onChange={(event) => { setFilterOwner(event.target.value); setPage(1); setSelectedLeadIds([]) }}
                >
                  <option value="ALL">All assignees</option>
                  <option value="UNASSIGNED">Unassigned</option>
                  {members?.filter((member) => Boolean(member.user_id)).map((member) => (
                    <option key={member.user_id} value={member.user_id}>
                      {(member.name || member.email || 'Teammate')}{member.status === 'ACTIVE' ? '' : ' · inactive'}
                    </option>
                  ))}
                </select>
                <span className="group relative inline-flex shrink-0">
                  <button type="button" aria-label="About team lead visibility" className="grid h-8 w-8 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                    <Info className="h-4 w-4" />
                  </button>
                  <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-64 rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-5 text-slate-600 shadow-lg group-hover:block group-focus-within:block">
                    Team view: all leads are visible. Use the assignee filter to narrow results; managers and admins can change ownership.
                  </span>
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">My leads</span>
                <span className="group relative inline-flex shrink-0">
                  <button type="button" aria-label="About lead visibility" className="grid h-8 w-8 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                    <Info className="h-4 w-4" />
                  </button>
                  <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-64 rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-5 text-slate-600 shadow-lg group-hover:block group-focus-within:block">
                    Personal view: you see leads assigned to you. Ask a manager if a lead needs to be reassigned.
                  </span>
                </span>
              </>
            )}
          </div>
          {!showDeleted && (
            <div role="group" aria-label="Filter leads by status" className="order-3 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto whitespace-nowrap sm:order-none">
              {['ALL', 'NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL'].map((status) => {
                const count = status === 'ALL' ? leadSummary.counts.ALL : leadSummary.counts[status] ?? 0
                const selected = filterStatus === status && !filterDue
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => { setFilterStatus(status); setFilterDue(false); setPage(1); setSelectedLeadIds([]) }}
                    className={`btn btn-ghost btn-sm h-8 min-h-8 shrink-0 gap-1 rounded-lg px-2 text-xs capitalize ${selected ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                  >
                    {status === 'ALL' ? 'All Leads' : statusLabel(status)}
                    <span className="badge badge-ghost badge-xs text-[10px]">{count}</span>
                  </button>
                )
              })}
            </div>
          )}
          {!showDeleted && (
            <DropdownMenu>
            <DropdownMenuTrigger className={`order-4 btn btn-ghost btn-sm h-8 min-h-8 shrink-0 gap-1 rounded-lg px-2.5 text-xs sm:order-none ${['NEGOTIATION', 'WON', 'LOST', 'UNASSIGNED'].includes(filterStatus) ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600'}`}>
                More <ChevronDown className="h-3.5 w-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 border-slate-200 p-1">
                {['NEGOTIATION', 'WON', 'LOST', ...(canAssignLeads ? ['UNASSIGNED'] : [])].map((status) => (
                  <DropdownMenuItem key={status} onClick={() => { setFilterStatus(status); setFilterDue(false); setPage(1); setSelectedLeadIds([]) }} className="cursor-pointer justify-between text-sm capitalize">
                    {status === 'UNASSIGNED' ? 'Unassigned' : statusLabel(status)}
                    <span className="text-xs text-slate-400">{leadSummary.counts[status] ?? 0}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </section>

      {canAssignLeads && !showDeleted && selectedLeadIds.length > 0 && <section aria-label="Bulk actions for selected leads" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2">
        <span className="text-sm font-medium text-slate-800">{selectedLeadIds.length} selected</span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="bulk-lead-assignee">Assign selected leads to</label>
          <select
            id="bulk-lead-assignee"
            className="select select-bordered select-sm h-8 min-h-8 w-full bg-white sm:w-44"
            value={bulkAssignOwnerId}
            onChange={(event) => setBulkAssignOwnerId(event.target.value)}
          >
            <option value="">Choose assignee</option>
            {!members?.some((member) => member.user_id === access.userId && member.status === 'ACTIVE') && <option value={access.userId}>Assign to me</option>}
            {members?.filter((member) => member.status === 'ACTIVE' && member.user_id).map((member) => <option key={member.user_id} value={member.user_id}>{member.name || member.email}</option>)}
          </select>
          <button type="button" className="btn btn-primary btn-sm h-8 min-h-8" onClick={handleBulkAssign} disabled={pending || !bulkAssignOwnerId || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <UsersRound className="h-4 w-4" />}
            Assign
          </button>
          <label className="sr-only" htmlFor="bulk-lead-status">Change selected leads to status</label>
          <select id="bulk-lead-status" value={bulkLeadStatus} onChange={(event) => setBulkLeadStatus(event.target.value)} className="select select-bordered select-sm h-8 min-h-8 w-full bg-white sm:w-40">
            <option value="">Change status...</option>
            {STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
          </select>
          <button type="button" className="btn btn-outline btn-sm h-8 min-h-8 border-slate-300 bg-white" onClick={handleBulkStatusChange} disabled={pending || !bulkLeadStatus || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <CheckCircle2 className="h-4 w-4" />}
            Change status
          </button>
          <button type="button" className="btn btn-error btn-outline btn-sm h-8 min-h-8" onClick={handleBulkArchive} disabled={pending || selectedLeadIds.length > 500}>
            {pending ? <span className="loading loading-spinner loading-xs" /> : <Archive className="h-4 w-4" />}
            Archive
          </button>
          <button type="button" className="btn btn-ghost btn-sm h-8 min-h-8" onClick={() => { setSelectedLeadIds([]); setBulkAssignOwnerId(''); setBulkLeadStatus('') }} disabled={pending}>Clear</button>
          {selectedLeadIds.length > 500 && <p className="text-xs font-medium text-error sm:max-w-32">Assign, update, or archive up to 500 leads at a time.</p>}
        </div>
      </section>}

      {/* Leads Table */}
      <div className="card card-border overflow-hidden rounded-xl bg-base-100">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
            <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500"><UsersRound className="h-4 w-4" /></span>
            <p className="text-sm font-semibold text-slate-900">{showDeleted ? 'Your archive is empty' : 'No matching leads'}</p>
            <p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">
              {search || filterStatus !== 'ALL' || filterOwner !== 'ALL' || filterDue ? 'Try a different search or filter.' : 'Use Add lead to start building your pipeline.'}
            </p>
          </div>
        ) : (
          <div className="max-h-[calc(100dvh_-_20rem)] min-h-[180px] overflow-auto">
            <div className="divide-y divide-slate-100">
            {/* Table Header */}
            <div className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              <div className="flex h-10 items-center gap-2 px-3 xl:hidden">
                {canAssignLeads && !showDeleted && <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-primary shrink-0"
                  checked={visibleLeads.length > 0 && visibleLeads.every((lead) => selectedLeadIds.includes(lead.id))}
                  onChange={toggleCurrentPageSelection}
                  aria-label="Select all leads on this page"
                />}
                <span>Company / Contact</span>
              </div>
              <div className="hidden px-4 py-2.5 xl:grid xl:grid-cols-[1.3fr_1.15fr_1.5fr_90px_125px_110px_40px] xl:gap-2">
                <div className="flex items-center gap-2">
                  {canAssignLeads && !showDeleted && <input
                    type="checkbox"
                    className="checkbox checkbox-sm checkbox-primary shrink-0"
                    checked={visibleLeads.length > 0 && visibleLeads.every((lead) => selectedLeadIds.includes(lead.id))}
                    onChange={toggleCurrentPageSelection}
                    aria-label="Select all leads on this page"
                  />}
                  <span>Company / Contact</span>
                </div>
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
              const phone = displayLeadPhone(lead.phone)

              return (
                <div
                  key={lead.id}
                  onClick={() => {
                    setActiveRemarkLead(lead)
                    setNewStatus(lead.status)
                    setCustomRemark('')
                  }}
                  className="grid grid-cols-2 items-center gap-x-3 gap-y-2 px-3 py-2 transition-colors hover:bg-slate-50/70 sm:grid-cols-3 sm:px-4 xl:grid-cols-[1.3fr_1.15fr_1.5fr_90px_125px_110px_40px] xl:gap-2"
                >
                  {/* Company + Contact */}
                  <div className="col-span-2 min-w-0 sm:col-span-1">
                    <div className="flex min-w-0 items-center gap-2">
                      {canAssignLeads && !showDeleted && <input
                        type="checkbox"
                        className="checkbox checkbox-sm checkbox-primary shrink-0"
                        checked={selectedLeadIds.includes(lead.id)}
                        onClick={(event) => event.stopPropagation()}
                        onChange={() => toggleLeadSelection(lead.id)}
                        aria-label={`Select ${lead.company_name}`}
                      />}
                      <button
                        type="button"
                        onClick={() => openLead(lead)}
                        className="group/title flex min-h-6 min-w-0 max-w-full items-center gap-1 rounded text-left focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                      >
                        <span className="truncate text-sm font-semibold tracking-tight text-slate-900 group-hover/title:text-indigo-700">{lead.company_name}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover/title:opacity-100" />
                      </button>
                    </div>
                    <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                      <User className="h-3 w-3 shrink-0 text-slate-400" />
                      <p className="truncate text-xs text-slate-600">{lead.contact_name}</p>
                    </div>
                  </div>

                  {/* Email + Phone */}
                  <div className="col-span-1 flex min-w-0 flex-col gap-0.5 sm:col-span-2 xl:col-span-1">
                    {lead.email && (
                      <a
                        href={`https://mail.google.com/mail/?view=cm&fs=1&to=${lead.email}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-6 min-w-0 items-center gap-1 truncate text-xs font-medium text-slate-600 hover:text-indigo-700 hover:underline"
                      >
                        <Mail className="h-3 w-3 text-blue-500" />
                        {lead.email}
                      </a>
                    )}
                    {phone ? (
                      <a
                        href={`https://wa.me/${phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-5 min-w-0 items-center gap-1 truncate text-xs font-medium text-slate-600 hover:text-emerald-700 hover:underline"
                      >
                        <Smartphone className="h-3 w-3 text-emerald-500" />
                        {phone}
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400 italic inline-flex items-center gap-1">
                        <Smartphone className="h-3 w-3" />
                        No phone
                      </span>
                    )}
                  </div>

                  {/* Last Remark & Follow-up Activity */}
                  <div className="col-span-2 min-w-0 sm:col-span-3 xl:col-span-1">
                    {latest ? (
                      <button
                        type="button"
                        onClick={() => openLead(lead)}
                        className="group/remark flex min-h-9 w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-left transition-colors hover:border-slate-300 hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                        title="Open lead activity and remarks"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <p className="min-w-0 flex-1 truncate text-xs font-medium leading-4 text-slate-700 group-hover/remark:text-slate-900">
                            {latest.body}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-slate-500">
                            {timeAgo && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" />
                                {timeAgo}
                              </span>
                            )}
                            {latest.created_by_email && (
                              <span className="hidden font-semibold text-slate-500 2xl:inline">
                                • {latest.created_by_email.split('@')[0]}
                              </span>
                            )}
                            {all.length > 1 && (
                                <span className="rounded bg-slate-200/70 px-1 py-0.5 text-[9px] font-semibold text-slate-700">
                                {all.length} logs
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLead(lead)}
                        className="inline-flex min-h-9 w-full items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-2 text-left text-xs font-medium text-slate-500 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Log remark / follow-up</span>
                      </button>
                    )}
                  </div>

                  {/* Source */}
                  <div className="col-span-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <SourceIcon source={lead.source} />
                    <span className="text-xs text-slate-500">{lead.source || 'Website'}</span>
                  </div>

                  {/* Assignee dropdown */}
                  <div className="col-span-1 min-w-0">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        disabled={pending || (!access.isSuperAdmin && access.role !== 'SALES_MANAGER' && access.role !== 'CRM_ADMIN')}
                        className="flex min-h-8 w-full min-w-0 items-center justify-between gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-default disabled:opacity-80"
                      >
                        <span className="truncate">
                          {lead.owner_user_id === access.userId ? 'You' : lead.owner_user_id ? members?.find(m => m.user_id === lead.owner_user_id)?.name || 'Unassigned' : 'Unassigned'}
                        </span>
                        {canAssignLeads && <ChevronDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />}
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-[180px] p-1 shadow-md border-slate-200 rounded-md">
                        {members?.filter(m => m.status === 'ACTIVE' && m.user_id).map(m => (
                          <DropdownMenuItem key={m.user_id} onClick={() => handleAssignChange(lead.id, m.user_id)} className="text-sm font-medium cursor-pointer py-2 rounded-sm">
                            {m.name || m.email}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Status dropdown */}
                  <div className="col-span-1">
                    {lead.status === 'DELETED' ? (
                      <span className="rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">Deleted</span>
                    ) : (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          disabled={pending}
                          className={`badge badge-soft min-h-7 cursor-pointer gap-1 border-0 px-2 text-[10px] font-semibold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${statusColors[lead.status] ?? 'badge-neutral'}`}
                        >
                          {statusLabel(lead.status)}
                          <ChevronDown className="h-3 w-3 opacity-70" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="p-1 shadow-md border-slate-200 min-w-[120px] rounded-md">
                          {STATUSES.map(s => (
                            <DropdownMenuItem key={s} onClick={() => handleStatusChange(lead.id, s)} className="text-sm font-medium cursor-pointer py-2 rounded-sm">
                              {statusLabel(s)}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="col-span-1 flex items-center justify-end">
                    {lead.status !== 'DELETED' && <button
                      onClick={(event) => { event.stopPropagation(); handleDelete(lead.id) }}
                      disabled={pending}
                      aria-label={`Archive ${lead.company_name}`}
                      className="grid h-7 w-7 place-items-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/50 disabled:opacity-50"
                      title="Archive lead"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>}
                  </div>
                </div>
              )
            })}
          </div>
          </div>
        )}
        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <p className="text-xs text-slate-500">{filtered.length === 0 ? '0 results' : `Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filtered.length)} of ${filtered.length} results`}</p>
          {pageCount > 1 && <div className="join">
            <button type="button" className="btn btn-sm join-item h-8 min-h-8" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage <= 1}>Previous</button>
            <span className="btn btn-sm join-item pointer-events-none h-8 min-h-8">{currentPage} / {pageCount}</span>
            <button type="button" className="btn btn-sm join-item h-8 min-h-8" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={currentPage >= pageCount}>Next</button>
          </div>}
        </div>
      </div>

      {/* ─── REMARK & FOLLOW-UP MODAL ────────────────────────────────────────────── */}
      <Dialog open={!!activeRemarkLead} onOpenChange={(open) => { if (!open) setActiveRemarkLead(null) }}>
        {activeRemarkLead && (
          <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl border-slate-200 bg-white p-0 shadow-2xl sm:rounded-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 pr-14 sm:px-6 sm:pr-16">
              <div className="flex min-w-0 items-start gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-base font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-100">
                  {(activeRemarkLead.company_name || '?').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-700">Lead record</p>
                  <DialogTitle id="lead-details-title" className="break-words text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">{activeRemarkLead.company_name}</DialogTitle>
                  <DialogDescription className="sr-only">Lead details, activity notes, and reminder scheduling.</DialogDescription>
                  <p className="mt-0.5 text-sm text-slate-600">{activeRemarkLead.contact_name}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {activeRemarkLead.email && <span className="break-all">{activeRemarkLead.email}</span>}
                    {displayLeadPhone(activeRemarkLead.phone) && <span>{displayLeadPhone(activeRemarkLead.phone)}</span>}
                    {activeRemarkLead.city_location && <span>{activeRemarkLead.city_location}</span>}
                    {activeRemarkLead.investment_budget && <span>Budget · {activeRemarkLead.investment_budget}</span>}
                    {activeRemarkLead.owns_property && <span>Property · {activeRemarkLead.owns_property}</span>}
                    {activeRemarkLead.source && <span>Source · {activeRemarkLead.source}</span>}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid min-h-0 overflow-y-auto lg:grid-cols-2">
              <section className="space-y-5 border-b border-slate-200 p-5 sm:p-6 lg:border-b-0 lg:border-r">
                {/* Quick 1-Click Action Chips */}
                <div>
                  <div className="mb-2.5 flex items-baseline justify-between gap-3">
                    <h4 className="text-sm font-semibold text-slate-900">Quick notes</h4>
                    <span className="text-[11px] text-slate-500">Saves immediately</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_REMARKS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={remarkLoading}
                        onClick={() => handleSaveRemark(preset.text)}
                        className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-wait disabled:opacity-50 ${preset.color}`}
                      >
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Remark Box */}
                <div className="space-y-2">
                  <label htmlFor="lead-remark" className="block text-sm font-semibold text-slate-900">Add a note</label>
                  <textarea
                    id="lead-remark"
                    value={customRemark}
                    onChange={e => setCustomRemark(e.target.value)}
                    placeholder="Add a call summary, client request, or next step…"
                    rows={4}
                    className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Optional Status Update */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Lead status</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Update while recording your note</p>
                  </div>
                  <select
                    aria-label="Update lead status"
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value)}
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold capitalize text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
                  </select>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setActiveRemarkLead(null)} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400/50">Close</button>
                  <button
                    type="button"
                    disabled={remarkLoading || (!customRemark.trim() && newStatus === activeRemarkLead.status)}
                    onClick={() => handleSaveRemark()}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {remarkLoading ? 'Saving…' : customRemark.trim() && newStatus !== activeRemarkLead.status ? 'Save note & status' : newStatus !== activeRemarkLead.status ? 'Update status' : 'Save note'}
                  </button>
                </div>
              </section>

              <aside className="space-y-5 bg-slate-50/60 p-5 sm:p-6">

                <form key={activeRemarkLead.id} onSubmit={handleCreateReminder} className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                  {reminderError && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium leading-5 text-rose-800">{reminderError}</p>}
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-indigo-700 ring-1 ring-indigo-100">
                      <BellPlus className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-slate-900">Next follow-up</h4>
                      <p className="mt-0.5 text-xs leading-5 text-slate-600">Add a reminder to the assigned teammate’s dashboard.</p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="reminder-subject" className="text-xs font-medium text-slate-700">Reminder</label>
                      <input id="reminder-subject" name="subject" required maxLength={120} defaultValue={`Call ${activeRemarkLead.contact_name || activeRemarkLead.company_name}`} placeholder="Call the client" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="reminder-date" className="text-xs font-medium text-slate-700">Date and time</label>
                      <input id="reminder-date" name="due_at" type="datetime-local" required className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="reminder-details" className="text-xs font-medium text-slate-700">Call notes <span className="font-normal text-slate-500">(optional)</span></label>
                      <input id="reminder-details" name="details" maxLength={2000} placeholder="Ask about the demo" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button type="submit" disabled={reminderLoading} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                      <CalendarClock className="h-4 w-4" />
                      {reminderLoading ? 'Scheduling…' : 'Set reminder'}
                    </button>
                  </div>
                </form>

                {/* Remark History Timeline */}
                {(() => {
                  const { all } = getLeadRemarks(activeRemarkLead)
                  if (all.length === 0) return (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center">
                      <MessageSquare className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                      <p className="text-sm font-medium text-slate-700">No notes yet</p>
                      <p className="mt-1 text-xs text-slate-500">Your saved notes will appear here.</p>
                    </div>
                  )

                  return (
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">Recent notes</h4>
                          <p className="mt-0.5 text-xs text-slate-500">{all.length} saved note{all.length === 1 ? '' : 's'}</p>
                        </div>
                        <History className="h-4 w-4 text-slate-400" />
                      </div>

                      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {all.map((item, idx) => (
                          <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5">
                            <p className="whitespace-pre-wrap text-sm leading-5 text-slate-800">{item.body}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span>{item.created_at ? new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Initial note'}</span>
                              {item.created_by_email && (
                                <span className="max-w-[180px] truncate">{item.created_by_email}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </aside>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* ─── BULK EXCEL UPLOAD MODAL ────────────────────────────────────────────── */}
      {canAssignLeads && (
        <Dialog open={bulkOpen} onOpenChange={(open) => { setBulkOpen(open); if (!open) resetBulkState() }}>
          <DialogContent className="flex max-h-[92vh] max-w-4xl flex-col gap-0 overflow-hidden rounded-2xl border-slate-200 bg-white p-0 shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 pr-14 sm:px-6 sm:pr-16">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-100">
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
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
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
                    className="btn btn-outline btn-sm shrink-0 gap-2 border-indigo-200 bg-white text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50"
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

                  <div className="max-h-60 overflow-auto rounded-xl border border-slate-200">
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
                            <td className="text-slate-600">{row.email || '—'}</td>
                            <td className="text-slate-600">{row.phone || '—'}</td>
                            <td className="text-slate-600">{row.city_location || '—'}</td>
                            <td className="text-slate-600">{row.source || 'Website'}</td>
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

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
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
                className="btn btn-primary btn-sm min-h-10 gap-2"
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
