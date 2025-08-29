import React, { useEffect, useState } from 'react';
import { db, auth } from '../lib/firebase';
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  BookOpen,
  Users,
  Clock,
  ChevronRight,
  Upload,
  Calculator,
  Bell,
  Plus,
  Trash2,
  Search,
  Download,
  BarChart2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import * as XLSX from 'xlsx';

interface MarksData {
  sapId: string;
  name: string;
  [key: string]: number | string; // Dynamic columns for ptmarks, custom columns, or sheet names
  category: string;
}

interface SemesterEntry {
  division: string;
  semester: string;
  subject: string;
}

interface CourseDoc {
  courseCode: string;
  students: {
    [semesterDivision: string]: {
      name: string;
      sapId: string;
      rollNo?: string;
      semester?: string;
    }[];
  };
}

interface MarksDoc {
  [sapId: string]:
    | {
        name: string;
        [key: string]: number | string;
        category: string;
      }
    | {
        bright: number;
        average: number;
        weak: number;
      };
}

// --------------------
// HELPER FUNCTIONS
// --------------------
const getInitials = (name: string): string => {
  if (!name || name.trim() === '') return '?';
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || '?';
  return (words[0][0] + (words[1] ? words[1][0] : '')).toUpperCase() || '?';
};

const combineSemesterAndDivision = (semester: string, division: string): string => {
  return `${semester}_${division}`; // e.g., "1_A"
};

const validateThresholds = (bright: number, average: number, weak: number): boolean => {
  return bright > average && average > weak && weak >= 0;
};

const getCategory = (marks: number, brightThreshold: number, averageThreshold: number, weakThreshold: number): string => {
  if (marks >= brightThreshold) return 'Bright';
  if (marks >= averageThreshold) return 'Average';
  if (marks >= weakThreshold) return 'Weak';
  return 'Poor';
};

const getCategoryStyle = (category: string | undefined) => {
  switch (category) {
    case 'Bright':
      return 'bg-green-50 text-green-800 font-medium';
    case 'Average':
      return 'bg-blue-50 text-blue-800 font-medium';
    case 'Weak':
      return 'bg-yellow-50 text-yellow-800 font-medium';
    default:
      return 'bg-red-50 text-red-800 font-medium';
  }
};

function MarksPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allSemesters, setAllSemesters] = useState<SemesterEntry[]>([]);
  const [semesterList, setSemesterList] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [divisions, setDivisions] = useState<string[]>([]);
  const [selectedDivision, setSelectedDivision] = useState('');
  const [subjectList, setSubjectList] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [marksData, setMarksData] = useState<MarksData[]>([]);
  const [filteredMarksData, setFilteredMarksData] = useState<MarksData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sheetColumns, setSheetColumns] = useState<string[]>([]);
  const [newColumnName, setNewColumnName] = useState('');
  const [brightThreshold, setBrightThreshold] = useState<number>(18);
  const [averageThreshold, setAverageThreshold] = useState<number>(12);
  const [weakThreshold, setWeakThreshold] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [teacherName, setTeacherName] = useState<string>('');
  const [isViewingMarks, setIsViewingMarks] = useState<boolean>(false);

  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setCurrentUser(user);
      if (user) {
        await fetchTeacherSemesters(user.uid);
      } else {
        setError('User not authenticated.');
        navigate('/login');
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const fetchTeacherSemesters = async (uid: string) => {
    try {
      const teachersRef = collection(db, 'teachers');
      const q = query(teachersRef, where('uid', '==', uid));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setError('Teacher profile not found.');
        return;
      }

      const teacherDoc = snapshot.docs[0];
      const teacherData = teacherDoc.data();
      setTeacherName(teacherData.name || 'Unknown Teacher');
      const semesters = teacherData.semesters as SemesterEntry[] | undefined;
      if (!semesters || !Array.isArray(semesters)) {
        setError('No semester data found in teacher profile.');
        return;
      }

      setAllSemesters(semesters);
      const uniqueSems = Array.from(new Set(semesters.map((s) => s.semester))).sort();
      setSemesterList(uniqueSems);
    } catch (err) {
      console.error('Error fetching teacher data:', err);
      setError('Unable to load teacher data.');
    }
  };

  useEffect(() => {
    if (!selectedSemester) {
      setDivisions([]);
      setSelectedDivision('');
      setSubjectList([]);
      setSelectedSubject('');
      setMarksData([]);
      setFilteredMarksData([]);
      setSheetColumns([]);
      setSearchQuery('');
      return;
    }
    const filtered = allSemesters.filter((entry) => entry.semester === selectedSemester);
    const uniqueDivs = Array.from(new Set(filtered.map((f) => f.division))).sort();
    setDivisions(uniqueDivs);
    setSelectedDivision('');
    setSubjectList([]);
    setSelectedSubject('');
    setMarksData([]);
    setFilteredMarksData([]);
    setSheetColumns([]);
    setSearchQuery('');
  }, [selectedSemester, allSemesters]);

  useEffect(() => {
    if (!selectedDivision || !selectedSemester) {
      setSubjectList([]);
      setSelectedSubject('');
      setMarksData([]);
      setFilteredMarksData([]);
      setSheetColumns([]);
      setSearchQuery('');
      return;
    }
    const filtered = allSemesters.filter(
      (entry) => entry.semester === selectedSemester && entry.division === selectedDivision
    );
    const subs = Array.from(new Set(filtered.map((f) => f.subject))).sort();
    setSubjectList(subs);
    setSelectedSubject('');
    setMarksData([]);
    setFilteredMarksData([]);
    setSheetColumns([]);
    setSearchQuery('');
  }, [selectedDivision, selectedSemester, allSemesters]);

  const fetchCourseDoc = async (courseId: string) => {
    try {
      const courseRef = doc(db, 'courses', courseId);
      const courseSnap = await getDoc(courseRef);
      if (!courseSnap.exists()) {
        setError(`No course document found for ID: ${courseId}`);
        return;
      }
  
      const courseData = courseSnap.data() as CourseDoc;
      if (!courseData.students || typeof courseData.students !== 'object') {
        setError('No students found in course document.');
        return;
      }
  
      const semesterDivision = combineSemesterAndDivision(selectedSemester, selectedDivision);
      const divisionStudents = courseData.students[semesterDivision] || [];
  
      const fromCourseDoc = divisionStudents.map((s) => ({
        sapId: s.sapId,
        name: s.name || 'Unknown',
        ptmarks: 0,
        category: 'Poor',
      }));
  
      const sortedData = fromCourseDoc.sort((a, b) => a.sapId.localeCompare(b.sapId));
      setMarksData(sortedData);
      setFilteredMarksData(sortedData);
      setSheetColumns(['ptmarks']);
      setSearchQuery('');
    } catch (error) {
      console.error('Error fetching course document:', error);
      setError('Failed to load course data.');
    }
  };

  const fetchMarksData = async () => {
    try {
      setError('');
      setSuccess('');
      if (!selectedSemester) {
        setError('Please select a Semester.');
        setMarksData([]);
        setFilteredMarksData([]);
        setSheetColumns([]);
        return;
      }
      if (!selectedDivision) {
        setError('Please select a Division.');
        setMarksData([]);
        setFilteredMarksData([]);
        setSheetColumns([]);
        return;
      }
      if (!selectedSubject) {
        setError('Please select a Subject.');
        setMarksData([]);
        setFilteredMarksData([]);
        setSheetColumns([]);
        return;
      }

      setLoading(true);

      const docId = `${selectedSemester}_${selectedSubject}_${selectedDivision}`.replace(/\s+/g, '_');
      const subjectDocRef = doc(db, 'marks', docId);
      const subjectSnap = await getDoc(subjectDocRef);

      if (!subjectSnap.exists()) {
        setError('No marks data found for the selected subject.');
        setMarksData([]);
        setFilteredMarksData([]);
        setSheetColumns([]);
        return;
      }

      const subjectData = subjectSnap.data() as MarksDoc;
      if (!subjectData) {
        setError('Invalid marks data.');
        setMarksData([]);
        setFilteredMarksData([]);
        setSheetColumns([]);
        return;
      }

      if (subjectData.thresholds) {
        const thresholds = subjectData.thresholds as { bright: number; average: number; weak: number };
        setBrightThreshold(thresholds.bright || 18);
        setAverageThreshold(thresholds.average || 12);
        setWeakThreshold(thresholds.weak || 0);
      }

      const dynamicColumns = Object.keys(subjectData)
        .filter((key) => key !== 'thresholds' && subjectData[key] && 'name' in subjectData[key])
        .reduce((cols, sapId) => {
          const data = subjectData[sapId] as any;
          return [...cols, ...Object.keys(data).filter((k) => k !== 'name' && k !== 'category' && k !== 'sapId')];
        }, [] as string[]);
      setSheetColumns([...new Set(dynamicColumns)]);

      const marksArray: MarksData[] = [];
      for (const [sapId, data] of Object.entries(subjectData)) {
        if (sapId !== 'thresholds' && data && 'name' in data) {
          const row: MarksData = {
            sapId,
            name: data.name || '',
            category: data.category || 'Poor',
          };
          dynamicColumns.forEach((col) => {
            row[col] = data[col] || 0;
          });
          marksArray.push(row);
        }
      }

      const sortedArray = marksArray.sort((a, b) => a.sapId.localeCompare(b.sapId));
      setMarksData(sortedArray);
      setFilteredMarksData(sortedArray);
      setSuccess('Marks loaded successfully!');
    } catch (err) {
      console.error('Error fetching marks:', err);
      setError('Failed to load marks.');
      setMarksData([]);
      setFilteredMarksData([]);
      setSheetColumns([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSubject && !isViewingMarks) {
      fetchCourseDoc(selectedSubject);
    }
  }, [selectedSubject, isViewingMarks]);

  useEffect(() => {
    if (isViewingMarks && selectedSemester && selectedDivision && selectedSubject) {
      fetchMarksData();
    } else if (isViewingMarks) {
      setMarksData([]);
      setFilteredMarksData([]);
      setSheetColumns([]);
      setSearchQuery('');
      setError('Please select all dropdowns to view marks.');
    }
  }, [selectedSemester, selectedDivision, selectedSubject, isViewingMarks]);

  useEffect(() => {
    if (!searchQuery) {
      setFilteredMarksData(marksData);
      return;
    }

    const lowerQuery = searchQuery.toLowerCase();
    const filtered = marksData.filter(
      (item) =>
        item.sapId.toLowerCase().includes(lowerQuery) ||
        item.name.toLowerCase().includes(lowerQuery)
    );
    setFilteredMarksData(filtered);
  }, [searchQuery, marksData]);

  const handleExcelChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setError('No file selected.');
      return;
    }

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });

      const newMarksData: MarksData[] = [];
      const newColumns: string[] = [];

      workbook.SheetNames.forEach((sheetName) => {
        const worksheet = workbook.Sheets[sheetName];
        const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        if (jsonData.length < 2) return;

        const headers = jsonData[0].map((h: any) => String(h).trim().toLowerCase());
        const nameIndex = headers.indexOf('name');
        const sapIndex = headers.indexOf('sapid');
        const markIndex = headers.indexOf('marks');

        if (nameIndex === -1 || sapIndex === -1 || markIndex === -1) {
          setError(`Sheet "${sheetName}" is missing required headers (name, sapid, marks).`);
          return;
        }

        const columnName = sheetName.trim().toLowerCase();
        newColumns.push(columnName);

        jsonData.slice(1).forEach((row: any[]) => {
          const nameVal = row[nameIndex] ?? '';
          const sapVal = String(row[sapIndex] ?? '');
          const markVal = Number(row[markIndex] ?? 0);
          if (!sapVal) return;

          let student = newMarksData.find((m) => m.sapId === sapVal);
          if (!student) {
            student = {
              sapId: sapVal,
              name: String(nameVal),
              category: 'Poor',
            };
            newMarksData.push(student);
          }
          student[columnName] = Math.max(0, Math.min(20, markVal));
          if (newColumns.length === 1) {
            student.category = getCategory(markVal, brightThreshold, averageThreshold, weakThreshold);
          }
        });
      });

      if (newColumns.length === 0) {
        setError('No valid sheets found in the Excel file.');
        return;
      }

      const sortedData = newMarksData.sort((a, b) => a.sapId.localeCompare(b.sapId));
      setSheetColumns([...new Set(newColumns)]);
      setMarksData(sortedData);
      setFilteredMarksData(sortedData);
      setSearchQuery('');
      setError('');
      setSuccess('Excel file parsed successfully!');
      setIsViewingMarks(false);
    } catch (ex) {
      console.error('Error reading excel file:', ex);
      setError('Error reading excel file. Please check the format.');
    }
  };

  const handleMarkChange = (sapId: string, column: string, value: number) => {
    if (isViewingMarks) return;
    setMarksData((prev) =>
      prev.map((item) =>
        item.sapId === sapId
          ? {
              ...item,
              [column]: Math.max(0, Math.min(20, value)),
              category:
                column === 'ptmarks'
                  ? getCategory(value, brightThreshold, averageThreshold, weakThreshold)
                  : item.category,
            }
          : item
      )
    );
  };

  const addNewColumn = () => {
    if (!newColumnName || newColumnName.trim() === '') {
      setError('Please enter a valid column name.');
      return;
    }
    const normalizedColumnName = newColumnName.trim().toLowerCase();
    if (sheetColumns.includes(normalizedColumnName)) {
      setError('Column name already exists.');
      return;
    }

    setSheetColumns([...sheetColumns, normalizedColumnName]);
    const updatedData = marksData.map((item) => ({
      ...item,
      [normalizedColumnName]: 0,
    }));
    setMarksData(updatedData);
    setFilteredMarksData(updatedData);
    setNewColumnName('');
    setError('');
    setSuccess(`Column "${normalizedColumnName}" added successfully!`);
  };

  const deleteColumn = (column: string) => {
    setSheetColumns(sheetColumns.filter((col) => col !== column));
    const updatedData = marksData.map((item) => {
      const newItem = { ...item };
      delete newItem[column];
      return newItem;
    });
    setMarksData(updatedData);
    setFilteredMarksData(updatedData);
    setSuccess(`Column "${column}" deleted successfully!`);
  };

  const handleViewMarks = async () => {
    if (isViewingMarks) {
      setIsViewingMarks(false);
      setSuccess('Returned to upload mode. You can now enter marks manually or upload a new Excel file.');
      setError('');
      setMarksData([]);
      setFilteredMarksData([]);
      setSheetColumns([]);
      setSearchQuery('');
      if (selectedSubject) {
        await fetchCourseDoc(selectedSubject);
      }
      return;
    }

    setIsViewingMarks(true);
    await fetchMarksData();
  };

  useEffect(() => {
    if (!isViewingMarks && sheetColumns.includes('ptmarks')) {
      const updatedData = marksData.map((item) => ({
        ...item,
        category: getCategory(Number(item.ptmarks) || 0, brightThreshold, averageThreshold, weakThreshold),
      }));
      setMarksData(updatedData);
      setFilteredMarksData(
        searchQuery
          ? updatedData.filter(
              (item) =>
                item.sapId.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
          : updatedData
      );
    }
  }, [brightThreshold, averageThreshold, weakThreshold, isViewingMarks]);

  const handleDownloadSampleExcel = () => {
    const sampleData = [
      { SapId: '57480220001', Name: 'NAME_1', Marks: 10 },
      { SapId: '57480220002', Name: 'NAME_2', Marks: 11 },
      { SapId: '57480220003', Name: 'NAME_3', Marks: 12 },
      { SapId: '57480220004', Name: 'NAME_4', Marks: 13 },
      { SapId: '57480220005', Name: 'NAME_5', Marks: 14 },
      { SapId: '57480220006', Name: 'NAME_6', Marks: 15 },
      { SapId: '57480220007', Name: 'NAME_7', Marks: 16 },
      { SapId: '57480220008', Name: 'NAME_8', Marks: 17 },
      { SapId: '57480220009', Name: 'NAME_9', Marks: 18 },
      { SapId: '57480220010', Name: 'NAME_10', Marks: 19 },
    ];

    const workbook = XLSX.utils.book_new();

    const pt1Worksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, pt1Worksheet, 'PT1');

    const pt2Worksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, pt2Worksheet, 'PT2');

    const taWorksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, taWorksheet, 'TA');

    const termworkWorksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, termworkWorksheet, 'TERMWORK');

    const practicalWorksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, practicalWorksheet, 'PRACTICAL');

    XLSX.writeFile(workbook, 'sample_marks_upload.xlsx');
  };

  const handleUpload = async () => {
    try {
      setError('');
      setSuccess('');
      if (!selectedSemester) {
        setError('Please select a Semester.');
        return;
      }
      if (!selectedDivision) {
        setError('Please select a Division.');
        return;
      }
      if (!selectedSubject) {
        setError('Please select a Subject.');
        return;
      }
      if (marksData.length === 0) {
        setError('No marks data to upload. Please enter marks manually or upload an Excel file.');
        return;
      }
      if (!validateThresholds(brightThreshold, averageThreshold, weakThreshold)) {
        setError('Thresholds must be in descending order: Bright > Average > Weak.');
        return;
      }

      setLoading(true);

      const docId = `${selectedSemester}_${selectedSubject}_${selectedDivision}`.replace(/\s+/g, '_');
      const subjectDocRef = doc(db, 'marks', docId);

      // Fetch existing document
      const subjectSnap = await getDoc(subjectDocRef);
      const existingData = subjectSnap.exists() ? (subjectSnap.data() as MarksDoc) : {};

      // Prepare new data
      const formatted: Record<string, any> = {
        thresholds: {
          bright: brightThreshold,
          average: averageThreshold,
          weak: weakThreshold,
        },
      };

      // Merge existing student data with new data
      marksData.forEach((m) => {
        const row: any = {
          name: m.name,
          category: m.category,
        };
        // Transform sheetColumns to uppercase and append "MARKS"
        sheetColumns.forEach((col) => {
          const newColName = `${col}Marks`;
          if (col in m) {
            row[newColName] = m[col];
          }
        });
        // Calculate ptMarks: average of pt1 and pt2 if pt2 exists, otherwise use pt1
        const hasPt1 = 'pt1' in m && typeof m.pt1 === 'number' && !isNaN(m.pt1);
        const hasPt2 = 'pt2' in m && typeof m.pt2 === 'number' && !isNaN(m.pt2);
        if (hasPt1 && hasPt2) {
          row.ptMarks = ((m.pt1 as number) + (m.pt2 as number)) / 2;
        } else if (hasPt1) {
          row.ptMarks = m.pt1 as number;
        }
        formatted[m.sapId] = {
          ...(existingData[m.sapId] && 'name' in existingData[m.sapId] ? existingData[m.sapId] : {}),
          ...row,
        };
      });

      // Preserve existing students not in the current marksData
      for (const [sapId, data] of Object.entries(existingData)) {
        if (sapId !== 'thresholds' && !formatted[sapId]) {
          formatted[sapId] = data;
        }
      }

      // Update Firestore document
      await setDoc(subjectDocRef, formatted, { merge: true });

      // Update student documents with categories
      for (const student of marksData) {
        const studentDocRef = doc(db, 'students', student.sapId);
        const studentSnap = await getDoc(studentDocRef);
        const existingStudentData = studentSnap.exists() ? studentSnap.data() : {};
        await setDoc(
          studentDocRef,
          {
            ...existingStudentData,
            [`categories.${docId}`]: student.category,
          },
          { merge: true }
        );
      }

      setSuccess('Marks, thresholds, and student categories uploaded successfully!');
    } catch (err) {
      console.error('Upload Error:', err);
      setError(`Failed to upload marks: ${err}`);
    } finally {
      setLoading(false);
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
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0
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
          <button
            onClick={() => {
              navigate('/teacher-dashboard');
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Users size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => {
              navigate('/attendance');
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Clock size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Attendance</span>
          </button>
          <button
            onClick={() => {
              navigate('/experiments');
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Upload size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Experiments</span>
          </button>
          <button
            onClick={() => {
              navigate('/marks');
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg bg-[#7D5A50] hover:bg-[#8D7F79] transition-colors"
          >
            <Calculator size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Marks</span>
          </button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              navigate("/co-analysis");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <BarChart2 size={20} className="mr-3 text-[#F5E6DA]" />
            <span>CO Analysis</span>
          </motion.button>
        </nav>
      </aside>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="flex-1 lg:ml-64"
      >
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button className="lg:hidden" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Mark Upload</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/account-settings')}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
              aria-label="Account Settings"
            >
              <span className="font-semibold text-[#7D5A50]">{getInitials(teacherName)}</span>
            </button>
          </div>
        </header>

        <main className="p-6 space-y-8">
          {error && (
            <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
              {error}
            </div>
          )}
          {success && (
            <div className="p-4 mb-6 text-green-800 bg-green-100 border border-green-400 rounded">
              {success}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 border-l-4 border-[#F5C2A0] shadow">
              <div className="flex items-center">
                <Calculator size={24} className="p-3 bg-[#F5C2A0] rounded-full text-[#7D5A50]" />
                <div className="ml-4">
                  <p className="text-sm text-gray-700">Total Students</p>
                  <h3 className="text-2xl font-bold text-[#7D5A50]">{filteredMarksData.length}</h3>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <div className="space-y-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Select Semester
                </label>
                <select
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                >
                  <option value="">-- Select Semester --</option>
                  {semesterList.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSemester && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Select Division
                  </label>
                  <select
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                    value={selectedDivision}
                    onChange={(e) => setSelectedDivision(e.target.value)}
                  >
                    <option value="">-- Select Division --</option>
                    {divisions.map((div) => (
                      <option key={div} value={div}>
                        {div}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedSemester && selectedDivision && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Select Subject
                  </label>
                  <select
                    className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                  >
                    <option value="">-- Select Subject --</option>
                    {subjectList.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mb-6">
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Upload Excel File
                </label>
                <div className="flex items-center space-x-4">
                  <label
                    className={`cursor-pointer bg-[#7D5A50] text-[#F5E6DA] px-4 py-2 rounded-lg border border-[#8D7F79] hover:bg-[#8D7F79] transition-colors ${
                      isViewingMarks || !selectedSubject ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    <span>Choose File</span>
                    <input
                      type="file"
                      accept=".xlsx, .xls"
                      onChange={handleExcelChange}
                      className="hidden"
                      disabled={isViewingMarks || !selectedSubject}
                    />
                  </label>
                  <button
                    onClick={handleViewMarks}
                    disabled={loading || !selectedSubject}
                    className={`px-4 py-2 bg-[#7D5A50] text-[#F5E6DA] rounded-lg border border-[#8D7F79] hover:bg-[#8D7F79] transition-colors ${
                      loading || !selectedSubject ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {loading ? 'Loading...' : isViewingMarks ? 'Back to Upload' : 'View Uploaded Marks'}
                  </button>
                  <button
                    onClick={handleDownloadSampleExcel}
                    className="flex items-center px-4 py-2 bg-[#7D5A50] text-[#F5E6DA] rounded-lg border border-[#8D7F79] hover:bg-[#8D7F79] transition-colors"
                  >
                    <Download size={20} className="mr-2" />
                    Download Sample Excel
                  </button>
                  <span className="text-sm text-gray-500">Excel file with sheets containing name, sapid, marks</span>
                </div>
              </div>

              {!isViewingMarks && selectedSubject && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Add New Column
                  </label>
                  <div className="flex items-center space-x-4">
                    <input
                      type="text"
                      value={newColumnName}
                      onChange={(e) => setNewColumnName(e.target.value)}
                      placeholder="Enter column name"
                      className="block w-1/3 border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                    />
                    <button
                      onClick={addNewColumn}
                      className="flex items-center px-4 py-2 bg-[#7D5A50] text-[#F5E6DA] rounded-lg border border-[#8D7F79] hover:bg-[#8D7F79] transition-colors"
                    >
                      <Plus size={20} className="mr-2" />
                      Add Column
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-[#F5C2A0]/20 p-4 rounded-lg">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Bright Threshold
                  </label>
                  <div className="flex items-center">
                    <input
                      type="number"
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      value={brightThreshold}
                      onChange={(e) => setBrightThreshold(Number(e.target.value))}
                      min={0}
                      max={20}
                    />
                    <span className="ml-2 text-green-600 font-medium">Marks</span>
                  </div>
                </div>
                <div className="bg-[#F5C2A0]/20 p-4 rounded-lg">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Average Threshold
                  </label>
                  <div className="flex items-center">
                    <input
                      type="number"
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      value={averageThreshold}
                      onChange={(e) => setAverageThreshold(Number(e.target.value))}
                      min={0}
                      max={20}
                    />
                    <span className="ml-2 text-blue-600 font-medium">Marks</span>
                  </div>
                </div>
                <div className="bg-[#F5C2A0]/20 p-4 rounded-lg">
                  <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                    Weak Threshold
                  </label>
                  <div className="flex items-center">
                    <input
                      type="number"
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      value={weakThreshold}
                      onChange={(e) => setWeakThreshold(Number(e.target.value))}
                      min={0}
                      max={20}
                    />
                    <span className="ml-2 text-yellow-600 font-medium">Marks</span>
                  </div>
                </div>
              </div>
            </div>

            {filteredMarksData.length > 0 && (
              <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold text-[#7D5A50]">Student Marks</h2>
                  <div className="relative w-1/3">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by SAP ID or Name"
                      className="block w-full border rounded-lg py-2 px-3 pl-10 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                    />
                    <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <div className="max-h-[520px] overflow-y-auto border rounded-md">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-[#F5C2A0]/30 sticky top-0 z-10">
                        <tr>
                          <th
                            scope="col"
                            className="px-6 py-3 text-left text-xs font-medium text-[#7D5A50] uppercase tracking-wider"
                          >
                            SAP ID
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-3 text-left text-xs font-medium text-[#7D5A50] uppercase tracking-wider"
                          >
                            Name
                          </th>
                          {sheetColumns.map((col) => (
                            <th
                              key={col}
                              scope="col"
                              className="px-6 py-3 text-left text-xs font-medium text-[#7D5A50] uppercase tracking-wider"
                            >
                              <div className="flex items-center">
                                {col.charAt(0).toUpperCase() + col.slice(1)}
                                {!isViewingMarks && (
                                  <button
                                    onClick={() => deleteColumn(col)}
                                    className="ml-2 text-red-600 hover:text-red-800"
                                    title={`Delete ${col} column`}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </div>
                            </th>
                          ))}
                          <th
                            scope="col"
                            className="px-6 py-3 text-left text-xs font-medium text-[#7D5A50] uppercase tracking-wider"
                          >
                            Category
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredMarksData.map((data) => (
                          <tr key={data.sapId} className="hover:bg-[#F5C2A0]/10 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                              {data.sapId}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                              {data.name}
                            </td>
                            {sheetColumns.map((col) => (
                              <td key={col} className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                {isViewingMarks ? (
                                  data[col] || 0
                                ) : (
                                  <input
                                    type="number"
                                    value={data[col] || 0}
                                    onChange={(e) =>
                                      handleMarkChange(data.sapId, col, Number(e.target.value))
                                    }
                                    min="0"
                                    max="20"
                                    className="w-20 border rounded-lg py-1 px-2 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                                  />
                                )}
                              </td>
                            ))}
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span
                                className={`px-2 py-1 inline-flex text-xs leading-5 rounded-full ${getCategoryStyle(
                                  data.category
                                )}`}
                              >
                                {data.category || 'Poor'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {!isViewingMarks && (
              <div className="flex justify-end">
                <button
                  onClick={handleUpload}
                  disabled={loading || !selectedSubject || marksData.length === 0}
                  className={`px-6 py-2 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] focus:outline-none focus:ring-2 focus:ring-[#8D7F79] focus:ring-opacity-50 transition-colors shadow-md ${
                    loading || !selectedSubject || marksData.length === 0 ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {loading ? (
                    <>
                      <svg
                        className="animate-spin mr-2 h-5 w-5 text-[#F5E6DA]"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Uploading...
                    </>
                  ) : (
                    'Upload Marks'
                  )}
                </button>
              </div>
            )}
          </div>
        </main>
      </motion.div>
    </div>
  );
}

export default MarksPage;