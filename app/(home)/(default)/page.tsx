import type { Metadata } from 'next'
import ErpCrmHome from '@/components/ErpCrmHome'

const title = 'School Management Software & Admissions CRM | Best Preschool and Daycare'
const description = 'Track enquiries, manage admissions, record attendance and fees, and keep families informed across your school branches.'

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website', url: '/', images: ['/logonew.png'] },
  twitter: { card: 'summary', title, description, images: ['/logonew.png'] },
}

export default function Page() {
  return <ErpCrmHome />
}

