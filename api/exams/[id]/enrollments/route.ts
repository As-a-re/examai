import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id: examId } = await params

  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        }
      }
    }
  )

  try {
    // First, verify the exam exists and get the tutor_id
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .select('id, tutor_id')
      .eq('id', examId)
      .single()

    if (examError || !exam) {
      return NextResponse.json(
        { error: 'Exam not found' },
        { status: 404 }
      )
    }

    // Get enrollments with student information
    const { data: enrollments, error } = await supabase
      .from('exam_enrollments')
      .select(`
        id,
        student:students!student_id (
          id,
          email,
          name
        )
      `)
      .eq('exam_id', examId)

    if (error) throw error

    // Transform the data to a more usable format
    const formattedEnrollments = enrollments.map(enrollment => ({
      id: enrollment.id,
      student: enrollment.student
    }))

    return NextResponse.json(formattedEnrollments)

  } catch (error) {
    console.error('Error fetching enrollments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch enrollments' },
      { status: 500 }
    )
  }
}
