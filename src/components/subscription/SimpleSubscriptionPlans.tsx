import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useSubscription } from '../../hooks/useSubscription';
import { subscriptionService } from '../../services/subscriptionService';
import { Crown, Check, Loader2, Zap, Video, Headphones, Users } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  price: number;
  interval: string;
  features: string[];
  popular?: boolean;
  description: string;
}

const plans: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 45,
    interval: 'month',
    description: 'Perfect for individuals getting started',
    features: [
      '50 PhotoSpheres',
      '1,000 Photos',
      'Basic Support',
      'Web Dashboard',
      'Export Options'
    ]
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 99,
    interval: 'month',
    description: 'Ideal for professionals and small teams',
    popular: true,
    features: [
      '200 PhotoSpheres',
      '5,000 Photos',
      'Video Recording',
      'Priority Support',
      'Advanced Analytics',
      'API Access'
    ]
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 499,
    interval: 'month',
    description: 'For large organizations with custom needs',
    features: [
      'Unlimited PhotoSpheres',
      'Unlimited Photos',
      'Video Recording',
      'White Label',
      'Dedicated Manager',
      'Custom Integration',
      'SLA Guarantee'
    ]
  }
];

const SimpleSubscriptionPlans = () => {
  const { user } = useAuth();
  const { subscription, loading: subscriptionLoading } = useSubscription();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async (planId: string) => {
    if (!user) {
      setError('Please log in to subscribe');
      return;
    }

    if (!subscriptionService.isValidPlanType(planId)) {
      setError('Invalid plan selected');
      return;
    }

    setLoadingPlan(planId);
    setError(null);

    try {
      // Use the subscription service to redirect to checkout
      await subscriptionService.redirectToCheckout(planId);
      
    } catch (err) {
      console.error('Subscription error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoadingPlan(null);
    }
  };

  const handleManageSubscription = async () => {
    if (!user) return;

    try {
      // Use the subscription service to redirect to portal
      await subscriptionService.redirectToPortal();
    } catch (err) {
      console.error('Portal error:', err);
      // Fallback to profile page
      window.location.href = '/dashboard/profile';
    }
  };

  // Check if user has an active subscription
  const hasActiveSubscription = subscription && subscription.subscription_status === 'active';
  const currentPlan = subscription?.subscription_tier || 'free';

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-blue-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12 relative z-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full mb-6">
            <Crown className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-white to-blue-200 bg-clip-text text-transparent mb-4">
            Choose Your PhotoSphere Plan
          </h1>
          <p className="text-xl text-blue-200 max-w-3xl mx-auto leading-relaxed">
            Unlock the full potential of immersive photography with our professional plans.
            <span className="block mt-2 text-lg text-blue-300 font-medium">All plans include a 14-day free trial.</span>
          </p>
        </div>

      {/* Error Message */}
      {error && (
        <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-center backdrop-blur-sm">
          <div className="flex items-center justify-center">
            <div className="w-5 h-5 bg-red-500 rounded-full mr-3 flex items-center justify-center">
              <span className="text-white text-xs font-bold">!</span>
            </div>
            {error}
          </div>
        </div>
      )}

      {/* Current Subscription Status */}
      {hasActiveSubscription && (
        <div className="mb-8 p-6 bg-blue-900/20 border border-green-500/30 rounded-xl text-center backdrop-blur-sm">
          <div className="flex items-center justify-center mb-3">
            <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mr-3">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-green-400">
              Active Subscription: {currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}
            </h3>
          </div>
          <p className="text-green-300 mb-6 text-lg">
            Your subscription is active and all features are available.
          </p>
          <button
            onClick={handleManageSubscription}
            className="px-8 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            Manage Subscription
          </button>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12 relative z-10">
        {plans.map((plan) => {
          const isCurrentPlan = currentPlan === plan.id;
          const isLoading = loadingPlan === plan.id;

          return (
            <div
              key={plan.id}
              className={`relative bg-blue-900/20 backdrop-blur-sm rounded-2xl border transition-all duration-300 hover:scale-105 hover:shadow-2xl ${
                plan.popular
                  ? 'border-purple-500/50 shadow-lg shadow-purple-500/25 hover:bg-blue-900/30 bg-gradient-to-br from-purple-500/10 to-blue-500/20'
                  : 'border-blue-500/30 hover:border-blue-500/50 hover:bg-blue-900/30'
              }`}
            >
              {/* Popular Badge */}
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-2 rounded-full text-sm font-semibold shadow-lg animate-pulse">
                    ⭐ Most Popular
                  </div>
                </div>
              )}

              <div className="p-8">
                {/* Plan Header */}
                <div className="text-center mb-8">
                  <h3 className="text-2xl font-bold text-white mb-3">{plan.name}</h3>
                  <p className="text-gray-400 text-base mb-6 leading-relaxed">{plan.description}</p>
                  <div className="flex items-baseline justify-center mb-2">
                    <span className="text-5xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">${plan.price}</span>
                    <span className="text-gray-500 ml-2 text-lg">/{plan.interval}</span>
                  </div>
                  <p className="text-sm text-gray-500">Billed monthly • Cancel anytime</p>
                </div>

                {/* Features */}
                <div className="space-y-4 mb-8">
                  {plan.features.map((feature, index) => (
                    <div key={index} className="flex items-center group">
                      <div className="w-6 h-6 bg-green-500/20 rounded-full flex items-center justify-center mr-4 flex-shrink-0 group-hover:bg-green-500/30 transition-colors">
                        <Check className="w-4 h-4 text-green-400" />
                      </div>
                      <span className="text-gray-300 text-base">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* CTA Button */}
                <button
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={isLoading || subscriptionLoading || isCurrentPlan}
                  className={`w-full py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center transform hover:scale-105 ${
                    isCurrentPlan
                      ? 'bg-gradient-to-r from-green-600 to-emerald-600 text-white cursor-not-allowed shadow-lg'
                      : plan.popular
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-2xl'
                      : 'bg-gradient-to-r from-gray-700 to-gray-600 hover:from-gray-600 hover:to-gray-500 text-white shadow-lg hover:shadow-xl'
                  } ${isLoading ? 'opacity-50 cursor-not-allowed transform-none' : ''}`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : isCurrentPlan ? (
                    <>
                      <Crown className="w-4 h-4 mr-2" />
                      Current Plan
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 mr-2" />
                      Start Free Trial
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Features Comparison */}
      <div className="bg-blue-900/30 backdrop-blur-sm rounded-2xl p-8 border border-blue-500/30 shadow-lg mb-12">
        <h3 className="text-3xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent text-center mb-12">
          All Plans Include
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="text-center group hover:scale-105 transition-transform duration-200">
            <div className="bg-gradient-to-br from-purple-600/20 to-purple-500/10 rounded-2xl p-6 w-20 h-20 mx-auto mb-6 flex items-center justify-center group-hover:from-purple-600/30 group-hover:to-purple-500/20 transition-colors border border-purple-500/20">
              <Zap className="w-10 h-10 text-purple-400" />
            </div>
            <h4 className="text-xl font-semibold text-white mb-3">14-Day Free Trial</h4>
            <p className="text-gray-400 text-base leading-relaxed">Try all features risk-free</p>
          </div>
          
          <div className="text-center group hover:scale-105 transition-transform duration-200">
            <div className="bg-gradient-to-br from-blue-600/20 to-blue-500/10 rounded-2xl p-6 w-20 h-20 mx-auto mb-6 flex items-center justify-center group-hover:from-blue-600/30 group-hover:to-blue-500/20 transition-colors border border-blue-500/20">
              <Video className="w-10 h-10 text-blue-400" />
            </div>
            <h4 className="text-xl font-semibold text-white mb-3">Video Recording</h4>
            <p className="text-gray-400 text-base leading-relaxed">Capture immersive videos</p>
          </div>
          
          <div className="text-center group hover:scale-105 transition-transform duration-200">
            <div className="bg-gradient-to-br from-green-600/20 to-green-500/10 rounded-2xl p-6 w-20 h-20 mx-auto mb-6 flex items-center justify-center group-hover:from-green-600/30 group-hover:to-green-500/20 transition-colors border border-green-500/20">
              <Headphones className="w-10 h-10 text-green-400" />
            </div>
            <h4 className="text-xl font-semibold text-white mb-3">24/7 Support</h4>
            <p className="text-gray-400 text-base leading-relaxed">Get help when you need it</p>
          </div>
          
          <div className="text-center group hover:scale-105 transition-transform duration-200">
            <div className="bg-gradient-to-br from-orange-600/20 to-orange-500/10 rounded-2xl p-6 w-20 h-20 mx-auto mb-6 flex items-center justify-center group-hover:from-orange-600/30 group-hover:to-orange-500/20 transition-colors border border-orange-500/20">
              <Users className="w-10 h-10 text-orange-400" />
            </div>
            <h4 className="text-xl font-semibold text-white mb-3">Team Collaboration</h4>
            <p className="text-gray-400 text-base leading-relaxed">Work together seamlessly</p>
          </div>
        </div>
      </div>

      {/* FAQ or Additional Info */}
      <div className="mt-16 text-center">
        <div className="bg-blue-900/20 backdrop-blur-sm rounded-2xl p-8 border border-blue-500/30">
          <p className="text-gray-300 mb-6 text-lg">
            Need a custom solution? Have questions about our plans?
          </p>
          <a
            href="mailto:support@photosphere.com"
            className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            Contact our sales team
            <span className="ml-2">→</span>
          </a>
        </div>
      </div>
      </div>
    </div>
  );
};

export default SimpleSubscriptionPlans;
