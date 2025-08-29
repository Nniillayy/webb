import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { db, auth, storage } from "../lib/firebase";
import { collection, getDocs, query, where, doc } from "firebase/firestore";
import { Menu, X, ChevronRight, Plus, Upload, Users, Bell } from "lucide-react";
import { motion } from "framer-motion";

const getInitials = (name) => {
  if (!name || name.trim() === "") return "?";
  const words = name.trim().split(/\s+/);
  return words.length === 1 ? words[0][0]?.toUpperCase() || "?" : (words[0][0] + words[1][0]).toUpperCase() || "?";
};

const getCategoryKey = (semester, subject) => `${semester}_${subject}`;

export default function MarkAssignment() {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [teacherSubjects, setTeacherSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [teacherName, setTeacherName] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedExperiment, setSelectedExperiment] = useState("");
  const [experiments, setExperiments] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    console.log("Auth check started");
    const unsubscribe = auth.onAuthStateChanged((user) => {
      console.log("Auth state changed, user:", user);
      setIsLoading(false);
      if (user) {
        setIsAuthenticated(true);
        console.log("User authenticated");
      } else {
        setIsAuthenticated(false);
        setError("You must be logged in to access this page");
        navigate("/");
        console.log("User not authenticated, redirecting to /");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  useEffect(() => {
    console.log("Data fetch started, isAuthenticated:", isAuthenticated);
    if (!isAuthenticated) return;

    const fetchTeacherData = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        console.log("Fetching teacher data for user:", user.uid);
        const teachersCollection = collection(db, "teachers");
        const teacherQuery = query(teachersCollection, where("uid", "==", user.uid));
        const teacherDocs = await getDocs(teacherQuery);
        const tempSubjects = [];
        let name = "";
        teacherDocs.forEach((docSnap) => {
          const data = docSnap.data();
          name = data.name || "";
          (data.semesters || []).forEach((semObj) => {
            tempSubjects.push({ semester: semObj.semester || "", division: semObj.division || "", subject: semObj.subject || "" });
          });
        });
        setTeacherSubjects(tempSubjects);
        setTeacherName(name);
        console.log("Fetched teacher data:", { name, tempSubjects });
      } catch (err) {
        console.error("Error fetching teacher data:", err);
        setError(`Failed to load teacher data: ${err.message}`);
      }
    };

    const fetchStudents = async () => {
      try {
        console.log("Fetching students");
        const studentsCollection = collection(db, "students");
        const studentsSnapshot = await getDocs(studentsCollection);
        const studentsList = studentsSnapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const semester = data.semester || (Object.keys(data.categories || {})[0]?.split('_')[0] || "");
          return { id: docSnap.id, name: data.name || "", sapId: data.sapId || "", semester, categories: data.categories || {} };
        });
        setStudents(studentsList);
        console.log("Fetched students:", studentsList);
      } catch (err) {
        console.error("Error fetching students:", err);
        setError(`Failed to load students: ${err.message}`);
      }
    };

    const fetchExperiments = async () => {
      try {
        if (!selectedSubject) return;
        console.log("Fetching experiments for subject:", selectedSubject);
        const subjectDocRef = doc(db, "experiments", selectedSubject);
        const experimentCollectionRef = collection(subjectDocRef, "experiment");
        const experimentDocs = await getDocs(experimentCollectionRef);
        const expList = experimentDocs.docs.map(docSnap => docSnap.id);
        setExperiments(expList);
        setSelectedExperiment(expList[0] || "");
        console.log("Fetched experiments:", expList);
      } catch (err) {
        console.error("Error fetching experiments:", err);
        setError(`Failed to load experiments: ${err.message}`);
      }
    };

    fetchTeacherData();
    fetchStudents();
    fetchExperiments();
  }, [isAuthenticated, selectedSubject]);

  const eligibleStudents = selectedExperiment && students.filter(s => {
    const categoryKey = getCategoryKey(s.semester, selectedSubject);
    return s.semester === selectedSemester && (s.categories || {})[categoryKey] !== undefined;
  });

  if (isLoading) return <div>Loading...</div>;
  if (isAuthenticated === false) return null;

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      {isSidebarOpen && <div className="fixed inset-0 bg-black bg-opacity-30 z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 w-64 p-6 z-50 bg-gradient-to-b from-[#8D7F79] to-[#7D5A50] text-[#F5E6DA] transform transition-transform duration-300 ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <button className="absolute top-4 right-4 lg:hidden" onClick={() => setIsSidebarOpen(false)}><X size={24} className="text-[#F5E6DA]" /></button>
        <div className="flex items-center mb-10 space-x-3"><BookOpen size={32} className="text-[#F5E6DA]" /><h2 className="text-2xl font-bold">PATH</h2></div>
        <nav className="space-y-4">
          <button onClick={() => { navigate("/teacher-dashboard"); setIsSidebarOpen(false); }} className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"><Users size={20} className="mr-3 text-[#F5E6DA]" /><span>Overview</span><ChevronRight size={16} className="ml-auto text-[#F5E6DA]" /></button>
          <button onClick={() => { navigate("/attendance"); setIsSidebarOpen(false); }} className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"><Clock size={20} className="mr-3 text-[#F5E6DA]" /><span>Attendance</span><ChevronRight size={16} className="ml-auto text-[#F5E6DA]" /></button>
          <button onClick={() => { navigate("/mark-assignments"); setIsSidebarOpen(false); }} className="flex items-center w-full p-3 rounded-lg bg-[#7D5A50] hover:bg-[#8D7F79] transition-colors"><Upload size={20} className="mr-3 text-[#F5E6DA]" /><span>Mark Assignments</span><ChevronRight size={16} className="ml-auto text-[#F5E6DA]" /></button>
          <button onClick={() => { navigate("/marks"); setIsSidebarOpen(false); }} className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"><Calculator size={20} className="mr-3 text-[#F5E6DA]" /><span>Upload Marks</span><ChevronRight size={16} className="ml-auto text-[#F5E6DA]" /></button>
          <button onClick={async () => { await auth.signOut(); navigate("/"); }} className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors mt-10 text-[#F5E6DA]"><X size={20} className="mr-3 text-[#F5E6DA]" /><span>Logout</span></button>
        </nav>
      </aside>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }} className="flex-1 lg:ml-64">
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button className="lg:hidden" onClick={() => setIsSidebarOpen(true)}><Menu size={24} className="text-[#7D5A50]" /></button>
          <h2 className="text-2xl font-bold text-[#7D5A50]">Mark Experiments</h2>
          <div className="flex items-center space-x-4">
            <button className="relative p-2 rounded-full hover:bg-[#F5C2A0]/50 transition-colors"><Bell size={24} className="text-[#7D5A50]" /><span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></span></button>
            <button onClick={() => navigate("/account-settings")} className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors" aria-label="Account Settings"><span className="font-semibold text-[#7D5A50]">{getInitials(teacherName)}</span></button>
          </div>
        </header>
        <main className="p-6 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 border-l-4 border-[#F5C2A0] shadow">
              <div className="flex items-center"><Upload size={24} className="p-3 bg-[#F5C2A0] rounded-full text-[#7D5A50]" /><div className="ml-4"><p className="text-sm text-gray-700">Total Experiments</p><h3 className="text-2xl font-bold text-[#7D5A50]">{experiments.length}</h3></div></div>
            </div>
            <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 border-l-4 border-[#F5C2A0] shadow">
              <div className="flex items-center"><Users size={24} className="p-3 bg-[#F5C2A0] rounded-full text-[#7D5A50]" /><div className="ml-4"><p className="text-sm text-gray-700">Eligible Students</p><h3 className="text-2xl font-bold text-[#7D5A50]">{eligibleStudents?.length || 0}</h3></div></div>
            </div>
          </div>
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            {error && <div className="p-4 mb-6 text-red-700 bg-red-100 border-l-4 border-red-500 rounded">{error}</div>}
            <div className="space-y-4">
              <div>
                <label className="block mb-2 text-sm font-medium text-[#7D5A50]">Semester</label>
                <select value={selectedSemester} onChange={(e) => { setSelectedSemester(e.target.value); setSelectedDivision(""); setSelectedSubject(""); setSelectedExperiment(""); }} className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition">
                  <option value="">Select Semester</option>
                  {Array.from(new Set(teacherSubjects.map(ts => ts.semester))).map(sem => <option key={sem} value={sem}>{sem}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-[#7D5A50]">Division</label>
                <select value={selectedDivision} onChange={(e) => { setSelectedDivision(e.target.value); setSelectedSubject(""); setSelectedExperiment(""); }} disabled={!selectedSemester} className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition">
                  <option value="">Select Division</option>
                  {teacherSubjects.filter(ts => ts.semester === selectedSemester).map(ts => ts.division).filter((div, i, self) => self.indexOf(div) === i).map(div => <option key={div} value={div}>{div}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-[#7D5A50]">Subject</label>
                <select value={selectedSubject} onChange={(e) => { setSelectedSubject(e.target.value); setSelectedExperiment(""); }} disabled={!selectedDivision} className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition">
                  <option value="">Select Subject</option>
                  {teacherSubjects.filter(ts => ts.semester === selectedSemester && ts.division === selectedDivision).map(ts => ts.subject).filter((subj, i, self) => self.indexOf(subj) === i).map(subj => <option key={subj} value={subj}>{subj}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-[#7D5A50]">Experiment</label>
                <select value={selectedExperiment} onChange={(e) => setSelectedExperiment(e.target.value)} disabled={!selectedSubject} className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition">
                  <option value="">Select Experiment</option>
                  {experiments.map(exp => <option key={exp} value={exp}>{exp}</option>)}
                </select>
              </div>
              {selectedExperiment && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-[#7D5A50]">Student Submissions</label>
                  {eligibleStudents.map(student => (
                    <div key={student.id} className="flex items-center justify-between p-2 bg-[#F5C2A0]/20 rounded-lg mb-2">
                      <span>{student.name} (SAP: {student.sapId})</span>
                      <select defaultValue="true" className="p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79] transition">
                        <option value="true">Submitted</option>
                        <option value="false">Not Submitted</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
}