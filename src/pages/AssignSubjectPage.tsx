import React, { useState, ChangeEvent, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as XLSX from 'xlsx';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  setDoc,
  onSnapshot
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
  Download,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';

// Zod schema for individual assignment
const assignSubjectSchema = z.object({
  sapId: z.string().min(1, 'Student SAP ID is required'),
  subject: z.string().min(1, 'Subject is required'),
  rollNo: z.string().min(1, 'Roll Number is required'),
  semester: z.string().min(1, 'Semester is required'),
});
type AssignSubjectFormData = z.infer<typeof assignSubjectSchema>;

// Helper function for initials
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

// Helper function to extract division from rollNo
const extractDivisionFromRollNo = (rollNo: string): string => {
  if (!rollNo || rollNo.length === 0) return "Unknown";
  return rollNo.charAt(0).toUpperCase(); // e.g., "A101" -> "A"
};

// Helper function to combine semester and division
const combineSemesterAndDivision = (semester: string, division: string): string => {
  return `${semester}_${division}`; // e.g., "1_A"
};

const AssignSubjectsPage: React.FC = () => {
  const navigate = useNavigate();

  // Dashboard UI states
  const [activeTab, setActiveTab] = useState('assign-subject');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [adminData, setAdminData] = useState<{ name?: string } | null>(null);

  // Excel upload states
  const [excelData, setExcelData] = useState<any[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Individual form states
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AssignSubjectFormData>({
    resolver: zodResolver(assignSubjectSchema),
  });
  const [individualErrorMsg, setIndividualErrorMsg] = useState<string | null>(null);
  const [isSubmittingIndividual, setIsSubmittingIndividual] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Loading spinner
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

  // Fetch admin user data for header avatar
  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, 'users', auth.currentUser.uid);
      return onSnapshot(adminRef, (snap) => {
        if (snap.exists()) setAdminData(snap.data());
      });
    }
  }, []);

  // 1) Handle file selection
  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setExcelData([]);
    setSelectedFile(e.target.files?.[0] || null);
  };

  // 2) Parse Excel file
  const parseExcelFile = () => {
    if (!selectedFile) {
      setErrorMsg('No file selected.');
      return;
    }
    setErrorMsg(null);
    setIsParsing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
        setExcelData(jsonData as any[]);
      } catch (err) {
        console.error('Error parsing Excel file:', err);
        setErrorMsg('Failed to parse the Excel file. Please check its format.');
      } finally {
        setIsParsing(false);
      }
    };
    reader.readAsBinaryString(selectedFile);
  };

  // 3) Render Excel preview
  const renderExcelDataPreview = () => {
    if (excelData.length === 0) return null;
    const headers = Object.keys(excelData[0]);
    return (
      <div className="mt-6">
        <h3 className="text-lg font-semibold mb-2 text-[#7D5A50]">Excel Data Preview</h3>
        <div className="overflow-auto max-h-64 border rounded-md">
          <table className="w-full table-auto border-collapse text-sm text-[#7D5A50]">
            <thead className="bg-[#F5E6DA] text-[#7D5A50]">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {excelData.map((row, idx) => (
                <tr key={idx} className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10">
                  {headers.map((h) => (
                    <td key={h} className="py-3 px-6">{row[h]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // 4) Download Sample Excel
  const downloadSampleExcel = () => {
    const sampleData = [
      {
        name: "John Doe",
        Rollno: "A101",
        sapid: "50001234",
        semester: "1",
        courses_1: "Mathematics",
        courses_2: "Physics",
        courses_3: "",
        courses_4: "",
        courses_5: "",
        courses_6: "",
      },
      {
        name: "Jane Smith",
        Rollno: "A102",
        sapid: "50001235",
        semester: "1",
        courses_1: "Chemistry",
        courses_2: "Biology",
        courses_3: "",
        courses_4: "",
        courses_5: "",
        courses_6: "",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sample");
    XLSX.writeFile(workbook, "sample_student_courses.xlsx");
  };

  // 5) Add Excel to Firestore
  const addExcelDataToFirestore = async () => {
    if (excelData.length === 0) {
      setErrorMsg('No data to upload. Please parse the Excel file first.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsUploading(true);
    try {
      for (const row of excelData) {
        const normalized: any = {};
        Object.keys(row).forEach((k) => {
          normalized[k.toLowerCase().replace(/\s+/g, '')] = row[k];
        });
        const sapId = normalized['sapid']?.toString().trim();
        const name = normalized['name']?.toString().trim();
        const rollNo = normalized['rollno']?.toString().trim();
        const semester = normalized['semester']?.toString().trim();
        if (!sapId || !name || !rollNo || !semester) continue;

        const division = extractDivisionFromRollNo(rollNo);
        const semesterDivision = combineSemesterAndDivision(semester, division);
        const studentData = { sapId, name, rollNo, semester };

        const subjectKeys = Object.keys(normalized).filter((k) =>
          k.startsWith('courses_')
        );
        for (const sk of subjectKeys) {
          const subject = normalized[sk]?.toString().trim();
          if (!subject) continue;

          const subjectRef = doc(db, 'courses', subject);
          const subjectDoc = await getDoc(subjectRef);
          let students = subjectDoc.exists() && subjectDoc.data()?.students ? subjectDoc.data().students : {};

          // Initialize semesterDivision array if it doesn't exist
          if (!students[semesterDivision]) {
            students[semesterDivision] = [];
          }

          // Append student if not already present
          if (!students[semesterDivision].some((student: any) => student.sapId === sapId)) {
            students[semesterDivision].push(studentData);
          }

          // Write the updated students object back to Firestore
          await setDoc(subjectRef, { students }, { merge: true });
        }
      }
      setSuccessMsg('Excel data has been successfully added to Firestore!');
      setTimeout(() => navigate('/admin/dashboard'), 2000);
    } catch (err) {
      console.error('Error adding Excel data:', err);
      setErrorMsg('Failed to add Excel data to Firestore. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  // 6) Individual assignment
  const onSubmitIndividual = async (data: AssignSubjectFormData) => {
    setIndividualErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmittingIndividual(true);
    try {
      // Validate student exists
      const studentQuery = query(
        collection(db, 'students'),
        where('sapId', '==', data.sapId)
      );
      const studentSnap = await getDocs(studentQuery);
      if (studentSnap.empty) {
        throw new Error('Student not found');
      }
      const studentData = studentSnap.docs[0].data();

      const division = extractDivisionFromRollNo(data.rollNo);
      const semesterDivision = combineSemesterAndDivision(data.semester, division);
      const studentEntry = {
        sapId: data.sapId,
        name: studentData.name,
        rollNo: data.rollNo,
        semester: data.semester
      };

      const courseRef = doc(db, 'courses', data.subject);
      const courseDoc = await getDoc(courseRef);
      let students = courseDoc.exists() && courseDoc.data()?.students ? courseDoc.data().students : {};

      // Initialize semesterDivision array if it doesn't exist
      if (!students[semesterDivision]) {
        students[semesterDivision] = [];
      }

      // Append student if not already present
      if (!students[semesterDivision].some((student: any) => student.sapId === data.sapId)) {
        students[semesterDivision].push(studentEntry);
      }

      // Write the updated students object back to Firestore
      await setDoc(courseRef, { students }, { merge: true });

      setSuccessMsg('Subject assigned successfully!');
      setTimeout(() => navigate('/admin/dashboard'), 2000);
    } catch (err) {
      console.error('Error assigning subject:', err);
      setIndividualErrorMsg('Failed to assign subject. Please try again.');
    } finally {
      setIsSubmittingIndividual(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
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

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex-1 lg:ml-64"
      >
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button
            className="lg:hidden"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Toggle sidebar"
          >
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Assign Subject</h2>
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
            <h3 className="text-2xl font-bold text-[#7D5A50] mb-4">Assign Subjects</h3>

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

            {/* Section A: Excel Upload */}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Upload Excel File</label>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                  <div className="relative">
                    <input
                      type="file"
                      id="excel-file-input"
                      accept=".xlsx, .xls"
                      onChange={handleFileUpload}
                      disabled={isParsing || isUploading}
                      className="hidden"
                    />
                    <label
                      htmlFor="excel-file-input"
                      className="flex items-center justify-center w-full px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg cursor-pointer hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors disabled:opacity-50"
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
                  <motion.button
                    onClick={parseExcelFile}
                    disabled={!selectedFile || isParsing || isUploading}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                      !selectedFile || isParsing || isUploading ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {isParsing ? <><LoadingSpinner /> Parsing...</> : 'Parse File'}
                  </motion.button>
                  <motion.button
                    onClick={downloadSampleExcel}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50]"
                  >
                    <Download size={20} className="inline mr-2" />
                    Download Sample Excel
                  </motion.button>
                </div>
              </div>
              {renderExcelDataPreview()}
              {excelData.length > 0 && (
                <div className="flex justify-end mt-4">
                  <motion.button
                    onClick={addExcelDataToFirestore}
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

            {/* Section B: Individual Assignment */}
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold text-[#7D5A50] mb-4">Assign Subject Individually</h3>
              {individualErrorMsg && (
                <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
                  {individualErrorMsg}
                </div>
              )}
              <form onSubmit={handleSubmit(onSubmitIndividual)} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Student SAP ID</label>
                  <input
                    type="text"
                    {...register('sapId')}
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.sapId && <p className="mt-1 text-xs text-red-500">{errors.sapId.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Roll Number</label>
                  <input
                    type="text"
                    {...register('rollNo')}
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.rollNo && <p className="mt-1 text-xs text-red-500">{errors.rollNo.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Semester</label>
                  <input
                    type="text"
                    {...register('semester')}
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.semester && <p className="mt-1 text-xs text-red-500">{errors.semester.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">Subject</label>
                  <input
                    type="text"
                    {...register('subject')}
                    className="mt-1 block w-full px-3 py-2 border rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  />
                  {errors.subject && <p className="mt-1 text-xs text-red-500">{errors.subject.message}</p>}
                </div>
                <div className="flex justify-end mt-6">
                  <motion.button
                    type="submit"
                    disabled={isSubmittingIndividual}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                      isSubmittingIndividual ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {isSubmittingIndividual ? <><LoadingSpinner /> Processing...</> : 'Assign Subject'}
                  </motion.button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
};

export default AssignSubjectsPage;