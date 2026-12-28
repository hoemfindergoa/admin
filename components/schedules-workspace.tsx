'use client'

import { useEffect, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  BookOpen, CalendarCheck, CalendarDays, Clock, Coffee, Flag, Pencil, Plus, Repeat2, Trash2, Users, X,
} from 'lucide-react'
import { createEvent, updateEvent, deleteEvent, addTimetableSlot, deleteTimetableSlot } from '@/app/dashboard/[orgId]/schedules/actions'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { directory } from '@/components/school-directory'
import { OperationsEmpty, OperationsHeader, operationsPanel } from '@/components/school-operations'
import { schoolForm, SchoolFormSection, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const tabStyle = 'h-8 cursor-pointer gap-1.5 rounded-lg px-2 text-xs text-slate-600 hover:text-slate-950 focus-visible:ring-blue-500 aria-selected:text-[#1556ad] data-[state=active]:bg-card data-[state=active]:shadow-xs @min-[480px]:px-3 @min-[480px]:text-[13px]'
const selectStyle = cn(schoolForm.control, 'w-full cursor-pointer border px-2.5')
const eventStyles: Record<string, string> = {
  HOLIDAY: 'bg-rose-50 text-rose-700',
  EXAM: 'bg-violet-50 text-violet-800',
  MEETING: 'bg-emerald-50 text-emerald-800',
  EVENT: 'bg-blue-50 text-[#1556ad]',
}

const slotTypes = [
  { value: 'SUBJECT', label: 'Subject', icon: BookOpen, style: 'bg-blue-50 text-[#1556ad] border-blue-200' },
  { value: 'BREAK', label: 'Break', icon: Coffee, style: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'EVENT', label: 'Event', icon: Flag, style: 'bg-rose-50 text-rose-700 border-rose-200' },
] as const

type Class = { id: string; name: string }
type Section = { id: string; class_id: string; name: string }
type Subject = { id: string; class_id: string; name: string; color_code: string | null }

type Event = {
  id: string
  title: string
  scope: string
  start_date: string
  end_date: string
  is_full_day: boolean
  is_recurring: boolean
  event_type: string
  class_id?: string | null
  section_id?: string | null
}

type TimetableSlot = {
  id: string
  class_id: string
  section_id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
  subject_id: string | null
  label: string | null
}

const DAYS = [
  { id: 1, name: 'Monday' },
  { id: 2, name: 'Tuesday' },
  { id: 3, name: 'Wednesday' },
  { id: 4, name: 'Thursday' },
  { id: 5, name: 'Friday' },
  { id: 6, name: 'Saturday' },
]

export function SchedulesWorkspace({
  orgId, events = [], slots = [], classes = [], sections = [], subjects = [], schemaReady = true
}: {
  orgId: string; events?: Event[]; slots?: TimetableSlot[]; classes?: Class[]; sections?: Section[]; subjects?: Subject[]; schemaReady?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  // Tabs: 'calendar' | 'timetable'
  const [activeTab, setActiveTab] = useState('calendar')

  // Create/Edit Event State
  const [showEventSheet, setShowEventSheet] = useState(false)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [eventScope, setEventScope] = useState('ALL')

  // Timetable State
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '')
  const [selectedSectionId, setSelectedSectionId] = useState<string>(sections.find(s => s.class_id === (classes[0]?.id || ''))?.id || '')

  // Slot Dialog State
  const [activeDaySlot, setActiveDaySlot] = useState<number | null>(null)
  const [slotType, setSlotType] = useState('SUBJECT')

  function handleCreateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)

    startTransition(async () => {
      try {
        if (editingEvent) {
          await updateEvent(orgId, editingEvent.id, formData)
          toast.success('Event updated successfully.')
        } else {
          await createEvent(orgId, formData)
          toast.success('Event scheduled successfully.')
        }
        form.reset()
        setShowEventSheet(false)
        setEditingEvent(null)
        router.refresh()
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not save event.')
      }
    })
  }

  function handleDeleteEvent(eventId: string) {
    if (!confirm('Are you sure you want to delete this event?')) return
    startTransition(async () => {
      try {
        await deleteEvent(orgId, eventId)
        toast.success('Event deleted.')
        router.refresh()
      } catch (cause) {
        toast.error('Could not delete event.')
      }
    })
  }

  function handleAddSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (activeDaySlot === null) return
    const form = event.currentTarget
    const formData = new FormData(form)

    startTransition(async () => {
      try {
        await addTimetableSlot(orgId, {
          class_id: selectedClassId,
          section_id: selectedSectionId,
          day_of_week: activeDaySlot,
          start_time: formData.get('start_time'),
          end_time: formData.get('end_time'),
          slot_type: formData.get('slot_type'),
          subject_id: formData.get('subject_id'),
          label: formData.get('label')
        })
        form.reset()
        setActiveDaySlot(null)
        toast.success('Slot added to timetable.')
        router.refresh()
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not add slot.')
      }
    })
  }

  function handleDeleteSlot(slotId: string) {
    startTransition(async () => {
      try {
        await deleteTimetableSlot(orgId, slotId)
        toast.success('Slot removed.')
        router.refresh()
      } catch (cause) {
        toast.error('Could not remove slot.')
      }
    })
  }

  // Filter sections and subjects based on selected class
  const filteredSections = sections.filter(s => s.class_id === selectedClassId)
  const filteredSubjects = subjects.filter(s => s.class_id === selectedClassId)

  // Filter slots for current view
  const currentSlots = slots.filter(s => s.class_id === selectedClassId && s.section_id === selectedSectionId)

  function openEvent(event: Event | null) {
    setEditingEvent(event)
    setEventScope(event?.scope ?? 'ALL')
    setShowEventSheet(true)
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene="calendar" title="Schedules">School events, holidays and class timetables</OperationsHeader>

      {!schemaReady && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] font-medium text-amber-800">
          Please run schema_schedules_update.sql in your Supabase SQL editor to enable the Schedules tables.
        </p>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className={operationsPanel}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3 @min-[660px]:px-5">
          <TabsList aria-label="Schedules" className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 @min-[480px]:flex @min-[480px]:w-auto">
            <TabsTrigger value="calendar" className={tabStyle}>
              <CalendarDays aria-hidden="true" className="size-4" /> Calendar
            </TabsTrigger>
            <TabsTrigger value="timetable" className={tabStyle}>
              <Clock aria-hidden="true" className="size-4" /> Timetable
            </TabsTrigger>
          </TabsList>
          {activeTab === 'calendar' ? (
            <div className="flex flex-1 items-center justify-between gap-3 @min-[480px]:justify-end">
              <span className="text-xs text-slate-500 tabular-nums">{events.length} {events.length === 1 ? 'event' : 'events'}</span>
              <Button onClick={() => openEvent(null)} className={directory.primary}>
                <Plus aria-hidden="true" className="size-4" /> Create event
              </Button>
            </div>
          ) : (
            <div className="grid w-full grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2 @min-[660px]:w-80">
              <select
                aria-label="Class"
                className={cn(selectStyle, 'h-9 text-[13px]')}
                value={selectedClassId}
                onChange={e => {
                  setSelectedClassId(e.target.value)
                  setSelectedSectionId(sections.find(s => s.class_id === e.target.value)?.id || '')
                }}
              >
                <option value="" disabled>Select class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select aria-label="Section" className={cn(selectStyle, 'h-9 text-[13px]')} value={selectedSectionId}
                onChange={e => setSelectedSectionId(e.target.value)} disabled={!selectedClassId}>
                {!filteredSections.length && <option value="" disabled>No sections</option>}
                {filteredSections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
        </div>

        <TabsContent value="calendar" className="mt-0 focus-visible:ring-inset">
          {events.length ? (
            <EventAgenda events={events} classes={classes} sections={sections} edit={openEvent} remove={handleDeleteEvent} />
          ) : (
            <OperationsEmpty icon={CalendarCheck} title="No events scheduled">
              Use Create event to add a school event, holiday, exam or meeting.
            </OperationsEmpty>
          )}
        </TabsContent>

        <TabsContent value="timetable" className="mt-0 focus-visible:ring-inset">
          {!selectedClassId || !selectedSectionId ? (
            <OperationsEmpty icon={Clock} title="No timetable selected">
              Select a class and section to view or edit the timetable.
            </OperationsEmpty>
          ) : (
            <div className="grid grid-cols-1 gap-px bg-slate-100 @min-[430px]:grid-cols-2 @min-[640px]:grid-cols-3 @min-[1120px]:grid-cols-6">
              {DAYS.map(day => (
                <DaySchedule key={day.id} day={day} slots={currentSlots} subjects={filteredSubjects}
                  add={() => setActiveDaySlot(day.id)} remove={handleDeleteSlot} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Sheet open={showEventSheet} onOpenChange={setShowEventSheet}>
        <SchoolSheetContent scene="calendar" title={editingEvent ? 'Edit event' : 'Create event'} description="School calendar">
          <form onSubmit={handleCreateEvent} className="flex min-h-0 flex-1 flex-col" aria-busy={pending}>
            <div className={schoolForm.scrollBody}>
              <SchoolFormSection title="Event details" icon={CalendarDays} tone="blue">
                <div className={schoolForm.field}>
                  <Label htmlFor="event-title" className={schoolForm.label}>Event title <span className="text-rose-600">*</span></Label>
                  <Input id="event-title" name="title" required placeholder="e.g. Annual Sports Day" className={schoolForm.control} defaultValue={editingEvent?.title} />
                </div>
                <div className={schoolForm.grid}>
                  <div className={schoolForm.field}>
                    <Label htmlFor="event-type" className={schoolForm.label}>Event type</Label>
                    <select id="event-type" name="event_type" defaultValue={editingEvent?.event_type || 'EVENT'} className={selectStyle}>
                      <option value="EVENT">General event</option>
                      <option value="HOLIDAY">Holiday</option>
                      <option value="EXAM">Exam / test</option>
                      <option value="MEETING">Meeting</option>
                    </select>
                  </div>
                  <div className={schoolForm.field}>
                    <Label htmlFor="event-scope" className={schoolForm.label}>Audience</Label>
                    <select id="event-scope" name="scope" value={eventScope} onChange={e => setEventScope(e.target.value)} className={selectStyle}>
                      <option value="ALL">Whole school</option>
                      <option value="CLASS">Specific class</option>
                      <option value="SECTION">Specific section</option>
                    </select>
                  </div>
                  {(eventScope === 'CLASS' || eventScope === 'SECTION') && (
                    <div className={schoolForm.field}>
                      <Label htmlFor="event-class" className={schoolForm.label}>Class <span className="text-rose-600">*</span></Label>
                      <select id="event-class" name="class_id" required defaultValue={editingEvent?.class_id || ''} className={selectStyle}>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              </SchoolFormSection>

              <SchoolFormSection title="Date and time" icon={Clock} tone="green">
                <div className={schoolForm.grid}>
                  {(['start_date', 'end_date'] as const).map(name => (
                    <div key={name} className={schoolForm.field}>
                      <Label htmlFor={name} className={schoolForm.label}>
                        {name === 'start_date' ? 'Starts' : 'Ends'} <span className="text-rose-600">*</span>
                      </Label>
                      <Input id={name} type="datetime-local" name={name} required
                        defaultValue={editingEvent ? new Date(editingEvent[name]).toISOString().slice(0, 16) : ''}
                        className={schoolForm.control} />
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-medium text-slate-700">
                  <label className="flex min-h-9 cursor-pointer items-center gap-2">
                    <input type="checkbox" name="is_full_day" defaultChecked={editingEvent?.is_full_day} className="size-4 cursor-pointer accent-[#1556ad]" />
                    Full day
                  </label>
                  <label className="flex min-h-9 cursor-pointer items-center gap-2">
                    <input type="checkbox" name="is_recurring" defaultChecked={editingEvent?.is_recurring} className="size-4 cursor-pointer accent-[#1556ad]" />
                    Repeats
                  </label>
                </div>
              </SchoolFormSection>
            </div>
            <SchoolSheetFooter error={null}>
              <SheetClose asChild><Button type="button" variant="outline" className={schoolForm.secondary}>Cancel</Button></SheetClose>
              <Button type="submit" disabled={!schemaReady || pending} className={schoolForm.primary}>
                {pending ? 'Saving…' : editingEvent ? 'Save changes' : 'Schedule event'}
              </Button>
            </SchoolSheetFooter>
          </form>
        </SchoolSheetContent>
      </Sheet>

      <Dialog open={activeDaySlot !== null} onOpenChange={open => !open && setActiveDaySlot(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-2xl border-slate-200 bg-white p-0 text-slate-950 sm:rounded-2xl [&>button]:cursor-pointer">
          <DialogHeader className="border-b border-slate-100 bg-blue-50/60 py-4 pr-10 pl-5 text-left">
            <DialogTitle className="text-lg font-semibold tracking-tight">Add timetable slot</DialogTitle>
            <DialogDescription className="text-[13px] wrap-anywhere text-slate-600">
              {[DAYS.find(day => day.id === activeDaySlot)?.name, classes.find(c => c.id === selectedClassId)?.name,
                filteredSections.find(s => s.id === selectedSectionId)?.name].filter(Boolean).join(' · ')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSlot} className="min-w-0 space-y-4 p-5">
            <fieldset className="min-w-0">
              <legend className={cn(schoolForm.label, 'mb-2')}>Slot type</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {slotTypes.map(({ value, label, icon: Icon, style }) => (
                  <button key={value} type="button" aria-pressed={slotType === value} onClick={() => setSlotType(value)}
                    className={cn('flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-[9px] border text-xs font-medium transition-colors focus-visible:outline-blue-500',
                      slotType === value ? style : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}>
                    <Icon aria-hidden="true" className="hidden size-4 min-[380px]:block" />{label}
                  </button>
                ))}
              </div>
              <input type="hidden" name="slot_type" value={slotType} />
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <div className={schoolForm.field}>
                <Label htmlFor="start_time" className={schoolForm.label}>Start time <span className="text-rose-600">*</span></Label>
                <Input type="time" id="start_time" name="start_time" required className={cn(schoolForm.control, 'px-2 text-[13px]')} />
              </div>
              <div className={schoolForm.field}>
                <Label htmlFor="end_time" className={schoolForm.label}>End time <span className="text-rose-600">*</span></Label>
                <Input type="time" id="end_time" name="end_time" required className={cn(schoolForm.control, 'px-2 text-[13px]')} />
              </div>
            </div>

            {slotType === 'SUBJECT' ? (
              <div className={schoolForm.field}>
                <Label htmlFor="slot-subject" className={schoolForm.label}>Subject <span className="text-rose-600">*</span></Label>
                <select id="slot-subject" name="subject_id" required className={selectStyle}>
                  {filteredSubjects.length === 0 && <option value="" disabled>No subjects in this class</option>}
                  {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            ) : (
              <div className={schoolForm.field}>
                <Label htmlFor="slot-label" className={schoolForm.label}>Label <span className="text-rose-600">*</span></Label>
                <Input id="slot-label" name="label" required placeholder={slotType === 'BREAK' ? 'e.g. Lunch break' : 'e.g. Assembly'} className={schoolForm.control} />
              </div>
            )}

            <Button type="submit" disabled={pending || (slotType === 'SUBJECT' && filteredSubjects.length === 0)} className={cn(schoolForm.primary, 'w-full')}>
              {pending ? 'Saving…' : 'Add slot'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </SchoolDashboardSurface>
  )
}

function DaySchedule({ day, slots, subjects, add, remove }: {
  day: typeof DAYS[number]
  slots: TimetableSlot[]
  subjects: Subject[]
  add: () => void
  remove: (id: string) => void
}) {
  const daySlots = slots.filter(s => s.day_of_week === day.id).sort((a, b) => a.start_time.localeCompare(b.start_time))
  return (
    <section className="min-w-0 bg-white">
      <h3 className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-3 text-[13px] font-semibold text-slate-900">
        {day.name}
        <span className="text-xs font-medium text-slate-500 tabular-nums">{daySlots.length}<span className="sr-only"> slots</span></span>
      </h3>
      <div className="space-y-2 p-2.5">
        {daySlots.map(slot => {
          const { icon: Icon, style, label } = slotTypes.find(type => type.value === slot.slot_type) ?? slotTypes[2]
          const name = slot.slot_type === 'SUBJECT' ? subjects.find(s => s.id === slot.subject_id)?.name || 'Unknown' : slot.label || label
          const time = `${slot.start_time.slice(0, 5)} – ${slot.end_time.slice(0, 5)}`
          return (
            <div key={slot.id} className={cn('rounded-[10px] border p-2.5', style)}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium tabular-nums">{time}</span>
                <button type="button" onClick={() => remove(slot.id)} aria-label={`Remove ${name} on ${day.name} at ${time}`}
                  className="-my-1.5 -mr-1.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white hover:text-rose-700 focus-visible:outline-blue-500">
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </div>
              <div className="mt-2 flex items-start gap-1.5 text-[13px] font-semibold wrap-anywhere">
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="text-slate-900">{name}</span>
              </div>
            </div>
          )
        })}
        <Button type="button" variant="outline" onClick={add} aria-label={`Add slot on ${day.name}`}
          className={cn(directory.secondary, 'w-full border-dashed border-slate-300 text-xs text-[#1556ad] shadow-none hover:bg-blue-50')}>
          <Plus aria-hidden="true" className="size-3.5" /> Add slot
        </Button>
      </div>
    </section>
  )
}

function EventAgenda({ events, classes, sections, edit, remove }: {
  events: Event[]
  classes: Class[]
  sections: Section[]
  edit: (event: Event) => void
  remove: (id: string) => void
}) {
  // Match the server render first, then display the same local dates and times as the browser.
  const [local, setLocal] = useState(false)
  useEffect(() => setLocal(true), [])
  const timeZone = local ? undefined : 'UTC'
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone })
  const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone })
  const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone })
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone })
  const time = new Intl.DateTimeFormat(local ? undefined : 'en-IN', { hour: '2-digit', minute: '2-digit', timeZone })

  return events.map((event, index) => {
    const start = new Date(event.start_date)
    const end = new Date(event.end_date)
    const previous = events[index - 1]
    const newMonth = !previous || month.format(start) !== month.format(new Date(previous.start_date))
    const endDate = date.format(start) === date.format(end) ? '' : date.format(end)
    const schoolClass = classes.find(c => c.id === event.class_id)?.name
    const section = sections.find(s => s.id === event.section_id)?.name
    const audience = event.scope === 'ALL' ? 'Whole school'
      : event.scope === 'CLASS' ? schoolClass || 'Class'
      : event.scope === 'SECTION' ? [schoolClass, section || 'Section'].filter(Boolean).join(' · ')
      : event.scope
    const style = eventStyles[event.event_type] || eventStyles.EVENT

    return (
      <div key={event.id}>
        {newMonth && (
          <h2 className="border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs font-semibold text-slate-600 @min-[660px]:px-5">
            {month.format(start)}
          </h2>
        )}
        <article className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-2 border-b border-slate-100 px-3 py-3.5 hover:bg-blue-50/35 @min-[540px]:gap-x-4 @min-[540px]:px-5 @min-[740px]:grid-cols-[auto_minmax(0,1fr)_minmax(10rem,24%)_auto] @min-[740px]:items-center">
          <time dateTime={event.start_date} title={date.format(start)} className={cn('flex size-11 flex-col items-center justify-center rounded-xl font-semibold @min-[540px]:size-12', style)}>
            <span className="text-[10px] tracking-wide uppercase">{weekday.format(start)}</span>
            <span className="text-lg leading-5 tabular-nums">{day.format(start)}</span>
          </time>
          <div className="contents min-w-0 @min-[420px]:block">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-sm font-semibold wrap-anywhere text-slate-950">{event.title}</h3>
              <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium capitalize', style)}>{event.event_type.toLowerCase()}</span>
            </div>
            <div className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 @min-[420px]:mt-1.5">
              <span className="flex items-center gap-1.5 tabular-nums">
                <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                {event.is_full_day
                  ? (endDate ? `Full day through ${endDate}` : 'Full day')
                  : `${time.format(start)} – ${endDate ? endDate + ' ' : ''}${time.format(end)}`}
              </span>
              {event.is_recurring && <span className="flex items-center gap-1.5"><Repeat2 aria-hidden="true" className="size-3.5" /> Repeats</span>}
            </div>
          </div>
          <span className="col-span-2 col-start-2 flex min-w-0 items-center gap-1.5 text-xs wrap-anywhere text-slate-600 @min-[740px]:col-auto @min-[740px]:text-[13px]">
            <Users aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" /> {audience}
          </span>
          <div className="col-start-3 row-start-1 flex items-center gap-0.5 @min-[740px]:col-auto @min-[740px]:row-auto">
            <Button variant="ghost" size="icon" aria-label={`Edit ${event.title}`} onClick={() => edit(event)}
              className="size-8 cursor-pointer rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#1556ad] @min-[540px]:size-9">
              <Pencil aria-hidden="true" className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${event.title}`} onClick={() => remove(event.id)}
              className="size-8 cursor-pointer rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 @min-[540px]:size-9">
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </article>
      </div>
    )
  })
}
