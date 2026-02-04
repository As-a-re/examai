"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useRouter } from "next/navigation"

interface StudentRow {
  id: string
  first_name: string
  last_name: string
  email: string
}

export default function TutorSignupPage() {
  const router = useRouter()
  const [institutionName, setInstitutionName] = useState("")
  const [institutionEmail, setInstitutionEmail] = useState("")

  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [tutorEmail, setTutorEmail] = useState("")
  const [password, setPassword] = useState("")

  const [subjectInput, setSubjectInput] = useState("")
  const [subjects, setSubjects] = useState<string[]>([])

  const [students, setStudents] = useState<StudentRow[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const addSubject = () => {
    const val = subjectInput.trim()
    if (!val) return
    if (subjects.includes(val)) {
      setSubjectInput("")
      return
    }
    setSubjects((prev) => [...prev, val])
    setSubjectInput("")
  }

  const removeSubject = (val: string) => {
    setSubjects((prev) => prev.filter((s) => s !== val))
  }

  const addEmptyStudent = () => {
    setStudents((prev) => [
      ...prev,
      { id: crypto.randomUUID(), first_name: "", last_name: "", email: "" },
    ])
  }

  const removeStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id))
  }

  const updateStudent = (
    id: string,
    field: keyof Omit<StudentRow, "id">,
    value: string
  ) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    )
  }

  const parseCSV = (text: string) => {
    // Very lightweight CSV parsing: expects header first_name,last_name,email
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length === 0) return

    const header = lines[0].toLowerCase()
    const hasHeader =
      header.includes("first") && header.includes("last") && header.includes("email")

    const rows = hasHeader ? lines.slice(1) : lines

    const parsed: StudentRow[] = []
    for (const line of rows) {
      const parts = line.split(",").map((p) => p.trim())
      if (parts.length < 3) continue
      const [first, last, email] = parts
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue
      parsed.push({
        id: crypto.randomUUID(),
        first_name: first,
        last_name: last,
        email,
      })
    }

    if (parsed.length) {
      setStudents((prev) => {
        // de-duplicate by email
        const existingEmails = new Set(prev.map((s) => s.email.toLowerCase()))
        const dedup = parsed.filter(
          (p) => !existingEmails.has(p.email.toLowerCase())
        )
        return [...prev, ...dedup]
      })
    }
  }

  const handleFileUpload = async (file: File) => {
    const text = await file.text()
    parseCSV(text)
  }

  const canSubmit = useMemo(() => {
    return (
      institutionName.trim().length > 1 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(institutionEmail) &&
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tutorEmail) &&
      password.trim().length >= 6 &&
      subjects.length > 0 &&
      students.every((s) =>
        s.first_name.trim() && s.last_name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)
      )
    )
  }, [institutionName, institutionEmail, firstName, lastName, tutorEmail, password, subjects, students])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!canSubmit) {
      setError("Please complete all required fields correctly.")
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        institution: {
          name: institutionName,
          email: institutionEmail,
        },
        tutor: {
          first_name: firstName,
          last_name: lastName,
          email: tutorEmail,
          password,
        },
        subjects,
        students: students.map(({ id, ...rest }) => rest),
      }

      const res = await fetch("/api/tutor/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const msg = await res.text()
        throw new Error(msg || "Signup failed")
      }

      setSuccess("Tutor signup submitted successfully. Redirecting to login...")
      setInstitutionName("")
      setInstitutionEmail("")
      setFirstName("")
      setLastName("")
      setTutorEmail("")
      setPassword("")
      setSubjects([])
      setStudents([])
      setTimeout(() => router.push('/'), 1200)
    } catch (err: any) {
      setError(err?.message || "Something went wrong")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto h-16 px-4 flex items-center justify-between">
          <h1 className="text-lg font-bold">Tutor Onboarding</h1>
          <Link href="/">
            <Button variant="ghost" size="sm">Home</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <form onSubmit={onSubmit} className="space-y-8">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold">Institution Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">Institution Name</label>
                <Input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder="e.g. Greenfield High" />
              </div>
              <div>
                <label className="block text-sm mb-1">Institution Email</label>
                <Input type="email" value={institutionEmail} onChange={(e) => setInstitutionEmail(e.target.value)} placeholder="admin@school.edu" />
              </div>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold">Tutor Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">First Name</label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm mb-1">Last Name</label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm mb-1">Institution Email</label>
                <Input type="email" value={tutorEmail} onChange={(e) => setTutorEmail(e.target.value)} placeholder="you@school.edu" />
              </div>
              <div>
                <label className="block text-sm mb-1">Password (provided)</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter provided password" />
              </div>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold">Subjects / Courses</h2>
            <div className="flex gap-2">
              <Input
                placeholder="Add a subject (e.g. Mathematics)"
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    addSubject()
                  }
                }}
              />
              <Button type="button" onClick={addSubject}>Add</Button>
            </div>
            {subjects.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {subjects.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="text-xs px-2 py-1 rounded bg-secondary hover:opacity-90"
                    onClick={() => removeSubject(s)}
                    title="Remove subject"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Students (Onboarding)</h2>
              <div className="flex gap-2">
                <Input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileUpload(f)
                }} />
                <Button type="button" variant="outline" onClick={addEmptyStudent}>Add Row</Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="py-2 pr-4">First Name</th>
                    <th className="py-2 pr-4">Last Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-muted-foreground">No students added yet. Upload a CSV or add rows.</td>
                    </tr>
                  ) : (
                    students.map((s) => (
                      <tr key={s.id} className="border-b border-border/60 last:border-0">
                        <td className="py-2 pr-4">
                          <Input value={s.first_name} onChange={(e) => updateStudent(s.id, "first_name", e.target.value)} placeholder="e.g. Ama" />
                        </td>
                        <td className="py-2 pr-4">
                          <Input value={s.last_name} onChange={(e) => updateStudent(s.id, "last_name", e.target.value)} placeholder="e.g. Mensah" />
                        </td>
                        <td className="py-2 pr-4">
                          <Input type="email" value={s.email} onChange={(e) => updateStudent(s.id, "email", e.target.value)} placeholder="e.g. ama.mensah@school.edu" />
                        </td>
                        <td className="py-2">
                          <Button type="button" variant="ghost" onClick={() => removeStudent(s.id)}>Remove</Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {error && (
            <div className="text-destructive text-sm">{error}</div>
          )}
          {success && (
            <div className="text-green-600 text-sm">{success}</div>
          )}

          <div className="flex items-center justify-end gap-3">
            <Link href="/">
              <Button type="button" variant="ghost">Cancel</Button>
            </Link>
            <Button type="submit" disabled={!canSubmit || isSubmitting}>
              {isSubmitting ? "Submitting..." : "Create Tutor Account"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}
