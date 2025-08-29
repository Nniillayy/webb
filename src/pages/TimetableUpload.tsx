import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { useNavigate } from "react-router-dom";
import { db, auth } from "../lib/firebase";
import { doc, setDoc, onSnapshot } from "firebase/firestore";
import {
  BookOpen,
  UploadCloud,
  Bell,
  PlusCircle,
  UserPlus,
  BookPlus,
  FileCheck2,
  Menu,
  X,
  Settings,
  Download,
} from "lucide-react";
import { motion } from "framer-motion";

const parseLectureDetails = (value: string) => {
  if (!value || value.toLowerCase().includes("recess") || value.toLowerCase().includes("library")) {
    return {
      Subject: value || "Unknown",
      Type: "",
      Batch: "",
      Teacher: "",
      Classroom: "",
    };
  }
  const parts = value.split(",").map(p => p.trim());
  return {
    Subject: parts[0] || "Unknown",
    Type: parts[1] === "TH" ? "Theory" : parts[1] === "PR" ? "Practical" : "",
    Batch: parts.length === 5 ? (parts[2] || "") : "",
    Teacher: parts.length === 5 ? (parts[3] || "") : (parts[2] || ""),
    Classroom: parts.length === 5 ? (parts[4] || "") : (parts[3] || ""),
  };
};

