import React, { useState, useEffect, ChangeEvent, FormEvent, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { doc, setDoc, collection, getDoc, getCountFromServer, onSnapshot } from 'firebase/firestore';
import { createUserWithEmailAndPassword, fetchSignInMethodsForEmail, AuthError } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import {
  BookOpen,
  PlusCircle,
  UserPlus,
  BookPlus,
  Users,
  Calendar,
  GraduationCap,
  FileCheck2,
  Menu,
  X,
  Settings,
} from 'lucide-react';
import { motion } from 'framer-motion';

// Define interfaces
interface TeacherExcelData {
  name: string;
  email: string;
  password: string;
  mobileNo: string;
  sapId: string;
  semesters?: { division: string; semester: string; subject: string }[]; // Optional
}

interface Semester {
  division: string;
  semester: string;
  subject: string;
}

interface TeacherData {
  name: string;
  email: string;
  password: string;
  phoneNumber: string;
  sapId: string;
  semesters: Semester[];
  role: string;
  uid?: string;
  createdAt?: Date;
}

interface Stat {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}

interface AdminData {
  name: string;
  [key: string]: any;
}

// Helper function for initials
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

const AddTeacherPage: React.FC = () => {
  const navigate = useNavigate();

  // Dashboard UI states
  const [activeTab, setActiveTab] = useState('add-teacher');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<Stat[]>([]);
  const [adminData, setAdminData] = useState<AdminData | null>(null);

  // File handling states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [excelData, setExcelData] = useState<TeacherExcelData[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Loading states
  const [isParsing, setIsParsing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Individual teacher form state
  const [individualTeacher, setIndividualTeacher] = useState<TeacherData>({
    name: '',
    email: '',
    password: '',
    phoneNumber: '',
    sapId: '',
    semesters: [{ division: '', semester: '', subject: '' }],
    role: 'teacher',
  });
  const [isAddingTeacher, setIsAddingTeacher] = useState(false);
  const [individualErrorMsg, setIndividualErrorMsg] = useState<string | null>(null);
  const [individualSuccessMsg, setIndividualSuccessMsg] = useState<string | null>(null);

  // Fetch counts for dashboard stats
  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const [studentSnapshot, teacherSnapshot, coursesSnapshot] = await Promise.all([
          getCountFromServer(collection(db, 'students')),
          getCountFromServer(collection(db, 'teachers')),
          getCountFromServer(collection(db, 'courses')),
        ]);

        setStats([
          { label: 'Total Students', value: studentSnapshot.data().count, icon: Users },
          { label: 'Total Teachers', value: teacherSnapshot.data().count, icon: GraduationCap },
          { label: 'Total Courses', value: coursesSnapshot.data().count, icon: BookOpen },
          { label: 'Attendance Rate', value: '94%', icon: Calendar },
        ]);
      } catch (error) {
        console.error('Error fetching counts:', error);
      }
    };

    fetchCounts();
  }, []);

  // Fetch admin user data for header avatar
  useEffect(() => {
    if (!auth.currentUser) {
      navigate('/login');
      return;
    }
    const adminRef = doc(db, 'users', auth.currentUser.uid);
    const unsubscribe = onSnapshot(adminRef, (docSnap) => {
      if (docSnap.exists()) {
        setAdminData(docSnap.data() as AdminData);
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Clear success/error messages after 5 seconds
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 5000);
      return () => clearTimeout(timer);
    }
    if (individualSuccessMsg) {
      const timer = setTimeout(() => setIndividualSuccessMsg(null), 5000);
      return () => clearTimeout(timer);
    }
    if (errorMsg) {
      const timer = setTimeout(() => setErrorMsg(null), 5000);
      return () => clearTimeout(timer);
    }
    if (individualErrorMsg) {
      const timer = setTimeout(() => setIndividualErrorMsg(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMsg, individualSuccessMsg, errorMsg, individualErrorMsg]);

  // Handle file selection
  const handleFileSelection = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setExcelData([]);
    if (!e.target.files || e.target.files.length === 0) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile(e.target.files[0]);
  };

  // Parse Excel file
  const parseExcelFile = async () => {
    if (!selectedFile) {
      setErrorMsg('Please select an Excel file first.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsParsing(true);

    try {
      const dataBuffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(dataBuffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: '' }) as any[];
      const parsedData: TeacherExcelData[] = rawData.map((row) => ({
        name: String(row.name || '').trim(),
        email: String(row.gmail || '').trim(),
        password: String(row.password || '').trim(),
        mobileNo: String(row.mobileNo || '').trim(),
        sapId: String(row.sapId || '').trim(),
        // Only include semesters if explicitly provided in the Excel file
        semesters: row.semester && row.division && row.subject ? [{
          semester: String(row.semester || '').trim(),
          division: String(row.division || '').trim(),
          subject: String(row.subject || '').trim(),
        }] : undefined,
      }));

      setExcelData(parsedData);
    } catch (err) {
      console.error('Error parsing Excel file:', err);
      setErrorMsg('Failed to parse the Excel file. Please check its format.');
    } finally {
      setIsParsing(false);
    }
  };

  // Add or update Excel data to Firestore
  const addOrUpdateDataToFirestore = async () => {
    if (excelData.length === 0) {
      setErrorMsg('No data to add. Please parse an Excel file first.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsUploading(true);

    try {
      for (const teacher of excelData) {
        if (!teacher.name || !teacher.email || !teacher.password || !teacher.mobileNo || !teacher.sapId) {
          console.warn('Skipping invalid record:', teacher);
          continue;
        }

        const teacherDocRef = doc(collection(db, 'teachers'), teacher.sapId);
        const teacherDoc = await getDoc(teacherDocRef);
        const emailMethods = await fetchSignInMethodsForEmail(auth, teacher.email);

        if (teacherDoc.exists() || emailMethods.length > 0) {
          // Update existing teacher, only updating fields provided by Excel
          const existingData = teacherDoc.exists() ? teacherDoc.data() : {};
          const updateData: Partial<TeacherData> = {
            name: teacher.name,
            email: teacher.email,
            password: teacher.password,
            phoneNumber: teacher.mobileNo,
            sapId: teacher.sapId,
            role: 'teacher',
          };
          // Only update semesters if provided in the Excel file
          if (teacher.semesters) {
            const existingSemesters = existingData.semesters || [];
            updateData.semesters = [...existingSemesters, ...teacher.semesters];
          }
          await setDoc(teacherDocRef, updateData, { merge: true });
          console.log(`Updated teacher: ${teacher.name} (SAP ID: ${teacher.sapId})`);
        } else {
          // Create new teacher with only the fields provided by Excel
          const userCred = await createUserWithEmailAndPassword(auth, teacher.email, teacher.password);
          const newTeacherData: TeacherData = {
            name: teacher.name,
            email: teacher.email,
            password: teacher.password,
            phoneNumber: teacher.mobileNo,
            sapId: teacher.sapId,
            semesters: teacher.semesters || [], // Use empty array if semesters not provided
            role: 'teacher',
            uid: userCred.user.uid,
            createdAt: new Date(),
          };
          await setDoc(teacherDocRef, newTeacherData);
          console.log(`Added teacher: ${teacher.name}`);
        }
      }
      setSuccessMsg('Teachers processed successfully! Redirecting to dashboard...');
      setTimeout(() => navigate('/admin/dashboard'), 3000);
    } catch (err) {
      console.error('Error processing data to Firestore:', err);
      setErrorMsg('Failed to process data to Firestore. Check console for more info.');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle individual form changes
  const handleIndividualChange = (e: ChangeEvent<HTMLInputElement>) => {
    setIndividualErrorMsg(null);
    setIndividualSuccessMsg(null);
    setIndividualTeacher({ ...individualTeacher, [e.target.name]: e.target.value });
  };

  // Handle semester changes
  const handleSemesterChange = (index: number, field: keyof Semester, value: string) => {
    const newSemesters = [...individualTeacher.semesters];
    newSemesters[index] = { ...newSemesters[index], [field]: value };
    setIndividualTeacher({ ...individualTeacher, semesters: newSemesters });
  };

  // Add new semester row
  const addSemester = () => {
    setIndividualTeacher({
      ...individualTeacher,
      semesters: [...individualTeacher.semesters, { division: '', semester: '', subject: '' }],
    });
  };

  // Add or update individual teacher
  const handleIndividualSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIndividualErrorMsg(null);
    setIndividualSuccessMsg(null);
    const { name, email, password, phoneNumber, sapId, semesters } = individualTeacher;
    if (!name || !email || !password || !phoneNumber || !sapId || semesters.some((s) => !s.division || !s.semester || !s.subject)) {
      setIndividualErrorMsg('Please fill in all fields, including at least one semester.');
      return;
    }
    setIsAddingTeacher(true);
    try {
      const teacherDocRef = doc(collection(db, 'teachers'), sapId);
      const teacherDoc = await getDoc(teacherDocRef);
      const emailMethods = await fetchSignInMethodsForEmail(auth, email);

      if (teacherDoc.exists() || emailMethods.length > 0) {
        const existingData = teacherDoc.exists() ? teacherDoc.data() : {};
        const updatedSemesters = [
          ...existingData.semesters || [],
          ...semesters,
        ];
        await setDoc(
          teacherDocRef,
          {
            ...existingData,
            name,
            email,
            password,
            phoneNumber,
            sapId,
            semesters: updatedSemesters,
            role: 'teacher',
          },
          { merge: true }
        );
        setIndividualSuccessMsg(`Teacher "${name}" updated successfully!`);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(teacherDocRef, {
          name,
          email,
          password,
          phoneNumber,
          sapId,
          semesters,
          role: 'teacher',
          uid: userCred.user.uid,
          createdAt: new Date(),
        });
        setIndividualSuccessMsg(`Teacher "${name}" added successfully!`);
      }
      setIndividualTeacher({
        name: '',
        email: '',
        password: '',
        phoneNumber: '',
        sapId: '',
        semesters: [{ division: '', semester: '', subject: '' }],
        role: 'teacher',
      });
    } catch (authErr: unknown) {
      const ae = authErr as AuthError;
      setIndividualErrorMsg(ae.message || 'Failed to process teacher. Please try again.');
      console.error('Error processing individual teacher:', authErr);
    } finally {
      setIsAddingTeacher(false);
    }
  };

  // Download sample Excel file
  const downloadSampleExcel = () => {
    const sampleData = [
      {
        name: 'John Doe',
        gmail: 'john.doe@example.com',
        password: 'Password123',
        mobileNo: '1234567890',
        sapId: 'T12345',
        // Optionally include semester data in the sample
        // semester: '1',
        // division: 'B',
        // subject: 'ESS',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sample Teachers');
    XLSX.writeFile(wb, 'sample_teacher_data.xlsx');
  };

  // Render preview table
  const renderPreviewTable = () => {
    if (excelData.length === 0) return null;
    const hasSemesterData = excelData.some(teacher => teacher.semesters && teacher.semesters.length > 0);
    return (
      <div className="mt-4 border p-4 rounded-md bg-white/50 backdrop-blur-lg">
        <h3 className="text-lg font-semibold mb-2 text-[#7D5A50]">Preview Parsed Data</h3>
        <div className="max-h-64 overflow-auto">
          <table className="w-full table-auto border-collapse text-sm text-[#7D5A50]">
            <thead className="bg-[#F5E6DA] text-[#7D5A50]">
              <tr>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Name</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Email</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Password</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Mobile No</th>
                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">SAP ID</th>
                {hasSemesterData && (
                  <>
                    <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Semester</th>
                    <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Division</th>
                    <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Subject</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {excelData.map((teacher, idx) => (
                <tr key={idx} className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10">
                  <td className="py-3 px-6">{teacher.name}</td>
                  <td className="py-3 px-6">{teacher.email}</td>
                  <td className="py-3 px-6">{teacher.password}</td>
                  <td className="py-3 px-6">{teacher.mobileNo}</td>
                  <td className="py-3 px-6">{teacher.sapId}</td>
                  {hasSemesterData && (
                    teacher.semesters && teacher.semesters.length > 0 ? (
                      teacher.semesters.map((sem, sIdx) => (
                        <React.Fragment key={sIdx}>
                          <td className="py-3 px-6">{sem.semester}</td>
                          <td className="py-3 px-6">{sem.division}</td>
                          <td className="py-3 px-6">{sem.subject}</td>
                        </React.Fragment>
                      ))
                    ) : (
                      <>
                        <td className="py-3 px-6">-</td>
                        <td className="py-3 px-6">-</td>
                        <td className="py-3 px-6">-</td>
                      </>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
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
            { label: 'Final Submissions', tab: 'final-submissions', route: '/admin/final-submissions', icon: FileCheck2 },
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
          <h2 className="text-2xl font-bold text-[#7D5A50]">Add Teacher</h2>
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

        {/* Page Content */}
        <main className="p-6 space-y-8">
          {/* Excel Upload Section */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Add Teachers via Excel</h3>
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
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Upload Excel File
                </label>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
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
                      className="flex items-center justify-center w-full px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg cursor-pointer hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                    >
                      {selectedFile ? 'Change File' : 'Choose File'}
                    </label>
                    {selectedFile && (
                      <p className="mt-1 text-sm text-gray-700">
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
                </div>
                <div className="flex space-x-4 mt-4">
                  <motion.button
                    onClick={downloadSampleExcel}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50]"
                  >
                    Download Sample Excel
                  </motion.button>
                  {selectedFile && (
                    <motion.button
                      onClick={parseExcelFile}
                      disabled={isParsing}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                        isParsing ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {isParsing ? 'Parsing...' : 'Parse File'}
                    </motion.button>
                  )}
                </div>
              </div>
              {renderPreviewTable()}
              {excelData.length > 0 && (
                <div className="flex justify-end mt-4">
                  <motion.button
                    onClick={addOrUpdateDataToFirestore}
                    disabled={isUploading}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                      isUploading ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {isUploading ? 'Processing...' : 'Add/Update Data to Firestore'}
                  </motion.button>
                </div>
              )}
            </div>
          </div>

          {/* Individual Add Section */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Add Teacher Individually</h3>
            {individualErrorMsg && (
              <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
                {individualErrorMsg}
              </div>
            )}
            {individualSuccessMsg && (
              <div className="p-4 mb-6 text-green-700 bg-green-100 border-l-4 border-green-500 rounded">
                {individualSuccessMsg}
              </div>
            )}
            <form onSubmit={handleIndividualSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Name</label>
                  <input
                    type="text"
                    name="name"
                    value={individualTeacher.name}
                    onChange={handleIndividualChange}
                    placeholder="Enter name"
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Email</label>
                  <input
                    type="email"
                    name="email"
                    value={individualTeacher.email}
                    onChange={handleIndividualChange}
                    placeholder="Enter email"
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Password</label>
                  <input
                    type="password"
                    name="password"
                    value={individualTeacher.password}
                    onChange={handleIndividualChange}
                    placeholder="Enter password"
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Phone Number</label>
                  <input
                    type="text"
                    name="phoneNumber"
                    value={individualTeacher.phoneNumber}
                    onChange={handleIndividualChange}
                    placeholder="Enter phone number"
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">SAP ID</label>
                  <input
                    type="text"
                    name="sapId"
                    value={individualTeacher.sapId}
                    onChange={handleIndividualChange}
                    placeholder="Enter SAP ID"
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                  />
                </div>
              </div>

              {/* Semesters Section */}
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Semesters</label>
                {individualTeacher.semesters.map((semester, index) => (
                  <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <label className="block text-sm text-[#7D5A50]">Semester</label>
                      <input
                        type="text"
                        value={semester.semester}
                        onChange={(e) => handleSemesterChange(index, 'semester', e.target.value)}
                        placeholder="e.g., 1"
                        className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-[#7D5A50]">Division</label>
                      <input
                        type="text"
                        value={semester.division}
                        onChange={(e) => handleSemesterChange(index, 'division', e.target.value)}
                        placeholder="e.g., B"
                        className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-[#7D5A50]">Subject</label>
                      <input
                        type="text"
                        value={semester.subject}
                        onChange={(e) => handleSemesterChange(index, 'subject', e.target.value)}
                        placeholder="e.g., ESS"
                        className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end space-x-4">
                <motion.button
                  type="button"
                  onClick={addSemester}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                >
                  Add Another Semester
                </motion.button>
                <motion.button
                  type="submit"
                  disabled={isAddingTeacher}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                    isAddingTeacher ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {isAddingTeacher ? 'Processing...' : 'Add/Update Teacher'}
                </motion.button>
              </div>
            </form>
          </div>
        </main>
      </motion.div>
    </div>
  );
};

export default AddTeacherPage;  