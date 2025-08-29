import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { db, auth } from "../lib/firebase";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import {
  Menu,
  X,
  BookOpen,
  Users,
  Clock,
  Upload,
  Calculator,
  Eye,
  Search,
  BarChart2,
} from "lucide-react";
import { motion } from "framer-motion";

// --------------------
// TYPES
// --------------------
interface Student {
  sapId: string;
  name: string;
  rollNo: string;
  id: string;
  totalLectures?: number;
  presentLectures?: number;
  totalPresentLectures?: number;
  subjectStats?: {
    [subject: string]: {
      totalLectures: number;
      presentLectures: number;
    };
  };
}

interface TeacherSemester {
  subject: string;
  semester: string;
  division: string;
}

interface AttendanceStatus {
  [sapId: string]: string | null;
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

// --------------------
// HELPER FUNCTIONS
// --------------------
const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  return words.length === 1
    ? words[0][0]?.toUpperCase() || "?"
    : (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

const combineSemesterAndDivision = (semester: string, division: string): string => {
  return `${semester}_${division}`; // e.g., "1_A"
};

// --------------------
// MAIN COMPONENT
// --------------------
export default function AttendancePage() {
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [teacherSemesters, setTeacherSemesters] = useState<TeacherSemester[]>([]); // Store full semesters data
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isFetchingTeacherData, setIsFetchingTeacherData] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [teacherName, setTeacherName] = useState("");
  const [showAttendanceStats, setShowAttendanceStats] = useState(false);
  const [markAttendanceSearch, setMarkAttendanceSearch] = useState("");
  const [viewAttendanceSearch, setViewAttendanceSearch] = useState("");
  const navigate = useNavigate();

  // Predefined time slots
  const timeSlots = [
    "07:00 - 08:00",
    "08:00 - 09:00",
    "09:00 - 10:00",
    "10:00 - 11:00",
    "11:00 - 12:00",
    "12:00 - 13:00",
    "13:00 - 14:00",
    "14:00 - 15:00",
    "15:00 - 16:00",
    "16:00 - 17:00",
    "17:00 - 18:00",
  ];

  // Check authentication state
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        fetchTeacherData(user.uid);
      } else {
        setError("Please log in to continue.");
        navigate("/teacher-login");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Fetch teacher data (subjects, semesters, divisions, name)
  const fetchTeacherData = useCallback(async (uid: string) => {
    try {
      setIsFetchingTeacherData(true);
      const teachersRef = collection(db, "teachers");
      const q = query(teachersRef, where("uid", "==", uid));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setError("Teacher profile not found.");
        return;
      }

      const teacherData = snapshot.docs[0].data();
      setTeacherName(teacherData.name || "Unknown");

      if (Array.isArray(teacherData.semesters)) {
        setTeacherSemesters(teacherData.semesters); // Store full semesters array
        const uniqueSemesters = new Set<string>(
          teacherData.semesters.map((s: TeacherSemester) => s.semester)
        );
        const uniqueDivisions = new Set<string>(
          teacherData.semesters.map((s: TeacherSemester) => s.division)
        );
        setSemesters(Array.from(uniqueSemesters));
        setDivisions(Array.from(uniqueDivisions));
      } else {
        setError("No semester data found in teacher profile.");
      }
    } catch (err) {
      console.error("Error fetching teacher data:", err);
      setError("Unable to load teacher data.");
    } finally {
      setIsFetchingTeacherData(false);
    }
  }, []);

  // Filter subjects based on selected semester and division
  useEffect(() => {
    if (selectedSemester && selectedDivision) {
      const filteredSubjects = teacherSemesters
        .filter(
          (sem: TeacherSemester) =>
            sem.semester === selectedSemester && sem.division === selectedDivision
        )
        .map((sem: TeacherSemester) => sem.subject);
      const uniqueSubjects = [...new Set(filteredSubjects)];
      setSubjects(uniqueSubjects);
      // Reset selectedSubject if it's not in the filtered subjects
      if (!uniqueSubjects.includes(selectedSubject)) {
        setSelectedSubject("");
      }
    } else {
      setSubjects([]);
      setSelectedSubject("");
    }
  }, [selectedSemester, selectedDivision, teacherSemesters, selectedSubject]);

