import React, { useState, useEffect, ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as XLSX from 'xlsx';
import {
  doc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  getDoc,
  updateDoc,
  getCountFromServer,
  onSnapshot
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  AuthError
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import {
  BookOpen,
  PlusCircle,
  UserPlus,
  BookPlus,
  Users,
  Calendar,
  GraduationCap,
  Menu,
  X,
  FileCheck2
} from 'lucide-react';
import { motion } from 'framer-motion';

// -------------------------------
// SECTION 1: Single Student Form Functionality
// -------------------------------
const studentSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  sapId: z.string().min(1, 'SAP ID is required'),
  class: z.string().min(1, 'Class is required'),
  acedemicYear: z.string().min(1, 'Academic Year is required'),
  sem: z.enum(['I', 'II'], { required_error: 'Semester is required' }),
  mobileNo: z.string().min(10, 'Mobile number must be at least 10 digits'),
  dept: z.string().min(1, 'Department is required'),
  rollNo: z.string().min(1, 'Roll number is required'),
});
type StudentFormData = z.infer<typeof studentSchema>;

// SECTION 2: Excel File Upload Functionality
interface StudentExcelData {
  parentSapid: string;
  parentEmail: string;
  parentPassword: string;
  name: string;
  email: string;
  password: string;
  sapId: string;
  class: string;
  sem: string;
  mobileNo: string;
  dept: string;
  rollNo: string;
  acedemicYear: string;
}

// Helper function for initials
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

