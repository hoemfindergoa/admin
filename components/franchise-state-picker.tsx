'use client'

import { useEffect, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown, Search } from 'lucide-react'
import { schoolForm } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { INDIAN_STATES_AND_TERRITORIES } from '@/utils/franchise-options'

type StatePickerProps = {
  id: string
  defaultValue: string
  disabled?: boolean
}

export function FranchiseStatePicker({ id, defaultValue, disabled }: StatePickerProps) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(defaultValue)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const activeOption = useRef<HTMLLIElement>(null)
  const listId = `${id}-options`
  const existing = defaultValue && !INDIAN_STATES_AND_TERRITORIES.some(option => option === defaultValue)
  const options: readonly string[] = existing ? [defaultValue, ...INDIAN_STATES_AND_TERRITORIES] : INDIAN_STATES_AND_TERRITORIES
  const search = query.trim().toLowerCase()
  const matches = options.filter(option => option.toLowerCase().includes(search))

  function setPickerOpen(next: boolean) {
    if (next) {
      setQuery('')
      setActive(Math.max(0, options.indexOf(value)))
    }
    setOpen(next)
  }

  function choose(option: string) {
    setValue(option)
    setOpen(false)
  }

  useEffect(() => {
    if (open) activeOption.current?.scrollIntoView({ block: 'nearest' })
  }, [open, active, query])

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setActive(index => Math.max(0, Math.min(matches.length - 1, index + direction)))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = matches[active]
      if (option) choose(option)
    }
  }

  return (
    <>
      <input type="hidden" name="state" value={value} disabled={disabled} />
      <Popover.Root open={open} onOpenChange={setPickerOpen}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(schoolForm.control, 'flex w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50', !value && 'text-slate-500')}
          >
            <span className="truncate" title={value || undefined}>{value || 'Select state'}</span>
            <ChevronDown aria-hidden="true" className="size-4 opacity-50" />
          </button>
        </Popover.Trigger>
        {/* Keep the search input and scrollable results inside the sheet's focus boundary. */}
        <Popover.Content
          aria-label="Choose a state or union territory"
          align="start"
          sideOffset={4}
          collisionPadding={10}
          className="z-50 flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-lg outline-none"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3">
            <Search aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
            <input
              role="combobox"
              aria-label="Search states and union territories"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={matches[active] ? `${listId}-${active}` : undefined}
              autoComplete="off"
              placeholder="Search states…"
              value={query}
              onChange={event => { setQuery(event.target.value); setActive(0) }}
              onKeyDown={handleKeyDown}
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-500 min-[520px]:text-[13px]"
            />
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label="States and union territories"
            className="min-h-0 overflow-y-auto overscroll-contain p-1 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]"
          >
            {matches.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                ref={index === active ? activeOption : undefined}
                role="option"
                aria-selected={value === option}
                onClick={() => choose(option)}
                onMouseMove={() => setActive(index)}
                className={cn('flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-[13px] leading-5', index === active && 'bg-blue-50 text-blue-900', value === option && 'font-medium text-[#1556ad]')}
              >
                {option}{existing && option === defaultValue ? ' (existing)' : ''}
                {option === value && <Check aria-hidden="true" className="size-4 shrink-0" />}
              </li>
            ))}
          </ul>
          {!matches.length && <p role="status" className="px-3 pb-4 pt-2 text-center text-[13px] text-slate-500">No matching states or territories.</p>}
        </Popover.Content>
      </Popover.Root>
    </>
  )
}
