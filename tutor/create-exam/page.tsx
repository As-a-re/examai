"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, Trash2, ArrowLeft, Copy, Download, Share2 } from "lucide-react"
import Link from "next/link"
import { createExam } from "@/lib/api"
import { useRouter } from "next/navigation"
import { generateExamCode } from "@/utils/randomGenerator"
import { toast } from "@/components/ui/use-toast"
import { saveAs } from "file-saver"

type QuestionType = 'mcq' | 'fill-in' | 'descriptive'

interface Question {
  id: string
  type: QuestionType
  text: string
  marks: number
  options?: string[]
  correctAnswer: string
  explanation?: string
}

interface Section {
  id: string
  title: string
  description: string
  questionTypes: {
    type: QuestionType
    count: number
    marks: number
  }[]
  questions?: Question[]
  name?: string
  questionCount?: number
  difficulty?: string
  marksPerQuestion?: number
}

interface AIGenerationConfig {
  topic: string
  sections: Array<{
    id: string
    title: string
    description: string
    questions?: Question[]
    questionTypes: {
      type: QuestionType
      count: number
      marks: number
    }[]
  }>
}

export default function CreateExam() {
  const router = useRouter()
  const [examName, setExamName] = useState<string>("")
  const [examDescription, setExamDescription] = useState<string>("")
  const [duration, setDuration] = useState<string>("")
  const [totalMarks, setTotalMarks] = useState<string>("")
  const [sections, setSections] = useState<Section[]>([])
  const [newSection, setNewSection] = useState({
    name: "",
    questionCount: 0,
    difficulty: "mixed",
    marks: 0,
  })
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiDifficulty, setAiDifficulty] = useState<"easy" | "medium" | "hard">("medium")
  const [aiCount, setAiCount] = useState(10)
  const [aiPreview, setAiPreview] = useState<string | null>(null)
  const [examCode, setExamCode] = useState<string | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [rawAiResponse, setRawAiResponse] = useState<string>('')
  const [parsedExam, setParsedExam] = useState<any>(null)
  
  const [aiConfig, setAiConfig] = useState<AIGenerationConfig>({
  topic: '',
  sections: [{
    id: Date.now().toString(),  // Add id
    title: 'Section 1',
    description: '',
    questionTypes: [
      { type: 'mcq', count: 5, marks: 2 },
      { type: 'fill-in', count: 5, marks: 2 }
    ],
    questions: []  // Initialize empty questions array
  }]
});
  
  const [editingQuestions, setEditingQuestions] = useState<Question[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0)

  const handleGenerateExam = async () => {
  try {
    setAiLoading(true);
    setError(null);
    
    const response = await fetch('/api/ai/generate-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: aiConfig.topic,
        sections: aiConfig.sections,
        instructions: examDescription,
        totalMarks: totalMarks ? parseInt(totalMarks) : undefined,
        durationMinutes: duration ? parseInt(duration) : undefined
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || 'Failed to generate exam');
    }

    if (result.success && result.rawResponse) {
      setRawAiResponse(result.rawResponse);
      setParsedExam(null);
    } else if (result.examId) {
      setExamCode(result.examCode);
      toast({
        title: "Exam saved successfully!",
        description: `Exam code: ${result.examCode}`
      });
    }

  } catch (error) {
    console.error('Error:', error);
    toast({
      title: "Error",
      description: error instanceof Error ? error.message : 'An error occurred',
      variant: "destructive",
    });
  } finally {
    setAiLoading(false);
  }
};

