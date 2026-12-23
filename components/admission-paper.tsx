import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PrintButton } from '@/components/print-button'

const personal = [
  'Student name', 'Date of birth', 'Gender', 'Religion', 'Category', 'Nationality', 'Place of birth',
  'Blood group', 'Caste', 'Identity mark', 'Aadhaar number', 'PEN (UDISE)', 'APAAR ID', 'Student code',
]
const education = ['Class of admission', 'Previous class', 'Last school attended', 'Previous percentage', 'Special needs']
const parents = [
  "Father's name", 'Mobile number', 'Occupation', 'Qualification', 'Email',
  "Mother's name", 'Mobile number', 'Occupation', 'Qualification', 'Email', 'Family income',
]
const address = [
  'House number / ward', 'Village', 'Post office', 'Block', 'Police station', 'District', 'State', 'PIN code',
  'Guardian name', 'Guardian mobile', 'Guardian occupation', 'Emergency contact name', 'Emergency mobile',
]

function Fields({ title, items, wide }: { title: string; items: string[]; wide: number[] }) {
  return (
    <section className="mt-6 break-inside-avoid print:mt-5">
      <h2 className="rounded-md bg-blue-50 px-3 py-2 text-sm font-semibold text-[#1556ad] print:border print:border-slate-300 print:text-black">{title}</h2>
      <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 @min-[540px]:grid-cols-2 print:grid-cols-2">
        {items.map((label, i) => (
          <div key={i} className={wide.includes(i) ? 'col-span-full' : ''}>
            <div className="flex min-h-8 items-end gap-2 text-xs font-medium text-slate-700">
              <span>{label}</span><span className="mb-0.5 min-w-10 flex-1 border-b border-dotted border-slate-400" />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

const sheet = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm @min-[540px]:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none'

export function AdmissionPaper({ orgId, school, logo }: { orgId: string; school: string; logo?: string | null }) {
  return (
    <div className="admission-paper @container mx-auto max-w-[210mm] space-y-5 text-slate-900 print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1556ad] hover:underline" href={`/dashboard/${orgId}/admission`}>
          <ArrowLeft className="size-4" />Admissions
        </Link>
        <PrintButton />
      </div>
      <article className={sheet + ' print:break-after-page'}>
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="min-w-0">
            {logo && <img src={logo} alt="" className="mb-3 max-h-14 max-w-32 object-contain" />}
            <p className="text-sm font-semibold wrap-anywhere text-[#1556ad]">{school}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight @min-[540px]:text-2xl">Admission application</h1>
            <p className="mt-1 text-xs text-slate-500">Student & education · 1 of 2</p>
          </div>
          <div className="grid h-28 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-slate-400 p-2 text-center text-[11px] text-slate-500 @min-[540px]:h-32 @min-[540px]:w-28">Passport-size photograph</div>
        </header>
        <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs font-medium">
          <span>Serial no. __________________</span><span>Date ____ / ____ / ________</span>
        </div>
        <Fields title="1. Personal details" items={personal} wide={[0, 9]} />
        <Fields title="2. Education" items={education} wide={[2, 3, 4]} />
      </article>
      <article className={sheet}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <p className="text-sm font-semibold wrap-anywhere text-[#1556ad]">{school}</p>
          <p className="text-xs text-slate-500">Family & declaration · 2 of 2</p>
        </header>
        <p className="mt-3 text-xs font-medium">Student name ____________________________________________</p>
        <Fields title="3. Parent details" items={parents} wide={[0, 5, 10]} />
        <Fields title="4. Address & guardian" items={address} wide={[0, 7, 8, 11, 12]} />
        <section className="mt-6 break-inside-avoid text-xs text-slate-700">
          <h2 className="mb-2 text-sm font-semibold">Declaration</h2>
          <p className="leading-5">I hereby declare that all the information provided above is true, complete, and correct to the best of my knowledge and belief. I understand that in the event of any information being found false or incorrect at any stage, the admission is liable to be cancelled. I agree to abide by all the rules and regulations of the institution.</p>
          <div className="mt-14 grid grid-cols-2 gap-6 text-center text-[11px] font-medium">
            <span className="border-t border-slate-400 pt-2">Parent / guardian signature</span>
            <span className="border-t border-slate-400 pt-2">Principal / head signature</span>
          </div>
        </section>
      </article>
    </div>
  )
}