const TimeTableUpload: React.FC = () => {
  const navigate = useNavigate();
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [adminData, setAdminData] = useState<{ name?: string } | null>(null);
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [division, setDivision] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (auth.currentUser) {
      const adminRef = doc(db, "users", auth.currentUser.uid);
      return onSnapshot(adminRef, (snap) => {
        if (snap.exists()) setAdminData(snap.data());
      });
    }
  }, []);

  useEffect(() => {
    if (errorMsg) {
      const timer = setTimeout(() => setErrorMsg(null), 5000);
      return () => clearTimeout(timer);
    }
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMsg, successMsg]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "", blankrows: false }) as string[][];

      const headers = jsonData[0];
      setDays(headers.slice(1));

      const rows = jsonData.slice(1);
      const timetableMap: { [day: string]: { time: string; lectures: any[] }[] } = {};
      let currentTime = "";

      for (const row of rows) {
        const timeSlot = row[0] || currentTime;
        currentTime = timeSlot;

        headers.slice(1).forEach((day, idx) => {
          const cell = row[idx + 1];
          const lecture = cell ? parseLectureDetails(cell) : null;

          if (!timetableMap[day]) timetableMap[day] = [];

          if (lecture) {
            const existingSlot = timetableMap[day].find(slot => slot.time === timeSlot);
            if (existingSlot) {
              existingSlot.lectures.push(lecture);
            } else {
              timetableMap[day].push({
                time: timeSlot,
                lectures: [lecture],
              });
            }
          }
        });
      }

      setParsedData(timetableMap);
    } catch (err) {
      console.error("Error parsing file:", err);
      setErrorMsg("Failed to parse the Excel file. Please check its format.");
    }
  };

  const uploadToFirestore = async () => {
    if (!department || !semester || !division) {
      setErrorMsg("Please select department, semester, and division before uploading.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsUploading(true);

    const docId = `${semester}_${department}_${division}`;

    try {
      await setDoc(doc(db, "timetable", docId), parsedData);
      setSuccessMsg("Timetable uploaded successfully!");
    } catch (err) {
      console.error("Upload error:", err);
      setErrorMsg("Failed to upload timetable.");
    } finally {
      setIsUploading(false);
    }
  };

  const downloadSampleExcel = () => {
    // Sample data based on provided tt1.xlsx
    const sampleData = [
      ["Time", "Monday", "Tuesday", "Wednesday", "Thursday"],
      ["8:00 - 9:00", "MLT,PR,SE-1,NM,Lab 4\nCBS,PR,SE-2,PN,Lab 5", "ANA,PR,CS-1,AKG,Lab 3\nESS,PR,CS-2,PSA,Lab DE 2", "MLT,PR,SE-1,NM,Lab 4\nCBS,PR,SE-2,PN,Lab 5", "ANA,PR,CS-1,AKG,Lab 3\nESS,PR,CS-2,PSA,Lab DE 2"],
      ["9:00 - 10:00", "MLT,PR,SE-1,NM,Lab 4\nCBS,PR,SE-2,PN,Lab 5", "ANA,PR,CS-1,AKG,Lab 3\nESS,PR,CS-2,PSA,Lab DE 2", "MLT,PR,SE-1,NM,Lab 4\nCBS,PR,SE-2,PN,Lab 5", "ANA,PR,CS-1,AKG,Lab 3\nESS,PR,CS-2,PSA,Lab DE 2"],
      ["10:00 - 11:00", "Library\nLibrary", "MLT,TH,NM,CR 105\nCBS,TH,PN,CR 106", "Library\nLibrary", "MLT,TH,NM,CR 105\nCBS,TH,PN,CR 106"],
      ["11:00 - 12:00", "Recess\nRecess", "MLT,TH,NM,CR 105\nCBS,TH,PN,CR 106", "Recess\nRecess", "MLT,TH,NM,CR 105\nCBS,TH,PN,CR 106"],
      ["12:00 - 1:00", "Pro,GS,Lab 4\nPro,RVP,Lab 5", "ESS,TH,SM,CR 105\nESS,TH,SM,CR 105", "Pro,GS,Lab 4\nPro,RVP,Lab 5", "ESS,TH,SM,CR 105\nESS,TH,SM,CR 105"],
      ["1:00 - 2:00", "Pro,GS,Lab 4\nPro,RVP,Lab 5", "Recess\nRecess", "Pro,GS,Lab 4\nPro,RVP,Lab 5", "Recess\nRecess"],
      ["2:00 - 3:00", "ESS,TH,SM,CR 105\nESS,TH,SM,CR 105", "MLT,PR,SE-2,NM,Lab 4\nCBS,PR,SE-1,PN,Lab 5", "ESS,TH,SM,CR 105\nESS,TH,SM,CR 105", "MLT,PR,SE-2,NM,Lab 4\nCBS,PR,SE-1,PN,Lab 5"],
      ["3:00 - 4:00", "-\n-", "MLT,PR,SE-2,NM,Lab 4\nCBS,PR,SE-1,PN,Lab 5", "-\n-", "MLT,PR,SE-2,NM,Lab 4\nCBS,PR,SE-1,PN,Lab 5"],
    ];

    // Create a new workbook and worksheet
    const ws = XLSX.utils.aoa_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Timetable");

    // Generate Excel file and trigger download
    XLSX.write(wb, "Sample_Timetable.xlsx");
  };

  const getInitials = (name: string): string => {
    if (!name || name.trim() === "") return "?";
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0][0]?.toUpperCase() || "?";
    return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase() || "?";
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
            { label: "Overview", tab: "overview", route: "/admin/dashboard", icon: BookOpen },
            { label: "Add Teacher", tab: "add-teacher", route: "/admin/add-teacher", icon: UserPlus },
            { label: "Add Student", tab: "add-student", route: "/admin/add-student", icon: UserPlus },
            { label: "Create Class", tab: "create-class", route: "/admin/create-class", icon: PlusCircle },
            { label: "Assign Subject", tab: "assign-subject", route: "/admin/assign-subject", icon: BookPlus },
            { label: "Upload Timetable", tab: "uploadtt", route: "/admin/uploadtt", icon: BookPlus },
            { label: "Final Submissions", tab: "final-submissions", route: "/admin/final-submissions", icon: FileCheck2 },
          ].map(({ label, tab, route, icon: Icon }) => {
            const isActive = tab === "uploadtt";
            return (
              <motion.button
                key={label}
                onClick={() => {
                  navigate(route);
                  setIsSidebarOpen(false);
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`flex items-center w-full p-3 rounded-lg transition-colors ${
                  isActive ? "bg-[#7D5A50] text-[#F5E6DA]" : "hover:bg-[#8D7F79] text-[#F5E6DA]"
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
          <h2 className="text-2xl font-bold text-[#7D5A50]">Upload Timetable</h2>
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
        <main className="p-6">
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            <div className="flex items-center space-x-3 mb-6">
              <BookOpen size={28} className="text-[#7D5A50]" />
              <h2 className="text-2xl font-bold text-[#7D5A50]">Upload Timetable</h2>
            </div>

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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Department</label>
                <select
                  value={department}
                  onChange={e => setDepartment(e.target.value)}
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                >
                  <option value="">Select</option>
                  {["CSE", "IT", "EXTC", "ME", "PE", "CE", "EE"].map(dep => (
                    <option key={dep} value={dep}>{dep}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Semester</label>
                <select
                  value={semester}
                  onChange={e => setSemester(e.target.value)}
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                >
                  <option value="">Select</option>
                  {[1, 2, 3, 4, 5, 6].map(sem => (
                    <option key={sem} value={sem}>{sem}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#7D5A50] mb-2">Division</label>
                <select
                  value={division}
                  onChange={e => setDivision(e.target.value)}
                  className="block w-full border rounded-lg py-2 px-3 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79] text-gray-700"
                >
                  <option value="">Select</option>
                  {["A", "B"].map(div => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-[#7D5A50] mb-2">Select Excel File</label>
              <div className="flex space-x-4">
                <div className="relative">
                  <input
                    type="file"
                    id="excel-file-input"
                    accept=".xlsx, .xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <label
                    htmlFor="excel-file-input"
                    className="flex items-center justify-center px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg cursor-pointer hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                  >
                    Choose File
                  </label>
                </div>
                <motion.button
                  onClick={downloadSampleExcel}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center px-4 py-2 text-[#F5E6DA] bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] rounded-lg hover:from-[#8D7F79] hover:to-[#7D5A50] transition-colors"
                >
                  <Download className="mr-2" size={18} />
                  Download Sample Excel
                </motion.button>
              </div>
            </div>

            {Object.keys(parsedData).length > 0 && (
              <>
                <h3 className="text-lg font-semibold mb-2 text-[#7D5A50]">Preview Parsed Data</h3>
                <div className="mt-4 border p-4 rounded-md bg-white/50 backdrop-blur-lg max-h-64 overflow-auto">
                  <table className="w-full table-auto border-collapse text-sm text-[#7D5A50]">
                    <thead className="bg-[#F5E6DA] text-[#7D5A50]">
                      <tr>
                        <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Day</th>
                        <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Time Slot</th>
                        <th className="py-3 px-6 font-semibold text-left border-b border-[#F5C2A0]/50">Lectures</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(parsedData).map(([day, timeBlocks]: any) =>
                        timeBlocks.map((block: any, idx: number) => (
                          <tr key={`${day}-${idx}`} className="border-b border-[#F5C2A0]/50 hover:bg-[#F5C2A0]/10">
                            <td className="py-3 px-6">{day}</td>
                            <td className="py-3 px-6">{block.time}</td>
                            <td className="py-3 px-6 whitespace-pre-wrap align-top">
                              {block.lectures.map((lec: any, i: number) => (
                                <div key={i} className="mb-2">
                                  <span className="font-medium">{lec.Subject}</span> ({lec.Type})<br />
                                  {lec.Batch && <span>Batch: {lec.Batch}<br /></span>}
                                  {lec.Teacher}, {lec.Classroom}
                                  <hr className="my-1 border-[#F5C2A0]" />
                                </div>
                              ))}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end mt-4">
                  <motion.button
                    onClick={uploadToFirestore}
                    disabled={isUploading}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`flex items-center px-4 py-2 text-[#F5E6DA] rounded-lg transition-all bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] hover:from-[#8D7F79] hover:to-[#7D5A50] ${
                      isUploading ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                  >
                    <UploadCloud className="mr-2" size={18} />
                    {isUploading ? "Uploading..." : "Upload to Firestore"}
                  </motion.button>
                </div>
              </>
            )}
          </div>
        </main>
      </motion.div>
    </div>
  );
};

export default TimeTableUpload;