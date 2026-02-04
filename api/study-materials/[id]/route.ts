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
 * GET /api/study-materials/[id]
 */
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await getSupabase();
  const { id } = params;

  try {
    const { data, error } = await supabase
      .from('study_materials')
      .select(`
        *,
        tutor:profiles(id, first_name, last_name, email),
        subject:subjects(*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching study material:', error);
    return NextResponse.json(
      { error: 'Study material not found' },
      { status: 404 }
    );
  }
}

/**
 * PUT /api/study-materials/[id]
 */
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await getSupabase();
  const { id } = params;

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

    // Ownership check
    const { data: existingMaterial, error } = await supabase
      .from('study_materials')
      .select('tutor_id, file_url')
      .eq('id', id)
      .single();

    if (error) throw error;

    if (existingMaterial.tutor_id !== session.user.id) {
      return NextResponse.json(
        { error: 'You can only update your own study materials' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const title = formData.get('title') as string | null;
    const description = formData.get('description') as string | null;
    const subjectId = formData.get('subjectId') as string | null;
    const file = formData.get('file') as File | null;

    let fileUrl = existingMaterial.file_url;
    let fileType: string | null = null;

    // Upload new file if provided
    if (file) {
      // Remove old file
      if (fileUrl) {
        const pathParts = fileUrl.split('/study-materials/');
        if (pathParts[1]) {
          await supabase.storage
            .from('study-materials')
            .remove([pathParts[1]]);
        }
      }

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

    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (title !== null) updateData.title = title;
    if (description !== null) updateData.description = description;
    if (subjectId !== null) updateData.subject_id = subjectId;
    if (file) {
      updateData.file_url = fileUrl;
      updateData.file_type = fileType;
    }

    const { data: updatedMaterial, error: updateError } = await supabase
      .from('study_materials')
      .update(updateData)
      .eq('id', id)
      .select(`
        *,
        tutor:profiles(id, first_name, last_name, email),
        subject:subjects(*)
      `)
      .single();

    if (updateError) throw updateError;

    return NextResponse.json(updatedMaterial);
  } catch (error) {
    console.error('Error updating study material:', error);
    return NextResponse.json(
      { error: 'Failed to update study material' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/study-materials/[id]
 */
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await getSupabase();
  const { id } = params;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data: existingMaterial, error } = await supabase
      .from('study_materials')
      .select('tutor_id, file_url')
      .eq('id', id)
      .single();

    if (error) throw error;

    if (existingMaterial.tutor_id !== session.user.id) {
      return NextResponse.json(
        { error: 'You can only delete your own study materials' },
        { status: 403 }
      );
    }

    if (existingMaterial.file_url) {
      const pathParts = existingMaterial.file_url.split('/study-materials/');
      if (pathParts[1]) {
        await supabase.storage
          .from('study-materials')
          .remove([pathParts[1]]);
      }
    }

    const { error: deleteError } = await supabase
      .from('study_materials')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting study material:', error);
    return NextResponse.json(
      { error: 'Failed to delete study material' },
      { status: 500 }
    );
  }
}
