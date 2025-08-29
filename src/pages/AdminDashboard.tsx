import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Bell,
  PlusCircle,
  UserPlus,
  BookPlus,
  Users,
  Calendar,
  GraduationCap,
  Settings,
  FileCheck2,
  Search,
} from "lucide-react";
import { motion } from "framer-motion";
import { auth, db } from "../lib/firebase";
import { collection, getDocs, doc, onSnapshot } from "firebase/firestore";

// Reusable Components
const LoadingSpinner = () => (
  <svg className="animate-spin h-5 w-5 text-[#F5E6DA]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
  </svg>
);

const LoadingOverlay = () => (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="flex flex-col items-center gap-2">
      <LoadingSpinner />
      <p className="text-[#F5E6DA]">Loading...</p>
    </div>
  </div>
);

const SuccessPopup = ({ message, onClose }: { message: string; onClose: () => void }) => (
  <div className="fixed inset-0 flex items-center justify-center z-50">
    <div className="bg-white p-6 rounded-md shadow-md w-11/12 max-w-md">
      <h3 className="text-xl font-semibold mb-4 text-[#7D5A50]">Success!</h3>
      <p className="mb-6 text-gray-700">{message}</p>
      <button
        onClick={onClose}
        className="px-4 py-2 bg-[#F5C2A0] text-[#7D5A50] rounded-md hover:bg-[#F5C2A0]/80 transition-colors"
      >
        Close
      </button>
    </div>
  </div>
);

interface Student {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  sapId: string;
}

interface Teacher {
  id: string; // uid
  name: string;
  sapId: string;
  semesters: { subject: string }[];
}

interface Course {
  id: string; // Document ID, used as courseName
  courseCode: string;
  teacherName: string;
  studentCount: number;
}