// Add this function to handle saving the raw response
const handleSaveRawExam = async () => {
  if (!rawAiResponse) return;

  try {
    setAiLoading(true);
    
    // Clean the response by removing markdown code blocks if present
    let cleanedResponse = rawAiResponse.trim();
    
    // Handle code blocks with or without language specifier
    if (cleanedResponse.startsWith('```')) {
      // Remove the first and last lines (the code block markers)
      const lines = cleanedResponse.split('\n');
      if (lines.length > 2) {
        // Remove first and last line (the ``` markers)
        lines.shift(); // Remove first line
        lines.pop();   // Remove last line
        cleanedResponse = lines.join('\n').trim();
      }
    }

    // Try to parse the JSON
    let parsedResponse;
    try {
      // Check if the JSON is complete
      if (!cleanedResponse.endsWith('}') && !cleanedResponse.endsWith(']')) {
        // Try to complete the JSON if it's truncated
        if (cleanedResponse.includes('"questions":')) {
          // If we're in the middle of a questions array, try to close it
          const lastBrace = cleanedResponse.lastIndexOf('}');
          if (lastBrace > 0) {
            cleanedResponse = cleanedResponse.substring(0, lastBrace + 1);
            // Add closing brackets for questions array and root object
            if (!cleanedResponse.endsWith('}')) {
              cleanedResponse += '}';
            }
            if (!cleanedResponse.endsWith(']}')) {
              cleanedResponse += ']';
            }
            if (!cleanedResponse.endsWith('}}')) {
              cleanedResponse += '}';
            }
          }
        }
      }

      // Try to parse the cleaned response
      parsedResponse = JSON.parse(cleanedResponse);
    } catch (parseError) {
      console.error('Error parsing JSON:', { 
        error: parseError, 
        cleanedResponse,
        originalResponse: rawAiResponse 
      });
      throw new Error('The generated exam contains incomplete or invalid JSON. Please try generating again or check the format.');
    }

    // Validate the parsed response
    if (!parsedResponse.questions || !Array.isArray(parsedResponse.questions)) {
      throw new Error('The generated exam is missing the required "questions" array.');
    }

    const response = await fetch('/api/ai/generate-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: aiConfig.topic,
        sections: aiConfig.sections,
        rawResponse: parsedResponse
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || 'Failed to save exam');
    }

    setExamCode(result.examCode);
    toast({
      title: "Exam saved successfully!",
      description: `Exam code: ${result.examCode}`
    });

  } catch (error) {
    console.error('Error saving exam:', error);
    toast({
      title: "Error",
      description: error instanceof Error ? error.message : 'Failed to save exam',
      variant: "destructive",
    });
  } finally {
    setAiLoading(false);
  }
};

  const handlePublishExam = async () => {
    if (!examCode) return

    setIsPublishing(true)
    try {
      const res = await fetch(`/api/exams/${examCode}/publish`, {
        method: "POST",
        credentials: "include",
      })

      if (!res.ok) throw new Error("Failed to publish exam")

      await res.json()

      toast({
        title: "Success",
        description: "Exam published successfully!",
      })

      router.push(`/tutor/exam/${examCode}`)
    } catch (err) {
      console.error("Error publishing exam:", err)

      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to publish exam",
        variant: "destructive",
      })
    } finally {
      setIsPublishing(false)
    }
  }

  const handleExportExam = async () => {
    if (!examCode) return

    setIsExporting(true)
    try {
      const res = await fetch(`/api/exams/${examCode}/export`, {
        credentials: "include",
      })

      if (!res.ok) throw new Error("Failed to export data")

      const blob = await res.blob()
      saveAs(
        blob,
        `exam-${examName
          .toLowerCase()
          .replace(/\s+/g, "-")}-${new Date()
          .toISOString()
          .split("T")[0]}.json`
      )

      toast({
        title: "Success",
        description: "Data exported successfully!",
      })
    } catch (err) {
      console.error("Error exporting data:", err)

      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to export data",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }

  const addSection = () => {
    const newSectionObj: Section = {
      id: Date.now().toString(),
      title: `Section ${sections.length + 1}`,
      description: '',
      questionTypes: [
        { type: 'mcq', count: 5, marks: 2 }
      ]
    }
    setSections([...sections, newSectionObj])
    setNewSection({
      name: "",
      questionCount: 0,
      difficulty: "mixed",
      marks: 0,
    })
  }

  const removeSection = (id: string): void => {
    setSections((prevSections: Section[]) => 
      prevSections.filter((section: Section) => section.id !== id)
    )
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast({
      title: "Copied to clipboard!",
      duration: 2000,
    })
  }

  const onCreate = async (): Promise<void> => {
    if (!examName.trim() || !duration || !totalMarks) {
      setError("Please fill in all required fields")
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const code = generateExamCode()
      const payload = {
        title: examName.trim(),
        description: examDescription.trim(),
        duration: Number(duration),
        totalMarks: Number(totalMarks),
        status: "draft" as const,
        code,
        sections: sections.map((s) => ({
          title: s.name,
          description: s.description || "",
          questionCount: s.questionCount,
          marksPerQuestion: s.marksPerQuestion,
          questions: s.questions || [],
        })),
      }

      const created = await createExam(payload)
      if (!created?.id) throw new Error("Failed to create exam")

      setExamCode(code)

      toast({
        title: "Exam created successfully!",
        description: "The exam code has been generated below.",
      })
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to create exam"
      setError(message)

      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (examCode) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-card p-8 rounded-lg shadow-lg border border-border">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-2">
                Exam Created Successfully!
              </h2>

              <div className="flex items-center justify-between max-w-md mx-auto bg-muted/50 p-4 rounded-lg border border-border mb-8">
                <code className="text-xl font-mono tracking-wider">
                  {examCode}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => examCode && copyToClipboard(examCode)}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy
                </Button>
              </div>

              <div className="space-x-4">
                <Button 
                  onClick={handlePublishExam} 
                  disabled={isPublishing}
                  className="bg-primary hover:bg-primary/90"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  {isPublishing ? "Publishing..." : "Publish Exam"}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleExportExam}
                  disabled={isExporting}
                >
                  <Download className="w-4 h-4 mr-2" />
                  {isExporting ? "Exporting..." : "Export Exam"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Create New Exam</h1>
          <Link href="/tutor/dashboard">
            <Button variant="outline" className="border-border bg-transparent">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Basic Information */}
        <Card className="bg-card border-border p-8 mb-8">
          <h2 className="text-2xl font-bold text-foreground mb-6">Basic Information</h2>

          <div className="space-y-6">
            {error && (
              <div className="text-sm text-destructive">{error}</div>
            )}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Exam Name</label>
              <Input
                type="text"
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g., Physics - Mechanics Final Exam"
                className="bg-secondary border-border"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Description</label>
              <textarea
                value={examDescription}
                onChange={(e) => setExamDescription(e.target.value)}
                placeholder="Add exam description or instructions..."
                className="w-full p-3 bg-secondary border border-border rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none h-24"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Duration (minutes)</label>
                <Input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="120"
                  className="bg-secondary border-border"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Total Marks</label>
                <Input
                  type="number"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  placeholder="100"
                  className="bg-secondary border-border"
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Sections Configuration */}
        <Card className="bg-card border-border p-8 mb-8">
          <h2 className="text-2xl font-bold text-foreground mb-6">Exam Sections</h2>

          {/* Add New Section */}
          <div className="bg-secondary/50 rounded-lg p-6 mb-8">
            <h3 className="font-semibold text-foreground mb-4">Add Section</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Section Name</label>
                <Input
                  type="text"
                  value={newSection.name}
                  onChange={(e) => setNewSection({ ...newSection, name: e.target.value })}
                  placeholder="e.g., Mechanics, Thermodynamics"
                  className="bg-background border-border"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Number of Questions</label>
                  <Input
                    type="number"
                    value={newSection.questionCount || ''}
                    onChange={(e) => setNewSection({ ...newSection, questionCount: Number(e.target.value) || 0 })}
                    placeholder="20"
                    className="bg-background border-border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Difficulty</label>
                  <select 
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    value={newSection.difficulty}
                    onChange={(e) => setNewSection({ ...newSection, difficulty: e.target.value })}
                  >
                    <option value="mixed">Mixed</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Marks</label>
                  <Input
                    type="number"
                    value={newSection.marks || ''}
                    onChange={(e) => setNewSection({ ...newSection, marks: Number(e.target.value) || 0 })}
                    placeholder="20"
                    className="bg-background border-border"
                  />
                </div>
              </div>

              <Button 
                onClick={addSection} 
                className="bg-primary hover:bg-primary/90 text-primary-foreground w-full"
                disabled={!newSection.name || newSection.questionCount <= 0}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Section
              </Button>
            </div>
          </div>
        </Card>

        {/* AI Question Generation */}
        <Card className="bg-card border-border p-8 mb-8">
          <h2 className="text-2xl font-bold text-foreground mb-6">AI-Powered Exam Generation</h2>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Exam Topic</label>
              <Input
                type="text"
                value={aiConfig.topic}
                onChange={(e) => setAiConfig({...aiConfig, topic: e.target.value})}
                placeholder="e.g., Quantum Mechanics, World War II"
                className="bg-background border-border"
              />
            </div>

            {aiConfig.sections.map((section, sectionIndex) => (
              <div key={sectionIndex} className="border border-border rounded-lg p-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-semibold">Section {sectionIndex + 1}</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const newSections = [...aiConfig.sections];
                      newSections.splice(sectionIndex, 1);
                      setAiConfig({...aiConfig, sections: newSections});
                    }}
                    disabled={aiConfig.sections.length <= 1}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Section Title</label>
                    <Input
                      value={section.title}
                      onChange={(e) => {
                        const newSections = [...aiConfig.sections];
                        newSections[sectionIndex].title = e.target.value;
                        setAiConfig({...aiConfig, sections: newSections});
                      }}
                      className="bg-background border-border"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Description</label>
                    <Input
                      value={section.description}
                      onChange={(e) => {
                        const newSections = [...aiConfig.sections];
                        newSections[sectionIndex].description = e.target.value;
                        setAiConfig({...aiConfig, sections: newSections});
                      }}
                      className="bg-background border-border"
                    />
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-sm font-medium">Question Types</h4>
                    {section.questionTypes.map((qType, qTypeIndex) => (
                      <div key={qTypeIndex} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-4">
                          <select
                            value={qType.type}
                            onChange={(e) => {
                              const newSections = [...aiConfig.sections];
                              newSections[sectionIndex].questionTypes[qTypeIndex].type = 
                                e.target.value as QuestionType;
                              setAiConfig({...aiConfig, sections: newSections});
                            }}
                            className="w-full p-2 bg-background border border-border rounded"
                          >
                            <option value="mcq">Multiple Choice</option>
                            <option value="fill-in">Fill in the Blank</option>
                            <option value="descriptive">Descriptive</option>
                          </select>
                        </div>
                        <div className="col-span-3">
                          <Input
                            type="number"
                            min="1"
                            value={qType.count}
                            onChange={(e) => {
                              const newSections = [...aiConfig.sections];
                              newSections[sectionIndex].questionTypes[qTypeIndex].count = 
                                parseInt(e.target.value) || 1;
                              setAiConfig({...aiConfig, sections: newSections});
                            }}
                            className="bg-background border-border"
                          />
                        </div>
                        <div className="col-span-3">
                          <Input
                            type="number"
                            min="1"
                            value={qType.marks}
                            onChange={(e) => {
                              const newSections = [...aiConfig.sections];
                              newSections[sectionIndex].questionTypes[qTypeIndex].marks = 
                                parseInt(e.target.value) || 1;
                              setAiConfig({...aiConfig, sections: newSections});
                            }}
                            className="bg-background border-border"
                          />
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const newSections = [...aiConfig.sections];
                            newSections[sectionIndex].questionTypes.splice(qTypeIndex, 1);
                            setAiConfig({...aiConfig, sections: newSections});
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newSections = [...aiConfig.sections];
                        newSections[sectionIndex].questionTypes.push({
                          type: 'mcq',
                          count: 1,
                          marks: 1
                        });
                        setAiConfig({...aiConfig, sections: newSections});
                      }}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Question Type
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            <Button
              variant="outline"
              onClick={() => {
                setAiConfig({
                  ...aiConfig,
                  sections: [
                    ...aiConfig.sections,
                    {
                      id: Date.now().toString(),  // Add unique ID for the new section
                      title: `Section ${aiConfig.sections.length + 1}`,
                      description: '',
                      questionTypes: [{ type: 'mcq', count: 5, marks: 2 }],
                      questions: []
                    }
                  ]
                });
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Section
            </Button>

            <Button
  onClick={handleGenerateExam}
  disabled={aiLoading || !aiConfig.topic.trim()}
  className="w-full"
>
  {aiLoading ? 'Generating...' : 'Generate Exam with AI'}
</Button>

{/* Add this preview section right after the Generate button */}
{rawAiResponse && (
  <div className="mt-6 space-y-4">
    <h3 className="text-lg font-medium">Generated Exam Preview</h3>
    <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-md max-h-96 overflow-auto">
      <pre className="whitespace-pre-wrap text-sm">
        {rawAiResponse}
      </pre>
    </div>
    <div className="flex justify-end space-x-2">
      <Button
        variant="outline"
        onClick={() => setRawAiResponse('')}
        disabled={aiLoading}
      >
        Discard
      </Button>
      <Button
        onClick={handleSaveRawExam}
        disabled={aiLoading}
      >
        {aiLoading ? 'Saving...' : 'Save Exam'}
      </Button></div>
  </div>
)}
          </div>
        </Card>

        {/* Create Exam Button */}
        <div className="flex justify-end">
          <Button 
            onClick={onCreate} 
            disabled={submitting}
            className="bg-primary hover:bg-primary/90"
          >
            {submitting ? "Creating..." : "Create Exam"}
          </Button>
        </div>
      </main>

      {/* Question Editing Modal */}
      {isEditing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-background rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold">
                Edit Questions - {aiConfig.sections[currentSectionIndex]?.title}
              </h3>
              <div className="space-x-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    if (currentSectionIndex > 0) {
                      setCurrentSectionIndex(currentSectionIndex - 1);
                      setEditingQuestions(aiConfig.sections[currentSectionIndex - 1].questions || []);
                    }
                  }}
                  disabled={currentSectionIndex === 0}
                >
                  Previous Section
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (currentSectionIndex < aiConfig.sections.length - 1) {
                      setCurrentSectionIndex(currentSectionIndex + 1);
                      setEditingQuestions(aiConfig.sections[currentSectionIndex + 1].questions || []);
                    }
                  }}
                  disabled={currentSectionIndex === aiConfig.sections.length - 1}
                >
                  Next Section
                </Button>
                <Button
                  onClick={async () => {
                    const updatedSections = [...aiConfig.sections];
                    updatedSections[currentSectionIndex] = {
                      ...updatedSections[currentSectionIndex],
                      questions: editingQuestions
                    };
                    
                    try {
                      setSubmitting(true);
                      const code = generateExamCode();
                      
                      const payload = {
                        title: examName.trim() || `AI Generated Exam on ${aiConfig.topic}`,
                        description: examDescription.trim() || `An AI-generated exam about ${aiConfig.topic}`,
                        duration: Number(duration) || 60,
                        totalMarks: updatedSections.reduce((total: number, section) => 
                        total + ((section.questions || []).reduce((sum: number, q) => sum + q.marks, 0)), 0),
                        status: "draft" as const,
                        code,
                        sections: updatedSections.map((section, index) => ({
                        ...section,
                        order: index,
                        questions: (section.questions || []).map((q: Question, qIndex: number) => ({
                        ...q,
                        order: qIndex
                          }))
                        }))
                      };

                      const created = await createExam(payload);
                      if (!created?.id) throw new Error("Failed to create exam");

                      setExamCode(code);
                      setIsEditing(false);
                      
                      toast({
                        title: "Exam created successfully!",
                        description: "You can now publish or edit the exam further.",
                      });
                      
                    } catch (e) {
                      const message = e instanceof Error ? e.message : "Failed to save exam";
                      setError(message);
                      toast({
                        title: "Error",
                        description: message,
                        variant: "destructive",
                      });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save Exam'}
                </Button>
              </div>
            </div>

            <div className="space-y-6">
              {editingQuestions.map((question, qIndex) => (
                <Card key={question.id} className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium">Question {qIndex + 1} ({question.type}) - {question.marks} marks</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const newQuestions = [...editingQuestions];
                        newQuestions.splice(qIndex, 1);
                        setEditingQuestions(newQuestions);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Question Text</label>
                      <Input
                        value={question.text}
                        onChange={(e) => {
                          const newQuestions = [...editingQuestions];
                          newQuestions[qIndex].text = e.target.value;
                          setEditingQuestions(newQuestions);
                        }}
                      />
                    </div>

                    {question.type === 'mcq' && question.options?.map((option, oIndex) => (
                      <div key={oIndex} className="flex items-center space-x-2">
                        <Input
                          value={option}
                          onChange={(e) => {
                            const newQuestions = [...editingQuestions];
                            (newQuestions[qIndex] as any).options[oIndex] = e.target.value;
                            setEditingQuestions(newQuestions);
                          }}
                          className="flex-1"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const newQuestions = [...editingQuestions];
                            (newQuestions[qIndex] as any).options.splice(oIndex, 1);
                            setEditingQuestions(newQuestions);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}

                    {question.type === 'mcq' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newQuestions = [...editingQuestions];
                          if (!newQuestions[qIndex].options) {
                            (newQuestions[qIndex] as any).options = [];
                          }
                          (newQuestions[qIndex] as any).options.push(`Option ${(newQuestions[qIndex] as any).options.length + 1}`);
                          setEditingQuestions(newQuestions);
                        }}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Option
                      </Button>
                    )}

                    <div>
                      <label className="block text-sm font-medium mb-1">
                        {question.type === 'mcq' ? 'Correct Answer (Option Index)' : 'Correct Answer'}
                      </label>
                      {question.type === 'mcq' ? (
                        <select
                          value={question.correctAnswer}
                          onChange={(e) => {
                            const newQuestions = [...editingQuestions];
                            newQuestions[qIndex].correctAnswer = e.target.value;
                            setEditingQuestions(newQuestions);
                          }}
                          className="w-full p-2 border rounded"
                        >
                          {question.options?.map((_, idx) => (
                            <option key={idx} value={idx.toString()}>Option {idx + 1}</option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          value={question.correctAnswer}
                          onChange={(e) => {
                            const newQuestions = [...editingQuestions];
                            newQuestions[qIndex].correctAnswer = e.target.value;
                            setEditingQuestions(newQuestions);
                          }}
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">Explanation (Optional)</label>
                      <Input
                        value={question.explanation || ''}
                        onChange={(e) => {
                          const newQuestions = [...editingQuestions];
                          newQuestions[qIndex].explanation = e.target.value;
                          setEditingQuestions(newQuestions);
                        }}
                        placeholder="Explanation for the correct answer"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">Marks</label>
                      <Input
                        type="number"
                        min="1"
                        value={question.marks}
                        onChange={(e) => {
                          const newQuestions = [...editingQuestions];
                          newQuestions[qIndex].marks = parseInt(e.target.value) || 1;
                          setEditingQuestions(newQuestions);
                        }}
                        className="w-24"
                      />
                    </div>
                  </div>
                </Card>
              ))}

              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  const newQuestion: Question = {
                    id: Date.now().toString(),
                    type: 'mcq',
                    text: 'New question',
                    marks: 1,
                    options: ['Option 1', 'Option 2'],
                    correctAnswer: '0'
                  };
                  setEditingQuestions([...editingQuestions, newQuestion]);
                }}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Question
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
