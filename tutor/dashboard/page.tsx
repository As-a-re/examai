"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, Upload, Settings, LogOut, Clock, Users, FileText, Search } from "lucide-react"
import Link from "next/link"
import { fetchExams } from "@/lib/api"
import { supabase } from "@/lib/supabase/client"

interface ExamRow {
  id: string
  title: string
  status: "draft" | "published" | "archived"
  created_at: string
  sections?: Array<{ question_count: number }>
}

interface ExamVM {
  id: string
  name: string
  questions: number
  status: "draft" | "published" | "completed"
  students: number
  createdAt: string
}

export default function TutorDashboard() {
  const [exams, setExams] = useState<ExamVM[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      setError(null)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        const tutorId = user?.id
        const api = await fetchExams(tutorId ? { tutorId } : undefined)
        const mapped: ExamVM[] = (api || []).map((e: ExamRow) => ({
          id: e.id,
          name: e.title,
          questions: (e.sections || []).reduce((sum, s) => sum + (s.question_count || 0), 0),
          status: e.status === 'archived' ? 'completed' : (e.status as any),
          students: 0,
          createdAt: e.created_at ? new Date(e.created_at).toISOString().slice(0,10) : '',
        }))
        setExams(mapped)
      } catch (e: any) {
        setError(e?.message || 'Failed to load exams')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filteredExams = exams.filter((exam) => exam.name.toLowerCase().includes(searchQuery.toLowerCase()))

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

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">ExamAI</h1>
              <p className="text-xs text-muted-foreground">Tutor Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/tutor/profile">
              <Button variant="outline" size="sm" className="border-border bg-transparent">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" size="sm" className="border-border text-destructive bg-transparent">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">Welcome back</h2>
          <p className="text-muted-foreground">Manage your exams, view results, and create new assessments.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Total Exams</p>
                <p className="text-3xl font-bold text-foreground">{exams.length}</p>
              </div>
              <FileText className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Active Exams</p>
                <p className="text-3xl font-bold text-foreground">
                  {exams.filter((e) => e.status === "published").length}
                </p>
              </div>
              <Clock className="w-6 h-6 text-primary" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Total Students</p>
                <p className="text-3xl font-bold text-foreground">{exams.reduce((acc, e) => acc + e.students, 0)}</p>
              </div>
              <Users className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-muted-foreground text-sm mb-1">Avg Questions</p>
                <p className="text-3xl font-bold text-foreground">
                  {exams.length ? Math.round(exams.reduce((acc, e) => acc + e.questions, 0) / exams.length) : 0}
                </p>
              </div>
              <FileText className="w-6 h-6 text-muted-foreground" />
            </div>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <Link href="/tutor/create-exam" className="flex-1">
            <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
              <Plus className="w-4 h-4 mr-2" />
              Create New Exam
            </Button>
          </Link>
          <Link href="/tutor/upload-materials" className="flex-1">
            <Button variant="outline" className="w-full border-border bg-transparent">
              <Upload className="w-4 h-4 mr-2" />
              Upload Materials
            </Button>
          </Link>
        </div>

        {/* Exams List */}
        <Card className="bg-card border-border p-6">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-foreground mb-4">Your Exams</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search exams..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-secondary border-border"
              />
            </div>
          </div>
          {loading && <div className="text-sm text-muted-foreground mb-4">Loading exams...</div>}
          {error && <div className="text-sm text-destructive mb-4">{error}</div>}

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Exam Name</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Questions</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Status</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Students</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Created</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExams.map((exam) => (
                  <tr key={exam.id} className="border-b border-border hover:bg-secondary/50 transition">
                    <td className="py-4 px-4 text-sm font-medium text-foreground">{exam.name}</td>
                    <td className="py-4 px-4 text-sm text-muted-foreground">{exam.questions}</td>
                    <td className="py-4 px-4 text-sm">
                      <span className={`px-3 py-1 rounded text-xs font-medium ${getStatusColor(exam.status)}`}>
                        {exam.status.charAt(0).toUpperCase() + exam.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-sm text-muted-foreground">{exam.students}</td>
                    <td className="py-4 px-4 text-sm text-muted-foreground">{exam.createdAt}</td>
                    <td className="py-4 px-4 text-right">
                      <Link href={`/tutor/exam/${exam.id}`}>
                        <Button variant="outline" size="sm" className="border-border bg-transparent">
                          View
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredExams.length === 0 && (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No exams found matching your search.</p>
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}
