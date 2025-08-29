import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface LoginFormProps {
  userType: 'teacher' | 'admin';
  onSubmit: (credentials: { email: string; password: string }) => Promise<void>;
}

const LoginForm: React.FC<LoginFormProps> = ({ userType, onSubmit }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    
    try {
      await onSubmit({ email, password });
    } catch (error) {
      setError('Invalid email or password');
      console.error('Login failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-100 relative overflow-hidden flex items-center justify-center px-4">
      {/* Animated Blobs (matching LandingPage style) */}
      <motion.div
        animate={{
          x: [0, 10, -15, 5, 0],
          y: [0, -10, 15, -5, 0],
          scale: [1, 1.05, 0.95, 1.02, 1],
        }}
        transition={{
          x: { repeat: Infinity, duration: 12 },
          y: { repeat: Infinity, duration: 10 },
          scale: { repeat: Infinity, duration: 6 },
        }}
        className="absolute -top-[150px] -left-[200px] w-[400px] h-[400px] bg-[#8D7F79]/80"
        style={{ borderRadius: '50%' }}
      />

      <motion.div
        animate={{
          x: [0, -12, 18, -7, 0],
          y: [0, 14, -12, 8, 0],
          scale: [1, 0.98, 1.05, 0.97, 1],
        }}
        transition={{
          x: { repeat: Infinity, duration: 11 },
          y: { repeat: Infinity, duration: 9 },
          scale: { repeat: Infinity, duration: 7 },
        }}
        className="absolute -bottom-[150px] -right-[200px] w-[400px] h-[400px] bg-[#F5C2A0]/80"
        style={{ borderRadius: '50%' }}
      />

      {/* Form Container */}
      <div className="relative z-10 container mx-auto px-6 py-8">
        <div className="max-w-md mx-auto">
          <div className="flex items-center mb-6">
            <button
              onClick={() => navigate('/')}
              className="flex items-center text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back
            </button>
            <h1 className="text-xl font-medium text-gray-900 ml-4">
              {userType === 'teacher' ? 'Teacher Login' : 'Admin Login'}
            </h1>
          </div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8 }}
          >
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome Back</h2>
            <p className="text-gray-600 mb-8">Sign in to your account</p>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 rounded-md p-3 mb-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-full border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter your email"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-full border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 transform -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5 text-gray-500" />
                    ) : (
                      <Eye className="w-5 h-5 text-gray-500" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-blue-600 text-white py-3 rounded-full hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  'Login'
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
