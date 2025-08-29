import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const PrivateRoute = ({ children }: { children: JSX.Element }) => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // If loading, render children in the background with an overlay spinner
  if (loading) {
    return (
      <>
        {children}
        <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none bg-transparent">
          <div className="w-16 h-16 border-t-4 border-b-4 border-blue-500 rounded-full animate-spin"></div>
        </div>
      </>
    );
  }

  // When loading is complete, if user exists, render children; otherwise, redirect.
  return user ? children : <Navigate to="/teacher-login" />;
};

export default PrivateRoute;
