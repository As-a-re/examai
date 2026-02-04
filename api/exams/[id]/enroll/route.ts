import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const resolvedParams = await params;
    const examId = resolvedParams.id;

    const requestBody = await request.json();
    console.log('Received request body:', requestBody); 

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

    const studentEmails = Array.isArray(requestBody) 
    ? requestBody 
    : requestBody.studentEmails || [];

    console.log('Processed studentEmails:', studentEmails);


    if (!Array.isArray(studentEmails)) {
  console.error('Invalid studentEmails format:', studentEmails);
  return NextResponse.json(
    { error: 'studentEmails must be an array of email strings' },
    { status: 400 }
    );
  }

    // Verify user is authenticated and get their ID
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Verify the exam exists and user is the tutor
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .select('id, tutor_id')
      .eq('id', examId)
      .single();

    if (examError || !exam) {
      return NextResponse.json(
        { error: 'Exam not found' },
        { status: 404 }
      );
    }

    if (exam.tutor_id !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    // Look up user IDs for the provided emails
    const { data: users, error: usersError } = await supabase
      .from('students')
      .select('id, email')
      .in('email', studentEmails);

    if (usersError) {
      console.error('Error looking up users:', usersError);
      throw usersError;
    }

    // Create a map of email to user ID
    const emailToUserId = new Map(users.map(user => [user.email, user.id]));

    // Prepare enrollments with user IDs
    const enrollments = studentEmails
      .filter((email: string) => emailToUserId.has(email))
      .map((email: string) => ({
        exam_id: examId,
        student_id: emailToUserId.get(email)
      }));

    if (enrollments.length === 0) {
      return NextResponse.json(
        { error: 'No valid student emails provided' },
        { status: 400 }
      );
    }

    // Insert enrollments
    const { data, error } = await supabase
      .from('exam_enrollments')
      .upsert(enrollments, { onConflict: 'exam_id,student_id' })
      .select();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      count: data?.length ?? 0,
      enrolledEmails: enrollments.map((e: { student_id: string }) => {
        const email = Array.from(emailToUserId.entries())
          .find(([_, id]) => id === e.student_id)?.[0];
        return email;
      })
    });

  } catch (error) {
    console.error('Enrollment error:', error);
    return NextResponse.json(
      { error: 'Failed to enroll students' },
      { status: 500 }
    );
  }
}