"use client"

import { useEffect, useState, use } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Edit2, Share2, Eye, Download, ArrowLeft, Users, FileText, Clock } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { PublishExamButton } from '@/components/exam/PublishExamButton'
import { EnrollStudentsDialog } from '@/components/exam/EnrollStudentsDialog'

interface SectionVM { id: string; title: string; question_count: number; marks_per_question: number }
interface ExamVM {
  id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  total_marks: number;
  status: "draft" | "published" | "archived";
  sections: SectionVM[];
}

export default function ExamDetail() {
  const params = useParams()
  const examId =
  typeof params.id === 'string'
    ? params.id
    : undefined
  const [exam, setExam] = useState<ExamVM | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loading = !exam && !error

  useEffect(() => {
    if (!examId) return

    const load = async () => {
      setError(null)
      try {
        const res = await fetch(`/api/exams/${examId}`, { credentials: 'include' })
        if (!res.ok) throw new Error('Failed to fetch exam')
        const data = await res.json()
        // Expect sections as exam_sections
        const vm: ExamVM = {
          id: data.id,
          title: data.title,
          description: data.description,
          duration_minutes: data.duration_minutes,
          total_marks: data.total_marks,
          status: data.status,
          sections: (data.sections || data.exam_sections || []).map((s: any) => ({
            id: s.id,
            title: s.title,
            question_count: s.question_count,
            marks_per_question: Number(s.marks_per_question) || 0,
          })),
        }
        setExam(vm)
      } catch (e: any) {
        setError(e?.message || 'Failed to fetch exam')
      }
    }
    load()
  }, [examId])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "published":
        return "bg-green-500/20 text-green-300"
      case "draft":
        return "bg-yellow-500/20 text-yellow-300"
      case "completed":
        return "bg-blue-500/20 text-blue-300"
      default:
        return "bg-muted"
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="text-sm text-muted-foreground">Loading exam...</span>
      </div>
    )
  }

  if (error || !exam) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="text-sm text-destructive">{error || 'Exam not found'}</span>
      </div>
    )
  }

  const totalQuestions = exam.sections.reduce((a, s) => a + (s.question_count || 0), 0)

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Exam Details</h1>
          <Link href="/tutor/dashboard">
            <Button variant="outline" className="border-border bg-transparent">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Title Section */}
        <div className="mb-8">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-2">{exam.title}</h2>
              <p className="text-muted-foreground">{exam.description}</p>
            </div>
            <span className={`px-4 py-2 rounded-lg text-sm font-medium ${getStatusColor(exam.status)}`}>
              {exam.status.charAt(0).toUpperCase() + exam.status.slice(1)}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Total Questions</p>
                <p className="text-3xl font-bold text-foreground">{totalQuestions}</p>
              </div>
              <FileText className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Duration</p>
                <p className="text-3xl font-bold text-foreground">{exam.duration_minutes}m</p>
              </div>
              <Clock className="w-6 h-6 text-primary" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Total Marks</p>
                <p className="text-3xl font-bold text-foreground">{exam.total_marks}</p>
              </div>
              <FileText className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Students</p>
                <p className="text-3xl font-bold text-foreground">-</p>
              </div>
              <Users className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>
        </div>

        {/* Sections */}
        <Card className="bg-card border-border p-8 mb-8">
          <h3 className="text-2xl font-bold text-foreground mb-6">Exam Sections</h3>
          <div className="space-y-4">
            {exam.sections.map((section, idx) => (
              <div key={idx} className="p-4 border border-border rounded-lg hover:bg-secondary/50 transition">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-foreground">{section.title}</h4>
                    <p className="text-sm text-muted-foreground">
                      {section.question_count} questions • {(section.question_count * section.marks_per_question).toFixed(0)} marks
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-primary">
                      {exam.total_marks ? Math.round(((section.question_count * section.marks_per_question) / exam.total_marks) * 100) : 0}% of total
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Link href={`/tutor/exam/${exam.id}/edit`} className="flex-1">
            <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
              <Edit2 className="w-4 h-4 mr-2" />
              Edit Exam
            </Button>
          </Link>
          {exam.status === "draft" && (
            <PublishExamButton 
          examId={exam.id} 
          isPublished={false}
          onPublish={() => {
            // Refresh the page or update the UI as needed
            window.location.reload();
          }}
        />
          )}

          {exam.status === "published" && (
            <EnrollStudentsDialog 
              examId={exam.id}
              onEnrolled={() => {
                // Optionally refresh the page or update UI
                window.location.reload();
              }}
            />
          )}

          {exam.status === "published" && (
            <Button variant="outline" className="flex-1 border-border bg-transparent">
              <Eye className="w-4 h-4 mr-2" />
              View Responses
            </Button>
          )}
          <Button variant="outline" className="flex-1 border-border bg-transparent">
            <Download className="w-4 h-4 mr-2" />
            Export Data
          </Button>
        </div>
      </main>
    </div>
  )
}
