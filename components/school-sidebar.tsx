"use client"

import Link from 'next/link'
import { ArrowLeft, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import styles from './school-sidebar.module.css'

interface SchoolLink {
  name: string
  href: string
  active: boolean
  icon: LucideIcon
  color: string
  section: string
}

interface SchoolSidebarProps {
  title: string
  items: SchoolLink[]
  showFranchises?: boolean
  teacherAccount?: boolean
  pushContent?: boolean
}

export function SchoolSidebar({ title, items, showFranchises, teacherAccount, pushContent }: SchoolSidebarProps) {
  const compact = items.length > 10
  return (
    <div className={styles.rail} data-push={pushContent}>
      <aside className={styles.panel} data-compact={compact}>
        <div className={styles.brand}>
          <img
            src="/logonew.png"
            alt="Best Preschool and Daycare"
            width={787}
            height={409}
            className={styles.logo}
          />
          <span className={styles.portal}>{title}</span>
        </div>
        <nav aria-label={title} className={styles.navigation}>
          {showFranchises && (
            <Link href="/dashboard" title="All Franchises" className={cn(styles.link, 'bg-[#F6F9FD] font-medium text-[#285488] hover:bg-[#EAF2FF]')}>
              <span className={styles.icon}><ArrowLeft aria-hidden="true" className="size-[18px]" /></span>
              <span className={styles.label}>All Franchises</span>
            </Link>
          )}
          {items.map(({ href, name, active, icon: Icon, color, section }, index) => (
            <div key={href}>
              {items[index - 1]?.section !== section && (
                <div className={styles.divider} aria-hidden="true">
                  <span className={styles.heading}>{section}</span>
                </div>
              )}
              <Link
                href={href}
                title={name}
                aria-current={active ? 'page' : undefined}
                className={cn(styles.link, active
                  ? 'bg-[#EAF2FF] font-semibold text-[#06499D]'
                  : 'font-medium text-[#35465E] hover:bg-[#F3F7FC] hover:text-[#103E7F]')}
              >
                {active && <span aria-hidden="true" className="absolute left-0 h-5 w-[3px] rounded-full bg-[#0755B2]" />}
                <span className={styles.icon}>
                  <Icon aria-hidden="true" strokeWidth={active ? 2.1 : 1.8} className={cn('size-5', active ? 'text-[#0755B2]' : color)} />
                </span>
                <span className={styles.label}>{name}</span>
              </Link>
            </div>
          ))}
        </nav>
        {teacherAccount && (
          <div className="flex shrink-0 items-center border-t border-[#E6ECF3] bg-[#F9FBFE] py-3">
            <span className={styles.icon}>
              <span className="grid size-9 place-items-center rounded-full bg-[#E5F0FF] text-[#104E9C]">
                <Users aria-hidden="true" className="size-[18px]" />
              </span>
            </span>
            <div className={styles.label}>
              <p className="text-[13px] font-semibold text-[#172B48]">Teacher</p>
              <p className="text-xs text-[#60738C]">Account</p>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
