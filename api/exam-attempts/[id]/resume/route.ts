import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(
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
        },
      },
    }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Not authenticated' },
      { status: 401 }
    );
  }

  const { data: attempt, error } = await supabase
    .from('exam_attempts')
    .update({
      status: 'in_progress',
      // Reset the started_at to now
      started_at: new Date().toISOString()
    })
    .eq('id', params.id)
    .eq('student_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('Error resuming attempt:', error);
    return NextResponse.json(
      { error: 'Failed to resume exam attempt' },
      { status: 500 }
    );
  }

  return NextResponse.json(attempt);
}