interface Attendance {
  sapId: string;
  totalLectures: number;
  totalPresentLectures: number;
  attendancePercentage: number;
}

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("overview");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<any[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [adminData, setAdminData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  // Search states
  const [studentSearch, setStudentSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [courseSearch, setCourseSearch] = useState("");
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Fetch Students
        const studentsColl = collection(db, "students");
        const studentsSnapshot = await getDocs(studentsColl);
        const studentsList: Student[] = studentsSnapshot.docs.map(doc => ({
          id: doc.id,
          name: doc.data().name || "N/A",
          email: doc.data().email || "N/A",
          phoneNumber: doc.data().phoneNumber || "N/A",
          sapId: doc.data().sapId || "N/A",
        }));
        setStudents(studentsList);

        // Fetch Teachers
        const teachersColl = collection(db, "teachers");
        const teachersSnapshot = await getDocs(teachersColl);
        const teachersList: Teacher[] = await Promise.all(
          teachersSnapshot.docs.map(async (doc) => {
            const data = doc.data();
            const semestersColl = collection(db, "teachers", doc.id, "semesters");
            const semestersSnapshot = await getDocs(semestersColl);
            const semesters = semestersSnapshot.docs.map(s => ({ subject: s.data().subject || "N/A" }));
            return {
              id: doc.id,
              name: data.name || "N/A",
              sapId: data.sapId || "N/A",
              semesters,
            };
          })
        );
        setTeachers(teachersList);

        // Fetch Attendance
        const attendanceColl = collection(db, "attendance");
        const attendanceSnapshot = await getDocs(attendanceColl);
        const attendanceList: Attendance[] = attendanceSnapshot.docs.map(doc => {
          const data = doc.data();
          const totalLectures = data.totalLectures || 0;
          const totalPresentLectures = data.totalPresentLectures || 0;
          const attendancePercentage = totalLectures > 0 ? (totalPresentLectures / totalLectures) * 100 : 0;
          return {
            sapId: doc.id,
            totalLectures,
            totalPresentLectures,
            attendancePercentage,
          };
        });
        setAttendance(attendanceList);

        // Fetch Courses
        const coursesColl = collection(db, "courses");
        const coursesSnapshot = await getDocs(coursesColl);
        const coursesList: Course[] = await Promise.all(
          coursesSnapshot.docs.map(async (doc) => {
            const data = doc.data();
            const courseId = doc.id; // Document ID as courseName
            const courseCode = data.courseCode || "N/A";
            // Extract subject prefix from courseCode (e.g., "ANA" from "ANA220803")
            const subjectPrefix = courseCode.split(/[\d]/)[0] || courseId; // Use courseId as fallback
            // Fetch teacher name by matching subject with courseName or subjectPrefix
            let teacherName = "N/A";
            for (const teacher of teachersList) {
              const matchingSemester = teacher.semesters.find(s => s.subject === courseId || s.subject === subjectPrefix);
              if (matchingSemester) {
                teacherName = teacher.name;
                break;
              }
            }
            // Fetch student SAP IDs from courses/students sub-collection
            const studentsColl = collection(db, "courses", doc.id, "students");
            const studentsSnapshot = await getDocs(studentsColl);
            const studentSapIds = studentsSnapshot.docs.map(s => s.data().sapId);
            // Count students with attendance records
            const studentCount = studentSapIds.filter(sapId => 
              attendanceList.some(a => a.sapId === sapId)
            ).length;
            return {
              id: courseId,
              courseCode,
              teacherName,
              studentCount,
            };
          })
        );
        setCourses(coursesList);

        // Calculate Average Attendance Rate
        const totalAttendance = attendanceList.reduce((sum, record) => sum + record.attendancePercentage, 0);
        const averageAttendance = attendanceList.length > 0 ? (totalAttendance / attendanceList.length).toFixed(1) + "%" : "N/A";

        // Update Stats
        setStats([
          { label: "Total Students", value: studentsList.length, icon: Users, section: "students" },
          { label: "Total Teachers", value: teachersList.length, icon: GraduationCap, section: "teachers" },
          { label: "Total Courses", value: coursesList.length, icon: BookOpen, section: "courses" },
          { label: "Attendance Rate", value: averageAttendance, icon: Calendar, section: "attendance" },
        ]);
      } catch (error) {
        console.error("Error fetching data:", error);
        setError("Failed to load dashboard data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, "users", auth.currentUser.uid);
      const unsubscribe = onSnapshot(adminRef, (docSnapshot) => {
        if (docSnapshot.exists()) {
          setAdminData(docSnapshot.data());
        } else {
          setAdminData(null);
        }
      }, (error) => {
        console.error("Error fetching admin data:", error);
        setError("Failed to fetch admin data.");
      });
      return () => unsubscribe();
    }
  }, []);


  const handleSectionClick = (section: string) => {
    setSelectedSection(section);
    setStudentSearch("");
    setTeacherSearch("");
    setCourseSearch("");
    setAttendanceSearch("");
  };

  const filteredStudents = students.filter(
    student =>
      student.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      student.sapId.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const filteredTeachers = teachers.filter(
    teacher =>
      teacher.name.toLowerCase().includes(teacherSearch.toLowerCase()) ||
      teacher.sapId.toLowerCase().includes(teacherSearch.toLowerCase())
  );

  const filteredCourses = courses.filter(
    course =>
      course.id.toLowerCase().includes(courseSearch.toLowerCase()) ||
      course.courseCode.toLowerCase().includes(courseSearch.toLowerCase())
  );

  const filteredAttendance = attendance.filter(
    record => {
      const student = students.find(s => s.sapId === record.sapId);
      return (
        (student?.name.toLowerCase().includes(attendanceSearch.toLowerCase()) || false) ||
        record.sapId.toLowerCase().includes(attendanceSearch.toLowerCase())
      );
    }
  );

  const renderTable = () => {
    switch (selectedSection) {
      case "students":
        return (
          <div className="mt-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-[#7D5A50]">Students</h2>
              <div className="relative w-64">
                <input
                  type="text"
                  placeholder="Search by name or SAP ID"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#F5C2A0] focus:outline-none focus:ring-2 focus:ring-[#F5C2A0] text-[#7D5A50]"
                />
                <Search className="absolute left-3 top-2.5 w-5 h-5 text-[#7D5A50]" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white/50 backdrop-blur-lg rounded-xl shadow-md">
                <thead>
                  <tr className="bg-[#F5C2A0]/50 text-[#7D5A50]">
                    <th className="p-3 text-left">ID</th>
                    <th className="p-3 text-left">Name</th>
                    <th className="p-3 text-left">Email</th>
                    <th className="p-3 text-left">Phone Number</th>
                    <th className="p-3 text-left">Attendance (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-gray-700">No students found.</td>
                    </tr>
                  ) : (
                    filteredStudents.map(student => {
                      const attendanceRecord = attendance.find(record => record.sapId === student.sapId);
                      const attendancePercentage = attendanceRecord ? attendanceRecord.attendancePercentage.toFixed(1) : "N/A";
                      return (
                        <tr key={student.id} className="border-t border-gray-200 hover:bg-[#F5C2A0]/10">
                          <td className="p-3 text-[#7D5A50]">{student.id}</td>
                          <td className="p-3 text-[#7D5A50]">{student.name}</td>
                          <td className="p-3 text-[#7D5A50]">{student.email}</td>
                          <td className="p-3 text-[#7D5A50]">{student.phoneNumber}</td>
                          <td className="p-3 text-[#7D5A50]">{attendancePercentage}%</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "teachers":
        return (
          <div className="mt-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-[#7D5A50]">Teachers</h2>
              <div className="relative w-64">
                <input
                  type="text"
                  placeholder="Search by name or SAP ID"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#F5C2A0] focus:outline-none focus:ring-2 focus:ring-[#F5C2A0] text-[#7D5A50]"
                />
                <Search className="absolute left-3 top-2.5 w-5 h-5 text-[#7D5A50]" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white/50 backdrop-blur-lg rounded-xl shadow-md">
                <thead>
                  <tr className="bg-[#F5C2A0]/50 text-[#7D5A50]">
                    <th className="p-3 text-left">ID</th>
                    <th className="p-3 text-left">Name</th>
                    <th className="p-3 text-left">SAP ID</th>
                    <th className="p-3 text-left">Subjects</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-gray-700">No teachers found.</td>
                    </tr>
                  ) : (
                    filteredTeachers.map(teacher => (
                      <tr key={teacher.id} className="border-t border-gray-200 hover:bg-[#F5C2A0]/10">
                        <td className="p-3 text-[#7D5A50]">{teacher.id}</td>
                        <td className="p-3 text-[#7D5A50]">{teacher.name}</td>
                        <td className="p-3 text-[#7D5A50]">{teacher.sapId}</td>
                        <td className="p-3 text-[#7D5A50]">{teacher.semesters.map(s => s.subject).join(", ") || "N/A"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "courses":
        return (
          <div className="mt-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-[#7D5A50]">Courses</h2>
              <div className="relative w-64">
                <input
                  type="text"
                  placeholder="Search by course code or name"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#F5C2A0] focus:outline-none focus:ring-2 focus:ring-[#F5C2A0] text-[#7D5A50]"
                />
                <Search className="absolute left-3 top-2.5 w-5 h-5 text-[#7D5A50]" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white/50 backdrop-blur-lg rounded-xl shadow-md">
                <thead>
                  <tr className="bg-[#F5C2A0]/50 text-[#7D5A50]">
                    <th className="p-3 text-left">Course Code</th>
                    <th className="p-3 text-left">Course Name</th>
                    <th className="p-3 text-left">Teacher</th>
                    <th className="p-3 text-left">Students</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-gray-700">No courses found.</td>
                    </tr>
                  ) : (
                    filteredCourses.map(course => (
                      <tr key={course.id} className="border-t border-gray-200 hover:bg-[#F5C2A0]/10">
                        <td className="p-3 text-[#7D5A50]">{course.courseCode}</td>
                        <td className="p-3 text-[#7D5A50]">{course.id}</td>
                        <td className="p-3 text-[#7D5A50]">{course.teacherName}</td>
                        <td className="p-3 text-[#7D5A50]">{course.studentCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "attendance":
        return (
          <div className="mt-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-[#7D5A50]">Attendance Details</h2>
              <div className="relative w-64">
                <input
                  type="text"
                  placeholder="Search by name or SAP ID"
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#F5C2A0] focus:outline-none focus:ring-2 focus:ring-[#F5C2A0] text-[#7D5A50]"
                />
                <Search className="absolute left-3 top-2.5 w-5 h-5 text-[#7D5A50]" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white/50 backdrop-blur-lg rounded-xl shadow-md">
                <thead>
                  <tr className="bg-[#F5C2A0]/50 text-[#7D5A50]">
                    <th className="p-3 text-left">SAP ID</th>
                    <th className="p-3 text-left">Student Name</th>
                    <th className="p-3 text-left">Attendance (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-4 text-center text-gray-700">No attendance data found.</td>
                    </tr>
                  ) : (
                    filteredAttendance.map(record => {
                      const student = students.find(s => s.sapId === record.sapId);
                      return (
                        <tr key={record.sapId} className="border-t border-gray-200 hover:bg-[#F5C2A0]/10">
                          <td className="p-3 text-[#7D5A50]">{record.sapId}</td>
                          <td className="p-3 text-[#7D5A50]">{student?.name || "N/A"}</td>
                          <td className="p-3 text-[#7D5A50]">{record.attendancePercentage.toFixed(1)}%</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      default:
        return null;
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

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 bg-gradient-to-b from-[#8D7F79] to-[#7D5A50] w-64 p-6 flex flex-col text-[#F5E6DA] transition-transform duration-300 z-50 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="flex items-center space-x-3 mb-10">
          <BookOpen size={28} className="text-[#F5E6DA]" />
          <h2 className="text-2xl font-bold text-[#F5E6DA]">PATH</h2>
        </div>
        <nav className="space-y-4">
          {[
            { label: "Overview", tab: "overview", icon: BookOpen },
            { label: "Add Teacher", route: "/admin/add-teacher", icon: UserPlus },
            { label: "Add Student", route: "/admin/add-student", icon: UserPlus },
            { label: "Create Class", route: "/admin/create-class", icon: PlusCircle },
            { label: "Assign Subject", route: "/admin/assign-subject", icon: BookPlus },
            { label: "Upload Timetable", route: "/admin/uploadtt", icon: BookPlus },
            { label: "Final Submissions", route: "/admin/final-submissions", icon: FileCheck2 },
          ].map(({ label, tab, route, icon: Icon }) => {
            const isActive = activeTab === tab;
            return (
              <motion.button
                key={label}
                onClick={() => {
                  if (tab) setActiveTab(tab);
                  if (route) navigate(route);
                  setIsSidebarOpen(false);
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`flex items-center w-full p-3 rounded-lg transition-colors ${
                  isActive
                    ? "bg-[#7D5A50] text-[#F5E6DA]"
                    : "hover:bg-[#8D7F79] text-[#F5E6DA]"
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
      <div className="flex-1 lg:ml-64">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md border-b p-4 flex items-center justify-between shadow-sm">
          <button className="lg:hidden text-[#7D5A50]" onClick={() => setIsSidebarOpen(true)}>
            <BookOpen size={24} />
          </button>
          <h1 className="text-xl font-bold text-[#7D5A50] hidden lg:block">Admin Dashboard</h1>
          <div className="flex items-center space-x-4">

            <div
              onClick={() => navigate("/admin-account-settings")}
              className="w-10 h-10 bg-[#F5C2A0] text-[#7D5A50] rounded-full flex items-center justify-center cursor-pointer font-semibold"
            >
              {adminData?.name ? adminData.name.charAt(0) : <Settings size={20} />}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <motion.main
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
        >
          {error && (
            <div className="mb-4 p-4 bg-red-100 text-red-700 border-l-4 border-red-500 rounded">
              {error}
            </div>
          )}
          {/* Stats Section (Always Visible) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {stats.map((stat, index) => {
              const IconComponent = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  onClick={() => handleSectionClick(stat.section)}
                  className="p-6 rounded-xl shadow-md bg-white/50 backdrop-blur-lg border-l-4 border-[#F5C2A0] hover:shadow-lg hover:bg-[#F5C2A0]/10 transition-all cursor-pointer"
                >
                  <div className="flex items-center">
                    <div className="p-3 rounded-full bg-[#F5C2A0] shadow mr-4">
                      <IconComponent className="w-6 h-6 text-[#7D5A50]" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-700">{stat.label}</p>
                      <p className="text-2xl font-bold text-[#7D5A50]">{stat.value}</p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
          {/* Table Section (Appears Below Stats) */}
          {selectedSection && renderTable()}
          {isLoading && <LoadingOverlay />}
          {showSuccessPopup && (
            <SuccessPopup
              message={successMessage}
              onClose={() => setShowSuccessPopup(false)}
            />
          )}
        </motion.main>
      </div>
    </div>
  );
};

export default AdminDashboard;