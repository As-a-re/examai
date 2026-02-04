"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Clock, BookOpen, Loader2 } from "lucide-react";
import { fetchExams } from "@/lib/api";
import { useSession } from "@/lib/hooks/use-session";

interface Exam {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_marks: number;
  status: "draft" | "published" | "completed";
  tutor: {
    first_name: string;
    last_name: string;
  };
  sections: Array<{
    questions: Array<{ id: string }>;
  }>;
  score?: number;
  created_at: string;
  updated_at: string;
}

export default function StudentExams() {
  const { user, isLoading: sessionLoading } = useSession();

  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (!user?.id) return;

    const loadExams = async () => {
      try {
        setIsLoading(true);
        const data = await fetchExams({ studentId: user.id });
        setExams(data);
      } catch (err) {
        console.error(err);
        setError("Failed to load exams");
      } finally {
        setIsLoading(false);
      }
    };

    loadExams();
  }, [user?.id]);

  const filteredExams = exams.filter((exam) =>
    [exam.title, exam.description, `${exam.tutor.first_name} ${exam.tutor.last_name}`]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  const totalQuestions = (exam: Exam) =>
    exam.sections.reduce(
      (total, section) => total + (section.questions?.length || 0),
      0
    );

  if (sessionLoading || isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-red-500">
        <p>{error}</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  if (filteredExams.length === 0) {
    return (
      <div className="text-center p-10">
        <BookOpen className="mx-auto h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-medium">
          {searchTerm ? "No matching exams" : "No exams available"}
        </h3>
        <p className="text-muted-foreground mt-1">
          {searchTerm
            ? "Try another search term."
            : "You don’t have any exams yet."}
        </p>
        {searchTerm && (
          <Button className="mt-4" variant="outline" onClick={() => setSearchTerm("")}>
            Clear search
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex flex-col md:flex-row justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">My Exams</h1>
          <p className="text-muted-foreground">
            View and take your available exams
          </p>
        </div>

        <Input
          placeholder="Search exams..."
          className="w-full md:w-64"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {filteredExams.map((exam) => {
          const tutorName = `${exam.tutor.first_name} ${exam.tutor.last_name}`;

          return (
            <Card key={exam.id} className="p-4">
              <div className="flex flex-col md:flex-row justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold">{exam.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {exam.description || "No description"}
                  </p>

                  <div className="flex flex-wrap gap-3 text-sm mt-2 text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {exam.duration_minutes} mins
                    </span>
                    <span>{totalQuestions(exam)} questions</span>
                    <span>By {tutorName}</span>
                  </div>
                </div>

                <Link href={`/student/exam/${exam.id}`}>
                  <Button>
                    {exam.status === "completed" ? "View Results" : "Start Exam"}
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
