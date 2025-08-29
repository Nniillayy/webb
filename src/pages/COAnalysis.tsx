import { useState, useEffect } from "react";
import { Menu, X, BookOpen, Users, Clock, Upload, Calculator, BarChart2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../lib/firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

export default function COAnalysis() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [teacherName, setTeacherName] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [teacherSapId, setTeacherSapId] = useState<string>("");
  const [semesters, setSemesters] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [divisions, setDivisions] = useState<string[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<string>("");
  const [selectedPT, setSelectedPT] = useState<string>("PT1");
  const [coAttempts, setCoAttempts] = useState<{ [key: string]: number }>({});
  const [coMapping, setCoMapping] = useState<{ [key: string]: string }>({}); // Maps question to CO
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const getInitials = (name: string): string => {
    if (!name || name.trim() === "") return "?";
    const words = name.trim().split(/\s+/);
    if (words.length === 0) return "?";
    const firstInitial = words[0][0]?.toUpperCase() || "";
    const secondInitial = words.length > 1 ? words[1][0]?.toUpperCase() || "" : "";
    return firstInitial + secondInitial || "?";
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setIsLoading(true);
      if (user) {
        setIsAuthenticated(true);

        try {
          const teachersRef = collection(db, "teachers");
          const q = query(teachersRef, where("uid", "==", user.uid));
          const querySnapshot = await getDocs(q);

          if (!querySnapshot.empty) {
            const teacherDoc = querySnapshot.docs[0];
            const teacherData = teacherDoc.data();
            // Set teacherName from Firestore document
            const name = teacherData.name || user.displayName || user.email?.split("@")[0] || "Teacher";
            setTeacherName(name);
            setTeacherSapId(teacherData.sapId || "");
            const uniqueSemesters = [...new Set(teacherData?.semesters?.map((sem: any) => sem.semester))].filter(sem => sem);
            setSemesters(uniqueSemesters);
            if (uniqueSemesters.length === 0) {
              setError("No semesters found for this teacher.");
            }
            console.log("Teacher data:", { name, sapId: teacherData.sapId, semesters: uniqueSemesters });
          } else {
            setError("Teacher profile not found.");
            // Fallback to user.displayName or email if Firestore document is not found
            const name = user.displayName || user.email?.split("@")[0] || "Teacher";
            setTeacherName(name);
          }
        } catch (err) {
          setError("Failed to fetch teacher data: " + (err as Error).message);
          // Fallback in case of error
          const name = user.displayName || user.email?.split("@")[0] || "Teacher";
          setTeacherName(name);
        }
      } else {
        setIsAuthenticated(false);
        navigate("/");
      }
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (selectedSemester) {
      const fetchSubjectsAndDivisions = async () => {
        try {
          const teachersRef = collection(db, "teachers");
          const q = query(teachersRef, where("sapId", "==", teacherSapId));
          const querySnapshot = await getDocs(q);

          if (!querySnapshot.empty) {
            const teacherDoc = querySnapshot.docs[0];
            const teacherData = teacherDoc.data();
            const semesterData = teacherData?.semesters?.filter((sem: any) => sem.semester === selectedSemester) || [];
            const uniqueSubjects = [...new Set(semesterData.map((sem: any) => sem.subject))].filter(sub => sub);
            const uniqueDivisions = [...new Set(semesterData.map((sem: any) => sem.division))].filter(div => div);
            setSubjects(uniqueSubjects);
            setDivisions(uniqueDivisions);
            setSelectedSubject("");
            setSelectedDivision("");
            setSelectedPT("PT1");
            if (uniqueSubjects.length === 0) {
              setError("No subjects found for the selected semester.");
            }
            if (uniqueDivisions.length === 0) {
              setError("No divisions found for the selected semester.");
            }
            console.log("Fetched subjects and divisions:", { subjects: uniqueSubjects, divisions: uniqueDivisions });
          } else {
            setError("Teacher profile not found.");
          }
        } catch (err) {
          setError("Failed to fetch subjects and divisions: " + (err as Error).message);
        }
      };
      fetchSubjectsAndDivisions();
    } else {
      setSubjects([]);
      setDivisions([]);
      setSelectedSubject("");
      setSelectedDivision("");
      setSelectedPT("PT1");
      setCoAttempts({});
      setCoMapping({});
    }
  }, [selectedSemester, teacherSapId]);

  useEffect(() => {
    if (selectedSemester && selectedSubject && selectedDivision) {
      const fetchMarksData = async () => {
        const documentId = `${selectedSemester}_${selectedSubject}_${selectedDivision}`;
        if (!documentId) {
          setError("Please select semester, subject, and division.");
          setCoAttempts({});
          setCoMapping({});
          return;
        }

        try {
          const docRef = doc(db, "marks", documentId);
          const docSnap = await getDoc(docRef);
          console.log("Document ID:", documentId);

          if (docSnap.exists()) {
            const data = docSnap.data();
            console.log("Fetched Document Data:", JSON.stringify(data, null, 2));
            const coAttemptsTemp: { [key: string]: number } = {};
            const coMap: { [key: string]: string } = {};

            const studentSapIds = Object.keys(data).filter(key => key !== "subQuestionCOs" && key !== "taMarks" && key !== "termworkMarks" && key !== "thresholds");
            console.log("Student SAP IDs:", studentSapIds);

            if (studentSapIds.length === 0) {
              setError("No student data found in the document.");
              setCoAttempts({});
              setCoMapping({});
              return;
            }

            // Extract CO mapping from subQuestionCOs
            const subQuestionCOs = data.subQuestionCOs || {};
            console.log("subQuestionCOs:", JSON.stringify(subQuestionCOs, null, 2));

            const coData = subQuestionCOs[selectedPT] || {};
            if (typeof coData === "object" && coData !== null) {
              Object.entries(coData).forEach(([questionKey, co]) => {
                coMap[questionKey] = co as string; // e.g., {"q1a": "CO1", "q1b": "CO2", ...}
              });
              console.log("CO Mapping:", coMap);
            } else {
              console.warn(`subQuestionCOs[${selectedPT}] is not an object:`, coData);
              setError(`CO data for ${selectedPT} is not available or incorrectly formatted.`);
              setCoAttempts({});
              setCoMapping({});
              return;
            }

            // Aggregate attempts by CO
            let totalAttempts = 0;
            studentSapIds.forEach((sapId) => {
              const studentData = data[sapId];
              const ptData = studentData?.subQuestionMarks?.[selectedPT];
              console.log(`Student ${sapId} PT Data:`, ptData);
              if (ptData && typeof ptData === "object") {
                Object.entries(ptData).forEach(([questionKey, questionData]) => {
                  const mark = Number(questionData.marks) || 0;
                  if (mark > 0) {
                    const co = coMap[questionKey] || "Unknown CO";
                    coAttemptsTemp[co] = (coAttemptsTemp[co] || 0) + 1;
                    totalAttempts++;
                  }
                });
              } else {
                console.log(`No valid ${selectedPT} data for SAP ID ${sapId}:`, studentData?.subQuestionMarks);
              }
            });

            console.log("Computed CO Attempts:", coAttemptsTemp);
            console.log("Total Attempts:", totalAttempts);
            setCoAttempts(coAttemptsTemp);
            setCoMapping(coMap);
            setError(null);
          } else {
            setError(`No marks document found for ${documentId}.`);
            setCoAttempts({});
            setCoMapping({});
          }
        } catch (err) {
          setError("Failed to fetch marks data: " + (err as Error).message);
          setCoAttempts({});
          setCoMapping({});
        }
      };
      fetchMarksData();
    }
  }, [selectedSemester, selectedSubject, selectedDivision, selectedPT]);

  const COLORS = [
    "#FF6F61",
    "#6B5B95",
    "#88B04B",
    "#F7CAC9",
    "#92A8D1",
    "#FF9F40",
    "#45B7D1",
    "#96CEB4",
  ];

  const chartData = Object.entries(coAttempts).map(([co, value], index) => ({
    name: co,
    value,
    fill: COLORS[index % COLORS.length],
  }));

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#7D5A50] text-[#F5E6DA] p-3 rounded-lg shadow-lg border border-[#F5C2A0]">
          <p>{`${payload[0].name}: ${payload[0].value} attempts`}</p>
        </div>
      );
    }
    return null;
  };

  if (isAuthenticated === null || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F5E6DA]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
          <BarChart2 size={40} className="text-[#7D5A50]" />
        </motion.div>
      </div>
    );
  }

  if (isAuthenticated === false) {
    return null;
  }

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
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
            onClick={() => {
              navigate("/teacher-dashboard");
              setIsSidebarOpen(false);
            }}
          >
            <Users size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Dashboard</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              navigate("/attendance");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Clock size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Attendance</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              navigate("/experiments");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Upload size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Experiments</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              navigate("/marks");
              setIsSidebarOpen(false);
            }}
            className="flex items-center w-full p-3 rounded-lg hover:bg-[#8D7F79] transition-colors"
          >
            <Calculator size={20} className="mr-3 text-[#F5E6DA]" />
            <span>Marks</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center w-full p-3 rounded-lg bg-[#7D5A50] hover:bg-[#8D7F79] transition-colors"
            onClick={() => {
              navigate("/co-analysis");
              setIsSidebarOpen(false);
            }}
          >
            <BarChart2 size={20} className="mr-3 text-[#F5E6DA]" />
            <span>CO Analysis</span>
          </motion.button>
        </nav>
      </aside>

      <motion.div
        key="co-analysis"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="flex-1 lg:ml-64"
      >
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <button className="lg:hidden" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} className="text-[#7D5A50]" />
          </button>
          <h3 className="text-2xl font-bold text-[#7D5A50]">CO Analysis</h3>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate("/account-settings")}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
              aria-label={`Account settings for ${teacherName}`}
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
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <h3 className="text-xl font-semibold text-[#7D5A50] mb-4">Question Attempt Analysis</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-[#F5C2A0]/20 rounded-lg">
                <div>
                  <p className="font-medium text-[#7D5A50]">Select Semester</p>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="mt-2 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79]"
                  >
                    <option value="">Choose a semester</option>
                    {semesters.map((semester) => (
                      <option key={semester} value={semester}>
                        {semester}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="font-medium text-[#7D5A50]">Select Subject</p>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="mt-2 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79]"
                    disabled={!selectedSemester}
                  >
                    <option value="">Choose a subject</option>
                    {subjects.map((subject) => (
                      <option key={subject} value={subject}>
                        {subject}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="font-medium text-[#7D5A50]">Select Division</p>
                  <select
                    value={selectedDivision}
                    onChange={(e) => setSelectedDivision(e.target.value)}
                    className="mt-2 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79]"
                    disabled={!selectedSubject}
                  >
                    <option value="">Choose a division</option>
                    {divisions.map((division) => (
                      <option key={division} value={division}>
                        {division}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="font-medium text-[#7D5A50]">Select PT</p>
                  <select
                    value={selectedPT}
                    onChange={(e) => setSelectedPT(e.target.value)}
                    className="mt-2 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D7F79]"
                    disabled={!selectedDivision}
                  >
                    <option value="PT1">PT1</option>
                    <option value="PT2">PT2</option>
                  </select>
                </div>
              </div>
              <div className="p-4 bg-[#F5C2A0]/20 rounded-lg">
                <p className="text-[#7D5A50] mb-4">Analysis Results</p>
                {Object.keys(coAttempts).length > 0 ? (
                  <>
                    <div style={{ height: "400px", width: "100%", maxWidth: "500px", margin: "0 auto" }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={chartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={120}
                            paddingAngle={3}
                            animationDuration={800}
                            animationBegin={200}
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} stroke="#FFFFFF" strokeWidth={2} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                          <Legend
                            layout="horizontal"
                            align="center"
                            verticalAlign="top"
                            wrapperStyle={{
                              paddingBottom: "10px",
                              fontFamily: "'Helvetica Neue', sans-serif",
                              fontSize: "14px",
                              fontWeight: "bold",
                              color: "#7D5A50",
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 space-y-2">
                      {Object.entries(coAttempts).map(([co, count]) => (
                        <p key={co} className="text-sm text-gray-700">
                          {co}: Attempted {count} times
                        </p>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-700">No data available to display chart.</p>
                )}
              </div>
            </div>
          </div>
        </main>
      </motion.div>
    </div>
  );
}