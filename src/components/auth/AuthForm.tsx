import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, User, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';

type AuthFormProps = {
  isLogin?: boolean;
};

const AuthForm: React.FC<AuthFormProps> = ({ isLogin = true }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  
  // Get auth context for auth operations
  const { login, signup, loading, user, resetAuth } = useAuth();
  
  // Check for success/error messages in location state
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      // Clear the location state to prevent showing the message again on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  // Log auth state on mount to debug issues
  useEffect(() => {
    console.log('🔑 AuthForm mounted - State:', { 
      hasUser: !!user,
      loading, 
      isLogin,
      localStorageAuth: Boolean(localStorage.getItem('supabase.auth.token')),
      sessionStorageAuth: Boolean(sessionStorage.getItem('supabase.auth.token'))
    });
    
    return () => {
      console.log('🔑 AuthForm unmounting');
    };
  }, []);
  
  // Handle auth errors
  const handleAuthError = (error: unknown) => {
    console.error('🔑 Auth error in form:', error);
    
    let errorMessage = 'An unexpected error occurred. Please try again.';
    
    if (error instanceof Error) {
      errorMessage = error.message;
      
      if (error.message.includes('Invalid login credentials')) {
        errorMessage = 'Invalid email or password. Please try again.';
      } else if (error.message.includes('Email not confirmed')) {
        errorMessage = 'Please check your email and confirm your account before signing in.';
      } else if (error.message.includes('User already registered')) {
        errorMessage = 'An account with this email already exists. Please sign in instead.';
      } else if (error.message.includes('network')) {
        errorMessage = 'Network error. Please check your internet connection.';
      }
    }
    
    setErrorMessage(errorMessage);
  };
  
  // Handle successful login redirect
  useEffect(() => {
    if (user) {
      console.log('🔑 User authenticated, redirecting to dashboard');
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Prevent duplicate submissions
    if (loading) {
      console.warn('🔑 Auth in progress - ignoring duplicate submission');
      return;
    }
    
    console.log('🔑 Form submitted - isLogin:', isLogin, 'email:', email);
    
    // Reset states
    setErrorMessage(null);
    setSuccessMessage(null);
    
    // Validate input
    if (!email || !password) {
      setErrorMessage("Please enter both email and password");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters");
      return;
    }
    
    try {
      if (isLogin) {
        console.log('🔑 Attempting login...');
        await login(email, password);
        // Navigation is handled by the AuthContext after successful login
      } else {
        console.log('🔑 Attempting signup...');
        await signup(email, password);
        // Navigation and success message are handled by the AuthContext
      }
    } catch (error) {
      handleAuthError(error);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="bg-white/10 backdrop-blur-md p-8 rounded-lg shadow-xl border border-white/20">
        <div className="flex justify-center mb-6">
          <div className="bg-gradient-to-r from-purple-600 to-blue-500 p-3 rounded-full">
            <User className="h-6 w-6 text-white" />
          </div>
        </div>
        
        <h2 className="text-2xl font-bold text-center text-white mb-6">
          {isLogin ? 'Sign In' : 'Create Account'}
        </h2>
        
        {errorMessage && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded text-sm text-red-200">
            {errorMessage}
          </div>
        )}
        
        {successMessage && (
          <div className="mb-4 p-3 bg-green-500/20 border border-green-500/50 rounded text-sm text-green-200">
            {successMessage}
          </div>
        )}
        
        <form onSubmit={handleSubmit} autoComplete="on">
          <div className="mb-4">
            <label htmlFor="email" className="block text-sm font-medium text-gray-200 mb-1">
              Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Mail className="h-5 w-5 text-gray-400" />
              </div>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                name="username"
                autoComplete="username"
                className="bg-black/30 text-white block w-full pl-10 pr-3 py-2 border border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="you@example.com"
              />
            </div>
          </div>
          
          <div className="mb-6">
            <label htmlFor="password" className="block text-sm font-medium text-gray-200 mb-1">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-gray-400" />
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                name="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="bg-black/30 text-white block w-full pl-10 pr-3 py-2 border border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="••••••••"
              />
            </div>
          </div>
          
          <div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full"
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </span>
              ) : isLogin ? (
                'Sign In'
              ) : (
                'Create Account'
              )}
            </Button>
          </div>
        </form>
        
        <div className="mt-4 text-center">
          {loading && (
            <div className="flex flex-col space-y-2">
              <div className="text-amber-300 text-xs flex items-center justify-center">
                <AlertCircle className="h-4 w-4 mr-1" />
                <span>Processing your request...</span>
              </div>
            </div>
          )}
          <button
            onClick={() => {
              resetAuth();
              setErrorMessage(null);
              setSuccessMessage(null);
              navigate(isLogin ? '/signup' : '/login');
            }}
            className="text-sm text-purple-300 hover:text-purple-200 transition-colors"
          >
            {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </div>
        
      </div>
    </div>
  );
};

export default AuthForm;