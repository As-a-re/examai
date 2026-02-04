"use client"

import type React from "react"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Upload, File, X, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { uploadStudyMaterial } from "@/lib/api"

interface UploadedFile {
  id: string
  name: string
  size: string
  type: string
  uploadedAt: string
}

type Subject = { id: string; name: string }

export default function UploadMaterials() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const res = await fetch("/api/subjects", { credentials: "include" })
        if (!res.ok) throw new Error("Failed to load subjects")
        const data: Subject[] = await res.json()
        setSubjects(data)
      } catch (e) {
        // Non-fatal: allow upload without subjects if API fails
      }
    }
    loadSubjects()
  }, [])

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const f = e.dataTransfer?.files?.[0]
    if (f) setFile(f)
  }

  const handleBrowseClick = () => fileInputRef.current?.click()
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null
    setFile(f)
  }

  const removeFile = (id: string) => {
    setUploadedFiles(uploadedFiles.filter((f) => f.id !== id))
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!title.trim() || !subjectId) {
      setError("Title and subject are required")
      return
    }
    try {
      setIsUploading(true)
      const form = new FormData()
      form.append("title", title)
      form.append("description", description)
      form.append("subjectId", subjectId)
      if (file) form.append("file", file)
      const result = await uploadStudyMaterial(form)
      // reflect in list
      setUploadedFiles((prev) => [
        ...prev,
        {
          id: result.id ?? crypto.randomUUID(),
          name: result.title ?? file?.name ?? title,
          size: file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : "-",
          type: file?.type || result.file_type || "",
          uploadedAt: new Date().toISOString().slice(0, 10),
        },
      ])
      setTitle("")
      setDescription("")
      setSubjectId("")
      setFile(null)
      setSuccess("Material uploaded successfully")
    } catch (err: any) {
      setError(err?.message || "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Upload Study Materials</h1>
          <Link href="/tutor/dashboard">
            <Button variant="outline" className="border-border bg-transparent">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="bg-card border-border p-8 mb-8">
          <h2 className="text-2xl font-bold text-foreground mb-6">Upload New Materials</h2>

          <form onSubmit={onSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">Title</label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mechanics - Chapter 5" />
              </div>
              <div>
                <label className="block text-sm mb-1">Subject</label>
                <select
                  className="w-full h-10 px-3 rounded-md border border-border bg-background"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                >
                  <option value="">Select subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm mb-1">Description</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" />
              </div>
            </div>

            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition ${
                dragActive ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
              }`}
            >
              <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-base font-semibold text-foreground mb-1">Drop your file here</h3>
              <p className="text-muted-foreground mb-4">or click below to browse</p>

              <input ref={fileInputRef} type="file" onChange={handleFileChange} className="hidden" />
              <Button type="button" onClick={handleBrowseClick} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Select File
              </Button>
              <p className="text-xs text-muted-foreground mt-3">Supported: PDF, Word, PowerPoint, Images (Max 50MB)</p>

              {file && (
                <div className="mt-4 text-sm">Selected: <span className="font-medium">{file.name}</span></div>
              )}
            </div>

            {error && <div className="text-destructive text-sm">{error}</div>}
            {success && <div className="text-green-600 text-sm">{success}</div>}

            <div className="flex justify-end gap-3">
              <Button type="submit" disabled={isUploading}>
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
          </form>
        </Card>

        {/* Uploaded Files */}
        {uploadedFiles.length > 0 && (
          <Card className="bg-card border-border p-8">
            <h2 className="text-2xl font-bold text-foreground mb-6">Uploaded Materials ({uploadedFiles.length})</h2>

            <div className="space-y-3">
              {uploadedFiles.map((file) => (
                <div key={file.id} className="p-4 border border-border rounded-lg flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <div className="p-3 bg-secondary rounded-lg">
                      <File className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground">{file.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        {file.size} • {file.type} • Uploaded on {file.uploadedAt}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(file.id)}
                    className="p-2 hover:bg-secondary rounded-lg transition text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-8 flex gap-4 justify-end">
              <Link href="/tutor/dashboard">
                <Button variant="outline" className="border-border bg-transparent">
                  Done
                </Button>
              </Link>
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Use for AI Question Generation
              </Button>
            </div>
          </Card>
        )}
      </main>
    </div>
  )
}