  // Fetch students based on selected subject, semester, and division
  useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedSubject || !selectedSemester || !selectedDivision) {
        setFilteredStudents([]);
        setAttendanceStatus({});
        return;
      }
    
      try {
        const courseDocRef = doc(db, "courses", selectedSubject);
        const courseSnap = await getDoc(courseDocRef);
    
        if (!courseSnap.exists()) {
          setError(`No course found for subject: ${selectedSubject}.`);
          setFilteredStudents([]);
          return;
        }
    
        const courseData = courseSnap.data() as CourseDoc;
        if (!courseData.students || typeof courseData.students !== "object") {
          setError("No students found in course document.");
          setFilteredStudents([]);
          return;
        }
    
        // Get the students array for the selected semester_division
        const semesterDivision = combineSemesterAndDivision(selectedSemester, selectedDivision);
        const divisionStudents = courseData.students[semesterDivision] || [];
    
        const studentsList = divisionStudents.map((student, index) => ({
          sapId: student.sapId || "",
          name: student.name || "Unknown",
          rollNo: student.rollNo || "N/A",
          id: student.sapId || `student-${index}`, // Use sapId as ID or fallback
          totalLectures: 0,
          presentLectures: 0,
          totalPresentLectures: 0,
          subjectStats: {},
        }));
    
        // Fetch attendance data for each student to update lecture stats
        const studentsWithAttendance = await Promise.all(
          studentsList.map(async (student) => {
            const attendanceDocRef = doc(db, "attendance", student.sapId);
            const attendanceDoc = await getDoc(attendanceDocRef);
            const attendanceData = attendanceDoc.exists() ? attendanceDoc.data() : {};
    
            return {
              ...student,
              totalLectures: attendanceData?.totalLectures || 0,
              presentLectures: attendanceData?.presentLectures || 0,
              totalPresentLectures: attendanceData?.totalPresentLectures || 0,
              subjectStats: attendanceData?.subjectStats || {},
            };
          })
        );
    
        // Sort students by sapId
        const sortedStudents = studentsWithAttendance.sort((a, b) =>
          a.sapId.localeCompare(b.sapId)
        );
    
        setFilteredStudents(sortedStudents);
    
        if (sortedStudents.length === 0) {
          setError("No students enrolled in this division for the selected course.");
        } else {
          setError("");
        }
      } catch (err) {
        console.error("Error fetching students:", err);
        setError("Failed to load students.");
      }
    };
    fetchStudents();
  }, [selectedSubject, selectedSemester, selectedDivision]);

  // Fetch attendance status and set existing data or default to "present"
  useEffect(() => {
    const fetchAttendanceStatus = async () => {
      if (!selectedSubject || !selectedDate || !selectedTimeSlot || !filteredStudents.length) {
        setAttendanceStatus({});
        return;
      }

      try {
        const studentDocs = await Promise.all(
          filteredStudents.map((student) => getDoc(doc(db, "attendance", student.sapId)))
        );
        const statusMap: AttendanceStatus = {};

        studentDocs.forEach((docSnap, index) => {
          const sapId = filteredStudents[index].sapId;
          const attendance =
            docSnap.data()?.attendance?.[selectedSubject]?.[selectedDate]?.[selectedTimeSlot];
          // Set existing data or default to "present" if no data exists
          statusMap[sapId] = attendance || "present";
        });

        setAttendanceStatus(statusMap);
      } catch (err) {
        console.error("Error fetching attendance status:", err);
        setError("Failed to load attendance status.");
      }
    };

    fetchAttendanceStatus();
  }, [selectedSubject, selectedDate, selectedTimeSlot, filteredStudents]);

  // Mark attendance for a student
  const markAttendance = useCallback(
    async (sapId: string, status: string) => {
      if (!selectedSubject || !selectedDate || !selectedTimeSlot) {
        setError("Please select subject, date, and time slot.");
        return;
      }

      try {
        const student = filteredStudents.find((s) => s.sapId === sapId);
        if (!student) {
          setError(`Student with ID ${sapId} not found.`);
          return;
        }

        const attendanceDocRef = doc(db, "attendance", student.sapId);

        // Fetch current attendance data
        const attendanceDoc = await getDoc(attendanceDocRef);
        const attendanceData = attendanceDoc.exists() ? attendanceDoc.data() : {};

        // Merge existing attendance data
        const existingAttendance = attendanceData.attendance || {};
        const updatedAttendance = {
          ...existingAttendance,
          [selectedSubject]: {
            ...(existingAttendance[selectedSubject] || {}),
            [selectedDate]: {
              ...(existingAttendance[selectedSubject]?.[selectedDate] || {}),
              [selectedTimeSlot]: status.toLowerCase(),
            },
          },
        };

        // Update lecture counts
        const currentSubjectStats = attendanceData.subjectStats?.[selectedSubject] || {
          totalLectures: 0,
          presentLectures: 0,
        };
        const currentTotalPresentLectures = attendanceData.totalPresentLectures || 0;

        // Check if this is a new lecture (not previously marked)
        const previousStatus =
          existingAttendance[selectedSubject]?.[selectedDate]?.[selectedTimeSlot];
        const isNewLecture = !previousStatus;

        const updates = {
          attendance: updatedAttendance,
          subjectStats: attendanceData.subjectStats || {},
          totalLectures: attendanceData.totalLectures || 0,
          presentLectures: attendanceData.presentLectures || 0,
          totalPresentLectures: currentTotalPresentLectures,
          semester: selectedSemester,
          division: selectedDivision,
          timestamp: new Date().toISOString(),
        };

        if (isNewLecture) {
          updates.subjectStats[selectedSubject] = {
            totalLectures: currentSubjectStats.totalLectures + 1,
            presentLectures: currentSubjectStats.presentLectures,
          };
          updates.totalLectures += 1;

          if (status.toLowerCase() === "present") {
            updates.subjectStats[selectedSubject].presentLectures += 1;
            updates.presentLectures += 1;
            updates.totalPresentLectures += 1;
          }
        } else {
          // If updating existing attendance
          if (previousStatus === "present" && status.toLowerCase() === "absent") {
            updates.subjectStats[selectedSubject].presentLectures -= 1;
            updates.presentLectures -= 1;
            updates.totalPresentLectures -= 1;
          } else if (previousStatus === "absent" && status.toLowerCase() === "present") {
            updates.subjectStats[selectedSubject].presentLectures += 1;
            updates.presentLectures += 1;
            updates.totalPresentLectures += 1;
          }
        }

        await setDoc(attendanceDocRef, updates, { merge: true });

        setAttendanceStatus((prev) => ({
          ...prev,
          [sapId]: status.toLowerCase(),
        }));

        // Refresh student data
        const updatedAttendanceDoc = await getDoc(attendanceDocRef);
        const updatedAttendanceData = updatedAttendanceDoc.data();
        setFilteredStudents((prev) =>
          prev.map((s) =>
            s.sapId === sapId
              ? {
                  ...s,
                  totalLectures: updatedAttendanceData.totalLectures,
                  presentLectures: updatedAttendanceData.presentLectures,
                  totalPresentLectures: updatedAttendanceData.totalPresentLectures,
                  subjectStats: updatedAttendanceData.subjectStats,
                }
              : s
          )
        );
      } catch (err) {
        console.error("Error marking attendance:", err);
        setError("Failed to mark attendance.");
      }
    },
    [selectedSubject, selectedDate, selectedTimeSlot, selectedSemester, selectedDivision, filteredStudents]
  );

  // Upload attendance to Firestore with lecture stats
  const uploadAttendance = useCallback(async () => {
    if (!selectedSubject || !selectedDate || !selectedTimeSlot || !filteredStudents.length) {
      setError("Please select all fields and ensure students are loaded.");
      return;
    }

    try {
      setIsUploading(true);
      const uploadPromises = filteredStudents.map(async (student) => {
        const attendanceDocRef = doc(db, "attendance", student.sapId);

        // Fetch current attendance data to merge with new data
        const attendanceDoc = await getDoc(attendanceDocRef);
        const existingData = attendanceDoc.exists() ? attendanceDoc.data() : {};

        // Merge existing attendance data
        const existingAttendance = existingData.attendance || {};
        const updatedAttendance = {
          ...existingAttendance,
          [selectedSubject]: {
            ...(existingAttendance[selectedSubject] || {}),
            [selectedDate]: {
              ...(existingAttendance[selectedSubject]?.[selectedDate] || {}),
              [selectedTimeSlot]: attendanceStatus[student.sapId] || "present", // Default to "present" for unmarked
            },
          },
        };

        // Update lecture counts including unmarked students
        const currentSubjectStats = existingData.subjectStats?.[selectedSubject] || {
          totalLectures: 0,
          presentLectures: 0,
        };
        const currentTotalPresentLectures = existingData.totalPresentLectures || 0;

        const isNewLecture =
          !existingAttendance[selectedSubject]?.[selectedDate]?.[selectedTimeSlot];

        const updates = {
          attendance: updatedAttendance,
          subjectStats: existingData.subjectStats || {},
          totalLectures: existingData.totalLectures || 0,
          presentLectures: existingData.presentLectures || 0,
          totalPresentLectures: currentTotalPresentLectures,
          semester: selectedSemester,
          division: selectedDivision,
          timestamp: new Date().toISOString(),
        };

        if (isNewLecture) {
          updates.subjectStats[selectedSubject] = {
            totalLectures: currentSubjectStats.totalLectures + 1,
            presentLectures: currentSubjectStats.presentLectures,
          };
          updates.totalLectures += 1;

          if ((attendanceStatus[student.sapId] || "present") === "present") {
            updates.subjectStats[selectedSubject].presentLectures += 1;
            updates.presentLectures += 1;
            updates.totalPresentLectures += 1;
          }
        } else {
          // If updating existing attendance
          const previousStatus =
            existingAttendance[selectedSubject]?.[selectedDate]?.[selectedTimeSlot];
          if (
            previousStatus === "present" &&
            (attendanceStatus[student.sapId] || "present") === "absent"
          ) {
            updates.subjectStats[selectedSubject].presentLectures -= 1;
            updates.presentLectures -= 1;
            updates.totalPresentLectures -= 1;
          } else if (
            previousStatus === "absent" &&
            (attendanceStatus[student.sapId] || "present") === "present"
          ) {
            updates.subjectStats[selectedSubject].presentLectures += 1;
            updates.presentLectures += 1;
            updates.totalPresentLectures += 1;
          }
        }

        await setDoc(attendanceDocRef, updates, { merge: true });
      });

      await Promise.all(uploadPromises);
      setSuccess("✅ Attendance uploaded successfully!");
      setError("");
      setAttendanceStatus({});
    } catch (err) {
      console.error("Error uploading attendance:", err);
      setError("Failed to upload attendance.");
    } finally {
      setIsUploading(false);
    }
  }, [
    selectedSubject,
    selectedDate,
    selectedTimeSlot,
    selectedSemester,
    selectedDivision,
    filteredStudents,
    attendanceStatus,
  ]);

  // Reset error/success messages after 5 seconds
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError("");
        setSuccess("");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  // Filter students for Mark Attendance table
  const filteredMarkAttendanceStudents = filteredStudents.filter((student) =>
    markAttendanceSearch
      ? student.name.toLowerCase().includes(markAttendanceSearch.toLowerCase()) ||
        student.sapId.toLowerCase().includes(markAttendanceSearch.toLowerCase()) ||
        student.rollNo.toLowerCase().includes(markAttendanceSearch.toLowerCase())
      : true
  );

  // Filter students for View Attendance table
  const filteredViewAttendanceStudents = filteredStudents.filter((student) =>
    viewAttendanceSearch
      ? student.name.toLowerCase().includes(viewAttendanceSearch.toLowerCase()) ||
        student.sapId.toLowerCase().includes(viewAttendanceSearch.toLowerCase()) ||
        student.rollNo.toLowerCase().includes(viewAttendanceSearch.toLowerCase())
      : true
  );

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-30 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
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
        aria-label="Main navigation"
      >
        <button
          className="absolute top-4 right-4 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X size={24} className="text-[#F5E6DA]" />
        </button>
        <div className="flex items-center mb-10 space-x-3">
          <BookOpen size={32} className="text-[#F5E6DA]" />
          <h2 className="text-2xl font-bold">PATH</h2>
        </div>
        <nav className="space-y-4">
          {[
            { name: "Dashboard", icon: Users, path: "/teacher-dashboard" },
            { name: "Attendance", icon: Clock, path: "/attendance", active: true },
            { name: "Experiments", icon: Upload, path: "/experiments" },
            { name: "Marks", icon: Calculator, path: "/marks" },
            { name: "CO Analysis", icon: BarChart2, path: "/co-analysis" },
          ].map((item) => (
            <motion.button
              key={item.name}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                navigate(item.path);
                setIsSidebarOpen(false);
              }}
              className={`flex items-center w-full p-3 rounded-lg transition-colors ${
                item.active ? "bg-[#7D5A50]" : "hover:bg-[#8D7F79]"
              }`}
              aria-current={item.active ? "page" : undefined}
            >
              <item.icon size={20} className="mr-3 text-[#F5E6DA]" />
              <span>{item.name}</span>
            </motion.button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="flex-1 lg:ml-64"
      >
        {/* Header */}
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button
            className="lg:hidden"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Mark Attendance</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate("/account-settings")}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
              aria-label={`Account settings for ${teacherName || "Teacher"}`}
            >
              <span className="font-semibold text-[#7D5A50]">{getInitials(teacherName)}</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-6 space-y-8">
          {/* Alerts */}
          {error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded"
              role="alert"
            >
              {error}
            </motion.div>
          )}
          {success && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-4 mb-6 text-green-800 bg-green-100 border border-green-400 rounded"
              role="alert"
            >
              {success}
            </motion.div>
          )}

          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 border-l-4 border-[#F5C2A0] shadow">
              <div className="flex items-center">
                <Users size={24} className="p-3 bg-[#F5C2A0] rounded-full text-[#7D5A50]" />
                <div className="ml-4">
                  <p className="text-sm text-gray-700">Total Students</p>
                  <h3 className="text-2xl font-bold text-[#7D5A50]">{filteredStudents.length}</h3>
                </div>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Semester Dropdown */}
              <div>
                <label
                  htmlFor="semester"
                  className="block mb-2 text-sm font-medium text-[#7D5A50]"
                >
                  Select Semester
                </label>
                {isFetchingTeacherData ? (
                  <div className="w-full p-3 border rounded-lg bg-gray-200 animate-pulse h-12"></div>
                ) : (
                  <select
                    id="semester"
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                    aria-required="true"
                  >
                    <option value="">Select Semester</option>
                    {semesters.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Division Dropdown */}
              <div>
                <label
                  htmlFor="division"
                  className="block mb-2 text-sm font-medium text-[#7D5A50]"
                >
                  Select Division
                </label>
                {isFetchingTeacherData ? (
                  <div className="w-full p-3 border rounded-lg bg-gray-200 animate-pulse h-12"></div>
                ) : (
                  <select
                    id="division"
                    value={selectedDivision}
                    onChange={(e) => setSelectedDivision(e.target.value)}
                    className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                    disabled={!selectedSemester}
                    aria-required="true"
                  >
                    <option value="">Select Division</option>
                    {divisions.map((div) => (
                      <option key={div} value={div}>
                        {div}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Subject Dropdown */}
              <div>
                <label
                  htmlFor="subject"
                  className="block mb-2 text-sm font-medium text-[#7D5A50]"
                >
                  Select Subject
                </label>
                {isFetchingTeacherData ? (
                  <div className="w-full p-3 border rounded-lg bg-gray-200 animate-pulse h-12"></div>
                ) : (
                  <select
                    id="subject"
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                    disabled={!selectedSemester || !selectedDivision}
                    aria-required="true"
                  >
                    <option value="">Select Subject</option>
                    {subjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                )}
                {selectedSemester && selectedDivision && subjects.length === 0 && (
                  <p className="text-red-600 mt-2 text-sm">
                    No subjects available for the selected semester and division.
                  </p>
                )}
              </div>

              {/* Date Input */}
              <div>
                <label
                  htmlFor="date"
                  className="block mb-2 text-sm font-medium text-[#7D5A50]"
                >
                  Select Date
                </label>
                <input
                  id="date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                  disabled={!selectedSubject}
                  aria-required="true"
                />
              </div>

              {/* Time Slot Dropdown */}
              <div>
                <label
                  htmlFor="timeSlot"
                  className="block mb-2 text-sm font-medium text-[#7D5A50]"
                >
                  Select Time Slot
                </label>
                <select
                  id="timeSlot"
                  value={selectedTimeSlot}
                  onChange={(e) => setSelectedTimeSlot(e.target.value)}
                  className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                  disabled={!selectedDate}
                  aria-required="true"
                >
                  <option value="">Select Time Slot</option>
                  {timeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* View Attendance Button and Stats Table */}
            {filteredStudents.length > 0 && (
              <div className="mt-6">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowAttendanceStats(!showAttendanceStats)}
                  className={`px-6 py-3 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg shadow-md transition-all flex items-center mb-4 ${
                    !selectedSubject ? "opacity-50 cursor-not-allowed" : "hover:from-[#8D7F79] hover:to-[#7D5A50]"
                  }`}
                  disabled={!selectedSubject}
                  aria-label="View attendance stats"
                >
                  <Eye size={20} className="mr-2" />
                  {showAttendanceStats ? "Mark Attendance" : "View Attendance Stats"}
                </motion.button>

                {showAttendanceStats ? (
                  <div className="mt-6 bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-semibold text-[#7D5A50]">
                        Attendance Stats for {selectedSubject}
                      </h3>
                      <div className="relative w-64">
                        <input
                          type="text"
                          placeholder="Search students..."
                          value={viewAttendanceSearch}
                          onChange={(e) => setViewAttendanceSearch(e.target.value)}
                          className="w-full p-2 pr-10 pl-4 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition text-gray-700 placeholder-gray-500"
                          aria-label="Search students in View Attendance"
                        />
                        <Search size={20} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
                      </div>
                    </div>
                    <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                      <table className="w-full table-auto border-collapse">
                        <thead className="bg-[#F5E6DA] text-[#7D5A50] sticky top-0 z-10">
                          <tr>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">SAP ID</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Name</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Roll No</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Total Lectures</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Lectures Present</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Attendance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredViewAttendanceStudents.length > 0 ? (
                            filteredViewAttendanceStudents.map(({ sapId, name, rollNo, subjectStats }) => {
                              const totalLecturesForSubject = subjectStats?.[selectedSubject]?.totalLectures || 0;
                              const presentLecturesForSubject = subjectStats?.[selectedSubject]?.presentLectures || 0;
                              const attendancePercentage =
                                totalLecturesForSubject > 0
                                  ? Math.round((presentLecturesForSubject / totalLecturesForSubject) * 100)
                                  : 0;
                              let textColorClass = "text-blue-800";
                              if (attendancePercentage >= 85) {
                                textColorClass = "bg-green-50 text-green-800 font-medium";
                              } else if (attendancePercentage >= 75) {
                                textColorClass = "bg-blue-50 text-blue-800 font-medium";
                              } else {
                                textColorClass = "bg-red-50 text-red-800 font-medium";
                              }

                              return (
                                <tr
                                  key={sapId}
                                  className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10"
                                >
                                  <td className="py-3 px-6 text-gray-700">{sapId}</td>
                                  <td className="py-3 px-6 text-gray-700">{name}</td>
                                  <td className="py-3 px-6 text-gray-700">{rollNo}</td>
                                  <td className="py-3 px-6 text-black">{totalLecturesForSubject}</td>
                                  <td className="py-3 px-6 text-black">{presentLecturesForSubject}</td>
                                  <td className={`py-3 px-6 ${textColorClass}`}>{attendancePercentage}%</td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={6} className="py-3 px-6 text-center text-gray-500">
                                No students found matching your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-semibold text-[#7D5A50]">Mark Attendance</h3>
                      <div className="relative w-64">
                        <input
                          type="text"
                          placeholder="Search students..."
                          value={markAttendanceSearch}
                          onChange={(e) => setMarkAttendanceSearch(e.target.value)}
                          className="w-full p-2 pr-10 pl-4 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition text-gray-700 placeholder-gray-500"
                          aria-label="Search students in Mark Attendance"
                        />
                        <Search size={20} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
                      </div>
                    </div>
                    <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                      <table className="w-full table-auto border-collapse">
                        <thead className="bg-[#F5E6DA] text-[#7D5A50] sticky top-0 z-10">
                          <tr>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">SAP ID</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Name</th>
                            <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Roll No</th>
                            <th className="py-3 px-6 font-semibold text-center border-b border-[#F5C2A0]/50">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredMarkAttendanceStudents.length > 0 ? (
                            filteredMarkAttendanceStudents.map(({ sapId, name, rollNo }) => (
                              <tr
                                key={sapId}
                                className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10"
                              >
                                <td className="py-3 px-6 text-gray-700">{sapId}</td>
                                <td className="py-3 px-6 text-gray-700">{name}</td>
                                <td className="py-3 px-6 text-gray-700">{rollNo}</td>
                                <td className="py-3 px-6 text-center">
                                  <div className="flex justify-center space-x-2">
                                    <motion.button
                                      whileHover={{ scale: 1.05 }}
                                      whileTap={{ scale: 0.95 }}
                                      onClick={() => markAttendance(sapId, "Present")}
                                      className={`px-4 py-2 rounded-lg transition-colors ${
                                        attendanceStatus[sapId] === "present"
                                          ? "bg-green-600 text-white"
                                          : "bg-[#7D5A50] text-[#F5E6DA]"
                                      } ${
                                        !selectedSubject || !selectedDate || !selectedTimeSlot
                                          ? "opacity-50 cursor-not-allowed"
                                          : "hover:bg-[#8D7F79]"
                                      }`}
                                      disabled={!selectedSubject || !selectedDate || !selectedTimeSlot}
                                      aria-label={`Mark ${name} as Present`}
                                    >
                                      Present
                                    </motion.button>
                                    <motion.button
                                      whileHover={{ scale: 1.05 }}
                                      whileTap={{ scale: 0.95 }}
                                      onClick={() => markAttendance(sapId, "Absent")}
                                      className={`px-4 py-2 rounded-lg transition-colors ${
                                        attendanceStatus[sapId] === "absent"
                                          ? "bg-red-600 text-white"
                                          : "bg-[#7D5A50] text-[#F5E6DA]"
                                      } ${
                                        !selectedSubject || !selectedDate || !selectedTimeSlot
                                          ? "opacity-50 cursor-not-allowed"
                                          : "hover:bg-[#8D7F79]"
                                      }`}
                                      disabled={!selectedSubject || !selectedDate || !selectedTimeSlot}
                                      aria-label={`Mark ${name} as Absent`}
                                    >
                                      Absent
                                    </motion.button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="py-3 px-6 text-center text-gray-500">
                                No students found matching your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Submit Button (Only visible when marking attendance) */}
            {filteredStudents.length > 0 && Object.keys(attendanceStatus).length > 0 && !showAttendanceStats && (
              <div className="flex justify-end mt-6">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={uploadAttendance}
                  disabled={isUploading}
                  className={`px-6 py-3 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg shadow-md transition-all flex items-center ${
                    isUploading
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:from-[#8D7F79] hover:to-[#7D5A50]"
                  }`}
                  aria-label="Upload attendance"
                >
                  {isUploading ? (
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
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l2-2.647z"
                        />
                      </svg>
                      Uploading...
                    </>
                  ) : (
                    "Upload Attendance"
                  )}
                </motion.button>
              </div>
            )}
          </div>
        </main>
      </motion.div>
    </div>
  );
}