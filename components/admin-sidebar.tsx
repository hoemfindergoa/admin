'use client'

import { usePathname } from 'next/navigation'
import { SchoolSidebar } from '@/components/school-sidebar'
import { LayoutDashboard, Package, Wrench } from 'lucide-react'

const NAV_ITEMS = [
  { name: 'Insights & Franchises', href: '/dashboard', icon: LayoutDashboard, section: 'Workspace', color: 'text-[#275FA8]' },
  { name: 'Kit Orders', href: '/dashboard/student-kits', icon: Package, section: 'Workspace', color: 'text-[#128256]' },
  { name: 'School Tools', href: '/dashboard/tools', icon: Wrench, section: 'Workspace', color: 'text-[#A76B06]' },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const items = NAV_ITEMS.map(item => ({
    ...item,
    active: pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`)),
  }))

  return <SchoolSidebar title="Admin Portal" items={items} />
}
