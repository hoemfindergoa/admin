'use client'

import { useState } from 'react'
import { Archive, Check, Copy, Mail, MoreHorizontal, Smartphone } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'

function ContactLink({ value, kind, expanded }: { value: string, kind: 'email' | 'phone', expanded: boolean }) {
  const [copied, setCopied] = useState(false)
  const isEmail = kind === 'email'
  const Icon = isEmail ? Mail : Smartphone
  const href = isEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(value)}`
    : `https://wa.me/${value.replace(/[^0-9]/g, '')}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error('Could not copy this contact detail.')
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={value}
        className={`inline-flex min-h-6 min-w-0 items-center gap-1.5 text-xs font-medium underline-offset-2 hover:underline ${isEmail ? 'text-[#245BB5] hover:text-[#164594]' : 'font-mono tabular-nums text-neutral-600 hover:text-emerald-800'}`}
      >
        <Icon className={`size-3.5 shrink-0 ${isEmail ? 'text-[#4778C4]' : 'text-emerald-700'}`} />
        <span className={expanded ? 'break-all' : 'truncate'}>{value}</span>
      </a>
      <button
        type="button"
        aria-label={`Copy ${kind} ${value}`}
        title={copied ? 'Copied' : `Copy ${kind}`}
        onClick={copy}
        className="grid size-6 shrink-0 place-items-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
      >
        {copied ? <Check className="size-3.5 text-emerald-700" /> : <Copy className="size-3" />}
        <span className="sr-only" role="status">{copied ? 'Copied' : ''}</span>
      </button>
    </div>
  )
}

export function LeadContacts({ email, phone, expanded = false }: {
  email?: string | null
  phone?: string | null
  expanded?: boolean
}) {
  const number = (phone ?? '').replace(/^\s*p:\s*/i, '').trim()
  return (
    <div className="flex min-w-0 flex-col">
      {email && <ContactLink kind="email" value={email} expanded={expanded} />}
      {number ? <ContactLink kind="phone" value={number} expanded={expanded} /> : (
        <span className="inline-flex h-6 items-center gap-1.5 text-xs text-neutral-500">
          <Smartphone className="size-3.5" />No phone
        </span>
      )}
    </div>
  )
}

export function LeadActions({ company, disabled, onArchive }: {
  company: string
  disabled: boolean
  onArchive: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} aria-label={`Actions for ${company}`} className="grid size-7 shrink-0 place-items-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="rounded-lg border-[#EAEAEA] bg-white p-1 shadow-lg">
        <DropdownMenuItem onSelect={onArchive} className="cursor-pointer gap-2 rounded-md text-sm text-neutral-700 focus:bg-neutral-100">
          <Archive className="size-3.5" />Archive lead
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
