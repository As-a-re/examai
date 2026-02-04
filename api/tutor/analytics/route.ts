import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          cookieStore.set({ name, value, ...options })
        },
        remove(name: string, options: any) {
          cookieStore.set({ name, value: '', ...options })
        },
      },
    }
  )

  try {
    // Get the current user
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get tutor's exams
    const { data: tutorExams, error: examsError } = await supabase
      .from('exams')
      .select('id, title, created_at, total_marks, status, subject_id')
      .eq('tutor_id', session.user.id)

    if (examsError) throw examsError

    const examIds = tutorExams?.map((exam: any) => exam.id) || []

    // Get exam attempts for these exams
    const { data: examAttempts, error: attemptsError } = await supabase
      .from('exam_attempts')
      .select('id, exam_id, total_score, status, end_time, is_passed, student:student_id(id, name)')
      .in('exam_id', examIds)

    if (attemptsError) throw attemptsError

    // Calculate statistics
    const totalExams = tutorExams?.length || 0
    const activeExams = tutorExams?.filter((exam: any) => exam.status === 'published').length || 0
    
    // Get unique student count
    const activeStudents = new Set(
      examAttempts
        ?.map((attempt: any) => attempt.student?.id)
        .filter(Boolean) || []
    ).size

    // Calculate average score and completion rate
    const submittedAttempts = examAttempts?.filter(
      (attempt: any) => attempt.status === 'submitted'
    ) || []
    
    const totalScores = submittedAttempts.reduce(
      (sum: number, attempt: any) => sum + (attempt.total_score || 0), 
      0
    )
    
    const avgScore = submittedAttempts.length > 0 
      ? Math.round((totalScores / submittedAttempts.length) * 10) / 10 
      : 0

    const completionRate = examIds.length > 0 
      ? Math.round((submittedAttempts.length / examIds.length) * 100) 
      : 0

    // Format response
    return NextResponse.json({
      stats: {
        totalExams,
        activeExams,
        activeStudents,
        avgScore,
        completionRate,
      },
      examPerformance: tutorExams?.map((exam: any) => {
        const examAttemptsForExam = submittedAttempts.filter(
          (attempt: any) => attempt.exam_id === exam.id
        )
        const avgScore = examAttemptsForExam.length > 0
          ? examAttemptsForExam.reduce(
              (sum: number, attempt: any) => sum + (attempt.total_score || 0), 
              0
            ) / examAttemptsForExam.length
          : 0

        return {
          id: exam.id,
          title: exam.title,
          averageScore: Math.round(avgScore * 10) / 10,
          totalMarks: exam.total_marks,
        }
      }) || [],
      subjectDistribution: tutorExams?.reduce((
        acc: Array<{ subject: string; count: number }>, 
        exam: any
      ) => {
        const subject = exam.subject_id
        const existing = acc.find(s => s.subject === subject)
        if (existing) {
          existing.count++
        } else {
          acc.push({ subject, count: 1 })
        }
        return acc
      }, []) || [],
      recentActivity: (examAttempts?.slice(0, 10).map((attempt: any) => ({
        id: attempt.id,
        title: tutorExams?.find((e: any) => e.id === attempt.exam_id)?.title || 'Exam',
        description: `Score: ${attempt.total_score}`,
        time: attempt.end_time,
      })) || [])
    })

  } catch (error) {
    console.error('Error fetching analytics:', error)
    return NextResponse.json(
      { error: 'Failed to fetch analytics data' },
      { status: 500 }
    )
  }
}
