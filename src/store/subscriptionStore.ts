import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export type SubscriptionPlan = 'starter' | 'pro' | 'enterprise';

export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'trialing';

export interface SubscriptionFeatures {
  max_photospheres: number;
  max_photos: number;
  has_video: boolean;
  has_priority_support: boolean;
  has_white_label: boolean;
  has_dedicated_manager: boolean;
}

export interface Subscription {
  id: string;
  subscription_tier: SubscriptionPlan;
  subscription_status: SubscriptionStatus;
  features: SubscriptionFeatures;
  created_at: string;
  updated_at: string;
}

interface SubscriptionStore {
  subscription: Subscription | null;
  loading: boolean;
  error: string | null;
  // Prevent repetitive refetch loops
  lastFetchedUserId?: string | null;
  lastFetchedAt?: number | null;
  
  // Actions
  fetchSubscription: () => Promise<void>;
  createCheckoutSession: (priceId: string, planType: SubscriptionPlan) => Promise<string>;
  createPortalSession: () => Promise<string>;
  hasFeature: (feature: keyof SubscriptionFeatures) => boolean;
  canCreatePhotosphere: () => boolean;
  canUploadPhotos: (currentCount: number) => boolean;
  clearError: () => void;
}

export const useSubscriptionStore = create<SubscriptionStore>((set, get) => ({
  subscription: null,
  loading: false,
  error: null,
  lastFetchedUserId: null,
  lastFetchedAt: null,

  fetchSubscription: async () => {
    // Re-entry guard: avoid concurrent or repeated fetches for same user
    const { loading, lastFetchedUserId, lastFetchedAt, subscription: existingSubscription } = get();
    if (loading) return;
    // Debounce: if we fetched for this user within the last 10s, skip
    if (lastFetchedUserId && lastFetchedAt && (Date.now() - lastFetchedAt < 10_000)) {
      return;
    }
    set({ loading: true, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      if (existingSubscription && lastFetchedUserId === user.id) {
        // Already fetched for this user; no-op
        set({ loading: false, lastFetchedUserId: user.id, lastFetchedAt: Date.now() });
        return;
      }

      // Fetch the latest subscription for this user directly from subscriptions table
      console.log('🔍 Fetching subscription (from subscriptions table) for user:', user.id);
      const { data: subRow, error: subErr } = await supabase
        .from('subscriptions')
        .select('id, tier, status, created_at, updated_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subErr) {
        console.error('Error fetching subscription:', subErr);
        set({ subscription: null, loading: false, error: 'Failed to fetch subscription data', lastFetchedUserId: user.id, lastFetchedAt: Date.now() });
        return;
      }

      if (!subRow) {
        console.log('No subscription found for user');
        set({ subscription: null, loading: false, lastFetchedUserId: user.id, lastFetchedAt: Date.now() });
        return;
      }

      // Define features based on subscription tier from subscriptions.tier
      let features: SubscriptionFeatures;
      switch(subRow.tier as SubscriptionPlan) {
        case 'starter':
          features = {
            max_photospheres: 5,
            max_photos: 100,
            has_video: false,
            has_priority_support: false,
            has_white_label: false,
            has_dedicated_manager: false
          };
          break;
        case 'pro':
          features = {
            max_photospheres: 20,
            max_photos: 500,
            has_video: true,
            has_priority_support: true,
            has_white_label: false,
            has_dedicated_manager: false
          };
          break;
        case 'enterprise':
          features = {
            max_photospheres: 100,
            max_photos: 2000,
            has_video: true,
            has_priority_support: true,
            has_white_label: true,
            has_dedicated_manager: true
          };
          break;
        default:
          features = {
            max_photospheres: 0,
            max_photos: 0,
            has_video: false,
            has_priority_support: false,
            has_white_label: false,
            has_dedicated_manager: false
          };
      }

      // FREE TRIAL override: full features but restrict max_photospheres
      if ((subRow.status as SubscriptionStatus) === 'trialing') {
        features = {
          ...features,
          max_photospheres: 3,
          // Keep generous photo cap similar to pro
          max_photos: Math.max(features.max_photos, 500),
          has_video: true,
          has_priority_support: true,
          has_white_label: true,
        };
      }
      const subscription: Subscription = {
        id: subRow.id,
        subscription_tier: subRow.tier as SubscriptionPlan,
        subscription_status: subRow.status as SubscriptionStatus,
        features,
        created_at: subRow.created_at,
        updated_at: subRow.updated_at,
      };

      set({ subscription, loading: false, lastFetchedUserId: user.id, lastFetchedAt: Date.now() });
      return;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch subscription data';
      set({ subscription: null, loading: false, error: errorMessage, lastFetchedAt: Date.now() });
      return;
    }
  },

  createCheckoutSession: async (priceId: string, planType: SubscriptionPlan) => {
    try {
      set({ error: null });
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('User not authenticated');
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ priceId, planType }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      return data.url;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create checkout session';
      set({ error: errorMessage });
      throw new Error(errorMessage);
    }
  },

  createPortalSession: async () => {
    try {
      set({ error: null });
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('User not authenticated');
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-portal-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create portal session');
      }

      return data.url;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create portal session';
      set({ error: errorMessage });
      throw new Error(errorMessage);
    }
  },

  hasFeature: (feature: keyof SubscriptionFeatures) => {
    const { subscription } = get();
    if (!subscription || (subscription.subscription_status !== 'active' && subscription.subscription_status !== 'trialing')) {
      return false;
    }
    return subscription.features[feature] === true;
  },

  canCreatePhotosphere: () => {
    const { subscription } = get();
    if (!subscription || (subscription.subscription_status !== 'active' && subscription.subscription_status !== 'trialing')) {
      return false;
    }
    // For now, return true if user has an active subscription
    // This can be enhanced with actual photosphere count checking
    return true;
  },

  canUploadPhotos: (currentCount: number) => {
    const { subscription } = get();
    if (!subscription || (subscription.subscription_status !== 'active' && subscription.subscription_status !== 'trialing')) {
      return false;
    }
    
    // If max_photos is -1, it means unlimited
    if (subscription.features.max_photos === -1) {
      return true;
    }
    
    return currentCount < subscription.features.max_photos;
  },

  clearError: () => set({ error: null }),
}));

// Plan configurations for the UI
export const PLAN_CONFIGS = {
  starter: {
    id: 'starter',
    name: 'Starter',
    price: 45,
    interval: 'month' as const,
    priceId: 'price_starter_monthly', // Will be created dynamically by Edge Function
    isPopular: false,
    features: [
      '5 PhotoSpheres included',
      'Virtual PhotoBooth',
      'Basic moderation tools',
      'Up to 200 photos displayed',
      '14-day free trial'
    ]
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: 99,
    interval: 'month' as const,
    priceId: 'price_pro_monthly', // Will be created dynamically by Edge Function
    isPopular: true,
    features: [
      '20 PhotoSpheres',
      'Advanced camera animations',
      'Built-in video recording',
      'Up to 500 photos',
      'Priority support'
    ]
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    price: 499,
    interval: 'month' as const,
    priceId: 'price_enterprise_monthly', // Will be created dynamically by Edge Function
    isPopular: false,
    features: [
      'Unlimited PhotoSpheres',
      'White label on your domain',
      'Dedicated Account Manager',
      'Custom training sessions',
      '24/7 premium support'
    ]
  }
} as const;
