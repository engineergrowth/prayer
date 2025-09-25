import React, { createContext, useContext, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { auth } from '../services/firebase';
import { setUser, setLoading, setError } from '../store/slices/authSlice';
import { User } from '../types/User';
import { onAuthStateChanged } from 'firebase/auth';

interface AuthContextType {
  // This will be implemented in the hook
}

const AuthContext = createContext<AuthContextType>({});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dispatch = useDispatch();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          // Convert Firebase user to our User type
          const user: User = {
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            firstName: firebaseUser.displayName?.split(' ')[0] || '',
            lastName: firebaseUser.displayName?.split(' ')[1] || '',
            role: 'USER', // Default role, you can fetch this from your backend
          };
          dispatch(setUser(user));
        } else {
          dispatch(setUser(null));
        }
      } catch (error) {
        console.error('Auth state change error:', error);
        dispatch(setError('Authentication error'));
      } finally {
        dispatch(setLoading(false));
      }
    });

    return unsubscribe;
  }, [dispatch]);

  return (
    <AuthContext.Provider value={{}}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => useContext(AuthContext);
