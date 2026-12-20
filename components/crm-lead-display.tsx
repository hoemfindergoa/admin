import {
  Facebook, Globe, Instagram, Linkedin, Mail, Smartphone, Twitter, type LucideIcon,
} from 'lucide-react'

export function statusLabel(status: string) {
  return status === 'RNR' ? 'RNR · Not responding' : status.toLowerCase().replace('_', ' ')
}

export const statusDotColors: Record<string, string> = {
  NEW: 'bg-blue-500',
  CONTACTED: 'bg-amber-500',
  RNR: 'bg-red-500',
  QUALIFIED: 'bg-emerald-500',
  PROPOSAL: 'bg-violet-500',
  NEGOTIATION: 'bg-orange-500',
  WON: 'bg-emerald-600',
  CONVERTED: 'bg-emerald-600',
  LOST: 'bg-red-500',
  DELETED: 'bg-neutral-400',
}

export function compactStatusLabel(status: string) {
  if (status === 'RNR') return 'RNR'
  if (status === 'DELETED') return 'Archived'
  const label = statusLabel(status)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function CrmMetricContent({ label, icon: Icon, accent, value, detail }: {
  label: string
  icon: LucideIcon
  accent: string
  value: number
  detail: string
}) {
  return (
    <>
      <span className="flex items-center justify-between gap-1 text-xs font-medium text-neutral-600">
        {label}
        <span className={`grid size-6 shrink-0 place-items-center rounded-md ${accent}`}>
          <Icon aria-hidden="true" className="size-3.5" />
        </span>
      </span>
      <span className="mt-1 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <span className="font-mono text-2xl font-medium leading-7 tracking-[-0.05em]">{value}</span>
        <span className="pb-0.5 text-[11px] tabular-nums text-neutral-500">{detail}</span>
      </span>
    </>
  )
}

const brands = [
  {
    label: 'Mother Hood',
    pattern: /\bmother[\s.-]*hood\b/i,
    style: 'border-[#F6CEE2] bg-[#FFF1F7] text-[#9D205E]',
  },
  {
    label: 'Cambridge',
    pattern: /\bcambridge\b/i,
    style: 'border-[#AEE6DA] bg-[#E8FAF5] text-[#05695D]',
  },
]

function leadBrand(...fields: (string | null | undefined)[]) {
  for (const value of fields) {
    if (!value) continue
    const normalized = value.replaceAll('_', ' ')
    const matches = brands.filter(({ pattern }) => pattern.test(normalized))
    if (matches.length) return matches.length === 1 ? matches[0] : undefined
  }
}

function SourceIcon({ source }: { source: string }) {
  const channel = source.toLowerCase()
  if (channel.includes('instagram') || /\big\b/.test(channel)) return <Instagram className="text-pink-600" />
  if (channel.includes('facebook') || /\bfb\b/.test(channel) || channel.includes('meta ads')) return <Facebook className="text-blue-600" />
  if (channel.includes('linkedin')) return <Linkedin className="text-blue-700" />
  if (channel.includes('twitter') || channel === 'x') return <Twitter className="text-sky-600" />
  if (channel.includes('mail')) return <Mail className="text-[#245BB5]" />
  if (channel.includes('phone') || channel.includes('call')) return <Smartphone className="text-emerald-700" />
  return <Globe className="text-neutral-500" />
}

type LeadSourceProps = {
  lead: { source?: string | null, company_name: string }
  campaign?: string
}

export function LeadSource({ lead, campaign }: LeadSourceProps) {
  const source = lead.source?.trim() || 'Website'
  const brand = leadBrand(source, campaign, lead.company_name)
  const channel = brand
    ? source.replaceAll('_', ' ').replace(brand.pattern, '').replace(/^[\s·|:/–—-]+|[\s·|:/–—-]+$/g, '')
    : source

  return (
    <span className="inline-flex min-w-0 max-w-full flex-col items-start gap-1 align-middle" title={source}>
      {brand && (
        <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-[14px] ${brand.style}`}>
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {brand.label}
        </span>
      )}
      {channel && (
        <span className={`inline-flex max-w-full items-center gap-1.5 text-neutral-600 [&>svg]:size-3.5 [&>svg]:shrink-0 ${brand ? 'text-[11px]' : 'text-xs'}`}>
          <SourceIcon source={channel} />
          <span className="truncate">{channel}</span>
        </span>
      )}
    </span>
  )
}
