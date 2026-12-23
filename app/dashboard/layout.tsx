import { ThemeToggle } from '@/components/theme-toggle'
import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getCrmAccess } from '@/utils/crm-access'
import { DashboardUserNav } from '@/components/dashboard-user-nav'
import { AdminSidebar } from '@/components/admin-sidebar'

export default async function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  let showCrmButton = false;
  if (user) {
    const access = await getCrmAccess(user.id)
    if (access.isCrmMember) redirect('/crm')
      
    const { count } = await supabase.from('organizations').select('*', { count: 'exact', head: true }).eq('owner_id', user.id);
    showCrmButton = !!access.canCreateCrmWorkspace || !!access.canAccessCrm || (count ? count > 0 : false);
  }
  return (
    <div className="flex min-h-screen w-full bg-zinc-50/50">
      <AdminSidebar />
      <div className="flex flex-col sm:gap-4 sm:py-0 w-full min-w-0 h-screen overflow-y-auto">
        <header data-admin-nav className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-zinc-200 bg-white/90 px-6 justify-end backdrop-blur-md">
          <div className="flex items-center gap-4">
             <ThemeToggle />
             <DashboardUserNav
               email={user?.email} 
               avatarUrl={user?.user_metadata?.avatar_url} 
               showCrmButton={showCrmButton}
             />
          </div>
        </header>
        <main className="flex-1 items-start p-4 sm:px-8 sm:py-8 w-full max-w-[1800px] mx-auto has-[[data-school-surface]]:max-w-none">
          {children}
        </main>
      </div>
    </div>
  )
}
