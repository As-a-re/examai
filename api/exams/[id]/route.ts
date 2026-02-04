import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/utils/auth-utils';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

/**
 * GET /api/exams/[id]
 */
export async function GET(
  request: Request,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {

  const resolvedParams = await Promise.resolve(params);
  const { id } = resolvedParams;

  if (!id) {
    return NextResponse.json({ error: 'Exam ID is required' }, { status: 400 });
  }

  // 2️⃣ Check authentication
  const authResponse = await requireAuth();
  if (authResponse instanceof NextResponse) return authResponse;

  const { user } = authResponse;

  // 3️⃣ Create Supabase SSR client
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {}, // read-only in this route
        remove() {},
      },
    }
  );

  try {
    // 4️⃣ Fetch exam with nested relationships
    const { data, error } = await supabase
      .from('exams')
      .select(`
        *,
        tutor:profiles!exams_tutor_id_fkey(id, first_name, last_name, email),
        subject:subjects(*),
        sections:exam_sections(*, questions(*, options:question_options(*)))
      `)
      .eq('id', id)
      .single();

    if (error) throw error;

    // 5️⃣ Authorization check
    if (data.tutor_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized to access this exam' }, { status: 403 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching exam:', error);
    return NextResponse.json({ error: 'Failed to fetch exam' }, { status: 500 });
  }
}
