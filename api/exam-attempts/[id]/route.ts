import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface QuestionOption {
  id: string;
  is_correct: boolean;
  question: {
    marks: number;
  };
}

// GET /api/exam-attempts/[id] - Get a specific exam attempt
export async function GET(
  request: Request,
  context: { params: { id: string } }
) {
  const { id } = await context.params;
  const cookieStore = await cookies();
  const supabase = createServerClient(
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
    // Verify user is authenticated
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Get the exam attempt with all related data
    const { data, error } = await supabase
      .from('exam_attempts')
      .select(`
        *,
        exam:exams(
          *,
          tutor:profiles(id, first_name, last_name, email),
          subject:subjects(*),
          sections:exam_sections(
            *,
            questions(
              *,
              options:question_options(*)
            )
          )
        ),
        answers:student_answers(
          *,
          question:questions(*, options:question_options(*))
        )
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    // Verify the user has permission to view this attempt
    if (data.student_id !== user.id && !user.app_metadata.roles?.includes('tutor')) {
      return NextResponse.json(
        { error: 'You do not have permission to view this attempt' },
        { status: 403 }
      );
    }
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching exam attempt:', error);
    return NextResponse.json(
      { error: 'Failed to fetch exam attempt' },
      { status: 500 }
    );
  }
}

// PUT /api/exam-attempts/[id] - Update an exam attempt (submit answers, finish attempt, etc.)
export async function PUT(
  request: Request,
  context: { params: { id: string } } 
) {
  const { id } = await context.params;
  const cookieStore = await cookies();
  const supabase = createServerClient(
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
    // Verify user is authenticated
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Get the request data
    const requestData = await request.json();
    const { action, answers } = requestData;
    
    // Get the current attempt with exam data
    const { data: attempt, error: attemptError } = await supabase
      .from('exam_attempts')
      .select(`
        *,
        exam:exams(
          passing_marks
        )
      `)
      .eq('id', id)
      .single();
    
    if (attemptError) throw attemptError;
    
    // Verify the user has permission to update this attempt
    if (attempt.student_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only update your own exam attempts' },
        { status: 403 }
      );
    }
    
    // Handle different actions
    if (action === 'submit_answers' && Array.isArray(answers)) {
      // Save student answers
      const answersToInsert = answers.map((answer: any) => ({
        attempt_id: id,
        question_id: answer.questionId,
        selected_option_id: answer.selectedOptionId,
        answer_text: answer.answerText,
        marks_awarded: 0, // Will be calculated later
        feedback: ''
      }));
      
      const { error: insertError } = await supabase
        .from('student_answers')
        .upsert(answersToInsert, { onConflict: 'attempt_id,question_id' });
      
      if (insertError) throw insertError;
      
      return NextResponse.json({ success: true });
      
    } else if (action === 'submit_attempt') {
      // Fetch all answers for this attempt
      const { data: answers, error: answersError } = await supabase
        .from('student_answers')
        .select('*')
        .eq('attempt_id', id);
      
      if (answersError) throw answersError;
      
      let totalScore = 0;
      
      if (answers && answers.length > 0) {
        // Process each answer
        for (const answer of answers) {
          if (answer.selected_option_id) {
            // Get the selected option with its question's marks
            const { data: option, error: optionError } = await supabase
              .from('question_options')
              .select('is_correct, questions(marks)')
              .eq('id', answer.selected_option_id)
              .single<QuestionOption>();
            
            if (!optionError && option && option.is_correct) {
              // Safely access the marks, defaulting to 0 if undefined
              const marks = option.question?.marks || 0;
              totalScore += marks;
            }
          }
          // For essay questions or other types, add additional logic here
        }
      }
      
      // Update the attempt with the calculated score
      const { data: finalAttempt, error: updateError } = await supabase
        .from('exam_attempts')
        .update({
          status: 'submitted',
          end_time: new Date().toISOString(),
          total_score: totalScore,
          is_passed: totalScore >= (attempt.exam?.passing_marks || 0)
        })
        .eq('id', id)
        .select()
        .maybeSingle();
      
      if (updateError) throw updateError;
      
      return NextResponse.json(finalAttempt);
      
    } else {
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
