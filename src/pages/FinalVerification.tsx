import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { toast, Toaster } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  PlusCircle,
  UserPlus,
  BookPlus,
  Menu,
  X,
  FileCheck2,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';

// Define a type for student entries we will display
interface Student {
  sapId: string;
  subjects: string[];
}

// Helper function for initials
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

// Loading spinner component
const LoadingSpinner = () => (
  <svg
    className="animate-spin h-5 w-5 mr-2 text-white inline-block"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8v8H4z"
    />
  </svg>
);

const FinalVerification: React.FC = () => {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [adminData, setAdminData] = useState<{ name?: string } | null>(null);

  // Dropdown state
  const [departments, setDepartments] = useState<string[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);

  // Selected filters for first section
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');

  // Selected filters for second section
  const [selectedDeptV, setSelectedDeptV] = useState('');
  const [selectedSemesterV, setSelectedSemesterV] = useState('');
  const [selectedDivisionV, setSelectedDivisionV] = useState('');

  // Students lists and loading states
  const [studentsAllSubmitted, setStudentsAllSubmitted] = useState<Student[]>([]);
  const [verifiedStudents, setVerifiedStudents] = useState<Student[]>([]);
  const [loadingAllSubmitted, setLoadingAllSubmitted] = useState(false);
  const [loadingVerifiedList, setLoadingVerifiedList] = useState(false);
  const [verifyingSap, setVerifyingSap] = useState<string | null>(null);
  const [loadingReady, setLoadingReady] = useState(false);

  // Fetch admin data for initials
  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, 'users', auth.currentUser.uid);
      return onSnapshot(adminRef, (snap) => {
        if (snap.exists()) setAdminData(snap.data());
      });
    }
  }, []);

  // Fetch unique Dept, Semester, Division values
  useEffect(() => {
    const fetchStudentFields = async () => {
      const studentSnap = await getDocs(collection(db, 'students'));
      const deptSet = new Set<string>();
      const semSet = new Set<string>();
      const divSet = new Set<string>();
      studentSnap.forEach((doc) => {
        const data = doc.data() as any;
        if (data.dept) deptSet.add(data.dept);
        if (data.semester) semSet.add(data.semester);
        if (data.class) divSet.add(data.class);
      });
      setDepartments(Array.from(deptSet));
      setSemesters(Array.from(semSet));
      setDivisions(Array.from(divSet));
    };
    fetchStudentFields();
  }, []);

  // Handler: Show students with all submittedFiles true
  const handleShowStudents = async () => {
    if (!selectedDept || !selectedSemester || !selectedDivision) {
      toast.error('Please select department, semester, and division.');
      return;
    }
    setLoadingAllSubmitted(true);
    try {
      const docId = `${selectedSemester}_${selectedDept}_${selectedDivision}`;
      const docRef = doc(db, 'final_submission', docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as any;
        const studentsData = data.students || {};
        const filtered: Student[] = [];
        Object.entries(studentsData).forEach(([sapId, studentData]: any) => {
          const submittedFiles = studentData.submittedFiles;
          if (submittedFiles && Object.values(submittedFiles).every(val => val === true)) {
            const subjects = Object.keys(submittedFiles);
            filtered.push({ sapId, subjects });
          }
        });
        setStudentsAllSubmitted(filtered);
      } else {
        setStudentsAllSubmitted([]);
        toast.error('No students found for the selected filters.');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch students.');
    } finally {
      setLoadingAllSubmitted(false);
    }
  };

  // Handler: Mark a single student as verified
  const handleVerify = async (sapId: string) => {
    if (!selectedDept || !selectedSemester || !selectedDivision) return;
    setVerifyingSap(sapId);
    try {
      const docId = `${selectedSemester}_${selectedDept}_${selectedDivision}`;
      const docRef = doc(db, 'final_submission', docId);
      await updateDoc(docRef, { [`students.${sapId}.verifiedByAdmin`]: true });
      setStudentsAllSubmitted(prev => prev.filter(s => s.sapId !== sapId));
      toast.success(`Student ${sapId} verified successfully.`);
    } catch (error) {
      console.error(error);
      toast.error(`Failed to verify student ${sapId}.`);
    } finally {
      setVerifyingSap(null);
    }
  };

  // Handler: Show students who have verifiedByAdmin = true
  const handleShowVerified = async () => {
    if (!selectedDeptV || !selectedSemesterV || !selectedDivisionV) {
      toast.error('Please select department, semester, and division.');
      return;
    }
    setLoadingVerifiedList(true);
    try {
      const docId = `${selectedSemesterV}_${selectedDeptV}_${selectedDivisionV}`;
      const docRef = doc(db, 'final_submission', docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as any;
        const studentsData = data.students || {};
        const verifiedList: Student[] = [];
        Object.entries(studentsData).forEach(([sapId, studentData]: any) => {
          if (studentData.verifiedByAdmin === true) {
            const subjects = studentData.submittedFiles ? Object.keys(studentData.submittedFiles) : [];
            verifiedList.push({ sapId, subjects });
          }
        });
        setVerifiedStudents(verifiedList);
      } else {
        setVerifiedStudents([]);
        toast.error('No verified students found for the selected filters.');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch verified students.');
    } finally {
      setLoadingVerifiedList(false);
    }
  };

  // Handler: Mark all listed verified students as readyForCollection
  const handleReadyForCollection = async () => {
    if (!selectedDeptV || !selectedSemesterV || !selectedDivisionV) {
      toast.error('Please select department, semester, and division.');
      return;
    }
    setLoadingReady(true);
    try {
      const docId = `${selectedSemesterV}_${selectedDeptV}_${selectedDivisionV}`;
      const docRef = doc(db, 'final_submission', docId);
      const updates: any = {};
      verifiedStudents.forEach(student => {
        updates[`students.${student.sapId}.readyForCollection`] = true;
      });
      await updateDoc(docRef, updates);
      toast.success('All verified students marked ready for collection.');
      setVerifiedStudents([]);
    } catch (error) {
      console.error(error);
      toast.error('Failed to mark students ready for collection.');
    } finally {
      setLoadingReady(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      <Toaster
        position="top-right"
        toastOptions={{
          success: {
            style: {
              background: '#DCFCE7',
              color: '#15803D',
              borderLeft: '4px solid #22C55E',
              padding: '12px',
              borderRadius: '8px',
            },
          },
          error: {
            style: {
              background: '#FEE2E2',
              color: '#B91C1C',
              borderLeft: '4px solid #EF4444',
              padding: '12px',
              borderRadius: '8px',
            },
          },
        }}
      />
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-30 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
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
            { label: 'Final Submissions', tab: 'final-submissions', route: '/admin/final-submissions', icon: FileCheck2 },
          ].map(({ label, tab, route, icon: Icon }) => {
            const isActive = tab === 'final-submissions';
            return (
              <motion.button
                key={label}
                onClick={() => {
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

      <div className="flex-1 lg:ml-64">
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button
            className="lg:hidden"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Toggle sidebar"
          >
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Final Verification</h2>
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
          {/* Section 1: Filter and Show Students */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h2 className="text-2xl font-bold text-[#7D5A50] mb-6">
              Verify Student Submissions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <select
                value={selectedDept}
                onChange={e => setSelectedDept(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Department</option>
                {departments.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={selectedSemester}
                onChange={e => setSelectedSemester(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Semester</option>
                {semesters.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={selectedDivision}
                onChange={e => setSelectedDivision(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Division</option>
                {divisions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <motion.button
              onClick={handleShowStudents}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="mt-4 px-6 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
            >
              Show Students
            </motion.button>

            {loadingAllSubmitted ? (
              <div className="mt-8 flex flex-col items-center">
                <LoadingSpinner />
                <p className="mt-2 text-[#7D5A50]">Loading students...</p>
              </div>
            ) : (
              studentsAllSubmitted.length > 0 && (
                <div className="mt-8 space-y-4">
                  {studentsAllSubmitted.map(student => (
                    <div key={student.sapId} className="border border-[#F5C2A0]/50 p-3 rounded bg-white">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <span className="font-medium text-[#7D5A50]">
                            SAP ID: {student.sapId}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {student.subjects.map(code => (
                              <span
                                key={code}
                                className="text-sm px-3 py-1 bg-[#F5C2A0]/50 text-[#7D5A50] rounded-full"
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                        </div>
                        {verifyingSap === student.sapId ? (
                          <LoadingSpinner />
                        ) : (
                          <motion.button
                            onClick={() => handleVerify(student.sapId)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="px-3 py-1 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                          >
                            Verify
                          </motion.button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* Section 2: Filter and Show Verified Students */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h2 className="text-2xl font-bold text-[#7D5A50] mb-6">
              Verified Students
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <select
                value={selectedDeptV}
                onChange={e => setSelectedDeptV(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Department</option>
                {departments.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={selectedSemesterV}
                onChange={e => setSelectedSemesterV(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Semester</option>
                {semesters.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={selectedDivisionV}
                onChange={e => setSelectedDivisionV(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
              >
                <option value="">Select Division</option>
                {divisions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <motion.button
              onClick={handleShowVerified}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="mt-4 px-6 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
            >
              Show Verified Students
            </motion.button>

            {loadingVerifiedList ? (
              <div className="mt-8 flex flex-col items-center">
                <LoadingSpinner />
                <p className="mt-2 text-[#7D5A50]">Loading verified students...</p>
              </div>
            ) : (
              verifiedStudents.length > 0 && (
                <div className="mt-8 space-y-4">
                  {verifiedStudents.map(student => (
                    <div key={student.sapId} className="border border-[#F5C2A0]/50 p-3 rounded bg-white">
                      <div className="flex items-center gap-4">
                        <span className="font-medium text-[#7D5A50]">
                          SAP ID: {student.sapId}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {student.subjects.map(code => (
                            <span
                              key={code}
                              className="text-sm px-3 py-1 bg-[#F5C2A0]/50 text-[#7D5A50] rounded-full"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="mt-6">
                    <motion.button
                      onClick={handleReadyForCollection}
                      disabled={loadingReady}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`px-6 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors flex items-center ${
                        loadingReady ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {loadingReady ? (
                        <>
                          <LoadingSpinner />
                          <span>Marking Ready...</span>
                        </>
                      ) : (
                        'Ready for Collection'
                      )}
                    </motion.button>
                  </div>
                </div>
              )
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default FinalVerification;