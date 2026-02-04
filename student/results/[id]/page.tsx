"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

interface AnswerVM {
  questionId: string
  correct?: boolean | null
  marksAwarded?: number
  maxMarks?: number
  type?: string
}

export default function StudentResults({ params }: { params: { id: string } }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [examTitle, setExamTitle] = useState('')
  const [endTime, setEndTime] = useState<string | null>(null)
  const [totalScore, setTotalScore] = useState(0)
  const [maxScore, setMaxScore] = useState(0)
  const [answers, setAnswers] = useState<AnswerVM[]>([])

  useEffect(() => {
    const load = async () => {
      setError(null)
      try {
        const res = await fetch(`/api/exam-attempts/${params.id}`, { credentials: 'include' })
        if (!res.ok) throw new Error('Failed to fetch attempt')
        const data = await res.json()
        setExamTitle(data?.exam?.title || 'Exam')
        setEndTime(data?.end_time || null)
        const totalMarks = Number(data?.exam?.total_marks || 0)
        setMaxScore(totalMarks)
        setTotalScore(Number(data?.total_score || 0))

        // Build answers VM. For MCQs we can determine correctness directly.
        const flatQuestions = (data?.exam?.sections || [])
          .flatMap((s: any) => s.questions || [])

        const qById: Record<string, any> = {}
        for (const q of flatQuestions) qById[q.id] = q

        const mapped: AnswerVM[] = (data?.answers || []).map((a: any) => {
          const q = qById[a.question_id]
          let correct: boolean | null = null
          let max = 0
          let type = q?.question_type
          if (q) {
            max = Number(q.marks || 0)
            if (a.selected_option_id && Array.isArray(q.options)) {
              const sel = q.options.find((op: any) => op.id === a.selected_option_id)
              correct = sel ? !!sel.is_correct : null
            }
          }
          return {
            questionId: a.question_id,
            correct,
            marksAwarded: Number(a.marks_awarded || 0),
            maxMarks: max,
            type,
          }
        })
        setAnswers(mapped)
      } catch (e: any) {
        setError(e?.message || 'Failed to load result')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [params.id])

  const percentage = useMemo(() => {
    if (!maxScore) return 0
    return Math.round((totalScore / maxScore) * 100)
  }, [totalScore, maxScore])

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Exam Results</h1>
          <Link href="/student/exams">
            <Button variant="outline" className="border-border bg-transparent">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Exams
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading && <div className="text-sm text-muted-foreground mb-6">Loading result...</div>}
        {error && <div className="text-sm text-destructive mb-6">{error}</div>}

        {/* Summary */}
        <Card className="bg-gradient-to-br from-primary/20 to-primary/10 border-primary/30 p-8 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-2">{examTitle}</h2>
              {endTime && (
                <p className="text-muted-foreground mb-6">Exam completed on {new Date(endTime).toLocaleString()}</p>
              )}
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-muted-foreground text-sm mb-1">Status</p>
                  <p className={`text-2xl font-bold ${percentage >= 50 ? 'text-green-400' : 'text-red-400'}`}>
                    {percentage >= 50 ? 'Passed' : 'Failed'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center">
              <div className="text-center">
                <div className="text-6xl font-bold text-primary mb-2">{percentage}%</div>
                <p className="text-muted-foreground mb-2">
                  {totalScore} out of {maxScore} marks
                </p>
                <div className="w-32 h-1 bg-secondary rounded-full mx-auto overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${percentage}%` }} />
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Question Details */}
        <Card className="bg-card border-border p-6 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Question Details</h3>
          <div className="space-y-3">
            {answers.map((r, idx) => (
              <div key={r.questionId} className="p-4 border border-border rounded-lg hover:bg-secondary/50 transition">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-foreground">Question {idx + 1}</h4>
                    <p className="text-sm text-muted-foreground">{(r.type || '').replace('_', ' ') || 'Question'}</p>
                  </div>
                  <span className={`px-3 py-1 rounded text-xs font-medium ${
                    r.correct === true
                      ? 'bg-green-500/20 text-green-300'
                      : r.correct === false
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-yellow-500/20 text-yellow-300'
                  }`}>
                    {r.correct === true ? 'Correct' : r.correct === false ? 'Incorrect' : 'Pending'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">Score: {r.marksAwarded ?? 0} / {r.maxMarks ?? 0}</p>
              </div>
            ))}
            {answers.length === 0 && (
              <p className="text-sm text-muted-foreground">No answers data available.</p>
            )}
          </div>
        </Card>
      </main>
    </div>
  )
}
