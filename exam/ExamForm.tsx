'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2, ChevronDown, ChevronUp, X } from 'lucide-react'

interface Option {
  id?: string
  option_text: string
  is_correct: boolean
}

interface Question {
  id?: string
  question_text: string
  question_type: 'multiple_choice' | 'true_false' | 'short_answer'
  marks: number
  difficulty: 'easy' | 'medium' | 'hard'
  options: Option[]
}

interface Section {
  id?: string
  title: string
  description: string
  question_count: number
  marks_per_question: number
  questions: Question[]
}

interface Subject {
  id: string
  name: string
  description: string | null
}

interface ExamFormProps {
  initialData?: any
  subjects: Subject[]
  isEditing?: boolean
  onSuccess?: () => void;
}

export function ExamForm({ 
  initialData, 
  subjects, 
  isEditing = false, 
  onSuccess 
}: ExamFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<number | null>(0);

  // Form state
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    subject_id: initialData?.subject_id || '',
    duration_minutes: initialData?.duration_minutes || 60,
    total_marks: initialData?.total_marks || 100,
    passing_marks: initialData?.passing_marks || 50,
    status: initialData?.status || 'draft',
    start_time: initialData?.start_time || '',
    end_time: initialData?.end_time || '',
  })

  const [sections, setSections] = useState<Section[]>(
    initialData?.sections?.map((section: any) => ({
      ...section,
      questions: section.questions?.map((q: any) => ({
        ...q,
        options: q.options || [],
      })) || [],
    })) || [
      {
        title: 'Section 1',
        description: '',
        question_count: 0,
        marks_per_question: 1,
        questions: [],
      },
    ]
  )

  // Add a new section
  const addSection = () => {
    const newSection: Section = {
      title: `Section ${sections.length + 1}`,
      description: '',
      question_count: 0,
      marks_per_question: 1,
      questions: [],
    }
    setSections([...sections, newSection])
    setActiveSection(sections.length)
  }

  // Remove a section
  const removeSection = (index: number) => {
    if (sections.length <= 1) return
    const newSections = [...sections]
    newSections.splice(index, 1)
    setSections(newSections)
    setActiveSection(Math.min(index, newSections.length - 1))
  }

  // Add a question to a section
  const addQuestion = (sectionIndex: number) => {
    const newSections = [...sections]
    const newQuestion: Question = {
      question_text: '',
      question_type: 'multiple_choice',
      marks: 1,
      difficulty: 'medium',
      options: [
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
      ],
    }
    newSections[sectionIndex].questions.push(newQuestion)
    setSections(newSections)
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const examData = {
        ...formData,
        tutor_id: user.id,
        sections: sections.map(section => ({
          ...section,
          questions: section.questions.map(question => ({
            ...question,
            options: question.options
          }))
        }))
      }

      if (isEditing && initialData?.id) {
        // Update existing exam
        const { error } = await supabase
          .from('exams')
          .update(examData)
          .eq('id', initialData.id)

        if (error) throw error

        toast({
          title: 'Success',
          description: 'Exam updated successfully',
        })
        if (onSuccess) {
          onSuccess();
        } else {
          // Default behavior if no onSuccess callback is provided
          router.push('/tutor/exams');
        }
      } else {
        // Create new exam
        const { data, error } = await supabase
          .from('exams')
          .insert([examData])
          .select()
          .single()

        if (error) throw error

        toast({
          title: 'Success',
          description: 'Exam created successfully',
        })
        if (onSuccess) {
          onSuccess();
        } else {
          router.push(`/tutor/exams/${data.id}/edit`);
        }
      }

      router.refresh()
    } catch (error) {
      console.error('Error saving exam:', error)
      toast({
        title: 'Error',
        description: 'Failed to save exam. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="title">Exam Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({...formData, title: e.target.value})}
              placeholder="Enter exam title"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject_id">Subject *</Label>
            <Select
              value={formData.subject_id}
              onValueChange={(value) => setFormData({...formData, subject_id: value})}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((subject) => (
                  <SelectItem key={subject.id} value={subject.id}>
                    {subject.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            placeholder="Enter exam description"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="duration_minutes">Duration (minutes) *</Label>
            <Input
              id="duration_minutes"
              type="number"
              min="1"
              value={formData.duration_minutes}
              onChange={(e) => setFormData({...formData, duration_minutes: parseInt(e.target.value)})}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="total_marks">Total Marks *</Label>
            <Input
              id="total_marks"
              type="number"
              min="1"
              value={formData.total_marks}
              onChange={(e) => setFormData({...formData, total_marks: parseInt(e.target.value)})}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="passing_marks">Passing Marks *</Label>
            <Input
              id="passing_marks"
              type="number"
              min="1"
              max={formData.total_marks}
              value={formData.passing_marks}
              onChange={(e) => setFormData({...formData, passing_marks: parseInt(e.target.value)})}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select
              value={formData.status}
              onValueChange={(value) => setFormData({...formData, status: value})}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_time">Start Time</Label>
            <Input
              id="start_time"
              type="datetime-local"
              value={formData.start_time}
              onChange={(e) => setFormData({...formData, start_time: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="end_time">End Time</Label>
            <Input
              id="end_time"
              type="datetime-local"
              value={formData.end_time}
              onChange={(e) => setFormData({...formData, end_time: e.target.value})}
            />
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Sections</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addSection}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Section
          </Button>
        </div>

        {sections.map((section, sectionIndex) => (
          <div
            key={sectionIndex}
            className="border rounded-lg overflow-hidden"
          >
            <div
              className="flex items-center justify-between p-4 bg-muted/50 cursor-pointer"
              onClick={() => setActiveSection(activeSection === sectionIndex ? null : sectionIndex)}
            >
              <div className="flex items-center space-x-2">
                {activeSection === sectionIndex ? (
                  <ChevronDown className="h-5 w-5" />
                ) : (
                  <ChevronUp className="h-5 w-5" />
                )}
                <h3 className="font-medium">{section.title || `Section ${sectionIndex + 1}`}</h3>
              </div>
              {sections.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeSection(sectionIndex)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>

            {activeSection === sectionIndex && (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Section Title</Label>
                    <Input
                      value={section.title}
                      onChange={(e) => {
                        const newSections = [...sections]
                        newSections[sectionIndex].title = e.target.value
                        setSections(newSections)
                      }}
                      placeholder="Enter section title"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Marks per Question</Label>
                    <Input
                      type="number"
                      min="1"
                      value={section.marks_per_question}
                      onChange={(e) => {
                        const newSections = [...sections]
                        newSections[sectionIndex].marks_per_question = parseInt(e.target.value)
                        setSections(newSections)
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    value={section.description}
                    onChange={(e) => {
                      const newSections = [...sections]
                      newSections[sectionIndex].description = e.target.value
                      setSections(newSections)
                    }}
                    placeholder="Enter section description"
                    rows={2}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">Questions</h4>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addQuestion(sectionIndex)}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Question
                    </Button>
                  </div>

                  {section.questions.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      No questions added yet
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {section.questions.map((question, questionIndex) => (
                        <div
                          key={questionIndex}
                          className="border rounded-lg p-4 space-y-4"
                        >
                          <div className="flex justify-between items-start">
                            <div className="space-y-2 flex-1">
                              <Input
                                value={question.question_text}
                                onChange={(e) => {
                                  const newSections = [...sections]
                                  newSections[sectionIndex].questions[questionIndex].question_text = e.target.value
                                  setSections(newSections)
                                }}
                                placeholder="Enter question text"
                                className="font-medium"
                              />
                              
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <Select
                                  value={question.question_type}
                                  onValueChange={(value) => {
                                    const newSections = [...sections]
                                    newSections[sectionIndex].questions[questionIndex].question_type = 
                                      value as 'multiple_choice' | 'true_false' | 'short_answer'
                                    setSections(newSections)
                                  }}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Question type" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
                                    <SelectItem value="true_false">True/False</SelectItem>
                                    <SelectItem value="short_answer">Short Answer</SelectItem>
                                  </SelectContent>
                                </Select>

                                <Input
                                  type="number"
                                  min="1"
                                  value={question.marks}
                                  onChange={(e) => {
                                    const newSections = [...sections]
                                    newSections[sectionIndex].questions[questionIndex].marks = parseInt(e.target.value)
                                    setSections(newSections)
                                  }}
                                  placeholder="Marks"
                                />

                                <Select
                                  value={question.difficulty}
                                  onValueChange={(value) => {
                                    const newSections = [...sections]
                                    newSections[sectionIndex].questions[questionIndex].difficulty = 
                                      value as 'easy' | 'medium' | 'hard'
                                    setSections(newSections)
                                  }}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Difficulty" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="easy">Easy</SelectItem>
                                    <SelectItem value="medium">Medium</SelectItem>
                                    <SelectItem value="hard">Hard</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Options for multiple choice questions */}
                              {question.question_type === 'multiple_choice' && (
                                <div className="space-y-2 mt-4">
                                  <Label>Options</Label>
                                  {question.options.map((option, optionIndex) => (
                                    <div key={optionIndex} className="flex items-center space-x-2">
                                      <input
                                        type="checkbox"
                                        checked={option.is_correct}
                                        onChange={() => {
                                          const newSections = [...sections]
                                          newSections[sectionIndex].questions[questionIndex].options[optionIndex].is_correct = 
                                            !newSections[sectionIndex].questions[questionIndex].options[optionIndex].is_correct
                                          setSections(newSections)
                                        }}
                                        className="h-4 w-4 rounded"
                                      />
                                      <Input
                                        value={option.option_text}
                                        onChange={(e) => {
                                          const newSections = [...sections]
                                          newSections[sectionIndex].questions[questionIndex].options[optionIndex].option_text = 
                                            e.target.value
                                          setSections(newSections)
                                        }}
                                        placeholder={`Option ${optionIndex + 1}`}
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          const newSections = [...sections]
                                          newSections[sectionIndex].questions[questionIndex].options.splice(optionIndex, 1)
                                          setSections(newSections)
                                        }}
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  ))}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const newSections = [...sections]
                                      newSections[sectionIndex].questions[questionIndex].options.push({
                                        option_text: '',
                                        is_correct: false
                                      })
                                      setSections(newSections)
                                    }}
                                  >
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add Option
                                  </Button>
                                </div>
                              )}
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() => {
                                const newSections = [...sections]
                                newSections[sectionIndex].questions.splice(questionIndex, 1)
                                setSections(newSections)
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end space-x-2 pt-4 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push('/tutor/exams')}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Exam'}
        </Button>
      </div>
    </form>
  )
}
