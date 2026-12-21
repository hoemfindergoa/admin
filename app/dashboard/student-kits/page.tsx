import { createClient } from "@/utils/supabase/server"
import { createAdminClient } from "@/utils/supabase/admin"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { ArrowLeft, Package, ShoppingCart, Store, IndianRupee, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { SchoolDashboardSurface } from "@/components/school-dashboard-surface"
import { KitOrdersList } from "@/components/kit-orders-list"
import { cn } from "@/lib/utils"

export default async function AdminStudentKitsPage() {
  const supabase = createClient(await cookies())

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Simple admin check: if they own any org, they can see this page
  const { data: ownedOrgs } = await supabase
    .from('organizations')
    .select('id')
    .eq('owner_id', user.id)
    .limit(1)

  if (!ownedOrgs || ownedOrgs.length === 0) {
    redirect('/dashboard')
  }

  // Use admin client to bypass RLS for Super Admin view
  const admin = createAdminClient()
  
  const [ { data: orders }, { count: totalFranchises } ] = await Promise.all([
    admin
      .from('student_kit_orders')
      .select(`
        id, status, total_amount, payment_status, transaction_id, created_at,
        organizations ( name ),
        items:student_kit_order_items ( id, class_name, quantity, unit_price, total_price )
      `)
      .order('created_at', { ascending: false }),
    admin
      .from('organizations')
      .select('*', { count: 'exact', head: true })
  ])

  let totalOrders = 0;
  let totalKitsSold = 0;
  let totalRevenue = 0;

  if (orders) {
    totalOrders = orders.length;
    orders.forEach((order: any) => {
      totalRevenue += Number(order.total_amount || 0);
      order.items?.forEach((item: any) => {
        totalKitsSold += Number(item.quantity || 0);
      });
    });
  }

  return (
    <SchoolDashboardSurface compact>
      <header className="flex items-center gap-3">
        <Link
          href="/dashboard"
          aria-label="Back to franchises"
          title="Back to franchises"
          className="grid size-9 shrink-0 place-items-center rounded-[9px] border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#1556ad] focus-visible:outline-blue-600"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.035em] sm:text-[26px]">Student kit orders</h1>
      </header>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs lg:grid-cols-4">
        <KitMetric icon={ShoppingCart} tone="bg-blue-50 text-[#1556ad]" label="Total orders" value={totalOrders} />
        <KitMetric icon={Package} tone="bg-amber-50 text-amber-700" label="Kits sold" value={totalKitsSold} />
        <KitMetric icon={IndianRupee} tone="bg-emerald-50 text-emerald-700" label="Total revenue" value={`₹${totalRevenue.toLocaleString('en-IN')}`} />
        <KitMetric icon={Store} tone="bg-rose-50 text-rose-600" label="Total franchises" value={totalFranchises || 0} />
      </dl>

      <KitOrdersList orders={orders || []} isAdmin />
    </SchoolDashboardSurface>
  )
}

function KitMetric({ icon: Icon, label, value, tone }: {
  icon: LucideIcon
  label: string
  value: string | number
  tone: string
}) {
  return (
    <div className="relative min-w-0 bg-white px-3 py-2.5 sm:py-3 sm:pr-4 sm:pl-[68px]">
      <dt className="text-xs font-medium text-slate-600">
        <span className={cn('absolute top-1/2 left-4 hidden size-10 -translate-y-1/2 place-items-center rounded-xl sm:grid', tone)}>
          <Icon aria-hidden="true" className="size-5" />
        </span>
        {label}
      </dt>
      <dd className="mt-0.5 text-lg leading-6 font-semibold tracking-[-0.035em] wrap-anywhere tabular-nums sm:text-[22px]">{value}</dd>
    </div>
  )
}
