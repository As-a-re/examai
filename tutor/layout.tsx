import { ReactNode } from 'react';
import { ProtectedRoute } from '@/components/protected-route';
import { TutorSidebar } from '@/components/tutor/tutor-sidebar';

export default function TutorLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['tutor']}>
      <div className="flex h-screen bg-background">
        <TutorSidebar />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  );
}
