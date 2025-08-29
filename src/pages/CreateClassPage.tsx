import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  doc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  updateDoc,
  arrayUnion,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  BookOpen,
  PlusCircle,
  UserPlus,
  BookPlus,
  Menu,
  X,
  FileCheck2,
  Settings,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { zodResolver } from '@hookform/resolvers/zod';

// SCHEMA
const classSchema = z.object({
  className: z.string().min(1, 'Class name is required'),
  section: z.string().min(1, 'Section is required'),
  semester: z.string().min(1, 'Semester is required'),
  courseCode: z.string().min(1, 'Course code is required'),
  assignedTeacher: z.string().min(1, 'Assigned teacher ID is required'),
});
type ClassFormData = z.infer<typeof classSchema>;

// Helper function for initials
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

const CreateClassPage: React.FC = () => {
  const navigate = useNavigate();

  // Dashboard UI states
  const [activeTab, setActiveTab] = useState('create-class');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [adminData, setAdminData] = useState<{ name?: string } | null>(null);

  // Form state
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ClassFormData>({
    resolver: zodResolver(classSchema),
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Fetch admin user data for avatar
  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, 'users', auth.currentUser.uid);
      return onSnapshot(adminRef, (snap) => {
        if (snap.exists()) setAdminData(snap.data());
      });
    }
  }, []);

  // Form submission
  const onSubmit = async (data: ClassFormData) => {
    try {
      setErrorMsg(null);
      setSuccessMsg(null);

      // Check if course code already exists in courses collection
      const courseQuery = query(
        collection(db, 'courses'),
        where('courseCode', '==', data.courseCode)
      );
      const courseSnapshot = await getDocs(courseQuery);
      if (!courseSnapshot.empty) {
        setErrorMsg('A course with this course code already exists.');
        return;
      }

      // Store in courses collection with className as document ID, including only courseCode
      const courseDocRef = doc(db, 'courses', data.className);
      await setDoc(courseDocRef, {
        courseCode: data.courseCode,
      });

      // Store in teachers collection under assignedTeacher (SAP ID) in semesters array
      const teacherDocRef = doc(db, 'teachers', data.assignedTeacher);
      await updateDoc(teacherDocRef, {
        semesters: arrayUnion({
          division: data.section,
          semester: data.semester,
          subject: data.className,
        }),
      });

      setSuccessMsg('Course created successfully!');
      setTimeout(() => navigate('/admin/dashboard'), 2000);
    } catch (e: any) {
      console.error('Error creating course:', e);
      setErrorMsg('Failed to create course. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      {/* Mobile sidebar overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-30 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 w-64 p-6 z-50
          bg-gradient-to-b from-[#8D7F79] to-[#7D5A50]
          text-[#F5E6DA]
          transform transition-transform duration-300
          ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0
        `}
      >
        <button
          className="absolute top-4 right-4 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        >
          <X size={24} className="text-[#F5E6DA]" />
        </button>
        <div className="flex items-center mb-10 space-x-3">
          <BookOpen size={32} className="text-[#F5E6DA]" />
          <h2 className="text-2xl font-bold">PATH</h2>
        </div>
        <nav className="space-y-4">
          {[
            { label: 'Overview', tab: 'overview', route: '/admin/dashboard', icon: BookOpen },
            { label: 'Add Teacher', tab: 'add-teacher', route: '/admin/add-teacher', icon: UserPlus },
            { label: 'Add Student', tab: 'add-student', route: '/admin/add-student', icon: UserPlus },
            { label: 'Create Class', tab: 'create-class', route: '/admin/create-class', icon: PlusCircle },
            { label: 'Assign Subject', tab: 'assign-subject', route: '/admin/assign-subject', icon: BookPlus },
            { label: 'Upload Timetable', tab: 'uploadtt', route: '/admin/uploadtt', icon: BookPlus },
            { label: "Final Submissions", route: "/admin/final-submissions", icon: FileCheck2 },
          ].map(({ label, tab, route, icon: Icon }) => {
            const isActive = activeTab === tab;
            return (
              <motion.button
                key={label}
                onClick={() => {
                  setActiveTab(tab);
                  navigate(route);
                  setIsSidebarOpen(false);
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`flex items-center w-full p-3 rounded-lg transition-colors ${
                  isActive ? 'bg-[#7D5A50] text-[#F5E6DA]' : 'hover:bg-[#8D7F79] text-[#F5E6DA]'
                }`}
              >
                <Icon size={20} className="mr-3" />
                {label}
              </motion.button>
            );
          })}
        </nav>
      </aside>

      {/* Main content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex-1 lg:ml-64"
      >
        {/* Header */}
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button
            className="lg:hidden"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Toggle sidebar"
          >
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Create Course</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/admin-account-settings')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/admin-account-settings')}
              tabIndex={0}
              aria-label="Account Settings"
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
            >
              <Settings size={20} className="text-[#7D5A50]" />
            </button>
          </div>
        </header>

        <main className="p-6 space-y-8">
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Create Course</h3>

            {errorMsg && (
              <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-4 mb-6 text-green-700 bg-green-100 border-l-4 border-green-500 rounded">
                {successMsg}
              </div>
            )}

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Course Name</label>
                <input
                  type="text"
                  {...register('className')}
                  placeholder="Enter course name"
                  className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                />
                {errors.className && (
                  <p className="mt-1 text-xs text-red-500">{errors.className.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Section</label>
                <input
                  type="text"
                  {...register('section')}
                  placeholder="Enter section"
                  className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                />
                {errors.section && (
                  <p className="mt-1 text-xs text-red-500">{errors.section.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Semester</label>
                <input
                  type="text"
                  {...register('semester')}
                  placeholder="Enter semester"
                  className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                />
                {errors.semester && (
                  <p className="mt-1 text-xs text-red-500">{errors.semester.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Course Code</label>
                <input
                  type="text"
                  {...register('courseCode')}
                  placeholder="Enter course code"
                  className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                />
                {errors.courseCode && (
                  <p className="mt-1 text-xs text-red-500">{errors.courseCode.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Assigned Teacher ID (SAP ID)</label>
                <input
                  type="text"
                  {...register('assignedTeacher')}
                  placeholder="Enter teacher ID"
                  className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                />
                {errors.assignedTeacher && (
                  <p className="mt-1 text-xs text-red-500">{errors.assignedTeacher.message}</p>
                )}
              </div>

              <div className="flex justify-end mt-6">
                <motion.button
                  onClick={handleSubmit(onSubmit)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50]"
                >
                  Create Course
                </motion.button>
              </div>
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
};

export default CreateClassPage;