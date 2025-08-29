import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import TeacherLogin from './pages/TeacherLogin';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import AttendancePage from './pages/AttendancePage';
import MarksPage from './pages/MarksPage';
import AddTeacherPage from './pages/AddTeacherPage';
import AddStudentPage from './pages/AddStudentPage';
import CreateClassPage from './pages/CreateClassPage';
import AssignSubjectPage from './pages/AssignSubjectPage';
import AccountSettings from './pages/AccountSettings';
import TimetableUpload from './pages/TimetableUpload';
import { auth } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import PrivateRoute from './pages/PrivateRoute';
import MarkAssignment from './pages/MarkAssignment';
import AdminAccountSettings from './pages/AdminAccountSettings';
import ExperimentsPage from './pages/ExprimentsPage';
import COAnalysis from './pages/COAnalysis';
import FinalSign from './pages/FinalVerification';
import PasswordReset from './pages/PasswordReset';
import FinalVerification from './pages/FinalVerification';

function App() {
  const [globalLoading, setGlobalLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      setGlobalLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <BrowserRouter>
      {globalLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none bg-transparent">
          <div className="w-16 h-16 border-t-4 border-b-4 border-blue-500 rounded-full animate-spin"></div>
        </div>
      )}

      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/teacher-login" element={<TeacherLogin />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route
          path="/admin/dashboard"
          element={
            <PrivateRoute>
              <AdminDashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/teacher-dashboard"
          element={
            <PrivateRoute>
              <TeacherDashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/attendance"
          element={
            <PrivateRoute>
              <AttendancePage />
            </PrivateRoute>
          }
        />
        <Route
          path="/marks"
          element={
            <PrivateRoute>
              <MarksPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/add-teacher"
          element={
            <PrivateRoute>
              <AddTeacherPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/add-student"
          element={
            <PrivateRoute>
              <AddStudentPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/create-class"
          element={
            <PrivateRoute>
              <CreateClassPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/assign-subject"
          element={
            <PrivateRoute>
              <AssignSubjectPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/add-student/Logout"
          element={
            <PrivateRoute>
              <LandingPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/account-settings"
          element={
            <PrivateRoute>
              <AccountSettings />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/uploadtt"
          element={
            <PrivateRoute>
              <TimetableUpload />
            </PrivateRoute>
          }
        />
      </Routes>
      <Routes>
  <Route path="/account-settings" element={<AccountSettings />} />
  <Route path="/mark-assignments" element={<MarkAssignment />} />
  <Route path="/admin-account-settings" element={<AdminAccountSettings />} />
  <Route path= "/experiments" element= {<ExperimentsPage />}/>
  <Route path="/co-analysis" element={<COAnalysis />} />
  <Route path="/admin/final-submissions" element={<FinalVerification />} />
  <Route path="/password-reset" element={<PasswordReset />} />
  {/* Other routes */}

</Routes>
    </BrowserRouter>
  );
}

export default App;
