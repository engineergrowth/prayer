import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store/store';
import { auth } from '../services/firebase';
import { setUser, setLoading, setError } from '../store/slices/authSlice';
import { User } from '../types/User';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';

export const useAuth = () => {
  const { user, loading, error } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();

  const signIn = async (email: string, password: string) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));
      
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      if (firebaseUser) {
        const user: User = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          firstName: firebaseUser.displayName?.split(' ')[0] || '',
          lastName: firebaseUser.displayName?.split(' ')[1] || '',
          role: 'USER',
        };
        dispatch(setUser(user));
      }
    } catch (error: any) {
      console.error('Sign in error:', error);
      dispatch(setError(error.message || 'Sign in failed'));
    } finally {
      dispatch(setLoading(false));
    }
  };

  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));
      
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      if (firebaseUser) {
        await updateProfile(firebaseUser, {
          displayName: `${firstName} ${lastName}`,
        });
        
        const user: User = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          firstName,
          lastName,
          role: 'USER',
        };
        dispatch(setUser(user));
      }
    } catch (error: any) {
      console.error('Sign up error:', error);
      dispatch(setError(error.message || 'Sign up failed'));
    } finally {
      dispatch(setLoading(false));
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
      dispatch(setUser(null));
    } catch (error: any) {
      console.error('Sign out error:', error);
      dispatch(setError(error.message || 'Sign out failed'));
    }
  };

  return {
    user,
    loading,
    error,
    signIn,
    signUp,
    signOut,
  };
};
