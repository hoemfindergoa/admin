"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Trash2, Plus, Loader2, PackagePlus, Package } from "lucide-react"
import { toast } from "sonner"
import { placeStudentKitOrder } from "./actions"
import { Sheet, SheetClose, SheetTrigger } from "@/components/ui/sheet"
import { schoolForm, SchoolFormSection, SchoolSheetContent, SchoolSheetFooter } from "@/components/school-form"
import { directory } from "@/components/school-directory"
import { cn } from "@/lib/utils"

interface KitOrderFormProps {
  orgId: string
  classes: { id: string, name: string }[]
}

export function KitOrderForm({ orgId, classes }: KitOrderFormProps) {
  const [items, setItems] = useState([{ id: Math.random().toString(), className: "", quantity: 1 }])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [customClass, setCustomClass] = useState<Record<string, boolean>>({})
  const [isOpen, setIsOpen] = useState(false)

  const addItem = () => {
    setItems([...items, { id: Math.random().toString(), className: "", quantity: 1 }])
  }

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id))
      const newCustomClass = { ...customClass }
      delete newCustomClass[id]
      setCustomClass(newCustomClass)
    }
  }

  const updateItem = (id: string, field: 'className' | 'quantity', value: string | number) => {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item))
  }

  const toggleCustomClass = (id: string) => {
    setCustomClass({ ...customClass, [id]: !customClass[id] })
    updateItem(id, 'className', '')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validate
    if (items.some(i => !i.className.trim() || i.quantity < 1)) {
      toast.error("Please fill all fields with valid data.")
      return
    }

    setIsSubmitting(true)
    try {
      await placeStudentKitOrder(orgId, items.map(i => ({ className: i.className, quantity: i.quantity })))
      toast.success("Order placed successfully!")
      setItems([{ id: Math.random().toString(), className: "", quantity: 1 }])
      setCustomClass({})
      setIsOpen(false)
    } catch (error: any) {
      toast.error(error.message || "Failed to place order")
    } finally {
      setIsSubmitting(false)
    }
  }

  const total = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button className={cn(directory.primary, 'px-2 text-xs @min-[340px]:px-3 @min-[340px]:text-[13px]')}>
          <PackagePlus aria-hidden="true" className="hidden size-4 @min-[340px]:block" />
          Create order
        </Button>
      </SheetTrigger>
      <SchoolSheetContent scene="backpack" title="New kit order" description="Choose classes and quantities">
        <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="flex min-h-0 flex-1 flex-col">
          <div className={schoolForm.scrollBody}>
            <SchoolFormSection icon={Package} title="Order items" tone="green"
              badge={<span className={directory.tag} aria-live="polite">{total} {total === 1 ? "kit" : "kits"}</span>}>
              {items.map((item, index) => (
                <fieldset key={item.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem_2.25rem] items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 min-[520px]:grid-cols-[minmax(0,1fr)_7rem_2.5rem] min-[520px]:gap-3">
                  <legend className="sr-only">Kit item {index + 1}</legend>
                  <div className={schoolForm.field}>
                    <Label htmlFor={`kit-class-${index}`} className={schoolForm.label}>Class</Label>
                    {customClass[item.id] || classes.length === 0 ? (
                      <Input
                        id={`kit-class-${index}`}
                        placeholder="e.g. Nursery"
                        value={item.className}
                        className={schoolForm.control}
                        onChange={e => updateItem(item.id, 'className', e.target.value)}
                      />
                    ) : (
                      <Select
                        value={item.className}
                        onValueChange={value => {
                          if (value === 'custom') toggleCustomClass(item.id)
                          else updateItem(item.id, 'className', value)
                        }}
                      >
                        <SelectTrigger id={`kit-class-${index}`} className={schoolForm.control}>
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                        <SelectContent className={schoolForm.menu}>
                          {classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                          <SelectItem value="custom" className="font-semibold text-[#1556ad]">Enter custom class…</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <div className={schoolForm.field}>
                    <Label htmlFor={`kit-count-${index}`} className={schoolForm.label}>Quantity</Label>
                    <Input
                      id={`kit-count-${index}`}
                      type="number"
                      min="1"
                      className={cn(schoolForm.control, 'tabular-nums')}
                      value={item.quantity}
                      onChange={e => updateItem(item.id, 'quantity', parseInt(e.target.value) || 1)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove kit item ${index + 1}`}
                    className="h-10 w-full cursor-pointer rounded-lg text-rose-700 hover:bg-rose-50 hover:text-rose-800 disabled:text-slate-500"
                    onClick={() => removeItem(item.id)}
                    disabled={items.length === 1}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                  {classes.length > 0 && customClass[item.id] && (
                    <button type="button" onClick={() => toggleCustomClass(item.id)}
                      className="col-span-full cursor-pointer justify-self-start rounded py-1 text-xs font-medium text-[#1556ad] hover:underline focus-visible:outline-blue-500">
                      Select from existing classes
                    </button>
                  )}
                </fieldset>
              ))}
              <Button type="button" variant="outline" className={cn(schoolForm.secondary, 'w-full border-dashed border-blue-300 text-[#1556ad] hover:bg-blue-50')} onClick={addItem}>
                <Plus aria-hidden="true" className="size-4" /> Add another class
              </Button>
            </SchoolFormSection>
            <p className="py-4 text-[13px] leading-5 text-slate-500">The admin sets kit prices when reviewing your order.</p>
          </div>
          <SchoolSheetFooter error={null}>
            <SheetClose asChild>
              <Button type="button" variant="outline" className={schoolForm.secondary}>Cancel</Button>
            </SheetClose>
            <Button type="submit" className={schoolForm.primary} disabled={isSubmitting}>
              {isSubmitting && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {isSubmitting ? "Placing order…" : "Place order"}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}
