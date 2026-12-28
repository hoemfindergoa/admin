import { createClient } from "@/utils/supabase/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Package } from "lucide-react"
import { SchoolDashboardSurface, SchoolPageHeader } from "@/components/school-dashboard-surface"
import { operationsPanel, PanelHeading } from "@/components/school-operations"
import { KitOrderForm } from "./kit-order-form"
import { managedClasses } from "@/lib/school-classes"
import { KitOrdersList } from "@/components/kit-orders-list"

export default async function StudentKitsPage({
  params,
}: {
  params: Promise<{ orgId: string }>
}) {
  const { orgId } = await params
  const supabase = createClient(await cookies())

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: classes }, { data: orders }] = await Promise.all([
    supabase.from('school_classes').select('id, name').eq('org_id', orgId).order('sort_order'),
    supabase
      .from('student_kit_orders')
      .select(`
        id, status, total_amount, payment_status, transaction_id, created_at,
        organizations ( name ),
        items:student_kit_order_items(id, class_name, quantity, unit_price, total_price)
      `)
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })
  ])

  return (
    <SchoolDashboardSurface compact franchise>
      <div className={operationsPanel}>
        <SchoolPageHeader scene="backpack" title="Student kits">Order kits by class and track invoices and deliveries.</SchoolPageHeader>
        <div className="border-t border-slate-100">
          <PanelHeading icon={Package} tone="green" title="Order history"
            trailing={<KitOrderForm orgId={orgId} classes={managedClasses(classes)} />} />
        </div>
      </div>
      <KitOrdersList orders={orders || []} isAdmin={false} />
    </SchoolDashboardSurface>
  )
}
