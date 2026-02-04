'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, BookOpen, FileText, BarChart2, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';

const navItems = [
  { name: 'Dashboard', href: '/student/dashboard', icon: Home },
  { name: 'My Exams', href: '/student/exams', icon: FileText },
  { name: 'Study Materials', href: '/student/materials', icon: BookOpen },
  { name: 'Results', href: '/student/results', icon: BarChart2 },
  { name: 'Settings', href: '/student/settings', icon: Settings },
];

export function StudentSidebar() {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    
    // Clear any client-side state if needed
    window.localStorage.removeItem('sb-<your-supabase-ref>-auth-token');
    
    // Redirect to root path
    window.location.href = '/';
  } catch (error) {
    console.error('Error signing out:', error);
  }
  };

  return (
    <div className="hidden md:flex md:flex-shrink-0">
      <div className="flex flex-col w-64 border-r border-border">
        <div className="flex flex-col flex-grow pt-5 pb-4 overflow-y-auto">
          <div className="flex items-center flex-shrink-0 px-4">
            <h1 className="text-xl font-bold">ExamPro</h1>
          </div>
          <div className="mt-5 flex-1 flex flex-col">
            <nav className="flex-1 px-2 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-foreground hover:bg-accent hover:text-accent-foreground',
                      'group flex items-center px-2 py-2 text-sm font-medium rounded-md'
                    )}
                  >
                    <Icon
                      className={cn(
                        isActive ? 'text-accent-foreground' : 'text-foreground',
                        'mr-3 flex-shrink-0 h-5 w-5'
                      )}
                      aria-hidden="true"
                    />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
        <div className="p-4 border-t border-border">
          <Button
          variant="ghost"
          className="w-full justify-start text-left"
          onClick={handleSignOut}
          >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
