'use client'

import { usePathname } from 'next/navigation'
import { SchoolSidebar } from '@/components/school-sidebar'
import {
  Banknote, Building, Bus, Calendar, CalendarCheck, CreditCard, FileText, GraduationCap,
  LayoutDashboard, MessageSquare, Package, Receipt, School, Settings, UserCog, Users, Wrench,
} from 'lucide-react'

const ALL_NAV_ITEMS = [
  { name: 'Dashboard', href: (id: string) => `/dashboard/${id}`, icon: LayoutDashboard, permissionKey: null, section: 'School', color: 'text-[#275FA8]' },
  { name: 'Manage School', href: (id: string) => `/dashboard/${id}/school`, icon: School, permissionKey: 'manage_school', section: 'School', color: 'text-[#128256]' },
  { name: 'Students', href: (id: string) => `/dashboard/${id}/students`, icon: GraduationCap, permissionKey: 'students', section: 'School', color: 'text-[#275FA8]' },
  { name: 'Staff & Teachers', href: (id: string) => `/dashboard/${id}/staff`, icon: Users, permissionKey: 'manage_school', section: 'School', color: 'text-[#C54540]' },
  { name: 'User Management', href: (id: string) => `/dashboard/${id}/users`, icon: UserCog, permissionKey: 'manage_school', section: 'School', color: 'text-[#52667F]' },
  { name: 'Attendance', href: (id: string) => `/dashboard/${id}/attendance`, icon: CalendarCheck, permissionKey: 'attendance', section: 'School', color: 'text-[#128256]' },
  { name: 'Admission', href: (id: string) => `/dashboard/${id}/admission`, icon: FileText, permissionKey: 'students', section: 'School', color: 'text-[#A76B06]' },
  { name: 'Fees', href: (id: string) => `/dashboard/${id}/fees`, icon: CreditCard, permissionKey: 'fees', section: 'Operations', color: 'text-[#275FA8]' },
  { name: 'Communication', href: (id: string) => `/dashboard/${id}/communication`, icon: MessageSquare, permissionKey: 'communication', section: 'Operations', color: 'text-[#A76B06]' },
  { name: 'Expenses', href: (id: string) => `/dashboard/${id}/expenses`, icon: Receipt, permissionKey: 'expenses', section: 'Operations', color: 'text-[#C54540]' },
  { name: 'Payroll', href: (id: string) => `/dashboard/${id}/payroll`, icon: Banknote, permissionKey: 'payroll', section: 'Operations', color: 'text-[#128256]' },
  { name: 'Schedules', href: (id: string) => `/dashboard/${id}/schedules`, icon: Calendar, permissionKey: 'schedules', section: 'Operations', color: 'text-[#275FA8]' },
  { name: 'Transport', href: (id: string) => `/dashboard/${id}/transport`, icon: Bus, permissionKey: 'transport', section: 'Operations', color: 'text-[#A76B06]' },
  { name: 'Hostel', href: (id: string) => `/dashboard/${id}/hostel`, icon: Building, permissionKey: 'hostel', section: 'Operations', color: 'text-[#C54540]' },
  { name: 'Student Kits', href: (id: string) => `/dashboard/${id}/student-kits`, icon: Package, permissionKey: 'manage_school', section: 'Resources', color: 'text-[#128256]' },
  { name: 'School Tools', href: (id: string) => `/dashboard/${id}/tools`, icon: Wrench, permissionKey: 'school_tools', section: 'Resources', color: 'text-[#275FA8]' },
  { name: 'Settings', href: (id: string) => `/dashboard/${id}/settings`, icon: Settings, permissionKey: 'settings', section: 'Resources', color: 'text-[#52667F]' },
]

interface DashboardSidebarProps {
  orgId: string
  /** null = owner (show everything); string[] = staff (show only matching items) */
  permissions: string[] | null
  isOwner: boolean
}

export function DashboardSidebar({ orgId, permissions, isOwner }: DashboardSidebarProps) {
  const pathname = usePathname()

  // Filter nav items based on role
  const navigation = ALL_NAV_ITEMS.filter((item) => {
    if (permissions === null) return true           // owner → show all
    if (item.permissionKey === null) return true    // always visible (Dashboard)
    if (item.permissionKey === 'school_tools') return permissions.includes('students') || permissions.includes('manage_school')
    return permissions.includes(item.permissionKey) // staff → permission check
  }).map((item) => {
    const href = item.href(orgId)
    return { ...item, href, active: pathname === href }
  })

  return <SchoolSidebar pushContent title={isOwner ? 'Franchise Admin' : 'Staff Portal'} items={navigation} showFranchises={isOwner} />
}
