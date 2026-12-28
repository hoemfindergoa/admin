'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, ChevronRight, Loader2, MessageSquare, Send, Users } from 'lucide-react'
import { toast } from 'sonner'
import { getStudentMessages, sendMessage } from '@/app/dashboard/[orgId]/communication/actions'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { DirectorySearch, PersonAvatar } from '@/components/school-directory'
import { schoolForm } from '@/components/school-form'
import { OperationsEmpty, OperationsHeader, operationsPanel } from '@/components/school-operations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { schoolClassName } from '@/lib/school-classes'

type Relation = { name: string } | { name: string }[] | null
type Student = {
  id: string; student_name: string; admission_number: string | null
  school_classes: Relation; school_sections: Relation
}
type ParentLink = { student_id: string; parent_id: string; school_parents: Relation }
type Message = { id: string; sender_role: string; body: string; created_at: string }
type Props = {
  orgId: string
  students: Student[]
  parents: ParentLink[]
  teachers: { id: string; user_id: string | null }[]
  currentUserId: string
}

function relationName(relation: Relation) {
  return Array.isArray(relation) ? relation[0]?.name : relation?.name
}

export function CommunicationWorkspace({ orgId, students, parents, teachers, currentUserId }: Props) {
  const [search, setSearch] = useState('')
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const lastSelection = useRef<HTMLButtonElement | null>(null)
  const term = search.toLowerCase()
  const filteredStudents = students.filter(s =>
    s.student_name.toLowerCase().includes(term) || (s.admission_number || '').toLowerCase().includes(term))
  const student = students.find(s => s.id === selectedStudentId)
  const studentParents = parents.filter(p => p.student_id === selectedStudentId)
  const teacherId = teachers.find(t => t.user_id === currentUserId)?.id ?? null

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene="letters" title="Communication">Messages with parents and guardians</OperationsHeader>
      <div className={cn(operationsPanel, 'grid h-[max(24rem,calc(100dvh-14rem))] grid-rows-[minmax(0,1fr)] @min-[750px]:grid-cols-[minmax(17rem,29%)_1fr]')}>
        <section aria-label="Students" className={cn('min-h-0 min-w-0 flex-col border-slate-200 @min-[750px]:flex @min-[750px]:border-r', student ? 'hidden' : 'flex')}>
          <div className="space-y-3 border-b border-slate-100 p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users aria-hidden="true" className="size-4 text-[#1556ad]" />
              Students
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-[#1556ad] tabular-nums">{filteredStudents.length}</span>
            </h2>
            <DirectorySearch label="Search by student name or admission number" placeholder="Search students or IDs" value={search} onChange={setSearch} />
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-2">
            {!filteredStudents.length && <p className="px-3 py-8 text-center text-[13px] text-slate-500">No students found.</p>}
            {filteredStudents.map(item => {
              const active = item.id === selectedStudentId
              const className = schoolClassName(relationName(item.school_classes))
              const details = className ? [className, relationName(item.school_sections)].filter(Boolean).join(' ') : ''
              return (
                <button key={item.id} type="button" aria-pressed={active}
                  onClick={event => { lastSelection.current = event.currentTarget; setSelectedStudentId(item.id) }}
                  className={cn('flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-3 text-left outline-offset-[-2px] transition-colors focus-visible:outline-blue-500',
                    active ? 'border-blue-100 bg-blue-50' : 'border-transparent hover:bg-slate-50')}>
                  <PersonAvatar name={item.student_name} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-[13px] font-semibold', active ? 'text-[#1556ad]' : 'text-slate-900')}>{item.student_name}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500 tabular-nums">{[details, item.admission_number].filter(Boolean).join(' · ')}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className={cn('size-4 shrink-0', active ? 'text-[#1556ad]' : 'text-slate-400')} />
                </button>
              )
            })}
          </div>
        </section>
        {student ? (
          <Conversation key={student.id} orgId={orgId} student={student} parents={studentParents} teacherId={teacherId}
            body={drafts[student.id] ?? ''} setBody={body => setDrafts(prev => ({ ...prev, [student.id]: body }))}
            onBack={() => { setSelectedStudentId(null); requestAnimationFrame(() => lastSelection.current?.focus()) }} />
        ) : (
          <div className="hidden bg-slate-50/50 @min-[750px]:flex">
            <OperationsEmpty icon={MessageSquare} title="Select a conversation">
              Choose a student to read messages or contact a linked parent.
            </OperationsEmpty>
          </div>
        )}
      </div>
    </SchoolDashboardSurface>
  )
}

function Conversation({ orgId, student, parents, teacherId, body, setBody, onBack }: {
  orgId: string; student: Student; parents: ParentLink[]; teacherId: string | null; onBack: () => void
  body: string; setBody: (value: string) => void
}) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [sending, setSending] = useState(false)
  const history = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  // The existing send action addresses the first linked parent.
  const recipient = parents[0]
  const names = parents.map(p => relationName(p.school_parents) || 'Parent')

  useEffect(() => {
    back.current?.focus({ preventScroll: true })
    let active = true
    getStudentMessages(orgId, student.id)
      .then(rows => { if (active) setMessages(rows) })
      .catch(() => {
        if (active) {
          setFailed(true)
          toast.error('Failed to load messages')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [orgId, student.id])

  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages, loading])

  async function handleSend() {
    if (!body.trim() || !recipient || sending) return
    setSending(true)
    try {
      await sendMessage(orgId, student.id, recipient.parent_id, teacherId, body)
      setBody('')
      setMessages(await getStudentMessages(orgId, student.id))
      setFailed(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-label={`Messages for ${student.student_name}`} className="flex min-h-0 min-w-0 flex-col">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-slate-100 px-3 py-3.5 @min-[750px]:px-5">
        <Button ref={back} type="button" aria-label="Back to students" variant="ghost" size="icon" onClick={onBack}
          className="size-8 shrink-0 cursor-pointer rounded-lg text-slate-600 hover:bg-slate-100 @min-[750px]:hidden">
          <ArrowLeft className="size-4" />
        </Button>
        <PersonAvatar name={student.student_name} />
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-slate-900">{student.student_name}</h2>
          {recipient ? (
            <p className="text-xs leading-5 wrap-anywhere text-slate-500">
              Sending to <span className="font-medium text-[#1556ad]">{names[0]}</span>
              {names.length > 1 && <span> · Also linked to {names.slice(1).join(', ')}</span>}
            </p>
          ) : <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-800"><AlertCircle className="size-3.5" />No parent linked</p>}
        </div>
      </header>
      <div role="log" aria-label="Message history" aria-busy={loading} ref={history}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain bg-slate-50/70 p-3 @min-[750px]:p-5">
        {loading ? <div role="status" className="m-auto flex items-center gap-2 text-[13px] text-slate-500">
          <Loader2 className="size-4 motion-safe:animate-spin" />Loading messages…
        </div> : !messages.length ? (
          <OperationsEmpty icon={MessageSquare} title={failed ? 'Could not load messages' : 'No messages yet'}>
            {failed ? 'Reopen the conversation to try again.' : recipient ? 'Send a message below to start the conversation.' : 'A parent must be linked to this student before you can send messages.'}
          </OperationsEmpty>
        ) : messages.map(msg => {
          const staff = msg.sender_role === 'TEACHER'
          const created = new Date(msg.created_at)
          return (
            <div key={msg.id} className={cn('max-w-[88%] @min-[750px]:max-w-[75%]', staff ? 'self-end' : 'self-start')}>
              <div className={cn('rounded-2xl px-3.5 py-2.5 text-[13px] leading-5 whitespace-pre-wrap wrap-anywhere shadow-xs',
                staff ? 'rounded-br-md bg-[#1556ad] text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-900')}>
                {msg.body}
              </div>
              <p className={cn('mt-1 px-1 text-[11px] font-medium text-slate-500 tabular-nums', staff && 'text-right')}>
                {staff ? 'School' : 'Parent'} · <time dateTime={msg.created_at}>
                  {created.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
              </p>
            </div>
          )
        })}
      </div>
      <form onSubmit={e => { e.preventDefault(); handleSend() }} className="flex shrink-0 items-center gap-2 border-t border-slate-100 p-3 @min-[750px]:p-4">
        <Input aria-label="Message" disabled={sending || !recipient} placeholder={recipient ? 'Type a message…' : 'No parent linked'}
          value={body} onChange={e => setBody(e.target.value)} className={cn(schoolForm.control, 'flex-1')} />
        <Button type="submit" aria-label="Send message" disabled={!body.trim() || sending || !recipient}
          className={cn(schoolForm.primary, 'shrink-0 px-3')}>
          {sending ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Send className="size-4" />}
          <span className="hidden @min-[750px]:inline">Send</span>
        </Button>
      </form>
    </section>
  )
}
