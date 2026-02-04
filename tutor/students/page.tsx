'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, UserPlus, Loader2 } from 'lucide-react';
import { generateStudentPassword } from '@/utils/randomGenerator';
import { toast } from '@/components/ui/use-toast';
import { createStudent } from '@/app/actions/student-actions';

interface Student {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      setIsFetching(true);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('User not authenticated');
      }

      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('tutor_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      setStudents(data || []);
    } catch (error) {
      console.error('Error fetching students:', error);
      toast({
        title: 'Error',
        description: 'Failed to load students',
        variant: 'destructive',
      });
    } finally {
      setIsFetching(false);
    }
  };

  const isValidEmail = (email: string) => {
    // Very basic validation
    if (typeof email !== 'string') return false;
    
    // Check for basic email pattern
    const parts = email.split('@');
    if (parts.length !== 2) return false;
    
    const [local, domain] = parts;
    if (!local || !domain) return false;
    
    // Check for at least one dot in domain
    if (!domain.includes('.')) return false;
    
    // Check for valid characters (very permissive)
    const validChars = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;
    if (!validChars.test(email)) return false;
    
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (!email || !name) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    
    if (!isValidEmail(normalizedEmail)) {
      toast({
        title: 'Invalid Email Format',
        description: `Please check the email format: ${normalizedEmail}`,
        variant: 'destructive',
      });
      return;
    }
    
    setIsLoading(true);
    
    try {
      const result = await createStudent(normalizedEmail, name);
      
      if (result.success) {
        // If we have a password in the result (fallback case)
        if (result.password) {
          toast({
            title: 'Student Added',
            description: `Account created but email failed to send. Please provide these details to the student: Email: ${normalizedEmail}, Password: ${result.password}`
          });
        } else {
          toast({
            title: 'Success',
            description: 'Student created successfully! A password reset email has been sent to the student.',
          });
        }
        
        // Reset form and refresh list
        setEmail('');
        setName('');
        await fetchStudents();
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error adding student:', error);
      
      let errorMessage = 'Failed to add student';
      const errorDetails = error instanceof Error ? error.message : String(error);
      
      // Handle specific error cases
      if (errorDetails.includes('already registered') || errorDetails.includes('already in use')) {
        errorMessage = 'This email is already registered';
      } else if (errorDetails.includes('invalid email') || errorDetails.includes('email format')) {
        errorMessage = 'Please enter a valid email address';
      } else if (errorDetails.includes('forbidden')) {
        errorMessage = 'This email domain is not allowed';
      } else {
        errorMessage = `Error: ${errorDetails}`;
      }
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Students</h1>
      </div>

      {/* Add Student Form */}
      <div className="bg-[#060606] p-6 rounded-lg border border-[#161616]">
        <h2 className="text-xl font-semibold mb-4">Add New Student</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student name"
                required
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                required
                className="w-full"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Student
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Students List */}
      <div className="bg-[#060606] rounded-lg border border-[#161616] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Student List</h2>
        </div>
        {isFetching ? (
          <div className="flex justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : students.length === 0 ? (
          <div className="text-center p-8 text-gray-500">
            <p className="mb-2">No students found.</p>
            <p>Add a student using the form above to get started.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {students.map((student) => (
              <div key={student.id} className="p-4 hover:bg-[#1956ff] flex justify-between items-center">
                <div>
                  <h3 className="font-medium">{student.name}</h3>
                  <p className="text-sm text-gray-500">{student.email}</p>
                </div>
                <div className="text-sm text-gray-500">
                  Added on {new Date(student.created_at).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
