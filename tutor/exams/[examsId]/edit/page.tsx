// app/tutor/exams/[examsId]/edit/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client'; // We'll create this
import { ExamForm } from '@/components/exam/ExamForm';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

interface Subject {
  id: string;
  name: string;
  description: string | null;
}

export default function EditExamPage() {
  const [exam, setExam] = useState<any>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const params = useParams();
  const examId = params.examsId as string;
  const supabase = createClient();

  useEffect(() => {
    const fetchExam = async () => {
      try {
        setLoading(true);
        
        // Get the current session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError || !session) {
          // This will trigger the middleware to redirect to /auth/signin
          router.refresh();
          return;
        }

        // Fetch the exam data
        const { data: examData, error: examError } = await supabase
          .from('exams')
          .select(`
            *,
            subject:subjects(*)
          `)
          .eq('id', examId)
          .single();

        if (examError) throw examError;

        // Check if the current user is the owner of the exam
        if (examData.tutor_id !== session.user.id) {
          throw new Error('You do not have permission to edit this exam');
        }

        setExam(examData);
      } catch (err) {
        console.error('Error fetching exam:', err);
        setError(err instanceof Error ? err.message : 'Failed to load exam');
        toast({
          title: 'Error',
          description: 'Failed to load exam. Please try again.',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchExam();
  }, [examId, router, supabase.auth]);

  const handleSuccess = () => {
    toast({
      title: 'Success',
      description: 'Exam updated successfully',
    });
    router.push('/tutor/exams');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Error</h1>
            <p className="text-muted-foreground">{error}</p>
          </div>
          <Button onClick={() => router.push('/tutor/exams')}>
            Back to Exams
          </Button>
        </div>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Exam not found</h1>
            <p className="text-muted-foreground">
              The requested exam could not be found.
            </p>
          </div>
          <Button onClick={() => router.push('/tutor/exams')}>
            Back to Exams
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Edit Exam</h1>
          <p className="text-muted-foreground">
            Update the details of your exam
          </p>
        </div>
      </div>
      
      <div className="bg-card rounded-lg border p-6">
        <ExamForm 
          initialData={exam} 
          subjects={subjects}
          isEditing={true} 
          onSuccess={handleSuccess}
        />
      </div>
    </div>
  );
}