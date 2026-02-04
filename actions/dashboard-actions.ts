'use server';

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';

export interface Exam {
  id: string;
  title: string;
  subject: string;
  date: string;
  duration: number;
  totalMarks: number;
}

export interface DashboardStats {
  totalExams: number;
  averageScore: number;
  upcomingExams: number;
  completedExams: number;
}

export async function getUpcomingExams(): Promise<Exam[]> {
  const cookieStore = cookies();
  const supabase = await createClient();

  // Get current date in ISO format
  const now = new Date().toISOString();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  // Fetch upcoming exams that the student is enrolled in
  const { data: enrollments, error: enrollmentError } = await supabase
    .from('exam_enrollments')
    .select('exam_id')
    .eq('student_id', user.id);

  if (enrollmentError) {
    console.error('Error fetching enrollments:', enrollmentError);
    return [];
  }

  const examIds = enrollments.map(e => e.exam_id);

  if (examIds.length === 0) {
    return [];
  }

  const { data: exams, error: examsError } = await supabase
    .from('exams')
    .select(`
      id,
      title,
      subjects (name),
      start_time,
      duration_minutes,
      total_marks
    `)
    .in('id', examIds)
    .gt('end_time', now)
    .order('start_time', { ascending: true })
    .limit(3);

  if (examsError) {
    console.error('Error fetching upcoming exams:', examsError);
    return [];
  }

  return exams.map(exam => ({
    id: exam.id,
    title: exam.title,
    subject: Array.isArray(exam.subjects) && exam.subjects.length > 0 
    ? exam.subjects[0].name 
    : 'No Subject',
    date: exam.start_time,
    duration: exam.duration_minutes,
    totalMarks: exam.total_marks
  }));
}

export async function getStudentStats(): Promise<DashboardStats> {
  const cookieStore = cookies();
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  // Get total exams taken
  const { count: totalExams, error: countError } = await supabase
    .from('exam_attempts')
    .select('*', { count: 'exact', head: true })
    .eq('student_id', user.id);

  if (countError) {
    console.error('Error counting exams:', countError);
  }

  // Get average score
  const { data: attempts, error: attemptsError } = await supabase
    .from('exam_attempts')
    .select('score, total_marks')
    .eq('student_id', user.id)
    .not('score', 'is', null);

  let averageScore = 0;
  if (attempts && attempts.length > 0 && !attemptsError) {
    const totalScore = attempts.reduce((sum, attempt) => {
      return sum + (attempt.score / attempt.total_marks) * 100;
    }, 0);
    averageScore = parseFloat((totalScore / attempts.length).toFixed(1));
  }

  // Get count of upcoming exams
  const now = new Date().toISOString();
  const { count: upcomingExams, error: upcomingError } = await supabase
    .from('exam_attempts')
    .select('*', { count: 'exact', head: true })
    .eq('student_id', user.id)
    .lt('start_time', now)
    .gt('end_time', now);

  if (upcomingError) {
    console.error('Error counting upcoming exams:', upcomingError);
  }

  // Get count of completed exams
  const { count: completedExams, error: completedError } = await supabase
    .from('exam_attempts')
    .select('*', { count: 'exact', head: true })
    .eq('student_id', user.id)
    .not('submitted_at', 'is', null);

  if (completedError) {
    console.error('Error counting completed exams:', completedError);
  }

  return {
    totalExams: totalExams || 0,
    averageScore,
    upcomingExams: upcomingExams || 0,
    completedExams: completedExams || 0
  };
}
