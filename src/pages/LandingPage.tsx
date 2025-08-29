import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, ShieldCheck } from 'lucide-react';

const floatTransition = {
  repeat: Infinity,
  repeatType: 'mirror',
  ease: 'easeInOut',
};

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-100 relative overflow-hidden flex items-center justify-center">
      {/* Original Top‑left blob */}
      <motion.div
        animate={{
          x: [0, 10, -15, 5, 0],
          y: [0, -10, 15, -5, 0],
          scale: [1, 1.05, 0.95, 1.02, 1],
        }}
        transition={{
          x: { ...floatTransition, duration: 12 },
          y: { ...floatTransition, duration: 10 },
          scale: { ...floatTransition, duration: 6 },
        }}
        className="absolute -top-[150px] -left-[200px] w-[400px] h-[400px] bg-[#8D7F79]/80"
        style={{ borderRadius: '50%' }}
      />

      {/* Original Bottom‑right blob */}
      <motion.div
        animate={{
          x: [0, -12, 18, -7, 0],
          y: [0, 14, -12, 8, 0],
          scale: [1, 0.98, 1.05, 0.97, 1],
        }}
        transition={{
          x: { ...floatTransition, duration: 11 },
          y: { ...floatTransition, duration: 9 },
          scale: { ...floatTransition, duration: 7 },
        }}
        className="absolute -bottom-[150px] -right-[200px] w-[400px] h-[400px] bg-[#F5C2A0]/80"
        style={{ borderRadius: '50%' }}
      />

      {/* Extra blob 1 - Top center (Peach) */}
      <motion.div
        animate={{
          x: [0, 8, -10, 6, 0],
          y: [0, -6, 12, -4, 0],
          scale: [1, 1.03, 0.97, 1.01, 1],
        }}
        transition={{
          x: { ...floatTransition, duration: 13 },
          y: { ...floatTransition, duration: 11 },
          scale: { ...floatTransition, duration: 8 },
        }}
        className="absolute -top-[100px] left-1/2 -translate-x-1/2 w-[200px] h-[200px] bg-[#F5C2A0]/50"
        style={{ borderRadius: '50%' }}
      />

      {/* Extra blob 2 - Left bottom (Brown-gray) */}
      <motion.div
        animate={{
          x: [0, -10, 6, -3, 0],
          y: [0, 8, -12, 5, 0],
          scale: [1, 1.04, 0.96, 1.01, 1],
        }}
        transition={{
          x: { ...floatTransition, duration: 10 },
          y: { ...floatTransition, duration: 12 },
          scale: { ...floatTransition, duration: 9 },
        }}
        className="absolute bottom-10 left-10 w-[150px] h-[150px] bg-[#8D7F79]/40"
        style={{ borderRadius: '50%' }}
      />

      {/* Extra blob 3 - Mid-right (Peach) */}
      <motion.div
        animate={{
          x: [0, 6, -8, 4, 0],
          y: [0, -7, 10, -5, 0],
          scale: [1, 1.02, 0.98, 1.01, 1],
        }}
        transition={{
          x: { ...floatTransition, duration: 9 },
          y: { ...floatTransition, duration: 10 },
          scale: { ...floatTransition, duration: 7 },
        }}
        className="absolute top-1/3 right-5 w-[120px] h-[120px] bg-[#F5C2A0]/40"
        style={{ borderRadius: '50%' }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-5xl px-6 w-full pt-6">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-8 -mt-10"
        >
          <h1 className="text-5xl font-bold text-gray-800 mb-3">
            Welcome to PATH
          </h1>
          <p className="text-lg text-gray-600">Choose your login type to continue</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-10">
          {/* Teacher Login */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.97 }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            onClick={() => navigate('/teacher-login')}
            className="backdrop-blur-lg bg-white/30 border border-white/20 rounded-3xl p-8 shadow-md cursor-pointer transition-all hover:shadow-xl"
          >
            <div className="flex flex-col items-center">
              <div className="bg-[#F5C2A0] p-4 rounded-full mb-4 shadow-inner">
                <GraduationCap className="w-8 h-8 text-[#7D5A50]" />
              </div>
              <h2 className="text-2xl font-semibold text-gray-800 mb-2">Teacher Login</h2>
              <p className="text-gray-700 text-center">
                Access your dashboard, manage classes, and monitor progress
              </p>
            </div>
          </motion.div>

          {/* Admin Login */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.97 }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            onClick={() => navigate('/admin-login')}
            className="backdrop-blur-lg bg-white/30 border border-white/20 rounded-3xl p-8 shadow-md cursor-pointer transition-all hover:shadow-xl"
          >
            <div className="flex flex-col items-center">
              <div className="bg-[#8D7F79] p-4 rounded-full mb-4 shadow-inner">
                <ShieldCheck className="w-8 h-8 text-[#F5E6DA]" />
              </div>
              <h2 className="text-2xl font-semibold text-gray-800 mb-2">Admin Login</h2>
              <p className="text-gray-700 text-center">
                Manage school operations, staff, and academic structure
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
