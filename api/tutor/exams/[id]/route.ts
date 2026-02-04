// app/api/tutor/exams/[id]/route.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    // Properly await the params
    const { id: examId } = await Promise.resolve(params)
    
    if (!examId) {
      return new NextResponse(
        JSON.stringify({ error: 'Exam ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value
          },
          set(name: string, value: string, options: any) {
            cookieStore.set({ name, value, ...options })
          },
          remove(name: string, options: any) {
            cookieStore.set({ name, value: '', ...options })
          },
        },
      }
    )

    // Rest of your code remains the same...
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      return new NextResponse(
        JSON.stringify({ error: 'Unauthorized' }), 
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Verify the exam exists and belongs to the current user
    const { data: examData, error: fetchError } = await supabase
      .from('exams')
      .select('id, tutor_id')
      .eq('id', examId)
      .single()

    if (fetchError || !examData) {
      return new NextResponse(
        JSON.stringify({ error: 'Exam not found' }), 
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    }

    if (examData.tutor_id !== session.user.id) {
      return new NextResponse(
        JSON.stringify({ error: 'Forbidden' }), 
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Delete the exam
    const { error: deleteError } = await supabase
      .from('exams')
      .delete()
      .eq('id', examId)

    if (deleteError) {
      console.error('Error deleting exam:', deleteError)
      return new NextResponse(
        JSON.stringify({ error: 'Failed to delete exam' }), 
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    return new NextResponse(
      JSON.stringify({ success: true }), 
      { 
        status: 200, 
        headers: { 'Content-Type': 'application/json' } 
      }
    )
  } catch (error) {
    console.error('Error in DELETE /api/tutor/exams/[id]:', error)
    return new NextResponse(
      JSON.stringify({ error: 'Internal Server Error' }), 
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}