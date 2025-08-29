import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { motion } from 'framer-motion';

const floatTransition = {
  repeat: Infinity,
  repeatType: 'loop',
  ease: 'easeInOut',
};

const PasswordReset = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess('Password reset email sent. Please check your inbox.');
      setEmail('');
    } catch (error) {
      setError('Failed to send reset email. Please check the email address.');
      console.error('Password reset error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-100 relative overflow-hidden flex items-center justify-center">
      {/* Blobs */}
      <motion.div
        animate={{ x: [0, 10, -15, 5, 0], y: [0, -10, 15, -5, 0], scale: [1, 1.05, 0.95, 1.02, 1] }}
        transition={{ x: { ...floatTransition, duration: 12 }, y: { ...floatTransition, duration: 10 }, scale: { ...floatTransition, duration: 6 } }}
        className="absolute -top-[150px] -left-[200px] w-[400px] h-[400px] bg-[#8D7F79]/80"
        style={{ borderRadius: '50%' }}
      />
      <motion.div
        animate={{ x: [0, -12, 18, -7, 0], y: [0, 14, -12, 8, 0], scale: [1, 0.98, 1.05, 0.97, 1] }}
        transition={{ x: { ...floatTransition, duration: 11 }, y: { ...floatTransition, duration: 9 }, scale: { ...floatTransition, duration: 7 } }}
        className="absolute -bottom-[150px] -right-[200px] w-[400px] h-[400px] bg-[#F5C2A0]/80"
        style={{ borderRadius: '50%' }}
      />
      <motion.div
        animate={{ x: [0, 8, -10, 6, 0], y: [0, -6, 12, -4, 0], scale: [1, 1.03, 0.97, 1.01, 1] }}
        transition={{ x: { ...floatTransition, duration: 13 }, y: { ...floatTransition, duration: 11 }, scale: { ...floatTransition, duration: 8 } }}
        className="absolute -top-[100px] left-1/2 -translate-x-1/2 w-[200px] h-[200px] bg-[#F5C2A0]/50"
        style={{ borderRadius: '50%' }}
      />
      <motion.div
        animate={{ x: [0, -10, 6, -3, 0], y: [0, 8, -12, 5, 0], scale: [1, 1.04, 0.96, 1.01, 1] }}
        transition={{ x: { ...floatTransition, duration: 10 }, y: { ...floatTransition, duration: 12 }, scale: { ...floatTransition, duration: 9 } }}
        className="absolute bottom-10 left-10 w-[150px] h-[150px] bg-[#8D7F79]/40"
        style={{ borderRadius: '50%' }}
      />
      <motion.div
        animate={{ x: [0, 6, -8, 4, 0], y: [0, -7, 10, -5, 0], scale: [1, 1.02, 0.98, 1.01, 1] }}
        transition={{ x: { ...floatTransition, duration: 9 }, y: { ...floatTransition, duration: 10 }, scale: { ...floatTransition, duration: 7 } }}
        className="absolute top-1/3 right-5 w-[120px] h-[120px] bg-[#F5C2A0]/40"
        style={{ borderRadius: '50%' }}
      />

      {/* Password Reset Form */}
      <div className="relative z-10 container mx-auto px-6 py-8 bg-white rounded-xl shadow-lg max-w-md">
        <div className="flex items-center mb-6">
          <button onClick={() => navigate('/teacher-login')} className="flex items-center text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5 mr-2" />
          </button>
          <h1 className="text-2xl font-semibold text-gray-900 ml-4">Reset Password</h1>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Reset Your Password</h2>
          <p className="text-gray-600 mb-8">Enter your email to receive a password reset link</p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 rounded-md p-3 mb-4">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-green-50 border border-green-200 text-green-600 rounded-md p-3 mb-4">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-blue-400"
                placeholder="Enter your email"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              style={{ backgroundColor: '#8D7F79' }}
              className="w-full text-white py-3 rounded-xl shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-300"
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                'Send Reset Link'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PasswordReset;