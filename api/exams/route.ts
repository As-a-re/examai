import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/utils/auth-utils';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

// GET /api/exams
export async function GET(request: Request) {
  // 1️⃣ Create Supabase client
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {},
        remove() {},
      },
    }
  );

  try {
    const { searchParams } = new URL(request.url);
    const tutorId = searchParams.get('tutor_id');
    const studentId = searchParams.get('student_id');

    let query = supabase
      .from('exams')
      .select(`
        *,
        tutor:profiles!exams_tutor_id_fkey(id, first_name, last_name, email),
        subject:subjects(*),
        sections:exam_sections(
          *,
          questions(
            *,
            options:question_options(*)
          )
        )
      `);

    if (tutorId) {
      // If tutor_id is provided, return all their exams
      query = query.eq('tutor_id', tutorId);
    } else if (studentId) {
      // If student_id is provided, return only unpublished exams they haven't taken
      const { data: completedExams, error } = await supabase
        .from('exam_attempts')
        .select('exam_id')
        .eq('student_id', studentId);

      if (error) throw error;

      const completedIds = completedExams?.map(e => e.exam_id) ?? [];
      query = query
        .eq('status', 'published')
        .not('id', 'in', `(${completedIds.join(',')})`);
    } else {
      // Default: return only published exams
      query = query.eq('status', 'published');
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching exams:', error);
    return NextResponse.json(
      { error: 'Failed to fetch exams' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/exams
 * Only tutors can create exams
 */
export async function POST(request: Request) {
  // 1️⃣ Authenticate user
  const authResponse = await requireAuth();
  if (authResponse instanceof NextResponse) return authResponse;

  const { user } = authResponse;

  // 2️⃣ Create Supabase SSR client
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {},
        remove() {},
      },
    }
  );

  try {
    // 3️⃣ Verify tutor role
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profileError) throw profileError;

    if (profile?.role !== 'tutor') {
      return NextResponse.json(
        { error: 'Only tutors can create exams' },
        { status: 403 }
      );
    }

    // 4️⃣ Read exam data from request
    const examData = await request.json();

    // 5️⃣ Insert exam
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .insert({
        tutor_id: user.id,
        title: examData.title,
        description: examData.description,
        duration_minutes: examData.duration,
        total_marks: examData.totalMarks,
        passing_marks: examData.passingMarks,
        status: examData.status ?? 'draft',
        start_time: examData.startTime,
        end_time: examData.endTime,
        subject_id: examData.subjectId,
      })
      .select()
      .single();

    if (examError) throw examError;

    // 6️⃣ Insert sections and questions
    for (const section of examData.sections ?? []) {
      const { data: sectionRow, error: sectionError } = await supabase
        .from('exam_sections')
        .insert({
          exam_id: exam.id,
          title: section.title,
          description: section.description,
          question_count: section.questionCount,
          marks_per_question: section.marksPerQuestion,
        })
        .select()
        .single();

      if (sectionError) throw sectionError;

      for (const question of section.questions ?? []) {
        const { data: questionRow, error: questionError } = await supabase
          .from('questions')
          .insert({
            section_id: sectionRow.id,
            question_text: question.text,
            question_type: question.type,
            marks: question.marks,
            difficulty: question.difficulty,
          })
          .select()
          .single();

        if (questionError) throw questionError;

        if (question.options?.length) {
          const { error: optionsError } = await supabase
            .from('question_options')
            .insert(
              question.options.map((o: any) => ({
                question_id: questionRow.id,
                option_text: o.text,
                is_correct: o.isCorrect ?? false,
              }))
            );

          if (optionsError) throw optionsError;
        }
      }
    }

    // 7️⃣ Return full exam with all relations
    const { data: fullExam, error: fullExamError } = await supabase
      .from('exams')
      .select(`
        *,
        tutor:profiles!exams_tutor_id_fkey(id, first_name, last_name, email),
        subject:subjects(*),
        sections:exam_sections(
          *,
          questions(
            *,
            options:question_options(*)
          )
        )
      `)
      .eq('id', exam.id)
      .single();

    if (fullExamError) throw fullExamError;

    return NextResponse.json(fullExam, { status: 201 });
  } catch (error) {
    console.error('Error creating exam:', error);
    return NextResponse.json(
      { error: 'Failed to create exam' },
      { status: 500 }
    );
  }
}
