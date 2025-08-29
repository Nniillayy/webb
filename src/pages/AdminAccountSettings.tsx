import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowLeft, LogOut, User, Mail, Phone, Lock } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth, db } from '../lib/firebase';

// --------------------
// TYPES
// --------------------
interface UserProfile {
  firstName?: string;
  lastName?: string;
  role?: string;
  email?: string;
  phoneNumber?: string;
}

// --------------------
// COMPONENTS
// --------------------
const LoadingSpinner = () => (
  <svg
    className="animate-spin h-5 w-5 mr-2 text-[#7D5A50] inline-block"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8v8H4z"
    />
  </svg>
);

// --------------------
// MAIN COMPONENT
// --------------------
const AdminAccountSettings: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>({});
  const [editPersonal, setEditPersonal] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean }>({ text: '', isError: false });
  const navigate = useNavigate();
  const userDocId = 'Nilay Dodia'; // Matches the document ID from the screenshot
  const [isLoading, setIsLoading] = useState(true);
  const [documentExists, setDocumentExists] = useState<boolean | null>(null);

  // Fetch user profile data from Firestore
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const docRef = doc(db, 'users', userDocId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const userData = docSnap.data();
          console.log('Fetched Firestore data:', userData); // Debug log

          // Set only the fields present in the screenshot
          const fetchedProfile: UserProfile = {};
          if (userData.name) {
            const [firstName, ...lastNameParts] = userData.name.split(' ');
            fetchedProfile.firstName = firstName || '';
            fetchedProfile.lastName = lastNameParts.join(' ') || '';
          }
          if (userData.role) fetchedProfile.role = userData.role;
          if (userData.email) fetchedProfile.email = userData.email;
          if (userData.phoneNumber) fetchedProfile.phoneNumber = userData.phoneNumber;

          setProfile(fetchedProfile);
          setDocumentExists(true);
        } else {
          setMessage({ text: 'No profile data found for this user.', isError: true });
          setDocumentExists(false);
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
        setMessage({ text: 'Error fetching profile data.', isError: true });
        setDocumentExists(false);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  // Handle password reset
  const handlePasswordReset = async () => {
    try {
      if (!profile.email) {
        setMessage({ text: 'No email address found for this account.', isError: true });
        return;
      }
      await sendPasswordResetEmail(auth, profile.email);
      setMessage({ text: 'Password reset link sent to your email!', isError: false });
    } catch (err: any) {
      console.error('Password reset error:', err);
      setMessage({ text: `Failed to send password reset email: ${err.message}`, isError: true });
    }
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigate('/');
    } catch (error) {
      console.error('Logout failed:', error);
      setMessage({ text: 'Failed to log out.', isError: true });
    }
  };

  // Get initials for avatar
  const getInitials = () => {
    const { firstName, lastName } = profile;
    if (!firstName && !lastName) return '?';
    const firstInitial = firstName?.charAt(0)?.toUpperCase() || '';
    const lastInitial = lastName?.charAt(0)?.toUpperCase() || '';
    return `${firstInitial}${lastInitial}`;
  };

  // Toggle edit mode for personal info
  const handleEditPersonal = () => setEditPersonal(!editPersonal);

  // Save handler for personal info
  const handleSavePersonal = async () => {
    try {
      const userDocRef = doc(db, 'users', userDocId);
      // Only update fields that are provided
      const updateData: any = {};
      if (profile.firstName || profile.lastName) {
        updateData.name = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
      }
      if (profile.role) updateData.role = profile.role;
      if (profile.email) updateData.email = profile.email;
      if (profile.phoneNumber) updateData.phoneNumber = profile.phoneNumber;

      await updateDoc(userDocRef, updateData);

      setEditPersonal(false);
      setMessage({ text: 'Personal information updated successfully!', isError: false });
    } catch (err) {
      console.error('Error updating profile data:', err);
      setMessage({ text: 'Failed to update personal information.', isError: true });
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5E6DA]">
      <div className="flex-1">
        {/* Header */}
        <header className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-md shadow">
          <div className="flex items-center space-x-4">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate('/admin/dashboard')}
              className="p-2 rounded-full hover:bg-[#F5C2A0]/50 transition-colors"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={24} className="text-[#7D5A50]" />
            </motion.button>
            <h2 className="text-2xl font-bold text-[#7D5A50]">Account Settings</h2>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/admin/account-settings')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/admin/account-settings')}
              tabIndex={0}
              aria-label={`Account settings for ${profile.firstName || ''} ${profile.lastName || ''}`}
              className="w-10 h-10 bg-[#F5C2A0] rounded-full flex items-center justify-center hover:bg-[#F5C2A0]/80 transition-colors"
            >
              <span className="font-semibold text-[#7D5A50]">{getInitials()}</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-6 space-y-8 max-w-4xl mx-auto">
          <div className="bg-white/50 backdrop-blur-lg rounded-xl p-6 shadow">
            {/* Message */}
            {message.text && (
              <div
                className={`p-4 mb-6 rounded border ${
                  message.isError
                    ? 'text-red-700 bg-red-100 border-l-4 border-red-500'
                    : 'text-green-700 bg-green-100 border-l-4 border-green-500'
                }`}
                role="alert"
              >
                {message.text}
              </div>
            )}

            {/* Loading State */}
            {isLoading ? (
              <div className="flex items-center justify-center">
                <LoadingSpinner />
                <span className="text-[#7D5A50]">Loading profile data...</span>
              </div>
            ) : documentExists === false ? (
              <div className="text-[#7D5A50]">Profile data not found.</div>
            ) : (
              <div className="space-y-8">
                {/* My Profile Section */}
                <section>
                  <h3 className="text-xl font-semibold text-[#7D5A50] mb-4">My Profile</h3>
                  <div className="flex items-center space-x-4">
                    <div className="w-20 h-20 rounded-full bg-[#F5C2A0] flex items-center justify-center">
                      <span className="text-2xl font-bold text-[#7D5A50]">{getInitials()}</span>
                    </div>
                    <div>
                      {(profile.firstName || profile.lastName) && (
                        <h4 className="text-2xl font-bold text-[#7D5A50]">
                          {profile.firstName} {profile.lastName}
                        </h4>
                      )}
                      {profile.role && <p className="text-gray-700">{profile.role}</p>}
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
                      {profile.firstName && (
                        <div className="flex items-center space-x-3">
                          <User size={24} className="text-[#7D5A50]" />
                          <div>
                            <p className="text-sm text-gray-700">First Name</p>
                            <p className="text-[#7D5A50] font-medium">{profile.firstName}</p>
                          </div>
                        </div>
                      )}
                      {profile.lastName && (
                        <div className="flex items-center space-x-3">
                          <User size={24} className="text-[#7D5A50]" />
                          <div>
                            <p className="text-sm text-gray-700">Last Name</p>
                            <p className="text-[#7D5A50] font-medium">{profile.lastName}</p>
                          </div>
                        </div>
                      )}
                      {profile.role && (
                        <div className="flex items-center space-x-3">
                          <User size={24} className="text-[#7D5A50]" />
                          <div>
                            <p className="text-sm text-gray-700">User Role</p>
                            <p className="text-[#7D5A50] font-medium">{profile.role}</p>
                          </div>
                        </div>
                      )}
                      {profile.phoneNumber && (
                        <div className="flex items-center space-x-3">
                          <Phone size={24} className="text-[#7D5A50]" />
                          <div>
                            <p className="text-sm text-gray-700">Phone Number</p>
                            <p className="text-[#7D5A50] font-medium">{profile.phoneNumber}</p>
                          </div>
                        </div>
                      )}
                      {profile.email && (
                        <div className="flex items-center space-x-3">
                          <Mail size={24} className="text-[#7D5A50]" />
                          <div>
                            <p className="text-sm text-gray-700">Email</p>
                            <p className="text-[#7D5A50] font-medium">{profile.email}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <form className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm text-gray-700">First Name</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                          value={profile.firstName || ''}
                          onChange={(e) =>
                            setProfile({ ...profile, firstName: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Last Name</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                          value={profile.lastName || ''}
                          onChange={(e) =>
                            setProfile({ ...profile, lastName: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">User Role</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                          value={profile.role || ''}
                          onChange={(e) =>
                            setProfile({ ...profile, role: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Phone Number</label>
                        <input
                          type="text"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                          value={profile.phoneNumber || ''}
                          onChange={(e) =>
                            setProfile({ ...profile, phoneNumber: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-700">Email</label>
                        <input
                          type="email"
                          className="w-full mt-1 p-2 border border-gray-300 rounded-lg text-gray-700 focus:ring focus:ring-[#8D7F79] focus:ring-opacity-50 focus:border-[#8D7F79]"
                          value={profile.email || ''}
                          onChange={(e) =>
                            setProfile({ ...profile, email: e.target.value })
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
      </div>
    </div>
  );
};

export default AdminAccountSettings;