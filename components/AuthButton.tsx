import { createClient } from '@/utils/supabase/server'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function AuthButton() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const signOut = async () => {
    'use server'

    const cookieStore = cookies()
    const supabase = createClient(cookieStore)
    await supabase.auth.signOut()
    return redirect('/login')
  }

  return user ? (
    <div className="flex min-w-0 items-center gap-3 text-sm">
      <span className="hidden max-w-56 truncate text-slate-600 md:inline" title={user.email}>{user.email}</span>
      <form action={signOut}>
        <button className="h-[34px] cursor-pointer rounded-[10px] border border-slate-200 bg-white px-3 font-medium text-slate-700 hover:bg-blue-50 hover:text-[#1556ad] focus-visible:outline-blue-500">
          Logout
        </button>
      </form>
    </div>
  ) : (
    <Link
      href="/login"
      className="py-2 px-3 flex rounded-md no-underline bg-btn-background hover:bg-btn-background-hover"
    >
      Login
    </Link>
  )
}
