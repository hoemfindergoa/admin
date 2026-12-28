'use client'

import { FormEvent, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Award, BookOpenCheck, ClipboardList, History, Loader2, Plus, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { createTeacherClassUpdate } from '@/app/teacher/[orgId]/actions'
import { ClassUpdateRow, type ClassUpdate } from '@/components/class-update-row'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { directory } from '@/components/school-directory'
import { schoolForm } from '@/components/school-form'
import { OperationsEmpty, OperationsHeader, PanelHeading, operationsPanel } from '@/components/school-operations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const control = cn(schoolForm.control, 'w-full border px-2.5')
type UpdateData = {
  classes: { id: string; name: string }[]
  sections: { id: string; class_id: string; name: string }[]
  classUpdates: ClassUpdate[]
}
type UpdateKind = 'HOMEWORK' | 'MOTIVATION'

export function TeacherUpdatesWorkspace({ orgId, data }: { orgId: string; data: UpdateData }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [kind, setKind] = useState<UpdateKind>('HOMEWORK')
  const [selectedClassId, setSelectedClassId] = useState(data.classes[0]?.id ?? '')
  const [filterClassId, setFilterClassId] = useState('all')
  const [composerOpen, setComposerOpen] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    formData.set('kind', kind)
    startTransition(async () => {
      try {
        await createTeacherClassUpdate(orgId, formData)
        toast.success(kind === 'HOMEWORK' ? 'Homework shared with parents.' : 'Motivation note shared with parents.')
        form.reset()
        setKind('HOMEWORK')
        setSelectedClassId(data.classes[0]?.id ?? '')
        setComposerOpen(false)
        router.refresh()
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not publish this update.')
      }
    })
  }

  const className = (id: string) => data.classes.find((item) => item.id === id)?.name ?? 'Class'
  const sectionName = (id: string | null) => data.sections.find((item) => item.id === id)?.name ?? 'All sections'
  const filteredUpdates = filterClassId === 'all'
    ? data.classUpdates ?? []
    : (data.classUpdates ?? []).filter((item) => item.class_id === filterClassId)

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene="discovery" title="Homework & notes">
        <p>Share classwork and encouragement with families in your assigned sections.</p>
        <div className="mt-3">
          <Button type="button" variant={composerOpen ? 'outline' : 'default'} aria-expanded={composerOpen}
            className={composerOpen ? directory.secondary : directory.primary} onClick={() => setComposerOpen((open) => !open)}>
            {composerOpen ? <X aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
            {composerOpen ? 'Close' : 'Share an update'}
          </Button>
        </div>
      </OperationsHeader>

      <div className={cn('grid items-start gap-4', composerOpen && '@min-[940px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]')}>
        {composerOpen && (
          <section className={cn(operationsPanel, '@container')}>
            <PanelHeading icon={ClipboardList} tone="blue" title="New class update" />
            {!data.classes.length ? (
              <OperationsEmpty icon={BookOpenCheck} title="No assigned classes">
                Ask your school admin to assign you to a class or subject first.
              </OperationsEmpty>
            ) : (
              <form onSubmit={submit} className="space-y-3 p-4 @min-[520px]:px-5">
                <div role="group" aria-label="Update type" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  {([
                    { id: 'HOMEWORK', label: 'Homework', icon: BookOpenCheck },
                    { id: 'MOTIVATION', label: 'Motivation', icon: Award },
                  ] as const).map(({ id, label, icon: Icon }) => (
                    <button key={id} type="button" onClick={() => setKind(id)} aria-pressed={kind === id}
                      className={cn('flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-blue-500 @min-[440px]:text-[13px]',
                        kind !== id ? 'text-slate-600 hover:text-slate-950' : cn('bg-white shadow-xs', id === 'HOMEWORK' ? 'text-[#1556ad]' : 'text-emerald-700'))}>
                      <Icon aria-hidden="true" className="hidden size-4 @min-[360px]:block" />{label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 @min-[440px]:grid-cols-2">
                  <label className={schoolForm.field}>
                    <span className={schoolForm.label}>Class</span>
                    <select name="class_id" required value={selectedClassId} className={control} onChange={(event) => setSelectedClassId(event.target.value)}>
                      {data.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <label className={schoolForm.field}>
                    <span className={schoolForm.label}>Section</span>
                    <select key={selectedClassId} name="section_id" required className={control}>
                      <option value="">Select section</option>
                      {data.sections.filter((item) => item.class_id === selectedClassId).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>
                <label className={schoolForm.field}>
                  <span className={schoolForm.label}>{kind === 'HOMEWORK' ? 'Homework title' : 'Title'}</span>
                  <Input name="title" required maxLength={120} className={schoolForm.control} placeholder={kind === 'HOMEWORK' ? 'e.g. Read pages 12–14' : 'e.g. A thought for today'} />
                </label>
                <label className={schoolForm.field}>
                  <span className={schoolForm.label}>Details</span>
                  <textarea name="body" required maxLength={5000} rows={4} className={cn(control, 'h-auto min-h-28 resize-y py-2 leading-6')}
                    placeholder={kind === 'HOMEWORK' ? 'Add instructions, materials to bring, or how to complete the task.' : 'Write an encouraging thought for students and families.'} />
                </label>
                <div className="flex flex-col gap-4 @min-[420px]:flex-row @min-[420px]:items-end @min-[420px]:justify-end">
                  {kind === 'HOMEWORK' && (
                    <label className={cn(schoolForm.field, 'flex-1')}>
                      <span className={schoolForm.label}>Due date <span className="font-normal text-slate-500">(optional)</span></span>
                      <Input name="due_date" type="date" className={schoolForm.control} />
                    </label>
                  )}
                  <Button type="submit" disabled={pending || !data.classes.length} className={schoolForm.primary}>
                    {pending ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
                    {pending ? 'Sharing…' : 'Share with parents'}
                  </Button>
                </div>
              </form>
            )}
          </section>
        )}

        <section className={cn(operationsPanel, '@container')}>
          <PanelHeading icon={History} tone="violet" title="Recently shared"
            trailing={data.classes.length > 1 && (
              <select aria-label="Filter by class" className={cn(directory.filter, 'h-9 w-full flex-none @min-[420px]:w-auto @min-[420px]:max-w-48')}
                value={filterClassId} onChange={(event) => setFilterClassId(event.target.value)}>
                <option value="all">All assigned classes</option>
                {data.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            )} />
          {filteredUpdates.length ? filteredUpdates.slice(0, 12).map((item) => (
            <ClassUpdateRow key={item.id} item={item} audience={`${className(item.class_id)} · ${sectionName(item.section_id)}`} />
          )) : (
            <OperationsEmpty icon={BookOpenCheck} title="No updates for this class yet">
              Share homework or a class note when you’re ready.
            </OperationsEmpty>
          )}
        </section>
      </div>
    </SchoolDashboardSurface>
  )
}
