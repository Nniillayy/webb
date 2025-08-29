import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface Teacher {
  id: string;
  name: string;
  email: string;
  subjects: string[];
}

interface AssignSubjectFormProps {
  onClose: () => void;
}

const AssignSubjectForm: React.FC<AssignSubjectFormProps> = ({ onClose }) => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const fetchTeachers = async () => {
      try {
        const teachersCollection = collection(db, 'teachers');
        const teacherSnapshot = await getDocs(teachersCollection);
        const teacherList = teacherSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          subjects: doc.data().subjects || [doc.data().subject] || []
        } as Teacher));
        setTeachers(teacherList);
      } catch (err) {
        console.error('Error fetching teachers:', err);
        setError('Failed to load teachers');
      } finally {
        setLoading(false);
      }
    };

    fetchTeachers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedTeacher || !newSubject) {
      setError('Please select a teacher and enter a subject');
      return;
    }

    try {
      const teacherRef = doc(db, 'teachers', selectedTeacher);
      const teacherDoc = await getDoc(teacherRef);
      
      if (!teacherDoc.exists()) {
        setError('Teacher not found');
        return;
      }

      const currentSubjects = teacherDoc.data().subjects || [teacherDoc.data().subject] || [];
      
      if (currentSubjects.includes(newSubject)) {
        setError('This subject is already assigned to this teacher');
        return;
      }

      const updatedSubjects = [...currentSubjects, newSubject];

      await updateDoc(teacherRef, {
        subjects: updatedSubjects
      });

      setSuccess('Subject assigned successfully');
      setNewSubject('');
      
      // Update local state
      setTeachers(prev => prev.map(teacher => 
        teacher.id === selectedTeacher 
          ? { ...teacher, subjects: updatedSubjects }
          : teacher
      ));

      setTimeout(() => {
        onClose();
      }, 2000);

    } catch (err) {
      console.error('Error assigning subject:', err);
      setError('Failed to assign subject');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
        <div className="bg-white rounded-lg p-8">
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold mb-6">Assign Subject to Teacher</h2>
        
        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}
        
        {success && (
          <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Teacher
            </label>
            <select
              value={selectedTeacher}
              onChange={(e) => setSelectedTeacher(e.target.value)}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose a teacher</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name} - Current Subjects: {teacher.subjects.join(', ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              New Subject
            </label>
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Enter new subject"
            />
          </div>

          <div className="flex justify-end space-x-4 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Assign Subject
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AssignSubjectForm;