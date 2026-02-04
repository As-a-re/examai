import { NextResponse } from 'next/server'
import { getSupabaseServiceRole } from '@/lib/supabase/client'

interface SignupPayload {
  institution?: {
    name: string
    email: string
  }
  tutor: {
    first_name: string
    last_name: string
    email: string
    password: string
  }
  subjects: string[]
  students: Array<{
    first_name: string
    last_name: string
    email: string
  }>
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SignupPayload

    if (!body?.tutor || !body?.tutor.email || !body?.tutor.password) {
      return NextResponse.json({ error: 'Missing tutor credentials' }, { status: 400 })
    }

    const supabase = getSupabaseServiceRole()

    // 1) Create Tutor user (Auth) with provided password
    const tutorRes = await supabase.auth.admin.createUser({
      email: body.tutor.email,
      password: body.tutor.password,
      email_confirm: true,
      user_metadata: {
        first_name: body.tutor.first_name,
        last_name: body.tutor.last_name,
        role: 'tutor',
      },
    })

    if (tutorRes.error) {
      return NextResponse.json({ error: tutorRes.error.message }, { status: 400 })
    }

    const tutorUser = tutorRes.data.user
    if (!tutorUser) {
      return NextResponse.json({ error: 'Failed to create tutor user' }, { status: 500 })
    }

    // 2) Ensure tutor profile role and names (trigger creates a default profile)
    const { error: profileErr } = await supabase
      .from('profiles')
      .update({
        first_name: body.tutor.first_name,
        last_name: body.tutor.last_name,
        role: 'tutor',
      })
      .eq('id', tutorUser.id)

    if (profileErr) {
      return NextResponse.json({ error: profileErr.message }, { status: 400 })
    }

    // 3) Upsert Institution if provided, and link to tutor profile
    let institutionId: string | null = null
    if (body.institution?.name) {
      const { data: inst, error: instErr } = await supabase
        .from('institutions')
        .upsert({ name: body.institution.name, email: body.institution.email || null }, { onConflict: 'name' })
        .select('id')
        .single()
      if (instErr) {
        return NextResponse.json({ error: `Institution upsert failed: ${instErr.message}` }, { status: 400 })
      }
      institutionId = inst?.id || null
      if (institutionId) {
        await supabase
          .from('profiles')
          .update({ institution_id: institutionId })
          .eq('id', tutorUser.id)
      }
    }

    // 4) Upsert Subjects
    const subjects = (body.subjects || [])
      .map((s) => s?.trim())
      .filter((s): s is string => !!s)

    if (subjects.length > 0) {
      // Upsert one by one to respect unique(name)
      for (const name of subjects) {
        const { error: subjErr } = await supabase
          .from('subjects')
          .upsert({ name }, { onConflict: 'name' })
        if (subjErr) {
          return NextResponse.json({ error: `Subject upsert failed: ${subjErr.message}` }, { status: 400 })
        }
      }
    }

    // 5) Create Students (Auth) and let trigger create profiles; then update names if needed
    const createdStudents: Array<{ id: string; email: string }> = []
    for (const s of body.students || []) {
      if (!s?.email) continue
      const password = Math.random().toString(36).slice(-10) + 'A1!'

      const res = await supabase.auth.admin.createUser({
        email: s.email,
        password,
        email_confirm: false,
        user_metadata: {
          first_name: s.first_name,
          last_name: s.last_name,
          role: 'student',
        },
      })

      if (res.error) {
        // Skip duplicates; surface other errors
        if (res.error.message?.toLowerCase().includes('already registered')) {
          continue
        }
        return NextResponse.json({ error: `Student ${s.email}: ${res.error.message}` }, { status: 400 })
      }

      const user = res.data.user
      if (user) {
        createdStudents.push({ id: user.id, email: s.email })
        await supabase
          .from('profiles')
          .update({ first_name: s.first_name, last_name: s.last_name, role: 'student' })
          .eq('id', user.id)
      }
    }

    return NextResponse.json({
      success: true,
      tutor_id: tutorUser.id,
      students_created: createdStudents.length,
      subjects_count: subjects.length,
      institution_id: institutionId,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Unexpected error' }, { status: 500 })
  }
}
