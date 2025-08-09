import React, { useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import { subscriptionService } from '../../services/subscriptionService';
import { Loader2, CreditCard, CheckCircle, AlertCircle, Crown, ArrowRight } from 'lucide-react';
import DashboardLayout from '../layout/DashboardLayout';
import { Link, useNavigate } from 'react-router-dom';

const Profile: React.FC = () => {
  const { user, logout, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { 
    subscription, 
    loading: subscriptionLoading, 
    fetchSubscription
  } = useSubscription();
  
  const loading = authLoading || subscriptionLoading;

  // Debugging logs
  useEffect(() => {
    console.log('🔑 Profile auth state:', { 
      user, 
      authLoading, 
      subscription, 
      subscriptionLoading 
    });
    
    if (subscription) {
      console.log('🔑 Subscription data:', subscription);
    }
  }, [user, authLoading, subscription, subscriptionLoading]);
  
  useEffect(() => {
    if (!user) {
      console.log('🔑 No user found, redirecting to login');
      navigate('/login');
      return;
    }
    
    fetchSubscription();
    
    // Check for success or canceled URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const canceled = urlParams.get('canceled');
    
    if (success === 'true') {
      // Clear URL parameters and refresh subscription data
      window.history.replaceState({}, document.title, window.location.pathname);
      console.log('🔑 Subscription success, refreshing data...');
      fetchSubscription();
    } else if (canceled === 'true') {
      // Clear URL parameters
      window.history.replaceState({}, document.title, window.location.pathname);
      console.log('🔑 Subscription canceled');
    }
  }, [user, fetchSubscription, navigate]);

  const handleSignOut = async () => {
    console.log('🔑 Logging out from profile...');
    await logout();
    // No need to navigate here - AuthContext's logout handles navigation
  };

  const handleManageBilling = async () => {
    try {
      await subscriptionService.redirectToPortal();
    } catch (err) {
      console.error('Error creating portal session:', err);
      // Fallback to current page
      alert('Unable to open billing portal. Please try again later.');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[50vh]">
          <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
        </div>
      </DashboardLayout>
    );
  }


  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="md:flex md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold leading-7 text-white sm:truncate sm:text-3xl sm:tracking-tight">
              Account Settings
            </h2>
          </div>
        </div>

        {/* Debug subscription info */}
        <div className="mb-6 p-4 bg-gray-800 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-lg font-semibold">Subscription Debug Info:</h2>
            <div className="space-x-2">
              <button 
                onClick={() => {
                  console.log('🔄 Manual subscription refresh triggered');
                  console.log('👤 Current user:', user);
                  fetchSubscription();
                }}
                className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700"
              >
                Refresh
              </button>
              <button 
                onClick={async () => {
                  if (!user?.id) return;
                  console.log('📝 Assigning test subscription to user:', user.id);
                  try {
                    // Import supabase client
                    const { createClient } = await import('@supabase/supabase-js');
                    const supabase = createClient(
                      import.meta.env.VITE_SUPABASE_URL,
                      import.meta.env.VITE_SUPABASE_ANON_KEY
                    );
                    
                    // Update the profile directly
                    const { error } = await supabase
                      .from('profiles')
                      .update({
                        subscription_tier: 'pro',
                        subscription_status: 'active',
                        updated_at: new Date().toISOString()
                      })
                      .eq('id', user.id);
                      
                    if (error) {
                      console.error('❌ Database update error:', error);
                    } else {
                      console.log('✅ Test subscription assigned directly to database');
                      // Wait a moment then refresh
                      setTimeout(() => fetchSubscription(), 500);
                    }
                  } catch (err) {
                    console.error('❌ Error assigning test subscription:', err);
                  }
                }}
                className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
              >
                Test Assign
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm">
              <strong>User ID:</strong> {user?.id || 'Not logged in'}
            </div>
            <div className="text-sm">
              <strong>User Email:</strong> {user?.email || 'No email'}
            </div>
            <div className="text-sm">
              <strong>Loading:</strong> {loading ? 'Yes' : 'No'}
            </div>
            <div className="text-sm">
              <strong>Error:</strong> None
            </div>
          </div>
          <pre className="text-xs overflow-auto max-h-40 mt-2 bg-gray-900 p-2 rounded">
            {JSON.stringify(subscription, null, 2)}
          </pre>
        </div>
        
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* User Profile Section */}
            <div className="bg-gray-800/50 rounded-lg p-4 shadow border border-gray-700">
              <div className="border-b border-gray-700 pb-3 mb-4">
                <h3 className="text-base font-medium text-white">Profile Information</h3>
                <p className="text-xs text-gray-400 mt-0.5">Account details and preferences</p>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-400">Name</p>
                  <p className="text-white text-sm">{user?.user_metadata?.name || user?.email?.split('@')[0] || 'User'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Email</p>
                  <p className="text-white text-sm">{user?.email}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Account Created</p>
                  <p className="text-white text-sm">
                    {user?.created_at ? formatDate(user.created_at) : 'N/A'}
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    onClick={handleSignOut}
                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-1 focus:ring-red-500 transition-colors"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </div>

            {/* Subscription Status */}
            <div className="bg-gray-800/50 rounded-lg p-4 shadow border border-gray-700">
              <div className="border-b border-gray-700 pb-3 mb-4">
                <h3 className="text-base font-medium text-white">Subscription Status</h3>
                <p className="text-xs text-gray-400 mt-0.5">Manage your subscription</p>
              </div>
            
            {subscription ? (
              <div className="space-y-3">
                <div className="flex items-center">
                  <span className="px-2 py-0.5 text-xs font-medium bg-purple-500/20 text-purple-300 rounded-full">
                    {subscription.subscription_tier === 'pro' ? 'Pro' : subscription.subscription_tier === 'starter' ? 'Starter' : 'Enterprise'}
                  </span>
                  <span className="ml-2 text-xs text-green-400 flex items-center">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Active
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Next Billing Date</p>
                  <p className="text-white text-sm">
                    Monthly Subscription
                  </p>
                </div>
                <button
                  onClick={handleManageBilling}
                  className="inline-flex items-center text-xs text-blue-400 hover:text-blue-300 transition-colors mt-1"
                >
                  <CreditCard className="w-3 h-3 mr-1" />
                  Manage Billing
                </button>
              </div>
            ) : (
              <div className="text-gray-400 text-xs flex items-center">
                <AlertCircle className="w-3 h-3 mr-1 flex-shrink-0" />
                <span>You have no subscription</span>
              </div>
              )}
            </div>
          </div>

          {/* Subscription Plans */}
          <div className="space-y-4 mt-6">
            <div>
              <h2 className="text-lg font-bold text-white">Upgrade Your Plan</h2>
              <p className="text-xs text-gray-400">Choose the plan that best fits your needs</p>
            </div>

            <div className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-800/50 rounded-lg p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="bg-purple-600/20 rounded-full p-3">
                  <Crown className="w-8 h-8 text-purple-400" />
                </div>
              </div>
              
              <h3 className="text-lg font-semibold text-white mb-2">
                {subscription?.subscription_status === 'active' 
                  ? 'Manage Your Subscription' 
                  : 'Unlock Premium Features'
                }
              </h3>
              <p className="text-gray-300 text-sm mb-6">
                {subscription?.subscription_status === 'active'
                  ? 'View plans, manage billing, or make changes to your subscription.'
                  : 'Get access to advanced features, unlimited usage, and priority support.'
                }
              </p>
              
              <div className="space-y-3">
                <Link
                  to="/dashboard/subscription"
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-medium rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl"
                >
                  <Crown className="w-4 h-4 mr-2" />
                  {subscription?.subscription_status === 'active' ? 'Manage Subscription' : 'View Plans'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
                
                {subscription?.subscription_status === 'active' && (
                  <button
                    onClick={handleManageBilling}
                    className="inline-flex items-center px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors ml-3"
                  >
                    <CreditCard className="w-4 h-4 mr-2" />
                    Billing Portal
                  </button>
                )}
              </div>
            </div>
            
            <div className="text-center text-xs text-gray-500 mt-3">
              <p>Need a custom plan? <a href="mailto:support@photosphere.com" className="text-purple-400 hover:underline">Contact sales</a></p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Profile;