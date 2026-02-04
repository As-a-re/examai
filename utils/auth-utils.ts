import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function getAuthenticatedUser() {
  // ✅ cookies() is async
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        // no-op: we are only reading cookies here
        set() {},
        remove() {},
      },
    }
  )

  // 1️⃣ Get session from cookies
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { user: null, error: 'Not authenticated' }
  }

  // 2️⃣ Validate session with Supabase
  const { data, error } = await supabase.auth.getUser()

  if (error || !data?.user) {
    return {
      user: null,
      error: error?.message ?? 'Failed to authenticate user',
    }
  }

  return { user: data.user, error: null }
}

export async function requireAuth() {
  const { user, error } = await getAuthenticatedUser()

  if (!user) {
    return NextResponse.json(
      { error: error ?? 'Authentication required' },
      { status: 401 }
    )
  }

  return { user }
}
