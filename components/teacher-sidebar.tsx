'use client'

import { usePathname } from 'next/navigation'
import { SchoolSidebar } from '@/components/school-sidebar'
import { BookOpen, CalendarCheck, ClipboardList, LayoutDashboard, MessageSquare } from 'lucide-react'

const NAV_ITEMS = [
  { name: 'Dashboard', href: (id: string) => `/teacher/${id}`, icon: LayoutDashboard, section: 'Workspace', color: 'text-[#275FA8]' },
  { name: 'My Classes', href: (id: string) => `/teacher/${id}/classes`, icon: BookOpen, section: 'Workspace', color: 'text-[#128256]' },
  { name: 'Homework & Notes', href: (id: string) => `/teacher/${id}/updates`, icon: ClipboardList, section: 'Workspace', color: 'text-[#A76B06]' },
  { name: 'Attendance', href: (id: string) => `/teacher/${id}/attendance`, icon: CalendarCheck, section: 'Workspace', color: 'text-[#275FA8]' },
  { name: 'Communication', href: (id: string) => `/teacher/${id}/communication`,icon: MessageSquare, section: 'Workspace', color: 'text-[#C54540]' },
]

export function TeacherSidebar({ orgId }: { orgId: string }) {
  const pathname = usePathname()
  const items = NAV_ITEMS.map(item => {
    const href = item.href(orgId)
    return { ...item, href, active: pathname === href || (href !== `/teacher/${orgId}` && pathname.startsWith(`${href}/`)) }
  })

  return <SchoolSidebar title="Teacher Portal" items={items} teacherAccount pushContent />
}
