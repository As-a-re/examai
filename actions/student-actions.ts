'use server'

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'

export async function createStudent(email: string, name: string) {
  const cookieStore = await cookies();
  
  try {
    // Create regular client for database operations
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) { return cookieStore.get(name)?.value; },
          set(name: string, value: string, options: any) {
            cookieStore.set({ name, value, ...options });
          },
          remove(name: string, options: any) {
            cookieStore.set({ name, value: '', ...options });
          }
        }
      }
    );

    // Get current session
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return { success: false, message: 'No active session found' };
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable');
    }

    // Create admin client for auth operations
    const adminClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceKey,
      {
        cookies: {
          get() { return ''; },
          set() {},
          remove() {}
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Normalize email
    const normalizedEmail = email.toLowerCase().trim();

    // Check if user exists in auth using listUsers with email filter
    const { data: { users }, error: listUsersError } = await adminClient.auth.admin.listUsers();
    
    if (listUsersError) {
      console.error('Error listing users:', listUsersError);
      throw new Error('Failed to check existing users');
    }

    const existingAuthUser = users?.find(user => user.email?.toLowerCase() === normalizedEmail) || null;
    let userId: string;

    if (existingAuthUser) {
      // User exists in auth
      userId = existingAuthUser.id;
      
      // Check if user exists in students table
      const { data: existingStudent } = await supabase
        .from('students')
        .select('id')
        .eq('id', userId)
        .single();

      if (existingStudent) {
        return {
          success: false,
          message: 'A student with this email already exists in the system.'
        };
      }
    } else {
      // User doesn't exist in auth - create new user
      const password = Math.random().toString(36).slice(-10);
      const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { name }
      });

      if (authError) {
        console.error('Error creating auth user:', authError);
        return {
          success: false,
          message: authError.message.includes('already registered') 
            ? 'A user with this email already exists' 
            : 'Failed to create user account'
        };
      }
      userId = authData.user.id;
    }

    // Add to students table
    const { error: profileError } = await supabase
      .from('students')
      .insert([{ 
        id: userId,
        email: normalizedEmail,
        name,
        tutor_id: session.user.id
      }]);

    if (profileError) {
      console.error('Error adding to students table:', profileError);
      // If the error is because the user already exists, we can still proceed
      if (!profileError.message.includes('duplicate key')) {
        throw new Error('Failed to create student profile');
      }
    }

    // Send password reset email
    const { data: resetData, error: resetError } = await supabase.auth.resetPasswordForEmail(
      normalizedEmail,
      {
        redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/update-password`
      }
    );

    if (resetError) {
      console.error('Error sending password reset email:', resetError);
      return {
        success: true,
        message: 'Student created but failed to send password reset email. Please ask them to reset their password.'
    };
    }

    revalidatePath('/tutor/students');
    return { 
      success: true, 
      message: 'Student created successfully. They will receive an email to set their password.' 
    };

  } catch (error) {
    console.error('Error in createStudent:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Failed to create student' 
    };
  }
}