const AddStudentPage: React.FC = () => {
  const navigate = useNavigate();

  // Dashboard UI states
  const [activeTab, setActiveTab] = useState('add-student');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<{ label: string; value: number | string; icon: React.FC<any> }[]>([]);
  const [adminData, setAdminData] = useState<{ name?: string } | null>(null);

  // Excel Upload states
  const [excelData, setExcelData] = useState<StudentExcelData[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Single form states
  const { register, handleSubmit, formState: { errors } } = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
  });
  const [singleErrorMsg, setSingleErrorMsg] = useState<string | null>(null);
  const [isSubmittingSingle, setIsSubmittingSingle] = useState(false);

  // Success popup states
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Loading Spinner component
  const LoadingSpinner = () => (
    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
    </svg>
  );

  // Loading overlay component
  const LoadingOverlay = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="flex flex-col items-center gap-2">
        <LoadingSpinner />
        <p className="text-white">Loading...</p>
      </div>
    </div>
  );

  // Success popup component
  const SuccessPopup = ({ message, onClose }: { message: string; onClose: () => void }) => (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
      <div className="bg-white/50 backdrop-blur-lg p-6 rounded-xl shadow-md w-11/12 max-w-md">
        <h3 className="text-xl font-semibold mb-4 text-[#7D5A50]">Success!</h3>
        <p className="mb-6 text-gray-700">{message}</p>
        <motion.button
          onClick={onClose}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
        >
          Close
        </motion.button>
      </div>
    </div>
  );

  // Fetch dashboard stats
  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const studentsColl = collection(db, 'students');
        const teachersColl = collection(db, 'teachers');
        const coursesColl = collection(db, 'courses');
        const studentSnap = await getCountFromServer(studentsColl);
        const teacherSnap = await getCountFromServer(teachersColl);
        const courseSnap = await getCountFromServer(coursesColl);
        setStats([
          { label: 'Total Students', value: studentSnap.data().count, icon: Users },
          { label: 'Total Teachers', value: teacherSnap.data().count, icon: GraduationCap },
          { label: 'Total Courses', value: courseSnap.data().count, icon: BookOpen },
          { label: 'Attendance Rate', value: '94%', icon: Calendar },
        ]);
      } catch (e) {
        console.error('Error fetching counts:', e);
      }
    };
    fetchCounts();
  }, []);

  // Fetch admin user data
  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, 'users', auth.currentUser.uid);
      const unsub = onSnapshot(adminRef, (snap) => {
        if (snap.exists()) setAdminData(snap.data());
      });
      return unsub;
    }
  }, []);


  // Handle file change
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSelectedFile(e.target.files?.[0] || null);
    setExcelData([]);
  };

  // Parse Excel file
  const parseExcelFile = async () => {
    if (!selectedFile) { setErrorMsg('No file selected.'); return; }
    setErrorMsg(null); setIsParsing(true);
    try {
      const buf = await selectedFile.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      let rows: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      if (rows[0]?.[0]?.toString().toLowerCase().includes('parent')) rows.shift();
      const data = rows.map(r => ({
        parentSapid: String(r[0]), parentEmail: String(r[1]), parentPassword: String(r[2]),
        name: String(r[3]), email: String(r[4]), password: String(r[5]), sapId: String(r[6]),
        class: String(r[7]), sem: String(r[8]), mobileNo: String(r[9]),
        dept: String(r[10]), rollNo: String(r[11]), acedemicYear: String(r[12]),
      }));
      setExcelData(data);
      if (!data.length) setErrorMsg('No valid rows found.');
    } catch (e) {
      console.error(e); setErrorMsg('Failed to parse file.');
    } finally {
      setIsParsing(false);
    }
  };

  // Convert semester roman to number
  const convertSemester = (sem: string) => sem === 'I' ? '1' : sem === 'II' ? '2' : sem;

  // Download sample Excel file
  const downloadSampleExcel = () => {
    const sampleData = [
      {
        parentSapid: '',
        parentEmail: '',
        parentPassword: '',
        name: 'John Doe',
        email: 'john.doe@example.com',
        password: 'Password123',
        sapId: 'S12345',
        class: 'A',
        sem: 'I',
        mobileNo: '1234567890',
        dept: 'Computer Science',
        rollNo: 'CS001',
        acedemicYear: '2024-2025',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sample Students');
    XLSX.writeFile(wb, 'sample_student_data.xlsx');
  };

  // Add Excel data to Firestore
  const addDataToFirestore = async () => {
    if (!excelData.length) { setErrorMsg('Upload & parse a file first.'); return; }
    setIsUploading(true); setErrorMsg(null);
    try {
      for (const row of excelData) {
        if (!row.name || !row.email || !row.password || !row.sapId) continue;
        const studentRef = doc(db, 'students', row.sapId);
        const studentSnap = await getDoc(studentRef);
        let cred;
        if (!studentSnap.exists()) {
          try { cred = await createUserWithEmailAndPassword(auth, row.email, row.password); }
          catch (ae) {
            const e = ae as AuthError;
            if (e.code === 'auth/email-already-in-use') {
              cred = await signInWithEmailAndPassword(auth, row.email, row.password);
            } else {
              console.error(e); continue;
            }
          }
          await setDoc(studentRef, {
            name: row.name,
            email: row.email,
            sapId: row.sapId,
            class: row.class,
            acedemicYear: row.acedemicYear,
            semester: convertSemester(row.sem),
            mobileNo: row.mobileNo,
            dept: row.dept,
            rollNo: row.rollNo,
            role: 'student',
            uid: cred!.user.uid,
            createdAt: new Date(),
          }, { merge: true });
        } else {
          await updateDoc(studentRef, {
            name: row.name,
            class: row.class,
            acedemicYear: row.acedemicYear,
            semester: convertSemester(row.sem),
            mobileNo: row.mobileNo,
            dept: row.dept,
            rollNo: row.rollNo,
          }, { merge: true });
        }
        if (row.parentSapid && row.parentEmail && row.parentPassword) {
          try {
            await createUserWithEmailAndPassword(auth, row.parentEmail, row.parentPassword);
          } catch (ae) {
            if ((ae as AuthError).code === 'auth/email-already-in-use') {
              await signInWithEmailAndPassword(auth, row.parentEmail, row.parentPassword);
            }
          }
          await setDoc(
            doc(db, 'parents', row.parentSapid),
            {
              sapId: row.parentSapid,
              stuSapId: row.sapId,
              email: row.parentEmail,
              role: 'parent',
              createdAt: new Date(),
            },
            { merge: true }
          );
        }
      }
      setSuccessMessage('Excel processed successfully!'); setShowSuccessPopup(true);
    } catch (e) {
      console.error(e); setErrorMsg('Failed to add data.');
    } finally {
      setIsUploading(false);
    }
  };

  // Single form submission
  const onSubmit = async (data: StudentFormData) => {
    setSingleErrorMsg(null); setIsSubmittingSingle(true);
    try {
      const q = query(collection(db, 'students'), where('sapId', '==', data.sapId));
      if (!(await getDocs(q)).empty) {
        setSingleErrorMsg('SAP ID exists.');
        return;
      }
      const cred = await createUserWithEmailAndPassword(auth, data.email, data.password);
      await setDoc(doc(db, 'students', data.sapId), {
        ...data,
        semester: convertSemester(data.sem),
        role: 'student',
        uid: cred.user.uid,
        createdAt: new Date(),
      }, { merge: true });
      setSuccessMessage('Student added successfully!'); setShowSuccessPopup(true);
    } catch (e: any) {
      console.error(e);
      if (e.code === 'auth/email-already-in-use') setSingleErrorMsg('Email in use.');
      else setSingleErrorMsg('Failed to add student.');
    } finally {
      setIsSubmittingSingle(false);
    }
  };

  // Render preview table
  const renderPreviewTable = () => {
    if (!excelData.length) return null;
    return (
      <div className="mt-6">
        <h3 className="text-lg font-semibold mb-2 text-[#7D5A50]">Preview Parsed Data</h3>
        <div className="overflow-auto border rounded-md" style={{ maxHeight: '300px' }}>
          <table className="w-full table-auto border-collapse text-sm text-[#7D5A50]">
            <thead className="bg-[#F5E6DA] text-[#7D5A50] sticky top-0">
              <tr>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Parent SAP ID</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Parent Email</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Student Name</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Student Email</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Student Password</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Student SAP ID</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Class</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Sem</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Mobile No</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Dept</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Roll No</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Academic Year</th>
              </tr>
            </thead>
            <tbody>
              {excelData.map((row, idx) => (
                <tr key={idx} className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10">
                  <td className="py-3 px-6">{row.parentSapid}</td>
                  <td className="py-3 px-6">{row.parentEmail}</td>
                  <td className="py-3 px-6">{row.name}</td>
                  <td className="py-3 px-6">{row.email}</td>
                  <td className="py-3 px-6">{row.password}</td>
                  <td className="py-3 px-6">{row.sapId}</td>
                  <td className="py-3 px-6">{row.class}</td>
                  <td className="py-3 px-6">{row.sem}</td>
                  <td className="py-3 px-6">{row.mobileNo}</td>
                  <td className="py-3 px-6">{row.dept}</td>
                  <td className="py-3 px-6">{row.rollNo}</td>
                  <td className="py-3 px-6">{row.acedemicYear}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  const handleFileSelection = (e: ChangeEvent<HTMLInputElement>) => {
      setErrorMsg(null);
      setSuccessMessage('');
      setExcelData([]);
      if (!e.target.files || e.target.files.length === 0) {
        setSelectedFile(null);
        return;
      }
      setSelectedFile(e.target.files[0]);
    };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      {/* Mobile overlay */}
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
        <div className="mt-auto pt-8">
        </div>
      </aside>

      {/* Main Content */}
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
          <h2 className="text-2xl font-bold text-[#7D5A50]">Add Student</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/admin-account-settings')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/admin-account-settings')}
              tabIndex={0}
              aria-label="Account Settings"
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
            >
              <span className="font-semibold text-[#7D5A50]">{adminData?.name ? getInitials(adminData.name) : '?'}</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-6 space-y-8">
          {/* Excel Upload Section */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Add Students via Excel</h3>
            {errorMsg && (
              <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
                {errorMsg}
              </div>
            )}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Upload Excel File
                </label>
                <div className="flex flex-col gap-4">
                  <div className="relative">
                    <input
                      type="file"
                      id="excel-file-input"
                      accept=".xlsx, .xls"
                      onChange={handleFileSelection}
                      className="hidden"
                    />
                    <label
                      htmlFor="excel-file-input"
                      className="flex items-center justify-center w-full max-w-[150px] px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg cursor-pointer hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                    >
                      {selectedFile ? 'Change File' : 'Choose File'}
                    </label>
                    {selectedFile && (
                      <p className="mt-2 text-sm text-gray-700">
                        Selected file: {selectedFile.name}
                        <button
                          onClick={() => setSelectedFile(null)}
                          className="ml-2 text-red-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-4">
                    <motion.button
                      onClick={downloadSampleExcel}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] w-full max-w-[200px]"
                    >
                      Download Sample Excel
                    </motion.button>
                    {selectedFile && (
                      <motion.button
                        onClick={parseExcelFile}
                        disabled={isParsing || isUploading}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] w-full max-w-[150px] ${
                          isParsing || isUploading ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        {isParsing ? <><LoadingSpinner /> Parsing...</> : 'Parse File'}
                      </motion.button>
                    )}
                  </div>
                </div>
              </div>
              {renderPreviewTable()}
              {excelData.length > 0 && (
                <div className="flex justify-end mt-4">
                  <motion.button
                    onClick={addDataToFirestore}
                    disabled={isUploading}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                      isUploading ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {isUploading ? <><LoadingSpinner /> Processing...</> : 'Add Data to Firestore'}
                  </motion.button>
                </div>
              )}
            </div>
          </div>

          {/* Individual Student Form Section */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Add Student Individually</h3>
            {singleErrorMsg && (
              <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
                {singleErrorMsg}
              </div>
            )}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Name</label>
                  <input
                    type="text"
                    {...register('name')}
                    placeholder="Enter name"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Email</label>
                  <input
                    type="email"
                    {...register('email')}
                    placeholder="Enter email"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Password</label>
                  <input
                    type="password"
                    {...register('password')}
                    placeholder="Enter password"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Mobile No</label>
                  <input
                    type="text"
                    {...register('mobileNo')}
                    placeholder="Enter mobile number"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.mobileNo && <p className="mt-1 text-xs text-red-500">{errors.mobileNo.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">SAP ID</label>
                  <input
                    type="text"
                    {...register('sapId')}
                    placeholder="Enter SAP ID"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.sapId && <p className="mt-1 text-xs text-red-500">{errors.sapId.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Class</label>
                  <input
                    type="text"
                    {...register('class')}
                    placeholder="Enter class"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.class && <p className="mt-1 text-xs text-red-500">{errors.class.message}</p>}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Academic Year</label>
                  <input
                    type="text"
                    {...register('acedemicYear')}
                    placeholder="Enter academic year"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.acedemicYear && <p className="mt-1 text-xs text-red-500">{errors.acedemicYear.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Semester</label>
                  <select
                    {...register('sem')}
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  >
                    <option value="">Select Semester</option>
                    <option value="I">I</option>
                    <option value="II">II</option>
                  </select>
                  {errors.sem && <p className="mt-1 text-xs text-red-500">{errors.sem.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Department</label>
                  <input
                    type="text"
                    {...register('dept')}
                    placeholder="Enter department"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.dept && <p className="mt-1 text-xs text-red-500">{errors.dept.message}</p>}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Roll No</label>
                  <input
                    type="text"
                    {...register('rollNo')}
                    placeholder="Enter roll number"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.rollNo && <p className="mt-1 text-xs text-red-500">{errors.rollNo.message}</p>}
                </div>
              </div>
              <div className="flex justify-end mt-6">
                <motion.button
                  type="submit"
                  disabled={isSubmittingSingle}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                    isSubmittingSingle ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {isSubmittingSingle ? <><LoadingSpinner /> Processing...</> : 'Add Student'}
                </motion.button>
              </div>
            </form>
          </div>
        </main>

        {(isParsing || isUploading || isSubmittingSingle) && <LoadingOverlay />}
        {showSuccessPopup && (
          <SuccessPopup
            message={successMessage}
            onClose={() => {
              setShowSuccessPopup(false);
              navigate('/admin/dashboard');
            }}
          />
        )}
      </motion.div>
    </div>
  );
};

export default AddStudentPage;