import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { db, auth, storage } from "../lib/firebase";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  query,
  where,
  getDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import {
  Menu,
  X,
  ChevronRight,
  Plus,
  Calculator,
  Clock,
  Upload,
  BookOpen,
  Users,
  Bell,
  Search,
  ArrowLeft,
  BarChart2,
} from "lucide-react";
import { motion } from "framer-motion";

// --------------------
// TYPES
// --------------------
interface TeacherSubject {
  semester: string;
  division: string;
  subject: string;
}

interface Student {
  id: string;
  name: string;
  sapId: string;
  semester: string;
  categories?: { [key: string]: string };
}

interface Experiment {
  name: string;
  description: string;
  dueDate: string;
  fileURL: string;
  uploaded: boolean;
  createdAt: number;
}

interface ExperimentData {
  [subject: string]: Experiment[];
}

interface ExpNameData {
  [subject: string]: {
    name: string;
    dueDate: string;
  }[];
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
const getCategoryKey = (semester: string, subject: string) => `${semester}_${subject}`;
const combineSemesterAndDivision = (semester: string, division: string): string => {
  return `${semester}_${division}`; // e.g., "1_A"
};

const getInitials = (name: string): string => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
};

export default function ExperimentsPage() {
  const navigate = useNavigate();

  // AUTH STATE
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  // SIDEBAR STATE
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // EXPERIMENT STATE
  const [experiment, setExperiment] = useState({
    name: "",
    description: "",
    dueDate: "",
    file: null as File | null,
    semester: "",
    division: "",
    subject: "",
  });
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [teacherSubjects, setTeacherSubjects] = useState<TeacherSubject[]>([]);
  const [semesterList, setSemesterList] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState("");
  const [divisions, setDivisions] = useState<string[]>([]);
  const [selectedDivision, setSelectedDivision] = useState("");
  const [subjectList, setSubjectList] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [teacherName, setTeacherName] = useState<string>("");
  const [showUpload, setShowUpload] = useState(false);
  const [selectedExperiment, setSelectedExperiment] = useState("");
  const [studentSubmissions, setStudentSubmissions] = useState<{ [sapId: string]: boolean }>({});
  const [experimentNames, setExperimentNames] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // --------------------------------------------------
  // CHECK AUTH STATE
  // --------------------------------------------------
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        setError("You must be logged in to access this page");
        navigate("/");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // --------------------------------------------------
  // FETCH TEACHER AND STUDENTS DATA
  // --------------------------------------------------
  useEffect(() => {
    const fetchData = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          console.error("No user logged in");
          setError("No user logged in");
          return;
        }

        const teachersCollection = collection(db, "teachers");
        const teacherQuery = query(teachersCollection, where("uid", "==", user.uid));
        const teacherDocs = await getDocs(teacherQuery);
        const tempSubjects: TeacherSubject[] = [];
        let name = "";

        teacherDocs.forEach((docSnap) => {
          const data = docSnap.data();
          name = data.name || "";
          const semesters = data.semesters || [];
          semesters.forEach((semObj: any) => {
            tempSubjects.push({
              semester: semObj.semester || "",
              division: semObj.division || "",
              subject: semObj.subject || "",
            });
          });
        });

        setTeacherSubjects(tempSubjects);
        setTeacherName(name);
        if (tempSubjects.length === 0) {
          setError("No subjects found for this teacher");
        }
        if (!name) {
          console.warn("No teacher name found");
        }
        const uniqueSems = Array.from(new Set(tempSubjects.map((ts) => ts.semester)));
        setSemesterList(uniqueSems);
      } catch (err: any) {
        console.error("Error fetching data:", err);
        setError(`Failed to load data: ${err.message}`);
      }
    };

    if (isAuthenticated) {
      fetchData();
    }
  }, [isAuthenticated]);

  // --------------------------------------------------
  // UPDATE DIVISIONS, SUBJECTS, AND STUDENTS
  // --------------------------------------------------
  useEffect(() => {
    if (!selectedSemester) {
      setDivisions([]);
      setSelectedDivision("");
      setSubjectList([]);
      setSelectedSubject("");
      setStudents([]);
      setExperiment((prev) => ({ ...prev, semester: "", division: "", subject: "" }));
      setShowUpload(false);
      setSelectedExperiment("");
      setStudentSubmissions({});
      setExperimentNames([]);
      return;
    }
    const filtered = teacherSubjects.filter((ts) => ts.semester === selectedSemester);
    const uniqueDivs = Array.from(new Set(filtered.map((f) => f.division)));
    setDivisions(uniqueDivs);
    setSelectedDivision("");
    setSubjectList([]);
    setSelectedSubject("");
    setStudents([]);
    setExperiment((prev) => ({ ...prev,pecies: selectedSemester, division: "", subject: "" }));
    setShowUpload(false);
    setSelectedExperiment("");
    setStudentSubmissions({});
    setExperimentNames([]);
  }, [selectedSemester, teacherSubjects]);

  useEffect(() => {
    if (!selectedDivision || !selectedSemester) {
      setSubjectList([]);
      setSelectedSubject("");
      setStudents([]);
      setExperiment((prev) => ({ ...prev, division: "", subject: "" }));
      setShowUpload(false);
      setSelectedExperiment("");
      setStudentSubmissions({});
      setExperimentNames([]);
      return;
    }
    const filtered = teacherSubjects.filter(
      (ts) => ts.semester === selectedSemester && ts.division === selectedDivision
    );
    const subs = Array.from(new Set(filtered.map((f) => f.subject)));
    setSubjectList(subs);
    setSelectedSubject("");
    setStudents([]);
    setExperiment((prev) => ({ ...prev, division: selectedDivision, subject: "" }));
    setShowUpload(false);
    setSelectedExperiment("");
    setStudentSubmissions({});
    setExperimentNames([]);
  }, [selectedDivision, selectedSemester, teacherSubjects]);

  useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedSubject || !selectedDivision || !selectedSemester) {
        setStudents([]);
        setShowUpload(false);
        setSelectedExperiment("");
        setStudentSubmissions({});
        setExperimentNames([]);
        return;
      }
      try {
        const courseDocRef = doc(db, "courses", selectedSubject);
        const courseDoc = await getDoc(courseDocRef);
        if (courseDoc.exists()) {
          const data = courseDoc.data() as CourseDoc;
          if (!data.students || typeof data.students !== "object") {
            setStudents([]);
            setShowUpload(false);
            setSelectedExperiment("");
            setStudentSubmissions({});
            setExperimentNames([]);
            console.warn(`No students found for subject ${selectedSubject} in courses collection`);
            return;
          }

          // Get the students array for the selected semester_division
          const semesterDivision = combineSemesterAndDivision(selectedSemester, selectedDivision);
          const divisionStudents = data.students[semesterDivision] || [];

          const studentsList: Student[] = divisionStudents.map((student, index) => ({
            id: student.sapId || `student-${index}`,
            name: student.name || "Unknown",
            sapId: student.sapId || "",
            semester: student.semester || selectedSemester,
            categories: {}, // Categories not provided in this structure, default to empty
          }));

          setStudents(studentsList);
          setShowUpload(true);
          const initialSubmissions = studentsList.reduce((acc, student) => {
            acc[student.sapId] = true; // Default to Submitted
            return acc;
          }, {} as { [sapId: string]: boolean });
          setStudentSubmissions(initialSubmissions);
        } else {
          setStudents([]);
          setShowUpload(false);
          setSelectedExperiment("");
          setStudentSubmissions({});
          setExperimentNames([]);
          console.warn(`No course found for subject ${selectedSubject} in courses collection`);
        }
      } catch (err: any) {
        console.error("Error fetching students:", err);
        setError(`Failed to load students: ${err.message}`);
      }
    };

    const fetchExperiments = async () => {
      if (!selectedSubject) return;
      try {
        const expNameDoc = await getDoc(doc(db, "experiments", "EXP_NAME"));
        const names: string[] = [];
        if (expNameDoc.exists()) {
          const data = expNameDoc.data() as ExpNameData;
          if (data[selectedSubject]) {
            data[selectedSubject].forEach((exp) => {
              if (exp.name) names.push(exp.name);
            });
          }
        }
        setExperimentNames(names);
        setSelectedExperiment(names[0] || "");
      } catch (err: any) {
        console.error("Error fetching experiments:", err);
        setError(`Failed to load experiments: ${err.message}`);
      }
    };

    fetchStudents();
    fetchExperiments();
    if (selectedSubject) {
      setExperiment((prev) => ({ ...prev, subject: selectedSubject }));
    } else {
      setExperiment((prev) => ({ ...prev, subject: "" }));
    }
  }, [selectedSubject, selectedDivision, selectedSemester]);

  // --------------------------------------------------
  // EXPERIMENT HANDLERS
  // --------------------------------------------------
  const handleInputChange = (field: keyof typeof experiment, value: string | File | null) => {
    setExperiment((prev) => ({ ...prev, [field]: value }));
  };

  const handleUpload = async () => {
    if (!auth.currentUser) {
      setError("You must be logged in to upload experiments");
      console.error("No authenticated user");
      return;
    }

    if (
      !experiment.semester ||
      !experiment.division ||
      !experiment.subject ||
      !experiment.name ||
      !experiment.dueDate
    ) {
      setError(
        "Please fill in all required fields (semester, division, subject, experiment name, and due date)"
      );
      return;
    }

    try {
      setIsUploading(true);
      setError("");
      setSuccessMessage("");

      let fileURL = "";
      if (experiment.file) {
        const file = experiment.file as File;
        if (file.size > 10 * 1024 * 1024) {
          setError("File size must be less than 10MB");
          return;
        }
        const allowedTypes = [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ];
        if (!allowedTypes.includes(file.type)) {
          setError("Only PDF and Word files are allowed");
          return;
        }
        const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.]/g, "_");
        const fileRef = ref(
          storage,
          `experiments/${auth.currentUser.uid}/${Date.now()}_${sanitizedFileName}`
        );
        await uploadBytes(fileRef, file);
        fileURL = await getDownloadURL(fileRef);
      }

      const eligibleStudents = students.filter((s) => s.semester === experiment.semester);

      for (const student of eligibleStudents) {
        const experimentDocRef = doc(db, "experiments", student.sapId);
        const sapIdData = await getDoc(experimentDocRef);
        let experimentData: ExperimentData = {};
        if (sapIdData.exists()) {
          experimentData = sapIdData.data().experiments || {};
        }

        if (!experimentData[experiment.subject]) {
          experimentData[experiment.subject] = [];
        }
        const newExperiment: Experiment = {
          name: experiment.name,
          description: experiment.description || "",
          dueDate: experiment.dueDate,
          fileURL: fileURL || "",
          uploaded: false,
          createdAt: Date.now(),
        };
        experimentData[experiment.subject].push(newExperiment);

        await setDoc(
          experimentDocRef,
          {
            sapId: student.sapId,
            experiments: experimentData,
          },
          { merge: true }
        );

        console.log(
          `Experiment uploaded to experiments/${student.sapId} under subject ${experiment.subject}`
        );
      }

      // Update EXP_NAME document with subject-specific array
      const expNameDocRef = doc(db, "experiments", "EXP_NAME");
      const expNameData = await getDoc(expNameDocRef);
      let expNameDoc: ExpNameData = {};
      if (expNameData.exists()) {
        expNameDoc = expNameData.data() as ExpNameData;
      }
      if (!expNameDoc[experiment.subject]) {
        expNameDoc[experiment.subject] = [];
      }
      const newExperimentEntry = {
        name: experiment.name,
        dueDate: experiment.dueDate,
      };
      expNameDoc[experiment.subject].push(newExperimentEntry);
      await setDoc(expNameDocRef, expNameDoc, { merge: true });

      setExperiment({
        name: "",
        description: "",
        dueDate: "",
        file: null,
        semester: selectedSemester,
        division: selectedDivision,
        subject: selectedSubject,
      });
      setSuccessMessage(
        "✅ Experiment uploaded successfully for all students and added to EXP_NAME document!"
      );
    } catch (err: any) {
      console.error("Upload error:", err);
      setError(`Failed to upload experiment: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveSubmissions = async () => {
    if (!selectedExperiment || !selectedSubject) return;

    try {
      setIsUploading(true);
      setError("");
      setSuccessMessage("");

      for (const student of students) {
        const experimentDocRef = doc(db, "experiments", student.sapId);
        const sapIdData = await getDoc(experimentDocRef);
        let experimentData: ExperimentData = {};
        if (sapIdData.exists()) {
          experimentData = sapIdData.data().experiments || {};
        }

        if (!experimentData[selectedSubject]) {
          experimentData[selectedSubject] = [];
        }

        const subjectExperiments = experimentData[selectedSubject];
        const experimentIndex = subjectExperiments.findIndex(
          (exp) => exp.name === selectedExperiment
        );
        if (experimentIndex !== -1) {
          subjectExperiments[experimentIndex].uploaded = studentSubmissions[student.sapId] || false;
        } else {
          experimentData[selectedSubject].push({
            name: selectedExperiment,
            description: "",
            dueDate: "",
            fileURL: "",
            uploaded: studentSubmissions[student.sapId] || false,
            createdAt: Date.now(),
          });
        }

        await setDoc(
          experimentDocRef,
          {
            sapId: student.sapId,
            experiments: experimentData,
          },
          { merge: true }
        );

        console.log(`Submission status updated for ${student.sapId} under ${selectedSubject}`);
      }

      setSuccessMessage("✅ Submission statuses saved successfully!");
    } catch (err: any) {
      console.error("Save error:", err);
      setError(`Failed to save submissions: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmissionChange = (sapId: string, submitted: boolean) => {
    setStudentSubmissions((prev) => ({
      ...prev,
      [sapId]: submitted,
    }));
  };

  // Filter students based on search query
  const filteredStudents = students.filter(
    (student) =>
      student.sapId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------
  if (isAuthenticated === false) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      {/* Mobile overlay */}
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
          <button
            onClick={() => {
              navigate("/teacher-dashboard");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Users size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => {
              navigate("/attendance");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Clock size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Attendance</span>
          </button>
          <button
            onClick={() => {
              navigate("/experiments");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg bg-[#7D5A50] hover:bg-[#8D7F79] transition-colors"
          >
            <Upload size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Experiments</span>
          </button>
          <button
            onClick={() => {
              navigate("/marks");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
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
          <button className="lg:hidden" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Upload Experiment</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate("/account-settings")}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
              aria-label="Account Settings"
            >
              <span className="font-semibold text-[#7D5A50]">{getInitials(teacherName)}</span>
            </button>
          </div>
        </header>

        <main className="p-6 space-y-8">
          {/* Alert Messages */}
          {error && (
            <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="p-4 mb-6 text-green-800 bg-green-100 border border-green-400 rounded">
              {successMessage}
            </div>
          )}

          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 border-l-4 border-[#F5C2A0] shadow">
              <div className="flex items-center">
                <Users size={24} className="p-3 bg-[#F5C2A0] rounded-full text-[#7D5A50]" />
                <div className="ml-4">
                  <p className="text-sm text-gray-700">Total Students</p>
                  <h3 className="text-2xl font-bold text-[#7D5A50]">{students.length}</h3>
                </div>
              </div>
            </div>
          </div>

          {/* Experiment Form */}
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <div className="space-y-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Select Semester *
                </label>
                <select
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  required
                >
                  <option value="">-- Select Semester --</option>
                  {semesterList.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Select Division *
                </label>
                <select
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  value={selectedDivision}
                  onChange={(e) => setSelectedDivision(e.target.value)}
                  disabled={!selectedSemester}
                  required
                >
                  <option value="">-- Select Division --</option>
                  {divisions.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                  Select Subject *
                </label>
                <select
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  disabled={!selectedSemester || !selectedDivision}
                  required
                >
                  <option value="">-- Select Subject --</option>
                  {subjectList.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSemester && selectedDivision && selectedSubject && showUpload && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                      Experiment Name *
                    </label>
                    <input
                      type="text"
                      value={experiment.name}
                      onChange={(e) => handleInputChange("name", e.target.value)}
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      placeholder="Enter experiment name"
                      required
                    />
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                      Description
                    </label>
                    <textarea
                      value={experiment.description}
                      onChange={(e) => handleInputChange("description", e.target.value)}
                      placeholder="Enter experiment description (optional)..."
                      rows={3}
                      className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition"
                    />
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      value={experiment.dueDate}
                      onChange={(e) => handleInputChange("dueDate", e.target.value)}
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      required
                    />
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                      Upload File
                    </label>
                    <div className="relative">
                      <input
                        type="file"
                        id="file-input"
                        onChange={(e) =>
                          handleInputChange("file", e.target.files ? e.target.files[0] : null)
                        }
                        accept=".pdf,.doc,.docx"
                        className="hidden"
                      />
                      <label
                        htmlFor="file-input"
                        className="flex items-center justify-center w-full px-4 py-2 text-[#F5E6DA] bg-[#7D5A50] rounded-lg cursor-pointer hover:bg-[#8D7F79] transition-colors"
                      >
                        {experiment.file ? "Change File" : "Choose File"}
                      </label>
                      {experiment.file && (
                        <p className="mt-1 text-sm text-gray-700">
                          {(experiment.file as File).name}
                          <button
                            onClick={() => handleInputChange("file", null)}
                            className="ml-2 text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex space-x-4 mb-4">
                    <button
                      onClick={() => setShowUpload(false)}
                      className="px-4 py-2 text-white bg-[#7D5A50] rounded-lg hover:bg-[#8D7F79] transition-colors"
                    >
                      Mark Experiments
                    </button>
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleUpload}
                      disabled={isUploading}
                      className={`px-4 py-2 text-[#F5E6DA] rounded-lg shadow-md transition-all ${
                        isUploading
                          ? "opacity-50 cursor-not-allowed bg-gray-500"
                          : "bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50]"
                      }`}
                    >
                      {isUploading ? (
                        <>
                          <svg
                            className="animate-spin mr-2 h-5 w-5 text-white"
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
                        "Upload Experiment"
                      )}
                    </motion.button>
                  </div>
                </>
              )}

              {!showUpload && selectedSubject && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[#7D5A50] mb-2">
                      Select Experiment
                    </label>
                    <select
                      className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                      value={selectedExperiment}
                      onChange={(e) => setSelectedExperiment(e.target.value)}
                    >
                      <option value="">-- Select Experiment --</option>
                      {experimentNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedExperiment && students.length > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-semibold text-[#7D5A50]">Mark Submissions</h3>
                        <div className="flex items-center space-x-4">
                          <button
                            onClick={() => setShowUpload(true)}
                            className="flex items-center px-4 py-2 text-white bg-[#7D5A50] rounded-lg hover:bg-[#8D7F79] transition-colors"
                          >
                            <ArrowLeft size={20} className="mr-2" />
                            Back to Upload
                          </button>
                          <div className="relative w-64">
                            <input
                              type="text"
                              placeholder="Search students..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="w-full p-2 pr-10 pl-4 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition text-gray-700 placeholder-gray-500"
                              aria-label="Search students in Mark Submissions"
                            />
                            <Search
                              size={20}
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
                        <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                          <table className="w-full table-auto border-collapse">
                            <thead className="bg-[#F5E6DA] text-[#7D5A50] sticky top-0 z-10">
                              <tr>
                                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">
                                  SAP ID
                                </th>
                                <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">
                                  Name
                                </th>
                                <th className="py-3 px-6 font-semibold text-center border-b border-[#F5C2A0]/50">
                                  Actions
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredStudents.length > 0 ? (
                                filteredStudents.map((student) => (
                                  <tr
                                    key={student.sapId}
                                    className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10"
                                  >
                                    <td className="py-3 px-6 text-gray-700">{student.sapId}</td>
                                    <td className="py-3 px-6 text-gray-700">{student.name || "N/A"}</td>
                                    <td className="py-3 px-6 text-center">
                                      <div className="flex justify-center space-x-2">
                                        <button
                                          onClick={() => handleSubmissionChange(student.sapId, true)}
                                          className={`px-4 py-2 rounded-lg text-white ${
                                            studentSubmissions[student.sapId]
                                              ? "bg-green-600"
                                              : "bg-[#7D5A50] hover:bg-[#8D7F79]"
                                          }`}
                                        >
                                          Submitted
                                        </button>
                                        <button
                                          onClick={() => handleSubmissionChange(student.sapId, false)}
                                          className={`px-4 py-2 rounded-lg text-white ${
                                            !studentSubmissions[student.sapId]
                                              ? "bg-red-600"
                                              : "bg-[#7D5A50] hover:bg-[#8D7F79]"
                                          }`}
                                        >
                                          Not Submitted
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={3} className="py-3 px-6 text-center text-gray-500">
                                    No students found matching your search.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div className="flex justify-end mt-4">
                        <button
                          onClick={handleSaveSubmissions}
                          disabled={isUploading}
                          className={`px-6 py-3 text-[#F5E6DA] rounded-lg shadow-md transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                            isUploading ? "opacity-50 cursor-not-allowed" : ""
                          }`}
                        >
                          {isUploading ? "Saving..." : "Save Submissions"}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
}