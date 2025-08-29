import { useState, useEffect } from "react";
import {
  Menu,
  X,
  BookOpen,
  Users,
  Clock,
  Upload,
  Calculator,
  BarChart2,
  RefreshCw,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../lib/firebase";
import { collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import { Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js";

// Register Chart.js components
ChartJS.register(Title, Tooltip, Legend, ArcElement);

// --------------------
// TYPES
// --------------------
interface Student {
  sapId: string;
  name: string;
  rollNo: string;
  id: string;
  subject: string;
}

interface TeacherSubject {
  semester: number | string;
  division: string;
  subject: string;
}

interface Mark {
  name: string;
  sapId: string;
  category: string;
  pt1Marks: number;
  pt2Marks: number;
  ptMarks: number;
}

interface Experiment {
  name: string;
  dueDate: string;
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
  if (words.length === 0) return "?";
  const firstInitial = words[0][0]?.toUpperCase() || "";
  const secondInitial = words.length > 1 ? words[1][0]?.toUpperCase() || "" : "";
  return firstInitial + secondInitial || "?";
};

const formatSemester = (semester: number | string): string => {
  return semester?.toString() || "";
};

const combineSemesterAndDivision = (semester: string, division: string): string => {
  return `${semester}_${division}`; // e.g., "1_A"
};

// --------------------
// MAIN COMPONENT
// --------------------
export default function TeacherDashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [teacherName, setTeacherName] = useState<string>("Teacher");
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [divisions, setDivisions] = useState<string[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<string>("");
  const [semesters, setSemesters] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [teacherSemesters, setTeacherSemesters] = useState<TeacherSubject[]>([]);
  const [marksData, setMarksData] = useState<Mark[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedMark, setSelectedMark] = useState<number | null>(null);
  const [studentsWithMark, setStudentsWithMark] = useState<Mark[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const navigate = useNavigate();

  // Fetch teacher subjects, semesters, divisions, students
  const fetchTeacherData = async (teacherId: string) => {
    try {
      const teachersCollection = collection(db, "teachers");
      const q = query(teachersCollection, where("uid", "==", teacherId));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setError("Teacher profile not found.");
        return;
      }

      const teacherDoc = querySnapshot.docs[0];
      const teacherData = teacherDoc.data();
      setTeacherName(teacherData.name || teacherData.sapId || "Teacher");

      const rawSemesters = Array.isArray(teacherData.semesters) ? teacherData.semesters : [];
      setTeacherSemesters(rawSemesters);
      const uniqueSemesters = [...new Set(rawSemesters.map((s: TeacherSubject) => formatSemester(s.semester)))].filter(Boolean);
      const uniqueSubjects = [...new Set(rawSemesters.map((s: TeacherSubject) => s.subject))].filter(Boolean);
      const uniqueDivisions = [...new Set(rawSemesters.map((s: TeacherSubject) => s.division))].filter(Boolean);

      setSemesters(uniqueSemesters);
      setSubjects(uniqueSubjects);
      setDivisions(uniqueDivisions);

      if (uniqueSemesters.length > 0) {
        setSelectedSemester(uniqueSemesters[0]);
      }

      // Map to store student data, keyed by sapId
      const studentMap: { [sapId: string]: { name: string; rollNo: string; subjects: string[] } } = {};

      for (const subject of uniqueSubjects) {
        const courseDocRef = doc(db, "courses", subject);
        const courseDoc = await getDoc(courseDocRef);

        if (courseDoc.exists()) {
          const courseData = courseDoc.data() as CourseDoc;
          if (!courseData.students || typeof courseData.students !== "object") {
            console.warn(`No students found for subject ${subject} in courses collection`);
            continue;
          }

          for (const semesterDivision of Object.keys(courseData.students)) {
            const divisionStudents = courseData.students[semesterDivision] || [];
            divisionStudents.forEach((student) => {
              const sapId = student.sapId || "N/A";
              if (!studentMap[sapId]) {
                studentMap[sapId] = {
                  name: student.name || "Unknown",
                  rollNo: student.rollNo || "N/A",
                  subjects: [],
                };
              }
              // Add subject to student's subjects array if not already included
              if (!studentMap[sapId].subjects.includes(subject)) {
                studentMap[sapId].subjects.push(subject);
              }
            });
          }
        }
      }

      // Convert studentMap to Student array
      const studentList: Student[] = Object.entries(studentMap).map(([sapId, data], index) => ({
        id: `${sapId}-${index}`,
        sapId,
        name: data.name,
        rollNo: data.rollNo,
        subject: data.subjects.sort().join(", "), // Join subjects with comma and space
      }));

      if (studentList.length === 0) {
        setError("No students found for the subjects taught by this teacher.");
      } else {
        setStudents(studentList);
        setError(null);
      }
    } catch (err) {
      console.error("Error fetching teacher data:", err);
      setError("Failed to load teacher data.");
    }
  };

  // Fetch marks data based on selections
  const fetchMarksData = async () => {
    if (!selectedSemester || !selectedSubject || !selectedDivision) {
      setError("Please select semester, subject, and division for marks.");
      setMarksData([]);
      return;
    }

    try {
      const marksDocId = `${selectedSemester}_${selectedSubject}_${selectedDivision}`;
      const marksDocRef = doc(db, "marks", marksDocId);
      const marksDoc = await getDoc(marksDocRef);

      if (marksDoc.exists()) {
        const data = marksDoc.data();
        const marksList: Mark[] = [];
        for (const sapId in data) {
          if (Object.prototype.hasOwnProperty.call(data, sapId)) {
            const studentData = data[sapId];
            marksList.push({
              name: studentData.name || "Unknown",
              sapId: sapId,
              category: studentData.category || "Unknown",
              pt1Marks: Number(studentData.pt1Marks) || 0,
              pt2Marks: Number(studentData.pt2Marks) || 0,
              ptMarks: Number(studentData.ptMarks) || 0,
            });
          }
        }
        setMarksData(marksList);
      } else {
        setError("No marks data found for the selected criteria.");
        setMarksData([]);
      }
    } catch (err) {
      console.error("Error fetching marks data:", err);
      setError("Failed to load marks data.");
      setMarksData([]);
    }
  };

  // Fetch experiments for subjects taught by the teacher with due dates within 5 days
  const fetchExperiments = async () => {
    try {
      const expDocRef = doc(db, "experiments", "EXP_NAME");
      const expDoc = await getDoc(expDocRef);

      if (expDoc.exists()) {
        const data = expDoc.data();
        const currentDate = new Date(); // Use computer's current date
        currentDate.setHours(0, 0, 0, 0); // Normalize to start of day
        const fiveDaysFromNow = new Date(currentDate);
        fiveDaysFromNow.setDate(currentDate.getDate() + 5);
        fiveDaysFromNow.setHours(23, 59, 59, 999); // End of day for inclusivity

        const teacherSubjectSet = new Set(teacherSemesters.map((s: TeacherSubject) => s.subject));
        const experimentList: Experiment[] = [];

        Object.keys(data).forEach((subject) => {
          if (!teacherSubjectSet.has(subject)) return; // Only include subjects taught by the teacher
          const experiments = data[subject];
          if (Array.isArray(experiments)) {
            experiments.forEach((exp: any) => {
              const dueDate = new Date(exp.dueDate);
              if (isNaN(dueDate.getTime())) return; // Skip invalid dates
              if (dueDate >= currentDate && dueDate <= fiveDaysFromNow) {
                experimentList.push({
                  name: exp.name || "Unknown Experiment",
                  dueDate: exp.dueDate || "N/A",
                });
              }
            });
          }
        });

        setExperiments(experimentList);
        if (experimentList.length === 0) {
          setError("No experiments due within the next 5 days for your subjects.");
        }
      } else {
        setError("No experiments found in the database.");
        setExperiments([]);
      }
    } catch (err) {
      console.error("Error fetching experiments:", err);
      setError("Failed to load experiments. Please try again later.");
      setExperiments([]);
    }
  };

  // Update divisions when subject or semester changes, but do not auto-select division
  useEffect(() => {
    if (selectedSubject && selectedSemester) {
      const divisionsForSubject = [...new Set(
        teacherSemesters
          .filter((s: TeacherSubject) => 
            s.subject === selectedSubject && formatSemester(s.semester) === selectedSemester
          )
          .map((s: TeacherSubject) => s.division)
      )].sort().filter(Boolean);

      setDivisions(divisionsForSubject);
      setSelectedDivision(""); // Reset division to force manual selection
      if (divisionsForSubject.length === 0) {
        setError("No divisions found for the selected subject and semester.");
      }
    } else {
      setDivisions([]);
      setSelectedDivision("");
    }
  }, [selectedSubject, selectedSemester, teacherSemesters]);

  // Fetch marks data only when a division is manually selected
  useEffect(() => {
    if (selectedDivision) {
      fetchMarksData();
    } else {
      setMarksData([]); // Clear marks data if no division is selected
      setError("Please select a division to proceed.");
    }
  }, [selectedDivision]);

  useEffect(() => {
    if (selectedDivision) {
      fetchMarksData();
    }
  }, [selectedCategory]);

  // Fetch experiments when teacherSemesters changes
  useEffect(() => {
    if (teacherSemesters.length > 0) {
      fetchExperiments();
    }
  }, [teacherSemesters]);

  // Authentication and initial data fetch
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setIsAuthenticated(true);
        const name = user.displayName || (user.email ? user.email.split("@")[0] : "Teacher");
        setTeacherName(name);
        await fetchTeacherData(user.uid);
      } else {
        setIsAuthenticated(false);
        navigate("/teacher-login");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Process marks data for the pie chart
  const processMarksChartData = () => {
    const filteredMarks = selectedCategory === "All"
      ? marksData
      : marksData.filter((mark) => mark.category === selectedCategory);

    const markFrequencies = Array(21).fill(0); // Index 0 to 20
    filteredMarks.forEach((mark) => {
      markFrequencies[mark.ptMarks]++;
    });

    const labels = [];
    const data = [];
    for (let i = 0; i <= 20; i++) {
      if (markFrequencies[i] > 0) { // Only include marks with non-zero frequency
        labels.push(`${i} Marks`);
        data.push(markFrequencies[i]);
      }
    }

    const colors = [
      "#FF6384", "#36A2EB", "#FFCE56", "#4BC0C0", "#9966FF", "#FF9F40",
      "#C9CBFF", "#FF6F61", "#6B5B95", "#88B04B", "#F7CAC9", "#92A8D1",
      "#955251", "#B565A7", "#009B77", "#DD4124", "#D65076", "#45B8AC",
      "#EFC050", "#5B5EA6", "#9B2335",
    ];

    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors.slice(0, labels.length),
          borderColor: colors.slice(0, labels.length),
          borderWidth: 1,
        },
      ],
    };
  };

  // Handle pie chart click to display students with selected mark
  const handlePieChartClick = (event: any, elements: any[], chart?: any) => {
    if (!elements?.length || !chart) {
      setSelectedMark(null);
      setStudentsWithMark([]);
      return;
    }

    const index = elements[0].index;
    const label = chart.data.labels[index] as string;
    const mark = parseInt(label.split(" ")[0]);

    if (isNaN(mark)) {
      setSelectedMark(null);
      setStudentsWithMark([]);
      return;
    }

    setSelectedMark(mark);

    const filteredMarks = selectedCategory === "All"
      ? marksData
      : marksData.filter((markData) => markData.category === selectedCategory);

    const matchingStudents = filteredMarks.filter((student) => {
      return student.ptMarks === mark;
    });

    setStudentsWithMark(matchingStudents);
  };

  if (isAuthenticated === null) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F5E6DA]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
          <RefreshCw size={40} className="text-[#7D5A50]" />
        </motion.div>
      </div>
    );
  }

  if (isAuthenticated === false) {
    return null;
  }

  const marksChartData = processMarksChartData();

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
            { name: "Dashboard", icon: Users, path: "/teacher-dashboard", active: true },
            { name: "Attendance", icon: Clock, path: "/attendance" },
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
          <h2 className="text-2xl font-bold text-[#7D5A50]">Teacher Dashboard</h2>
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
        <main className="p-6">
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

          {/* Dashboard Sections */}
          <div className="grid grid-cols-2 grid-rows-2 gap-6 h-[calc(100vh-8rem)]">
            {/* Section 1: My Class */}
            <div className="bg-[#F5E6DA] p-4 rounded-lg shadow-lg flex flex-col">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-700">My Class</h3>
              </div>
              <div className="flex-1 overflow-y-auto">
                {students.length > 0 ? (
                  students.map((student) => (
                    <div key={student.id} className="flex items-center justify-between p-2 hover:bg-gray-100 rounded">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                          <span className="text-sm font-semibold text-gray-700">
                            {getInitials(student.name)}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{student.name}</p>
                          <p className="text-xs text-gray-600">Roll No: {student.rollNo}</p>
                          <p className="text-xs text-gray-600">SAP ID: {student.sapId}</p>
                          <p className="text-xs text-gray-600">Subject: {student.subject}</p>
                        </div>
                      </div>
                      
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center">No students found.</p>
                )}
              </div>
            </div>

            {/* Section 2: Upcoming Experiments */}
            <div className="bg-[#F5E6DA] p-4 rounded-lg shadow-lg flex flex-col">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-700">Experiments Due Within 5 Days</h3>
              </div>
              <div className="flex-1 overflow-y-auto">
                {experiments.length > 0 ? (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5E6DA]">
                        <th className="p-3 text-sm font-semibold text-gray-700">Experiment Name</th>
                        <th className="p-3 text-sm font-semibold text-gray-700">Due Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {experiments.map((exp, index) => (
                        <tr
                          key={index}
                          className={`${index % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100`}
                        >
                          <td className="p-3 text-sm text-gray-900">{exp.name}</td>
                          <td className="p-3 text-sm text-gray-900">{exp.dueDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-gray-500 text-center">
                    {error ? error : "No experiments due within the next 5 days for your subjects."}
                  </p>
                )}
              </div>
            </div>

            {/* Section 3: Marks Distribution */}
            <div className="bg-[#F5E6DA] p-4 rounded-lg shadow-lg flex flex-col">
              <div className="flex flex-col mb-4 space-y-2">
                <div className="flex flex-col md:flex-row justify-between items-center space-y-2 md:space-y-0">
                  <h3 className="text-lg font-semibold text-gray-700">Marks Distribution</h3>
                  <div className="flex flex-col md:flex-row items-center space-y-2 md:space-y-0 md:space-x-2">
                    <select
                      value={selectedSemester}
                      onChange={(e) => setSelectedSemester(e.target.value)}
                      className="bg-white border rounded px-2 py-1 text-gray-700"
                      disabled={semesters.length === 0}
                    >
                      <option value="" disabled>Select Semester</option>
                      {semesters.map((semester) => (
                        <option key={semester} value={semester}>
                          Semester {semester}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="bg-white border rounded px-2 py-1 text-gray-700"
                      disabled={subjects.length === 0 || !selectedSemester}
                    >
                      <option value="" disabled>Select Subject</option>
                      {subjects.map((subject) => (
                        <option key={subject} value={subject}>
                          {subject}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedDivision}
                      onChange={(e) => setSelectedDivision(e.target.value)}
                      className="bg-white border rounded px-2 py-1 text-gray-700"
                      disabled={divisions.length === 0 || !selectedSubject}
                    >
                      <option value="" disabled>Select Division</option>
                      {divisions.map((division) => (
                        <option key={division} value={division}>
                          Division {division}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col md:flex-row items-center space-y-2 md:space-y-0 md:space-x-2">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="bg-white border rounded px-2 py-1 text-gray-700 w-full md:w-auto"
                  >
                    <option value="All">All Categories</option>
                    <option value="Bright">Bright</option>
                    <option value="Average">Average</option>
                    <option value="Weak">Weak</option>
                  </select>
                </div>
              </div>
              <div className="flex-1 flex items-center justify-center">
                {marksData.length > 0 ? (
                  <Pie
                    data={marksChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: "right",
                          labels: {
                            boxWidth: 20,
                          },
                        },
                        tooltip: {
                          callbacks: {
                            label: (context) => `${context.label}: ${context.parsed} students`,
                          },
                        },
                      },
                      onClick: handlePieChartClick,
                    }}
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-gray-500">
                      {error
                        ? error
                        : semesters.length === 0
                        ? "No semesters available."
                        : !selectedSemester
                        ? "Select a semester to begin."
                        : subjects.length === 0
                        ? "No subjects available."
                        : !selectedSubject
                        ? "Select a subject to proceed."
                        : divisions.length === 0
                        ? "No divisions available for this subject."
                        : !selectedDivision
                        ? "Select a division to proceed."
                        : "No marks data available."}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Section 4: Students Table */}
            <div className="bg-[#F5E6DA] p-4 rounded-lg shadow-lg flex flex-col">
              <h3 className="text-lg font-semibold text-gray-700 mb-4">
                {selectedMark !== null ? `Students with ${selectedMark} Marks` : "Select a Mark to View Students"}
              </h3>
              <div className="flex-1 overflow-y-auto">
                {selectedMark !== null && studentsWithMark.length > 0 ? (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5E6DA]">
                        <th className="p-3 text-sm font-semibold text-gray-700">SAP ID</th>
                        <th className="p-3 text-sm font-semibold text-gray-700">Student Name</th>
                        <th className="p-3 text-sm font-semibold text-gray-700">PT Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentsWithMark.map((student, index) => (
                        <tr
                          key={index}
                          className={`${index % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100`}
                        >
                          <td className="p-3 text-sm text-gray-900">{student.sapId}</td>
                          <td className="p-3 text-sm text-gray-900">{student.name}</td>
                          <td className="p-3 text-sm text-gray-900">{student.ptMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : selectedMark !== null ? (
                  <p className="text-gray-500 text-center">No students found with {selectedMark} marks.</p>
                ) : (
                  <p className="text-gray-500 text-center">Click on a mark in the pie chart to see the list of students.</p>
                )}
              </div>
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
}