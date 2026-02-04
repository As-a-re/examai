'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

export interface UserProfile {
  id: string
  email: string
  first_name: string
  last_name: string
  notification_preferences?: {
    exam_reminders: boolean
    new_materials: boolean
    results_published: boolean
  }
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const cookieStore = cookies()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, first_name, last_name, notification_preferences')
    .eq('id', userId)
    .single()

  if (error) {
    console.error('Error fetching user profile:', error)
    return null
  }

  return {
    ...data,
    notification_preferences: {
      exam_reminders: true,
      new_materials: true,
      results_published: true,
      ...data.notification_preferences
    }
  }
}

export async function updateUserProfile(userId: string, updates: Partial<UserProfile>) {
  const cookieStore = cookies()
  const supabase = await createClient()

  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)

  if (error) {
    console.error('Error updating user profile:', error)
    throw error
  }

  revalidatePath('/student/settings')
  return { success: true }
}

export async function updateUserPassword(currentPassword: string, newPassword: string) {
  const cookieStore = cookies()
  const supabase = await createClient()

  // First, verify the current password
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: (await supabase.auth.getUser()).data.user?.email || '',
    password: currentPassword,
  })

  if (signInError) {
    throw new Error('Current password is incorrect')
  }

  // Update the password
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  })

  if (updateError) {
    throw new Error('Failed to update password')
  }

  return { success: true }
}
