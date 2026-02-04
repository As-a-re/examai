import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/supabase';

type ExamWithRelations = Database['public']['Tables']['exams']['Row'] & {
  subject: Database['public']['Tables']['subjects']['Row'] | null;
  sections: Array<{
    id: string;
    questions: Array<{ id: string }>;
  }>;
};

export async function GET() {
  const cookieStore = await cookies();
  
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: any) {
          cookieStore.set({ name, value: '', ...options });
        },
      },
    }
  );

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data: exams, error } = await supabase
      .from('exams')
      .select(`
        *,
        subject:subjects(*),
        sections:exam_sections(
          id,
          questions:questions(id)
        )
      `)
      .eq('tutor_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const formattedExams = (exams as unknown as ExamWithRelations[]).map((exam) => ({
      id: exam.id,
      title: exam.title,
      description: exam.description,
      subject: exam.subject,
      durationMinutes: exam.duration_minutes,
      status: exam.status,
      questionCount: (exam.sections || []).reduce(
        (count, section) => count + ((section.questions?.length) || 0), 
        0
      ),
      createdAt: exam.created_at,
      updatedAt: exam.updated_at,
    }));

    return NextResponse.json(formattedExams);
  } catch (error) {
    console.error('Error fetching tutor exams:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
