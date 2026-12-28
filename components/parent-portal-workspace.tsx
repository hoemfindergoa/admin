'use client'

import { FormEvent, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BookOpenCheck, CalendarDays, Loader2, MessageCircle, Quote, School, Send, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { sendParentMessageToTeacher } from '@/app/parent/actions'
import { ClassUpdateRow, type ClassUpdate } from '@/components/class-update-row'
import { SchoolPageHeader } from '@/components/school-dashboard-surface'
import { PersonAvatar } from '@/components/school-directory'
import { schoolForm } from '@/components/school-form'
import { OperationsEmpty, PanelHeading, operationsPanel } from '@/components/school-operations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type SchoolGroup = { id: string; name: string }
type Message = { id: string; student_id: string; sender_role: string; created_at: string; body: string }
type Student = { id: string; student_name: string; admission_number: string | null; class_id: string; section_id: string }
type ParentTab = 'homework' | 'messages' | 'notes'

export function ParentPortalWorkspace({
  orgId, orgName, logoUrl, parentName, students, classes, sections, updates, messages,
}: {
  orgId: string; orgName: string; logoUrl?: string | null; parentName: string
  students: Student[]; classes: SchoolGroup[]; sections: SchoolGroup[]; updates: ClassUpdate[]; messages: Message[]
}) {
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? '')
  const [draft, setDraft] = useState('')
  const [tab, setTab] = useState<ParentTab>('homework')
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const student = students.find((item) => item.id === selectedStudentId)
  const studentUpdates = useMemo(
    () => updates.filter((item) => item.class_id === student?.class_id && (!item.section_id || item.section_id === student?.section_id)),
    [updates, student?.class_id, student?.section_id],
  )
  const homeworks = studentUpdates.filter((item) => item.kind === 'HOMEWORK')
  const motivation = studentUpdates.filter((item) => item.kind === 'MOTIVATION')
  const studentMessages = messages.filter((item) => item.student_id === selectedStudentId)
  const className = classes.find((item) => item.id === student?.class_id)?.name ?? 'Class not assigned'
  const sectionName = sections.find((item) => item.id === student?.section_id)?.name

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!student || !body) return
    startTransition(async () => {
      try {
        await sendParentMessageToTeacher(orgId, student.id, body)
        setDraft('')
        toast.success('Message sent to the teacher.')
        router.refresh()
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not send your message.')
      }
    })
  }

  const tabs: { id: ParentTab; label: string; count: number; icon: typeof BookOpenCheck }[] = [
    { id: 'homework', label: 'Homework', count: homeworks.length, icon: BookOpenCheck },
    { id: 'messages', label: 'Messages', count: studentMessages.length, icon: MessageCircle },
    { id: 'notes', label: 'Class notes', count: motivation.length, icon: Quote },
  ]

  const dueSoon = homeworks.some((item) => item.due_date && new Date(`${item.due_date}T23:59:59`) >= new Date())

  return (
    <>
      <div className={operationsPanel}>
        <SchoolPageHeader scene="garden" title={parentName ? `Welcome, ${parentName}` : 'Family portal'}>
          <span className="flex items-center gap-2 font-medium">
            {logoUrl ? <img src={logoUrl} alt="" className="size-7 shrink-0 rounded-lg border border-slate-100 bg-[#fff] object-contain p-0.5" />
              : <School aria-hidden="true" className="size-4 shrink-0 text-[#1556ad]" />}
            {orgName}
          </span>
        </SchoolPageHeader>
        {student && (
          <section aria-label="Student details" className="flex flex-wrap items-center gap-3 border-t border-slate-100 p-4 @min-[520px]:px-6">
            <div className="flex min-w-0 flex-1 basis-52 items-center gap-3">
              <PersonAvatar name={student.student_name} />
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{student.student_name}</h2>
                <p className="mt-0.5 text-[13px] text-slate-500 tabular-nums">
                  {[className, sectionName, student.admission_number].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[#1556ad] tabular-nums">
                <BookOpenCheck aria-hidden="true" className="size-3.5" />
                {homeworks.length} homework {homeworks.length === 1 ? 'item' : 'items'}
              </span>
              {dueSoon && <span className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                <CalendarDays aria-hidden="true" className="size-3.5" />Due soon
              </span>}
            </div>
            {students.length > 1 && (
              <label className="flex w-full min-w-0 items-center gap-2 @min-[820px]:ml-2 @min-[820px]:w-auto @min-[820px]:border-l @min-[820px]:border-slate-200 @min-[820px]:pl-5">
                <span className="shrink-0 text-xs font-medium text-slate-600">Viewing child</span>
                <select className={cn(schoolForm.control, 'h-9 w-full cursor-pointer border px-2 text-[13px] @min-[820px]:w-44')}
                  value={selectedStudentId} onChange={(event) => { setSelectedStudentId(event.target.value); setTab('homework'); setDraft('') }}>
                  {students.map((item) => <option key={item.id} value={item.id}>{item.student_name}</option>)}
                </select>
              </label>
            )}
          </section>
        )}
      </div>

      {!students.length ? (
        <div className={operationsPanel}>
          <OperationsEmpty icon={UserRound} title="No student linked yet">
            Please contact the school office to link a student to this parent account.
          </OperationsEmpty>
        </div>
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as ParentTab)} className={operationsPanel}>
          <TabsList aria-label="Family portal sections" className="grid h-auto w-full grid-cols-3 gap-1 rounded-none border-b border-slate-100 bg-slate-50/80 p-1.5 @min-[520px]:flex @min-[520px]:justify-start @min-[520px]:gap-2 @min-[520px]:p-2.5">
            {tabs.map(({ id, label, count, icon: Icon }) => (
              <TabsTrigger key={id} value={id}
                className="min-h-10 min-w-0 cursor-pointer flex-col gap-1 rounded-lg px-1 text-xs text-slate-600 transition-colors hover:text-slate-900 focus-visible:ring-blue-500 aria-selected:text-[#1556ad] data-[state=active]:bg-card data-[state=active]:text-blue-700 data-[state=active]:shadow-xs @min-[355px]:flex-row @min-[520px]:gap-2 @min-[520px]:px-3 @min-[520px]:text-[13px]">
                <Icon aria-hidden="true" className="hidden size-4 @min-[520px]:block" />
                {label}
                <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                  tab === id ? 'bg-blue-50 text-[#1556ad]' : 'bg-slate-100 text-slate-600')}>{count}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="homework" className="mt-0 focus-visible:ring-inset">
            <PanelHeading icon={BookOpenCheck} tone="blue" title="Homework" />
            {homeworks.length ? homeworks.map((item) => <ClassUpdateRow key={item.id} item={item} />) : (
              <OperationsEmpty icon={BookOpenCheck} title="No homework yet">
                New assignments from the teacher will show up here.
              </OperationsEmpty>
            )}
          </TabsContent>

          <TabsContent value="notes" className="mt-0 focus-visible:ring-inset">
            <PanelHeading icon={Quote} tone="green" title="Class notes" />
            {motivation.length ? (
              <div className="grid gap-3 p-4 @min-[660px]:p-5">
                {motivation.map((item) => (
                  <article key={item.id} className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <Quote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                      <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-slate-700">{item.body}</p>
                      <time className="mt-3 block text-xs text-slate-500 tabular-nums" dateTime={item.created_at}>
                        {new Date(item.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </time>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <OperationsEmpty icon={Quote} title="No class notes yet">Teacher messages for the class will appear here.</OperationsEmpty>
            )}
          </TabsContent>

          <TabsContent value="messages" className="mt-0 focus-visible:ring-inset">
            <PanelHeading icon={MessageCircle} tone="violet" title="Message the teacher"
              trailing={<span className="text-[13px] text-slate-500">Conversation for {student?.student_name}</span>} />
            <div role="log" aria-label="Message history" className="flex max-h-[55vh] min-h-56 flex-col gap-4 overflow-y-auto overscroll-contain bg-slate-50/70 p-3 @min-[750px]:p-5">
              {studentMessages.length ? studentMessages.map((item) => {
                const mine = item.sender_role === 'PARENT'
                return (
                  <div key={item.id} className={cn('max-w-[88%] @min-[750px]:max-w-[75%]', mine ? 'self-end' : 'self-start')}>
                    <p className={cn('rounded-2xl px-3.5 py-2.5 text-[13px] leading-5 whitespace-pre-wrap shadow-xs',
                      mine ? 'rounded-br-md bg-[#1556ad] text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-900')}>
                      {item.body}
                    </p>
                    <p className={cn('mt-1 px-1 text-[11px] font-medium text-slate-500 tabular-nums', mine && 'text-right')}>
                      {mine ? 'You' : 'Teacher'} · <time dateTime={item.created_at}>
                        {new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                      </time>
                    </p>
                  </div>
                )
              }) : (
                <OperationsEmpty icon={MessageCircle} title="No messages yet">Send the teacher a note below.</OperationsEmpty>
              )}
            </div>
            <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-slate-100 p-3 @min-[750px]:p-4">
              <label className="sr-only" htmlFor="parent-teacher-message">Message teacher</label>
              <Input id="parent-teacher-message" className={cn(schoolForm.control, 'flex-1')} maxLength={2000}
                value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" />
              <Button className={cn(schoolForm.primary, 'shrink-0 px-3')} type="submit" aria-label="Send message" disabled={pending || !draft.trim()}>
                {pending ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
                <span className="hidden @min-[750px]:inline">Send</span>
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      )}
    </>
  )
}
