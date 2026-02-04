'use client';

import { useEffect, useState } from 'react';
import { getStudyMaterials } from '@/app/actions/exam-actions';
import { FileText, Download, Search, Filter } from 'lucide-react';

interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  subject: string;
  fileUrl: string;
  fileType: string;
  createdAt: string;
  updatedAt: string;
}

export default function StudyMaterials() {
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [filteredMaterials, setFilteredMaterials] = useState<StudyMaterial[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchMaterials() {
      try {
        const data = await getStudyMaterials();
        setMaterials(data);
        setFilteredMaterials(data);
      } catch (err) {
        console.error('Failed to fetch study materials:', err);
        setError('Failed to load study materials. Please try again later.');
      } finally {
        setLoading(false);
      }
    }

    fetchMaterials();
  }, []);

  useEffect(() => {
    let result = [...materials];
    
    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(material => 
        material.title.toLowerCase().includes(query) ||
        material.description.toLowerCase().includes(query) ||
        material.subject.toLowerCase().includes(query)
      );
    }
    
    // Apply subject filter
    if (subjectFilter !== 'all') {
      result = result.filter(material => material.subject === subjectFilter);
    }
    
    setFilteredMaterials(result);
  }, [searchQuery, subjectFilter, materials]);

  // Get unique subjects for filter dropdown
  const subjects = ['all', ...new Set(materials.map(m => m.subject))];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center p-6 max-w-md">
          <div className="text-destructive mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <h3 className="text-lg font-medium mb-2">Error Loading Materials</h3>
          <p className="text-muted-foreground text-sm">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background">
      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold">Study Materials</h1>
              <p className="text-muted-foreground mt-1">Access all your study resources in one place</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search materials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 w-full border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                />
              </div>
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <select 
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="pl-10 pr-8 py-2 border rounded-md appearance-none focus:ring-2 focus:ring-primary focus:border-transparent bg-white dark:bg-gray-800"
                >
                  <option value="all">All Subjects</option>
                  {subjects
                    .filter(subject => subject !== 'all')
                    .map((subject) => (
                      <option key={subject} value={subject}>
                        {subject}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {filteredMaterials.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMaterials.map((material) => (
                <div key={material.id} className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <FileText className="h-6 w-6 text-primary" />
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {material.fileType.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="text-lg font-medium mb-2 line-clamp-2">{material.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                      {material.description || 'No description available'}
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        {new Date(material.createdAt).toLocaleDateString()}
                      </span>
                      <a
                        href={material.fileUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-primary hover:underline"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground">No materials found</h3>
              <p className="text-muted-foreground mt-1">
                {searchQuery || subjectFilter !== 'all'
                  ? 'Try adjusting your search or filter criteria'
                  : 'No study materials have been uploaded yet.'}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
