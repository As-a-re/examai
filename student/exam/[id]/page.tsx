'use client'

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Clock, AlertCircle, Loader2 } from "lucide-react"
import { useParams, useRouter } from 'next/navigation'
import { toast } from "@/components/ui/use-toast"

type QuestionType = "mcq" | "short-answer" | "essay"

interface QuestionVM {
  id: string
  type: QuestionType
  text: string
  options?: string[]
  marks: number
  correctAnswer?: number
  explanation?: string
}

interface ExamVM {
  id: string
  title: string
  duration_minutes: number
  questions: QuestionVM[]
}

interface ExamAttempt {
  id: string
  exam_id: string
  student_id: string
  status: 'in_progress' | 'submitted' | 'graded'
  started_at: string
  end_time?: string
  total_marks: number
  exam: {
    id: string
    title: string
    duration_minutes: number
    questions: any[]
  }
}

export default function StudentExam() {
  const params = useParams()
  const router = useRouter()
  const examId = params?.id as string
  
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null)
  const [exam, setExam] = useState<ExamVM | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [timeLeft, setTimeLeft] = useState(0)
  const [answers, setAnswers] = useState<Record<string, { 
    selectedOptionId?: number | null; 
    answerText?: string | null 
  }>>({})
  const [showWarning, setShowWarning] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load attempt and exam
  useEffect(() => {
    if (!examId) return
    
    const loadExam = async () => {
      setError(null)
      setLoading(true)
      try {
        // Check for existing in-progress attempt
        const response = await fetch(`/api/exam-attempts?exam_id=${examId}`, {
          credentials: 'include'
        })
        
        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || 'Failed to load exam')
        }
        
        let attempts = await response.json()
        let attemptData = attempts?.[0]
        
        // If no in-progress attempt, start a new one
        if (!attemptData) {
          const startResponse = await fetch('/api/exam-attempts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ examId }),
            credentials: 'include'
          })
          
          if (!startResponse.ok) {
            const error = await startResponse.json()
            throw new Error(error.error || 'Failed to start exam')
          }
          
          attemptData = await startResponse.json()
        }
        
        setAttempt(attemptData)
        
        // Parse exam questions
        const examData = attemptData.exam
        const questions: QuestionVM[] = (examData.questions || []).map((q: any, index: number) => ({
          id: `q${index}`,
          type: q.type === 'essay' ? 'essay' : 'mcq',
          text: q.text,
          options: q.options,
          marks: q.marks || 1,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation
        }))
        
        const examVM: ExamVM = {
          id: examData.id,
          title: examData.title,
          duration_minutes: examData.duration_minutes,
          questions
        }
        
        setExam(examVM)
        
        // Calculate remaining time
        if (attemptData.status === 'in_progress' && examData.duration_minutes) {
          const endTime = new Date(attemptData.started_at)
          endTime.setMinutes(endTime.getMinutes() + examData.duration_minutes)
          const remaining = Math.ceil((endTime.getTime() - new Date().getTime()) / 1000)
          setTimeLeft(Math.max(0, remaining))
        }
        
      } catch (err: any) {
        console.error('Error loading exam:', err)
        setError(err.message || 'Failed to load exam')
      } finally {
        setLoading(false)
      }
    }
    
    loadExam()
  }, [examId])

  // Timer effect
  useEffect(() => {
    if (!timeLeft) return

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer)
          handleSubmit()
          return 0
        }
        return prev - 1
      })
      
      if (timeLeft <= 300) { // 5 minutes
        setShowWarning(true)
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft])

  const question = useMemo(() => exam?.questions[currentQuestion], [exam, currentQuestion])
  const minutes = Math.floor(timeLeft / 60)
  const seconds = timeLeft % 60

  const formatTime = (mins: number, secs: number) => {
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}` 
  }

  const handleAnswer = (payload: { selectedOptionId?: string | number | null; answerText?: string | null }) => {
  if (!question) return;
  setAnswers(prev => {
    const newAnswer = {
      selectedOptionId: payload.selectedOptionId !== undefined 
        ? (payload.selectedOptionId !== null ? Number(payload.selectedOptionId) : null)
        : prev[question.id]?.selectedOptionId ?? null,
      answerText: payload.answerText ?? prev[question.id]?.answerText ?? null,
    };
    return {
      ...prev,
      [question.id]: newAnswer,
    };
  });
  };

  const saveAnswers = async () => {
    if (!attempt || !question) return
    try {
      setSaving(true)
      const payload = Object.keys(answers).map((qid) => ({
        questionId: qid,
        selectedOptionId: answers[qid]?.selectedOptionId ?? null,
        answerText: answers[qid]?.answerText ?? null,
      }))
      
      if (payload.length) {
        const response = await fetch(`/api/exam-attempts/${attempt.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            action: 'submit_answers',
            answers: payload
          }),
          credentials: 'include'
        })
        
        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || 'Failed to save answers')
        }
      }
    } catch (err: any) {
      console.error('Error saving answers:', err)
      toast({
        title: "Error",
        description: err.message || "Failed to save answers",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = async () => {
    if (!attempt) return
    try {
      await saveAnswers()
      
      const response = await fetch(`/api/exam-attempts/${attempt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_attempt' }),
        credentials: 'include'
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to submit exam')
      }
      
      toast({
        title: "Success",
        description: "Your exam has been submitted successfully!",
      })
      
      router.push('/student/results')
    } catch (err: any) {
      console.error('Error submitting exam:', err)
      toast({
        title: "Error",
        description: err.message || "Failed to submit exam",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm text-muted-foreground">Loading exam...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive">{error}</p>
          <Button 
            onClick={() => window.location.reload()}
            className="mt-4"
          >
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (!exam || !question) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">No exam available.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">{exam.title}</h1>
            <p className="text-xs text-muted-foreground">
              Question {currentQuestion + 1} of {exam.questions.length}
            </p>
          </div>

          <div
            className={`flex items-center gap-3 px-4 py-2 rounded-lg ${
              showWarning ? "bg-red-500/20 text-red-300" : "bg-secondary text-foreground"
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="font-mono font-bold text-lg">{formatTime(minutes, seconds)}</span>
          </div>
        </div>
      </header>

      {showWarning && (
        <div className="bg-red-500/10 border-b border-red-500/30 px-4 py-3">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-red-300">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">Time is running out! Please complete your exam.</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Question Panel */}
          <div className="lg:col-span-2">
            <Card className="bg-card border-border p-8">
              {/* Question Header */}
              <div className="mb-6">
                <div className="flex items-start justify-between mb-2">
                  <h2 className="text-2xl font-bold text-foreground flex-1">Question {currentQuestion + 1}</h2>
                  <span className="text-sm font-medium text-primary bg-primary/20 px-3 py-1 rounded">
                    {question.marks} mark{question.marks !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="text-sm">
                    {question.type === "mcq" ? "Multiple Choice" : "Written Answer"}
                  </span>
                </div>
              </div>

              {/* Question Text */}
              <p className="text-lg text-foreground mb-8 leading-relaxed whitespace-pre-line">
                {question.text}
              </p>

              {/* Question Content */}
              {question.type === "mcq" && question.options && (
                <div className="space-y-3 mb-8">
                  {question.options.map((option, index) => (
                    <label
                      key={index}
                      className={`flex items-center p-4 border rounded-lg cursor-pointer transition ${
                        answers[question.id]?.selectedOptionId === index
                          ? "bg-primary/20 border-primary text-primary-foreground"
                          : "border-border hover:bg-secondary"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        checked={answers[question.id]?.selectedOptionId === index}
                        onChange={() => handleAnswer({ selectedOptionId: index })}
                        className="w-4 h-4"
                      />
                      <span className="ml-3 font-medium">{option}</span>
                    </label>
                  ))}
                </div>
              )}

              {question.type !== "mcq" && (
                <div className="mb-8">
                  <textarea
                    value={answers[question.id]?.answerText || ""}
                    onChange={(e) => handleAnswer({ answerText: e.target.value })}
                    placeholder="Type your answer here..."
                    className={`w-full p-4 bg-secondary border rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none ${
                      question.type === "essay" ? "h-64" : "h-32"
                    }`}
                  />
                </div>
              )}

              {/* Navigation */}
              <div className="flex gap-4">
                <Button
                  onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                  disabled={currentQuestion === 0}
                  variant="outline"
                  className="border-border"
                >
                  Previous
                </Button>

                {currentQuestion === exam.questions.length - 1 ? (
                  <Button 
                    onClick={handleSubmit} 
                    className="ml-auto bg-primary hover:bg-primary/90 text-primary-foreground" 
                    disabled={saving}
                  >
                    {saving ? 'Submitting...' : 'Submit Exam'}
                  </Button>
                ) : (
                  <Button
                    onClick={async () => {
                      await saveAnswers()
                      setCurrentQuestion(Math.min(exam.questions.length - 1, currentQuestion + 1))
                    }}
                    className="ml-auto bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    Next
                  </Button>
                )}
              </div>
            </Card>
          </div>

          {/* Question Navigator */}
          <div>
            <Card className="bg-card border-border p-6 sticky top-24">
              <h3 className="font-bold text-foreground mb-4">Questions</h3>
              <div className="grid grid-cols-5 gap-2 mb-6">
                {exam.questions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentQuestion(idx)}
                    className={`aspect-square rounded-lg font-medium text-sm transition ${
                      idx === currentQuestion
                        ? "bg-primary text-primary-foreground ring-2 ring-primary"
                        : (answers[q.id]?.selectedOptionId !== undefined || answers[q.id]?.answerText)
                          ? "bg-green-500/20 text-green-300"
                          : "bg-secondary hover:bg-secondary/80 text-muted-foreground"
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500" />
                  <span className="text-muted-foreground">Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-secondary border border-border" />
                  <span className="text-muted-foreground">Not Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full ring-2 ring-primary bg-transparent" />
                  <span className="text-muted-foreground">Current</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
