import { createContext, useContext, ReactNode, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  user: any; // Consider creating a proper User type
  loading: boolean;
  initialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetAuth: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const authChangeHandled = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    console.log('🔑 AuthContext: Starting session check...');
    
    // Check active sessions and set the user - only once
    const getSession = async () => {
      try {
        console.log('🔑 AuthContext: Getting session...');
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('🔑 AuthContext: Error getting session:', error);
          throw error;
        }
        
        console.log('🔑 AuthContext: Session retrieved:', {
          hasSession: !!session,
          hasUser: !!session?.user,
          userId: session?.user?.id
        });
        
        if (session?.user) {
          console.log('🔑 AuthContext: Initializing user on first login...');
          await initializeUserOnFirstLogin(session.user);
        }
      } catch (error) {
        console.error('🔑 AuthContext: Session initialization error:', error);
        setLoading(false);
        setInitialized(true);
        console.log('🔑 AuthContext: Auth state set to uninitialized due to error');
      }
    };
    
    console.log('🔑 AuthContext: Starting auth state initialization');
    getSession().catch(err => {
      console.error('🔑 AuthContext: Unhandled error in getSession:', err);
    });

    // Listen for changes in auth state - with guard against duplicate processing
    console.log('🔑 AuthContext: Setting up auth state change listener');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log(`🔑 Auth state changed: ${event}`, { 
          hasSession: !!session,
          hasUser: !!session?.user,
          userId: session?.user?.id
        });
        // Skip redundant SIGNED_IN events if we just initialized with a session
        if (event === 'SIGNED_IN' && authChangeHandled.current) {
          return;
        }
        
        if (event === 'SIGNED_IN' && session?.user) {
          authChangeHandled.current = true;
          await initializeUserOnFirstLogin(session.user);
        }
        
        if (event === 'SIGNED_OUT') {
          authChangeHandled.current = false;
        }
        
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      console.log('🔑 AuthContext: Cleaning up auth state listener');
      subscription?.unsubscribe();
    };
  }, []);

  // Initialize user profile and free trial on first login
  const initializeUserOnFirstLogin = async (user: any) => {
    console.log('🔑 Initializing user on first login:', user.id);
    try {
      const { data, error } = await supabase.rpc('initialize_user_free_trial', {
        user_id: user.id,
        user_email: user.email
      });

      if (error) {
        console.error('🔑 Error initializing user:', error);
        throw error;
      }

      console.log('🔑 User initialization result:', data);
      return data;
    } catch (error) {
      console.error('🔑 Error in initialize_user_free_trial:', error);
      throw error; // Re-throw to be handled by the caller
    }
  };

  const login = async (email: string, password: string) => {
    console.log('🔑 Attempting login for:', email);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ 
        email, 
        password 
      });
      
      if (error) {
        console.error('🔑 Login error:', error);
        throw error;
      }
      
      console.log('🔑 Login successful, user:', data.user?.id);
      setUser(data.user);
      navigate('/dashboard');
    } catch (error) {
      console.error('🔑 Login failed:', error);
      throw error; // Re-throw to be handled by the form
    } finally {
      setLoading(false);
    }
  };

  const signup = async (email: string, password: string) => {
    console.log('🔑 Attempting signup for:', email);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({ 
        email, 
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        }
      });
      
      if (error) {
        console.error('🔑 Signup error:', error);
        throw error;
      }
      
      console.log('🔑 Signup successful, user:', data.user?.id);
      
      // For email confirmation flow, show success message
      if (data.user?.identities?.length === 0) {
        navigate('/login', { 
          state: { 
            message: 'An account with this email already exists. Please sign in instead.' 
          } 
        });
      } else {
        navigate('/login', { 
          state: { 
            message: 'Please check your email to confirm your account.' 
          } 
        });
      }
    } catch (error) {
      console.error('🔑 Signup failed:', error);
      throw error; // Re-throw to be handled by the form
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  // Force reset auth state in case of problems
  const resetAuth = () => {
    console.log('🔄 Manual auth reset triggered');
    localStorage.removeItem('sb-auth-token');
    sessionStorage.removeItem('sb-auth-token');
    authChangeHandled.current = false;
    setUser(null);
    setLoading(false);
    navigate('/login');
    window.location.reload();
  };
  
  const value = {
    user,
    loading,
    initialized,
    login,
    signup,
    logout,
    resetAuth
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export { AuthContext };
