import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export const dynamic = 'force-dynamic'

async function getSupabase() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
      },
    }
  )
}

// GET /api/results - submitted attempts for current student with exam info
export async function GET() {
  const supabase = await getSupabase()
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data, error } = await supabase
      .from('exam_attempts')
      .select(`
        id, exam_id, total_score, end_time, status, is_passed,
        exam:exams(id, title, total_marks, passing_marks, tutor:profiles(first_name,last_name))
      `)
      .eq('student_id', session.user.id)
      .eq('status', 'submitted')
      .order('end_time', { ascending: false })

    if (error) throw error
    return NextResponse.json(data)
  } catch (e) {
    console.error('Error fetching results:', e)
    return NextResponse.json({ error: 'Failed to fetch results' }, { status: 500 })
  }
}
