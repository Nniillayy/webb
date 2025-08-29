import React, { useState } from "react";
import { Menu, X, Users, Clock, Upload, Calculator, ChevronRight, BookOpen } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { auth } from "../lib/firebase";

interface SidebarProps {
  // Additional props can be defined here if needed
}

export default function Sidebar({}: SidebarProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigate('/');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  // Helper function to get button classes based on route match
  const getButtonClasses = (path: string) => {
    return `flex items-center w-full p-3 rounded transition-colors ${
      location.pathname === path ? "bg-purple-700" : "hover:bg-purple-700"
    }`;
  };

  return (
    <>
      {/* Overlay (shows on mobile when sidebar is open) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        ></div>
      )}

      {/* The button to open the sidebar on small screens */}
      <button 
        className="lg:hidden p-2 m-2 text-gray-600" 
        onClick={() => setIsSidebarOpen(true)}
      >
        <Menu size={24} />
      </button>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 bg-gradient-to-b from-gray-900 to-black text-white w-64 p-6 transform transition-transform duration-300 
          ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
          z-50
        `}
      >
        {/* Close button on mobile */}
        <button 
          className="absolute top-4 right-4 lg:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        >
          <X size={24} />
        </button>

        {/* Logo / Title */}
        <div className="flex items-center space-x-3 mb-10">
          <BookOpen size={32} />
          <h2 className="text-2xl font-bold">PATH</h2>
        </div>

        {/* Navigation links */}
        <nav className="space-y-4">
          <button 
            onClick={() => {
              navigate('/teacher-dashboard');
              setIsSidebarOpen(false);
            }}
            className={getButtonClasses('/teacher-dashboard')}
          >
            <Users className="mr-3" size={20} />
            <span>Overview</span>
            <ChevronRight className="ml-auto" size={16} />
          </button>

          <button 
            onClick={() => {
              navigate("/attendance");
              setIsSidebarOpen(false);
            }}
            className={getButtonClasses('/attendance')}
          >
            <Clock className="mr-3" size={20} />
            <span>Attendance</span>
            <ChevronRight className="ml-auto" size={16} />
          </button>

          <button 
            onClick={() => {
              navigate("/assignments");
              setIsSidebarOpen(false);
            }}
            className={getButtonClasses('/assignments')}
          >
            <Upload className="mr-3" size={20} />
            <span>Assignments</span>
            <ChevronRight className="ml-auto" size={16} />
          </button>

          <button 
            onClick={() => {
              navigate("/marks");
              setIsSidebarOpen(false);
            }}
            className={getButtonClasses('/marks')}
          >
            <Calculator className="mr-3" size={20} />
            <span>Marks</span>
            <ChevronRight className="ml-auto" size={16} />
          </button>

          <button 
            onClick={handleLogout}
            className="flex items-center w-full p-3 rounded bg-red-600 hover:bg-red-700 transition-colors mt-10"
          >
            <X className="mr-3" size={20} />
            <span>Logout</span>
          </button>
          {/* More items can be added here */}
        </nav>
      </aside>
    </>
  );
}
