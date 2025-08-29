import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowLeft, LogOut, User, Mail, Calendar, Phone, Lock } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth, db } from '../lib/firebase';

interface TeacherProfile {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  role: string;
  email: string;
  phoneNumber: string;
  semesters: { semester: string; division: string; subject: string }[];
  avatarUrl?: string;
}

const AccountSettings: React.FC = () => {
  const [profile, setProfile] = useState<TeacherProfile>({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    role: 'Teacher',
    email: '',
    phoneNumber: '',
    semesters: [],
    avatarUrl: '',
  });
  const [editPersonal, setEditPersonal] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean }>({ text: '', isError: false });
  const navigate = useNavigate();

  // Fetch teacher data
  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          setMessage({ text: 'No user is logged in.', isError: true });
          navigate('/teacher-login');
          return;
        }

        const teachersQuery = query(
          collection(db, 'teachers'),
          where('uid', '==', user.uid)
        );
        const teacherSnapshot = await getDocs(teachersQuery);
        if (teacherSnapshot.empty) {
          setMessage({ text: 'No teacher data found for this user.', isError: true });
          return;
        }

        const teacherDoc = teacherSnapshot.docs[0];
        const teacherData = teacherDoc.data();
        console.log('Fetched teacher data:', teacherData); // Debugging: Log fetched data
        const nameParts = teacherData.name?.split(' ') || ['Unknown', ''];
        setProfile({
          firstName: nameParts[0] || '',
          lastName: nameParts[1] || '',
          dateOfBirth: teacherData.dateOfBirth || '',
          role: 'Teacher',
          email: teacherData.email || user.email || '',
          phoneNumber: teacherData.phoneNumber || '',
          semesters: teacherData.semesters || [],
          avatarUrl: teacherData.avatarUrl || '',
        });
      } catch (err) {
        console.error('Error fetching teacher data:', err);
        setMessage({ text: 'Failed to load teacher data.', isError: true });
      }
    };
    fetchTeacherData();
  }, [navigate]);

  // Handle password reset
  const handlePasswordReset = async () => {
    try {
      if (!profile.email) {
        setMessage({ text: 'No email address found for this account.', isError: true });
        return;
      }
      await sendPasswordResetEmail(auth, profile.email);
      setMessage({ text: '✅ Password reset link sent to your email!', isError: false });
    } catch (err: any) {
      console.error('Password reset error:', err);
      setMessage({ text: `Failed to send password reset email: ${err.message}`, isError: true });
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigate('/');
    } catch (err) {
      console.error('Error logging out:', err);
      setMessage({ text: 'Failed to log out.', isError: true });
    }
  };

  // Get initials for avatar
  const getInitials = () => {
    const { firstName, lastName } = profile;
    if (!firstName && !lastName) return '?';
    return `${firstName.charAt(0).toUpperCase()}${lastName.charAt(0).toUpperCase()}`;
  };

  // Toggle edit mode for personal info
  const handleEditPersonal = () => setEditPersonal(!editPersonal);

  // Save handler for personal info
  const handleSavePersonal = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        setMessage({ text: 'No user is logged in.', isError: true });
        return;
      }

      const teachersQuery = query(
        collection(db, 'teachers'),
        where('uid', '==', user.uid)
      );
      const teacherSnapshot = await getDocs(teachersQuery);
      if (teacherSnapshot.empty) {
        setMessage({ text: 'No teacher data found for this user.', isError: true });
        return;
      }

      const teacherDocRef = doc(db, 'teachers', teacherSnapshot.docs[0].id);
      const updatedData = {
        name: `${profile.firstName} ${profile.lastName}`.trim(),
        dateOfBirth: profile.dateOfBirth,
        role: profile.role,
        email: profile.email,
        phoneNumber: profile.phoneNumber,
        semesters: profile.semesters,
        avatarUrl: profile.avatarUrl || '',
      };
      console.log('Updating Firestore with:', updatedData); // Debugging: Log data to be updated
      await updateDoc(teacherDocRef, updatedData);
      console.log('Firestore update successful'); // Debugging: Confirm update

      setEditPersonal(false);
      setMessage({ text: '✅ Personal information updated successfully!', isError: false });
    } catch (err: any) {
      console.error('Error updating teacher data:', err);
      setMessage({ text: `Failed to update personal information: ${err.message}`, isError: true });
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="flex-1"
      >
        {/* Header */}
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <div className="flex items-center space-x-4">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate('/teacher-dashboard')}
              className="p-2 rounded-full hover:bg-[#F5C2A0]/50 transition-colors"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={24} className="text-[#7D5A50]" />
            </motion.button>
            <h2 className="text-2xl font-bold text-[#7D5A50]">Account Settings</h2>
          </div>
          <div className="flex items-center space-x-4">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate('/account-settings')}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
              aria-label={`Account settings for ${profile.firstName} ${profile.lastName}`}
            >
              <span className="font-semibold text-[#7D5A50]">{getInitials()}</span>
            </motion.button>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-6 space-y-8 max-w-4xl mx-auto">
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            {/* Message */}
            {message.text && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`p-4 mb-6 rounded border ${
                  message.isError
                    ? 'text-red-800 bg-red-100 border-red-400'
                    : 'text-green-800 bg-green-100 border-green-400'
                }`}
                role="alert"
              >
                {message.text}
              </motion.div>
            )}

            {/* Loading State */}
            {!profile.firstName && !message.text ? (
              <div className="text-gray-700">Loading profile data...</div>
            ) : (
              <div className="space-y-8">
                {/* My Profile Section */}
                <section>
                  <h3 className="text-xl font-semibold text-[#7D5A50] mb-4">My Profile</h3>
                  <div className="flex items-center space-x-4">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt="Profile"
                        className="w-20 h-20 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-[#F5C2A0] flex items-center justify-center">
                        <span className="text-2xl font-bold text-[#7D5A50]">{getInitials()}</span>
                      </div>
                    )}
                    <div>
                      <h4 className="text-2xl font-bold text-[#7D5A50]">
                        {profile.firstName} {profile.lastName}
                      </h4>
                      <p className="text-gray-700">{profile.role}</p>
                    </div>
                  </div>
                </section>

                {/* Personal Information Section */}
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold text-[#7D5A50]">Personal Information</h3>
                    {!editPersonal && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={handleEditPersonal}
                        className="px-4 py-2 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg shadow-md hover:from-[#8D7F79] hover:to-[#7D5A50] transition-all"
                      >
                        Edit
                      </motion.button>
                    )}
                  </div>
                  {!editPersonal ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex items-center space-x-3">
                        <User size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">First Name</p>
                          <p className="text-[#7D5A50] font-medium">{profile.firstName}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <User size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">Last Name</p>
                          <p className="text-[#7D5A50] font-medium">{profile.lastName}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Calendar size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">Date of Birth</p>
                          <p className="text-[#7D5A50] font-medium">{profile.dateOfBirth}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <User size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">User Role</p>
                          <p className="text-[#7D5A50] font-medium">{profile.role}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Phone size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">Phone Number</p>
                          <p className="text-[#7D5A50] font-medium">{profile.phoneNumber}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Mail size={24} className="text-[#7D5A50]" />
                        <div>
                          <p className="text-sm text-gray-700">Email</p>
                          <p className="text-[#7D5A50] font-medium">{profile.email}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm text-gray-700">First Name</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.firstName}
                          onChange={(e) =>
                            setProfile({ ...profile, firstName: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Last Name</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.lastName}
                          onChange={(e) =>
                            setProfile({ ...profile, lastName: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Date of Birth</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.dateOfBirth}
                          onChange={(e) =>
                            setProfile({ ...profile, dateOfBirth: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">User Role</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.role}
                          readOnly
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Phone Number</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.phoneNumber}
                          onChange={(e) =>
                            setProfile({ ...profile, phoneNumber: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Email</label>
                        <input
                          type="email"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.email}
                          onChange={(e) =>
                            setProfile({ ...profile, email: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Semester</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#F5C2A0] focus:border-transparent"
                          value={profile.semester}
                          onChange={(e) =>
                            setProfile({ ...profile, semester: e.target.value })
                          }
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end mt-4 space-x-4">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleSavePersonal}
                          type="button"
                          className="px-6 py-3 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg shadow-md hover:from-[#8D7F79] hover:to-[#7D5A50] transition-all"
                        >
                          Save
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleEditPersonal}
                          type="button"
                          className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg shadow-md hover:bg-gray-300 transition-all"
                        >
                          Cancel
                        </motion.button>
                      </div>
                    </form>
                  )}
                </section>

                {/* Assigned Semesters Table */}
                <section>
                  <h3 className="text-xl font-semibold text-[#7D5A50] mb-4">Assigned Semesters</h3>
                  {profile.semesters.length > 0 ? (
                    <table className="w-full table-auto">
                      <thead>
                        <tr className="bg-[#F5C2A0]/30">
                          <th className="p-4 text-left text-[#7D5A50]">Semester</th>
                          <th className="p-4 text-left text-[#7D5A50]">Division</th>
                          <th className="p-4 text-left text-[#7D5A50]">Subject</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profile.semesters.map((sem, index) => (
                          <tr
                            key={index}
                            className="border-t hover:bg-[#F5C2A0]/10 transition-colors"
                          >
                            <td className="p-4 text-gray-700">{sem.semester}</td>
                            <td className="p-4 text-gray-700">{sem.division}</td>
                            <td className="p-4 text-gray-700">{sem.subject}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-gray-700">No semesters assigned.</div>
                  )}
                </section>

                {/* Action Buttons */}
                <div className="flex justify-end space-x-4">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handlePasswordReset}
                    className="flex items-center px-6 py-3 bg-gradient-to-r from-[#7D5A50] to-[#8D7F79] text-[#F5E6DA] rounded-lg shadow-md hover:from-[#8D7F79] hover:to-[#7D5A50] transition-all"
                    aria-label="Send password reset email"
                  >
                    <Lock size={18} className="mr-2" />
                    Change Password
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleLogout}
                    className="flex items-center px-6 py-3 bg-gradient-to-r from-[#8D7F79] to-[#7D5A50] text-[#F5E6DA] rounded-lg shadow-md hover:from-[#7D5A50] hover:to-[#8D7F79] transition-all"
                    aria-label="Log out"
                  >
                    <LogOut size={18} className="mr-2" />
                    Logout
                  </motion.button>
                </div>
              </div>
            )}
          </div>
        </main>
      </motion.div>
    </div>
  );
};

export default AccountSettings;