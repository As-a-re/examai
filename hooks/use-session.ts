// lib/hooks/use-session.ts
import { useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../supabase/client';

interface Session {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
}

export function useSession(): Session {
  const [state, setState] = useState<Session>({
    user: null,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    let mounted = true;

    const getSession = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        
        if (error) throw error;
        if (!mounted) return;

        setState({
          user,
          isLoading: false,
          error: null,
        });
      } catch (error) {
        if (!mounted) return;
        
        setState({
          user: null,
          isLoading: false,
          error: error as Error,
        });
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;
        
        // Only update if we have a session and it's a sign in/out event
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
          setState({
            user: session?.user ?? null,
            isLoading: false,
            error: null,
          });
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return state;
}
