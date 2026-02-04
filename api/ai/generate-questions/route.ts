import { NextResponse } from 'next/server'
import { generateExamQuestionsRaw } from '@/lib/gemini'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const dynamic = 'force-dynamic'

interface QuestionTypeConfig {
  type: 'mcq' | 'fill_in' | 'descriptive';
  count: number;
  marks: number;
}

interface SectionConfig {
  title: string;
  description: string;
  questionTypes: QuestionTypeConfig[];
}

interface Body {
  topic: string;
  sections: SectionConfig[];
  instructions?: string;
  totalMarks?: number;
  durationMinutes?: number;
  rawResponse?: string;
}

interface Answer {
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

interface Question {
  type: 'mcq' | 'fill_in' | 'descriptive';
  text: string;
  options?: string[];
  correctAnswer: string | number | number[];
  explanation?: string;
  marks: number;
  sectionIndex: number;
}

interface GeneratedExam {
  questions: Question[];
  sections: {
    title: string;
    description: string;
  }[];
  metadata: {
    totalMarks: number;
    durationMinutes: number;
    topic: string;
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const { topic, sections, instructions, totalMarks, durationMinutes, rawResponse } = body;

    // Get authenticated user using @supabase/ssr
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          },
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'You must be authenticated to create an exam' },
        { status: 401 }
      );
    }

    if (!topic) {
      return NextResponse.json({ 
        success: false,
        error: 'Topic is required' 
      }, { status: 400 });
    }

    if (!sections?.length) {
      return NextResponse.json({ 
        success: false,
        error: 'At least one section is required' 
      }, { status: 400 });
    }

    if (rawResponse) {
      try {
        const parsedExam = parseGeneratedExam(rawResponse);
        const result = await saveExamToDatabase(
          topic,
          sections,
          parsedExam,
          user.id
        );
        return NextResponse.json(result);
      } catch (error) {
        console.error('Error saving exam:', error);
        return NextResponse.json({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to save exam'
        }, { status: 400 });
      }
    }

    const prompt = generateExamPrompt({
      topic,
      sections,
      instructions,
      totalMarks,
      durationMinutes
    });

    const generatedText = await generateExamQuestionsRaw(prompt, 'medium', 10);
    
    return NextResponse.json({
      success: true,
      rawResponse: generatedText,
      prompt
    });

  } catch (e: any) {
    const message = e?.message || 'Failed to process request';
    console.error('Error:', message, e);
    const status = /api|provider|quota|model|Gemini|OpenAI/i.test(message) ? 502 : 500;
    return NextResponse.json({ 
      success: false,
      error: message 
    }, { status });
  }
}

async function saveExamToDatabase(
  topic: string,
  sections: SectionConfig[],
  parsedExam: any,
  tutorId: string
) {
  try {
    // Validate parsed exam structure
    if (!parsedExam.questions || !Array.isArray(parsedExam.questions)) {
      throw new Error('Invalid exam format: questions array is missing or invalid');
    }

    // Prepare exam data
    const examData = {
      title: `AI Generated Exam - ${topic}`,
      description: `An AI-generated exam about ${topic}`,
      topic: topic,
      tutor_id: tutorId,
      duration_minutes: parsedExam.metadata?.durationMinutes || 60,
      total_marks: parsedExam.metadata?.totalMarks || 
                 parsedExam.questions.reduce((sum: number, q: any) => sum + (q.marks || 1), 0),
      passing_marks: Math.ceil((parsedExam.metadata?.totalMarks || 100) * 0.5),
      status: 'draft',
      questions: parsedExam.questions || [],
      sections: parsedExam.sections || [],
      content: {
        metadata: {
          ...parsedExam.metadata,
          topic: parsedExam.metadata?.topic || topic,
          generatedAt: new Date().toISOString()
        }
      }
    };

    const { data: exam, error } = await supabase
      .from('exams')
      .insert(examData)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      examId: exam.id,
      examCode: exam.id
    };
  } catch (error) {
    console.error('Database save error:', error);
    throw error;
  }
}

function generateExamPrompt(config: {
  topic: string;
  sections: SectionConfig[];
  instructions?: string;
  totalMarks?: number;
  durationMinutes?: number;
}): string {
  let prompt = `Generate an exam about "${config.topic}" with the following structure:\n\n`;

  config.sections.forEach((section, sectionIndex) => {
    prompt += `Section ${sectionIndex + 1}: ${section.title}\n`;
    prompt += `${section.description}\n\n`;
    prompt += "Question types and counts:\n";
    
    section.questionTypes.forEach(qt => {
      prompt += `- ${qt.count} ${qt.type} questions (${qt.marks} marks each)\n`;
    });
    
    prompt += "\n";
  });

  if (config.instructions) {
    prompt += `Additional Instructions:\n${config.instructions}\n\n`;
  }

  if (config.totalMarks) {
    prompt += `Total Marks: ${config.totalMarks}\n`;
  }

  if (config.durationMinutes) {
    prompt += `Duration: ${config.durationMinutes} minutes\n`;
  }

  prompt += `\nIMPORTANT: Your response MUST be a valid JSON object with this exact structure:
{
  "questions": [
    {
      "type": "mcq|fill_in|descriptive",
      "text": "Question text",
      "options": ["Option 1", "Option 2"],
      "correctAnswer": 0,
      "explanation": "Explanation for the answer",
      "marks": 5,
      "sectionIndex": 0
    }
  ],
  "metadata": {
    "totalMarks": 100,
    "durationMinutes": 60,
    "topic": "${config.topic}"
  }
}`;

  return prompt;
}

function parseGeneratedExam(text: string): GeneratedExam {
  if (!text) {
    throw new Error('No text provided to parse');
  }

  try {
    // If input is already an object, return it
    if (typeof text === 'object' && text !== null) {
      return text as unknown as GeneratedExam;
    }

    // Clean the text
    let jsonString = text.trim();
    
    // Remove markdown code blocks if present
    const codeBlockMatch = jsonString.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      jsonString = codeBlockMatch[1];
    }

    // Try to parse directly first
    try {
      return JSON.parse(jsonString);
    } catch (directError) {
      // If direct parse fails, try to clean and parse
      const cleaned = jsonString
        .replace(/(\w+):/g, '"$1":')  // Add quotes around keys
        .replace(/'/g, '"')           // Replace single quotes
        .replace(/,\s*([}\]])/g, '$1') // Remove trailing commas
        .replace(/(\w+)\s*:/g, '"$1":') // Ensure all keys are quoted
        .replace(/:([^"\s{][^,}]*)(,?\s*[}\]])/g, ':"$1"$2'); // Add quotes around unquoted string values

      const parsed = JSON.parse(cleaned);
      
      // Validate the parsed structure
      if (!parsed.questions || !Array.isArray(parsed.questions)) {
        throw new Error('Invalid exam format: questions array is missing');
      }

      return parsed;
    }
  } catch (error) {
    console.error('Parse error details:', {
      error,
      input: text
    });
    throw new Error(`Failed to parse exam: ${error instanceof Error ? error.message : 'Invalid format'}`);
  }
}

function generateExamCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
