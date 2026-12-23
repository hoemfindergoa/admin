'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { directory } from '@/components/school-directory'

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className={directory.primary}>
      <Printer className="h-4 w-4" />
      Print / Save as PDF
    </Button>
  )
}
