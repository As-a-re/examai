import { ReactNode } from 'react';
import { ProtectedRoute } from '@/components/protected-route';
import { StudentSidebar } from '@/components/student/student-sidebar';

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['student']}>
      <div className="flex h-screen bg-background">
        <StudentSidebar />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  );
}
