import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// GET /api/exam-attempts - Get exam attempts
// GET /api/exam-attempts - List exam attempts
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const examId = searchParams.get('exam_id');

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: {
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
    // Get the logged-in user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Fetch exam attempts for the user
    let query = supabase
      .from('exam_attempts')
      .select(`
        *,
        exam:exams(id, title, questions, passing_marks, subject:subjects(name))
      `)
      .eq('student_id', user.id)
      .order('start_time', { ascending: false });

    if (examId) query = query.eq('exam_id', examId);

    const { data: attempts, error: fetchError } = await query;
    if (fetchError) throw fetchError;

    // Parse exam questions and calculate percentage
    const formattedAttempts = (attempts || []).map((a: any) => {
      const examQuestions = Array.isArray(a.exam?.questions)
        ? a.exam.questions
        : JSON.parse(a.exam?.questions || '[]');

      const totalMarks = examQuestions.reduce((sum: number, q: any) => sum + (q.marks || 1), 0);
      const score = a.total_score || 0;
      const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

      return {
        id: a.id,
        exam_id: a.exam_id,
        title: a.exam?.title || 'Untitled Exam',
        subject_name: a.exam?.subject?.name || 'Unknown Subject',
        total_marks: totalMarks,
        score,
        status: a.status,
        submitted_at: a.end_time || a.start_time,
        is_passed: a.is_passed,
        percentage,
        end_time: a.end_time,
      };
    });

    // Compute summary stats
    const completedAttempts = formattedAttempts.filter((r: any) => 
    r.status === 'submitted' && r.end_time !== null
  );
  
  const completedCount = completedAttempts.length;
    const averageScore = completedCount > 0
      ? Math.round(completedAttempts.reduce((sum, r) => sum + r.percentage, 0) / completedCount)
      : 0;
    const passedCount = completedAttempts.filter(r => r.is_passed).length;

    return NextResponse.json({
      attempts: formattedAttempts,
      summary: {
        totalExams: formattedAttempts.length,
        completedExams: completedCount,
        averageScore,
        passedCount,
      }
    });

  } catch (error) {
    console.error('Error fetching exam attempts:', error);
    return NextResponse.json({ error: 'Failed to fetch exam attempts' }, { status: 500 });
  }
}

// POST /api/exam-attempts - Start a new exam attempt
// POST /api/exam-attempts - Start a new exam attempt
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        }
      }
    }
  );

  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { examId } = await request.json();
    if (!examId) return NextResponse.json({ error: 'Exam ID is required' }, { status: 400 });

    // Check for existing in-progress attempt
    const { data: existingAttempt } = await supabase
      .from('exam_attempts')
      .select('*')
      .eq('exam_id', examId)
      .eq('student_id', user.id)
      .eq('status', 'in_progress')
      .maybeSingle();

    if (existingAttempt) return NextResponse.json(existingAttempt);

    // Get exam details
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .select('*')
      .eq('id', examId)
      .single();

    if (examError || !exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });

    // Parse questions
    let questions: any[] = [];
    try {
      questions = Array.isArray(exam.questions) ? exam.questions : JSON.parse(exam.questions || '[]');
    } catch (e) {
      console.error('Error parsing exam questions:', e);
      return NextResponse.json({ error: 'Invalid exam questions format' }, { status: 500 });
    }

    if (questions.length === 0) return NextResponse.json({ error: 'This exam has no questions' }, { status: 400 });

    const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);

    // Create new attempt
    const { data: attempt, error: insertError } = await supabase
      .from('exam_attempts')
      .insert({
        exam_id: examId,
        student_id: user.id,
        status: 'in_progress',
        start_time: new Date().toISOString(),
        total_marks: totalMarks
      })
      .select(`*, exam:exams(*)`)
      .single();

    if (insertError) throw insertError;

    // Parse exam.questions before returning
    if (attempt.exam) {
      try {
        attempt.exam.questions = Array.isArray(attempt.exam.questions)
          ? attempt.exam.questions
          : JSON.parse(attempt.exam.questions || '[]');
      } catch (e) {
        console.error('Failed to parse exam questions for new attempt', attempt.id, e);
        attempt.exam.questions = [];
      }
    }

    return NextResponse.json(attempt);
  } catch (error) {
    console.error('Error starting exam attempt:', error);
    return NextResponse.json({ error: 'Failed to start exam attempt' }, { status: 500 });
  }
}

// PUT /api/exam-attempts/[id] - Update an exam attempt
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        }
      }
    }
  );

  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { action, answers } = await request.json();

    // Get the current attempt
    const { data: attempt, error: fetchError } = await supabase
      .from('exam_attempts')
      .select('*')
      .eq('id', params.id)
      .single();

    if (fetchError || !attempt) {
      return NextResponse.json(
        { error: 'Exam attempt not found' },
        { status: 404 }
      );
    }

    // Verify the user owns this attempt
    if (attempt.student_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Handle different actions
    switch (action) {
      case 'submit_answers':
        if (!Array.isArray(answers)) {
          return NextResponse.json(
            { error: 'Invalid answers format' },
            { status: 400 }
          );
        }

        // Save or update answers
        const { error: upsertError } = await supabase
          .from('student_answers')
          .upsert(
            answers.map((answer: any) => ({
              attempt_id: params.id,
              question_id: answer.questionId,
              selected_option_id: answer.selectedOptionId,
              answer_text: answer.answerText,
              updated_at: new Date().toISOString()
            })),
            { onConflict: 'attempt_id,question_id' }
          );

        if (upsertError) throw upsertError;

        return NextResponse.json({ success: true });

      case 'submit_attempt':
        // Update attempt status to submitted
        const { error: updateError } = await supabase
          .from('exam_attempts')
          .update({
            status: 'submitted',
            end_time: new Date().toISOString()
          })
          .eq('id', params.id);

        if (updateError) throw updateError;

        return NextResponse.json({ success: true });

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Error updating exam attempt:', error);
    return NextResponse.json(
      { error: 'Failed to update exam attempt' },
      { status: 500 }
    );
  }
}

// DELETE /api/exam-attempts/[id] - Delete an exam attempt
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        }
      }
    }
  );

  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Get the current attempt
    const { data: attempt, error: fetchError } = await supabase
      .from('exam_attempts')
      .select('*')
      .eq('id', params.id)
      .single();

    if (fetchError || !attempt) {
      return NextResponse.json(
        { error: 'Exam attempt not found' },
        { status: 404 }
      );
    }

    // Verify the user owns this attempt or is an admin
    if (attempt.student_id !== user.id) {
      // Check if user is admin
      const { data: adminCheck } = await supabase
        .from('students')
        .select('is_admin')
        .eq('id', user.id)
        .single();

      if (!adminCheck?.is_admin) {
        return NextResponse.json(
          { error: 'Forbidden' },
          { status: 403 }
        );
      }
    }

    // Delete the attempt
    const { error: deleteError } = await supabase
      .from('exam_attempts')
      .delete()
      .eq('id', params.id);

    if (deleteError) throw deleteError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting exam attempt:', error);
    return NextResponse.json(
      { error: 'Failed to delete exam attempt' },
      { status: 500 }
    );
  }
}
