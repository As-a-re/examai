'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useEnrollStudents, useExamEnrollments } from '@/hooks/useExamEnrollment'
import { Loader2, Plus } from 'lucide-react'

interface EnrollStudentsDialogProps {
  examId: string
  onEnrolled?: () => void
}

export function EnrollStudentsDialog({
  examId,
  onEnrolled,
}: EnrollStudentsDialogProps) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [emails, setEmails] = useState<string[]>([])

  const { mutate: enrollStudents, isPending } = useEnrollStudents(examId)
  const { data: enrollments } = useExamEnrollments(examId)

  const handleAddEmail = () => {
    if (
      email &&
      !emails.includes(email) &&
      !enrollments?.some(
        (e: { student: { email: string } }) =>
          e.student.email === email
      )
    ) {
      setEmails([...emails, email])
      setEmail('')
    }
  }

  const handleSubmit = () => {
    enrollStudents(emails, {
      onSuccess: () => {
        setEmails([])
        setOpen(false)
        onEnrolled?.()
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Add Students
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enroll Students</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="Student email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddEmail()}
            />
            <Button onClick={handleAddEmail}>Add</Button>
          </div>

          {emails.length > 0 && (
            <div className="space-y-2">
              <h4>Students to enroll:</h4>
              <ul className="space-y-1">
                {emails.map((email, i) => (
                  <li
                    key={i}
                    className="flex justify-between items-center p-2 bg-muted rounded"
                  >
                    {email}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setEmails(emails.filter((_, idx) => idx !== i))
                      }
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={emails.length === 0 || isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enrolling...
                </>
              ) : (
                'Enroll Students'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
