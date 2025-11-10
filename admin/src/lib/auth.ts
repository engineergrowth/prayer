import { GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth } from './firebase';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL;

export const loginWithGoogle = async (): Promise<void> => {
  // Sign in with Google
  const provider = new GoogleAuthProvider();
  const userCredential = await signInWithPopup(auth, provider);
  const token = await userCredential.user.getIdToken();

  // Verify admin role with backend
  const response = await axios.post(`${API_URL}/auth/admin/login`, {
    firebaseToken: token,
  });

  // Check if user has ADMIN role
  if (response.data.user.role !== 'ADMIN') {
    // Sign them out if they're not an admin
    await firebaseSignOut(auth);
    throw new Error('Access denied. Admin privileges required.');
  }
};

export const logout = async (): Promise<void> => {
  await firebaseSignOut(auth);
};

export const isAuthenticated = (): boolean => {
  return auth.currentUser !== null;
};

export const getCurrentUser = () => {
  return auth.currentUser;
};

export const getAuthToken = async (): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) return null;
  
  try {
    return await user.getIdToken();
  } catch (error) {
    console.error('Failed to get auth token:', error);
    return null;
  }
};
