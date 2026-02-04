'use client';

import { Button } from '@/components/ui/button';
import { usePublishExam } from '@/hooks/useExamPublish';
import { Loader2 } from 'lucide-react';

interface PublishExamButtonProps {
  examId: string;
  isPublished: boolean;
  onPublish?: () => void;
}

export function PublishExamButton({ examId, isPublished, onPublish }: PublishExamButtonProps) {
  const { mutate: publishExam, isPending } = usePublishExam();

  const handlePublish = () => {
    if (!examId) {
      console.error('No exam ID provided');
      return;
    }

    if (window.confirm('Are you sure you want to publish this exam? This action cannot be undone.')) {
      publishExam(examId, {
        onSuccess: () => {
          onPublish?.();
        },
      });
    }
  };

  if (isPublished) {
    return (
      <Button variant="outline" disabled className="bg-green-100 text-green-800">
        Published
      </Button>
    );
  }

  return (
    <Button
      onClick={handlePublish}
      disabled={isPending}
      variant="default"
    >
      {isPending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Publishing...
        </>
      ) : (
        'Publish Exam'
      )}
    </Button>
  );
}
