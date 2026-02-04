'use server'

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

type ExamResult = {
  id: string
  exam_id: string
  title: string
  subject_name: string
  total_marks: number
  score: number
  status: string
  submitted_at: string
  is_passed: boolean
}

async function createSupabaseClient() {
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

export async function getStudentExamResults(studentId: string): Promise<ExamResult[]> {
  const supabase = await createSupabaseClient()

  const { data, error } = await supabase
    .from('exam_attempts')
    .select(`
      id,
      exam_id,
      exams (
        title,
        subjects (name),
        total_marks
      ),
      total_score,
      status,
      is_passed,
      updated_at
    `)
    .eq('student_id', studentId)
    .order('updated_at', { ascending: false })

  if (error || !data) {
    console.error('Error fetching exam results:', error)
    return []
  }

  return data.map(attempt => {
  const exam = attempt.exams?.[0]

  return {
    id: attempt.id,
    exam_id: attempt.exam_id,
    title: exam?.title ?? 'Untitled Exam',
    subject_name: exam?.subjects?.[0]?.name ?? 'No Subject',
    total_marks: exam?.total_marks ?? 0,
    score: attempt.total_score ?? 0,
    status: attempt.status,
    submitted_at: attempt.updated_at,
    is_passed: attempt.is_passed ?? false,
  }
})
}

export async function getUpcomingExams(studentId: string) {
  const supabase = await createSupabaseClient()
  const now = new Date().toISOString()

  const { data, error } = await supabase
    .from('exams')
    .select(`
      id,
      title,
      subjects (name),
      start_time,
      end_time,
      duration_minutes,
      total_marks
    `)
    .gt('end_time', now)
    .order('start_time', { ascending: true })
    .limit(3)

  if (error || !data) {
    console.error('Error fetching upcoming exams:', error)
    return []
  }

  return data.map(exam => ({
    id: exam.id,
    title: exam.title,
    subject: exam.subjects?.[0]?.name ?? 'No Subject',
    startTime: exam.start_time,
    endTime: exam.end_time,
    duration: exam.duration_minutes,
    totalMarks: exam.total_marks,
  }))
}

export async function getStudyMaterials() {
  const supabase = await createSupabaseClient()

  const { data, error } = await supabase
    .from('study_materials')
    .select(`
      id,
      title,
      description,
      file_url,
      file_type,
      created_at,
      updated_at,
      subjects (name)
    `)
    .order('created_at', { ascending: false })

  if (error || !data) {
    console.error('Error fetching study materials:', error)
    return []
  }

  return data.map(material => ({
    id: material.id,
    title: material.title,
    description: material.description,
    subject: material.subjects?.[0]?.name ?? 'No Subject',
    fileUrl: material.file_url,
    fileType: material.file_type,
    createdAt: material.created_at,
    updatedAt: material.updated_at,
  }))
}
