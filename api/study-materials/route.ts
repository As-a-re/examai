import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export const dynamic = 'force-dynamic';

/**
 * Create Supabase client for Route Handlers (Next.js 14+ safe)
 */
async function getSupabase() {
  const cookieStore = await cookies();

  return createServerClient(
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
}

/**
 * GET /api/study-materials
 * ?tutor_id=xxx
 * ?subject_id=xxx
 */
export async function GET(request: Request) {
  const supabase = await getSupabase();

  const { searchParams } = new URL(request.url);
  const tutorId = searchParams.get('tutor_id');
  const subjectId = searchParams.get('subject_id');

  try {
    let query = supabase
      .from('study_materials')
      .select(`
        *,
        tutor:profiles(id, first_name, last_name, email),
        subject:subjects(*)
      `);

    if (tutorId) {
      query = query.eq('tutor_id', tutorId);
    }

    if (subjectId) {
      query = query.eq('subject_id', subjectId);
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    });

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching study materials:', error);
    return NextResponse.json(
      { error: 'Failed to fetch study materials' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/study-materials
 */
export async function POST(request: Request) {
  const supabase = await getSupabase();

  try {
    // Auth check
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Role check
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    if (profile?.role !== 'tutor') {
      return NextResponse.json(
        { error: 'Only tutors can create study materials' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const title = formData.get('title') as string | null;
    const description = formData.get('description') as string | null;
    const subjectId = formData.get('subjectId') as string | null;
    const file = formData.get('file') as File | null;

    if (!title || !subjectId) {
      return NextResponse.json(
        { error: 'Title and subject are required' },
        { status: 400 }
      );
    }

    let fileUrl = '';
    let fileType = '';

    // Upload file if provided
    if (file) {
      const fileExt = file.name.split('.').pop();
      const filePath = `${session.user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('study-materials')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('study-materials')
        .getPublicUrl(filePath);

      fileUrl = data.publicUrl;
      fileType = file.type;
    }

    // Insert record
    const { data: material, error: insertError } = await supabase
      .from('study_materials')
      .insert({
        tutor_id: session.user.id,
        subject_id: subjectId,
        title,
        description,
        file_url: fileUrl,
        file_type: fileType,
      })
      .select(`
        *,
        tutor:profiles(id, first_name, last_name, email),
        subject:subjects(*)
      `)
      .single();

    if (insertError) throw insertError;

    return NextResponse.json(material, { status: 201 });
  } catch (error) {
    console.error('Error creating study material:', error);
    return NextResponse.json(
      { error: 'Failed to create study material' },
      { status: 500 }
    );
  }
}
