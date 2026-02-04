import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogOut, BarChart3, Award, Calendar, BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

interface ExamResult {
  id: string;
  exam_id: string;
  title: string;
  subject_name: string;
  total_marks: number;
  score: number;
  status: string;
  submitted_at: string;
  is_passed: boolean;
  percentage: number;
}

async function getData() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          cookieStore.set({ name, value, ...options })
        },
        remove(name: string, options: any) {
          cookieStore.set({ name, value: '', ...options, maxAge: 0 })
        },
      },
    }
  )

  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('http://localhost:3000/auth/login')
  }

  const { data: attempts, error } = await supabase
    .from("exam_attempts")
    .select(`
      *,
      exam:exams(*, subject:subjects(name))
    `)
    .eq("student_id", user.id)
    .order("start_time", { ascending: false })

  if (error) {
    console.error('Error fetching exam attempts:', error)
    return { results: [], error: 'Failed to load exam results' }
  }

  const results: ExamResult[] = (attempts || []).map((a: any) => ({
    id: a.id,
    exam_id: a.exam_id,
    title: a.exam?.title || "Untitled Exam",
    subject_name: a.exam?.subject?.name || "Unknown Subject",
    total_marks: a.total_marks || 0,
    score: a.total_score || 0,
    status: a.status,
    submitted_at: a.end_time || a.start_time,
    is_passed: a.is_passed,
    percentage: a.total_marks > 0 ? Math.round((a.total_score / a.total_marks) * 100) : 0,
  }))

  return { results, error: null }
}

export default async function StudentResultsPage({
  searchParams,
}: {
  searchParams?: { [key: string]: string | string[] | undefined }
}) {
  const params = await searchParams;

  const searchQuery = Array.isArray(params?.search) 
    ? params.search[0] || ''
    : params?.search || '';

  const { results, error } = await getData()

  const filteredResults = results.filter(
    (result) =>
      result.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      result.subject_name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const averageScore = results.length
    ? Math.round(results.reduce((acc, r) => acc + r.percentage, 0) / results.length)
    : 0

  const passedCount = results.filter((r) => r.is_passed).length

  if (error) {
    return <div className="mb-6 text-sm text-destructive">{error}</div>
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-50">
        <div className="max-w-7xl mx-auto h-16 px-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5" />
            <h1 className="font-bold">ExamAI</h1>
          </div>

          <form action="/auth/signout" method="post">
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </form>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">Your Results</h2>
          <p className="text-muted-foreground">
            Review your exam performance and progress.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="bg-card border-border p-6">
            <p className="text-muted-foreground text-sm mb-1">Total Exams</p>
            <p className="text-3xl font-bold">{results.length}</p>
          </Card>

          <Card className="bg-card border-border p-6">
            <p className="text-muted-foreground text-sm mb-1">Average Score</p>
            <p className="text-3xl font-bold text-primary">{averageScore}%</p>
          </Card>

          <Card className="bg-card border-border p-6">
            <p className="text-muted-foreground text-sm mb-1">Passed</p>
            <p className="text-3xl font-bold text-green-400">{passedCount}</p>
          </Card>
        </div>

        <Card className="bg-card border-border p-6 mb-8">
          <form>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                name="search"
                placeholder="Search results..."
                defaultValue={searchQuery}
                className="pl-10"
              />
            </div>
          </form>
        </Card>

        {filteredResults.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredResults.map((result) => (
              <Card key={result.id} className="p-4 hover:shadow-md transition-shadow">
                <div className="flex justify-between">
                  <div>
                    <h3 className="font-semibold text-lg">{result.title}</h3>
                    <div className="text-sm text-muted-foreground flex items-center">
                      <BookOpen className="h-4 w-4 mr-1" />
                      {result.subject_name}
                    </div>
                    <div className="text-sm text-muted-foreground flex items-center mt-1">
                      <Calendar className="h-4 w-4 mr-1" />
                      {format(new Date(result.submitted_at), "PPP")}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-bold">
                      {result.score}
                      <span className="text-sm text-muted-foreground">
                        /{result.total_marks}
                      </span>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        result.is_passed ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                      }`}
                    >
                      {result.is_passed ? "Passed" : "Failed"}
                    </span>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: `${result.percentage}%` }}
                    />
                  </div>
                  <div className="text-xs text-right mt-1">{result.percentage}%</div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 col-span-2">
            <Award className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium">No results found</h3>
            <p className="text-sm text-muted-foreground">
              {searchQuery
                ? "No matching results. Try a different search term."
                : "You have not taken any exams yet."}
            </p>
          </div>
        )}
      </main>
    </div>
  )
}
