import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { nanoid } from 'nanoid';
import { RealtimeChannel } from '@supabase/supabase-js';

const getFileUrl = (bucket: string, path: string): string => {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
};

function deepMerge(target: any, source: any): any {
  const output = { ...target };
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      output[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      output[key] = source[key];
    }
  }
  return output;
}

const defaultSettings = {
  animationPattern: 'grid_wall',
  photoCount: 100,
  animationSpeed: 50,
  cameraDistance: 15,
  cameraHeight: 8,
  cameraRotationSpeed: 20,
  photoSize: 1.0,
  photoBrightness: 1.0,
  backgroundColor: '#000000',
  backgroundGradient: true,
  backgroundGradientStart: '#1a1a2e',
  backgroundGradientEnd: '#16213e',
  backgroundGradientAngle: 45,
  floorColor: '#111111',
  showFloor: true,
  showGrid: true,
  ambientLightIntensity: 0.4,
  spotlightIntensity: 0.8,
  patterns: {
    grid_wall: { enabled: true },
    float: { enabled: false },
    wave: { enabled: false },
    spiral: { enabled: false }
  }
};

export interface Photo {
  id: string;
  collage_id: string;
  url: string;
  created_at: string;
}

export interface Collage {
  id: string;
  name: string;
  code: string;
  created_at: string;
  user_id: string;
  photoCount?: number;
  settings: any;
}

export interface SceneSettings {
  animationPattern?: string;
  patterns?: any;
  photoCount?: number;
  animationSpeed?: number;
  cameraDistance?: number;
  cameraHeight?: number;
  cameraRotationSpeed?: number;
  photoSize?: number;
  photoBrightness?: number;
  backgroundColor?: string;
  backgroundGradient?: boolean;
  backgroundGradientStart?: string;
  backgroundGradientEnd?: string;
  backgroundGradientAngle?: number;
  floorColor?: string;
  showFloor?: boolean;
  showGrid?: boolean;
  ambientLightIntensity?: number;
  spotlightIntensity?: number;
  [key: string]: any;
}

interface CollageStore {
  photos: Photo[];
  photosById: Map<string, Photo>;
  currentCollage: Collage | null;
  loading: boolean;
  error: string | null;
  collages: Collage[];
  realtimeChannel: RealtimeChannel | null;
  isRealtimeConnected: boolean;
  lastRefreshTime: number;
  lastFetchTime?: number;
  lastRetryTime?: number;
  pollingInterval: NodeJS.Timeout | null;

  fetchCollages: () => Promise<void>;
  fetchCollageByCode: (code: string) => Promise<Collage | null>;
  fetchCollageById: (id: string) => Promise<Collage | null>;
  createCollage: (name: string) => Promise<Collage | null>;
  updateCollageSettings: (collageId: string, settings: Partial<SceneSettings>) => Promise<any>;
  updateCollageName: (collageId: string, name: string) => Promise<any>;
  uploadPhoto: (collageId: string, file: File) => Promise<Photo | null>;
  deletePhoto: (photoId: string) => Promise<void>;
  fetchPhotosByCollageId: (collageId: string) => Promise<Photo[]>;
  refreshPhotos: (collageId: string) => Promise<void>;
  setupRealtimeSubscription: (collageId: string) => void;
  cleanupRealtimeSubscription: () => void;
  addPhotoToState: (photo: Photo) => void;
  removePhotoFromState: (photoId: string) => void;
  startPolling: (collageId: string) => void;
  stopPolling: () => void;
}

export const useCollageStore = create<CollageStore>((set, get) => ({
  photos: [],
  photosById: new Map(),
  currentCollage: null,
  loading: false,
  error: null,
  collages: [],
  realtimeChannel: null,
  isRealtimeConnected: false,
  lastRefreshTime: 0,
  pollingInterval: null,

  addPhotoToState: (photo: Photo) => {
    console.log('📸 Adding photo to state:', photo.id?.slice(-6));
    set(state => {
      const newPhotosById = new Map(state.photosById);
      newPhotosById.set(photo.id, photo);
      const existingPhoto = state.photos.find(p => p.id === photo.id);
      if (existingPhoto) return state;
      const newPhotos = [photo, ...state.photos];
      return { ...state, photos: newPhotos, photosById: newPhotosById };
    });
  },

  removePhotoFromState: (photoId: string) => {
    console.log('🗑️ Removing photo from state:', photoId?.slice(-6));
    set(state => {
      const newPhotosById = new Map(state.photosById);
      newPhotosById.delete(photoId);
      const newPhotos = state.photos.filter(photo => photo.id !== photoId);
      return { ...state, photos: newPhotos, photosById: newPhotosById };
    });
  },

  setupRealtimeSubscription: (collageId: string) => {
    console.log('🔔 Setting up realtime subscription for collage:', collageId?.slice(-6));
    get().cleanupRealtimeSubscription();
    const channel = supabase
      .channel(`photos:collage_id=eq.${collageId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos', filter: `collage_id=eq.${collageId}` }, (payload) => {
        const newPhoto = payload.new as Photo;
        get().addPhotoToState(newPhoto);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'photos', filter: `collage_id=eq.${collageId}` }, (payload) => {
        const deletedPhoto = payload.old as Photo;
        get().removePhotoFromState(deletedPhoto.id);
      })
      .subscribe((status) => {
        set({ isRealtimeConnected: status === 'SUBSCRIBED' });
        if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          get().startPolling(collageId);
        } else if (status === 'SUBSCRIBED') {
          get().stopPolling();
        }
      });
    set({ realtimeChannel: channel });
  },

  cleanupRealtimeSubscription: () => {
    const channel = get().realtimeChannel;
    if (channel) {
      supabase.removeChannel(channel);
      set({ realtimeChannel: null, isRealtimeConnected: false });
    }
    get().stopPolling();
  },

  startPolling: (collageId: string) => {
    get().stopPolling();
    const interval = setInterval(() => get().refreshPhotos(collageId), 5000);
    set({ pollingInterval: interval });
  },

  stopPolling: () => {
    const interval = get().pollingInterval;
    if (interval) {
      clearInterval(interval);
      set({ pollingInterval: null });
    }
  },

  refreshPhotos: async (collageId: string): Promise<void> => {
    const { fetchPhotosByCollageId } = get();
    try {
      const photos = await fetchPhotosByCollageId(collageId);
      set({ photos });
    } catch (error) {
      console.error('Failed to refresh photos:', error);
      throw error;
    }
  },

  fetchPhotosByCollageId: async (collageId: string) => {
    try {
      const { data: photos, error } = await supabase
        .from('photos')
        .select('*')
        .eq('collage_id', collageId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const photosById = new Map<string, Photo>();
      photos?.forEach(photo => photosById.set(photo.id, photo));
      set({ photos: photos || [], photosById, lastRefreshTime: Date.now() });
      return photos || [];
    } catch (error: any) {
      set({ error: error.message });
      return [];
    }
  },

  fetchCollageByCode: async (code: string) => {
    set({ loading: true, error: null, photos: [] });
    try {
      const { data: collage, error: collageError } = await supabase
        .from('collages')
        .select('*')
        .eq('code', code)
        .maybeSingle();
      if (collageError) throw collageError;
      if (!collage) {
        set({ error: 'Collage not found. Please check the code and try again.', loading: false, currentCollage: null });
        return null;
      }
      const { data: settings } = await supabase
        .from('collage_settings')
        .select('*')
        .eq('collage_id', collage.id)
        .maybeSingle();
      const collageWithSettings = { ...collage, settings: settings?.settings || defaultSettings } as Collage;
      set({ currentCollage: collageWithSettings, loading: false, error: null });
      await get().fetchPhotosByCollageId(collage.id);
      get().setupRealtimeSubscription(collage.id);
      return collageWithSettings;
    } catch (error: any) {
      set({ error: error.message || 'Failed to load collage', loading: false, currentCollage: null });
      return null;
    }
  },

  // FIXED: Enhanced fetchCollages with robust error handling, timeout control, and retry logic
  fetchCollages: async () => {
    console.log('🏙️ fetchCollages called, current loading state:', get().loading);
    
    if (get().loading) {
      console.log('🏙️ Already loading collages, skipping duplicate request');
      return;
    }

    const lastFetchTime = get().lastFetchTime;
    const now = Date.now();
    const CACHE_DURATION = 30 * 1000;
    
    if (lastFetchTime && now - lastFetchTime < CACHE_DURATION) {
      console.log('🏙️ Using cached collages (< 30s)');
      return;
    }
    
    console.log('🏙️ Setting loading state to true');
    set(state => ({ 
      loading: true, 
      error: null,
      collages: state.collages.length > 0 ? state.collages : []
    }));
    
    let safetyTimeoutId: NodeJS.Timeout | undefined;
    safetyTimeoutId = setTimeout(() => {
      console.warn('🏙️ Fetch collages safety timeout (8s) reached');
      if (get().collages.length > 0) {
        console.log('🏙️ Have existing collages, clearing loading state');
        set({ loading: false, error: null });
      } else {
        console.log('🏙️ No existing collages, setting error state');
        set({ loading: false, error: 'Request took too long. Please try refreshing the page.' });
      }
    }, 8000);

    try {
      console.log('🏙️ Starting authentication process');
      let userId: string | null = null;
      
      console.log('🏙️ Attempting getSession...');
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        console.log('🏙️ getSession result - error:', !!sessionError, 'session:', !!session, 'user:', !!session?.user);
        if (!sessionError && session?.user?.id) {
          userId = session.user.id;
          console.log('🏙️ Using active session, user ID:', userId.slice(0, 8));
        } else if (sessionError) {
          console.error('🏙️ Session error:', sessionError.message);
        }
      } catch (sessionErr) {
        console.warn('🏙️ Error getting session:', sessionErr);
      }
      
      if (!userId) {
        console.log('🏙️ No userId from getSession, trying getUser...');
        try {
          const { data: { user }, error: userError } = await supabase.auth.getUser();
          console.log('🏙️ getUser result - error:', !!userError, 'user:', !!user);
          if (!userError && user?.id) {
            userId = user.id;
            console.log('🏙️ Using getUser method, user ID:', userId.slice(0, 8));
          } else if (userError) {
            console.error('🏙️ getUser error:', userError.message);
          }
        } catch (getUserErr) {
          console.warn('🏙️ Error in getUser:', getUserErr);
        }
      }
      
      // If no user from Supabase auth, try AuthContext
      if (!userId) {
        console.log('🏙️ No userId from Supabase auth, trying to get user from AuthContext...');
        try {
          // Get the current user from the auth context
          const authContext = await import('../contexts/AuthContext');
          const { user } = authContext.useAuth?.() || { user: null };
          
          if (!user?.id) {
            console.log('🏙️ No user found in AuthContext');
            throw new Error('No authenticated user found');
          }
          
          userId = user.id;
          console.log('🏙️ Using AuthContext user ID:', userId.slice(0, 8));
        } catch (err) {
          console.error('🏙️ Failed to get user from AuthContext:', err);
          throw new Error('Authentication required to fetch collages');
        }
      }
      
      // At this point, we should have a userId or we would have thrown an error
      if (!userId) {
        const errorMsg = 'No authenticated user found through any method';
        console.warn(`🏙️ ${errorMsg}`);
        set({ error: 'You must be logged in to view your collages', loading: false, collages: [] });
        if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
        throw new Error(errorMsg);
      }
      
      // Ensure userId is not null before using it
      const currentUserId = userId;

      console.log('🏙️ Found user ID:', currentUserId.slice(0, 8), '- proceeding with fetch');
      
      const controller = new AbortController();
      const fetchTimeoutId = setTimeout(() => {
        console.log('🏙️ Aborting fetch due to 5s timeout');
        controller.abort();
      }, 5000);
      
      let collages: any[] = [];
      
      console.log('🏙️ Starting REST API fetch...');
      try {
        console.log('🏙️ Getting session for auth token...');
        const { data: { session } } = await supabase.auth.getSession();
        console.log('🏙️ Session for fetch:', !!session, 'access_token:', !!session?.access_token);
        
        const headers = {
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session?.access_token || ''}`,
          'Content-Type': 'application/json'
        };
        
        const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/collages?user_id=eq.${currentUserId}&select=*&order=created_at.desc`;
        console.log('🏙️ Making fetch request to:', endpoint.split('?')[0]);
        
        const response = await fetch(endpoint, {
          method: 'GET',
          headers,
          signal: controller.signal,
          credentials: 'include'
        });
        
        console.log('🏙️ Fetch response received, status:', response.status);
        clearTimeout(fetchTimeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        console.log('🏙️ Parsing JSON response...');
        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error('Invalid response format. Expected array of collages');
        }
        
        collages = data;
        console.log(`🏙️ Fetched ${collages.length} collages via REST API`);
        
      } catch (fetchError: unknown) {
        clearTimeout(fetchTimeoutId);
        console.error('🏙️ REST API fetch failed:', (fetchError as Error).message);
        
        console.log('🏙️ Trying Supabase client fallback...');
        try {
          const { data, error } = await supabase
            .from('collages')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
          
          console.log('🏙️ Supabase client result - error:', !!error, 'data length:', data?.length || 0);
          if (error) throw error;
          collages = data || [];
          console.log('🏙️ Fallback fetch successful:', collages.length, 'collages found');
          
        } catch (supabaseError) {
          console.error('🏙️ Fallback fetch also failed:', supabaseError);
          throw new Error('Failed to fetch collages after multiple attempts');
        }
      }
      
      console.log('🏙️ Fetch completed successfully, cleaning up timeout');
      if (safetyTimeoutId) {
        clearTimeout(safetyTimeoutId);
        console.log('🏙️ Safety timeout cleared');
      }
      
      console.log('🏙️ Updating store state with', collages.length, 'collages');
      set({ 
        collages: collages as Collage[], 
        loading: false, 
        error: null,
        lastFetchTime: Date.now()
      });
      
      console.log(`🏙️ Successfully loaded ${collages.length} collages - fetchCollages complete`);
    } catch (error: any) {
      console.error('🏙️ Error in fetchCollages:', error);
      console.log('🏙️ Cleaning up timeout due to error');
      
      if (safetyTimeoutId) {
        clearTimeout(safetyTimeoutId);
        console.log('🏙️ Safety timeout cleared after error');
      }
      
      console.log('🏙️ Setting error state');
      set({ 
        error: error.message || 'Failed to load collages',
        loading: false
      });
      
      const lastRetry = get().lastRetryTime || 0;
      const now = Date.now();
      const retryDelay = 3000;
      const retryWindow = 30000;
      
      if (get().collages.length === 0 && (now - lastRetry > retryWindow)) {
        console.log('🏙️ No collages loaded, scheduling a retry in 3 seconds');
        set({ lastRetryTime: now });
        setTimeout(() => {
          console.log('🏙️ Retrying collage fetch...');
          get().fetchCollages();
        }, retryDelay);
      } else {
        console.log('🏙️ Not retrying - either have collages or recently retried');
      }
    }
  },

  fetchCollageById: async (id: string) => {
    set({ loading: true, error: null, photos: [] });
    try {
      const { data: collage, error: collageError } = await supabase
        .from('collages')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (collageError) throw collageError;
      if (!collage) {
        set({ error: 'Collage not found. It may have been deleted or you may not have access to it.', loading: false, currentCollage: null });
        return null;
      }
      const { data: settings } = await supabase
        .from('collage_settings')
        .select('*')
        .eq('collage_id', id)
        .maybeSingle();
      const collageWithSettings = { ...collage, settings: settings?.settings || defaultSettings } as Collage;
      set({ currentCollage: collageWithSettings, loading: false, error: null });
      await get().fetchPhotosByCollageId(id);
      get().setupRealtimeSubscription(id);
      return collageWithSettings;
    } catch (error: any) {
      set({ error: error.message || 'Failed to load collage', loading: false, currentCollage: null });
      return null;
    }
  },

  createCollage: async (name: string) => {
    set({ loading: true, error: null });
    try {
      // Get user ID from Supabase auth first
      const { data: { user: authUser } } = await supabase.auth.getUser();
      let userId: string | undefined = authUser?.id;
      if (!userId) throw new Error('You must be logged in to create a collage');
      const code = nanoid(6);
      const { data: collage, error: collageError } = await supabase
        .from('collages')
        .insert({ name, code, user_id: userId })
        .select()
        .single();
      if (collageError) throw collageError;
      await supabase.from('collage_settings').insert({ collage_id: collage.id, settings: defaultSettings });
      const collageWithSettings = { ...collage, settings: defaultSettings } as Collage;
      set(state => ({ collages: [collageWithSettings, ...state.collages], loading: false }));
      return collageWithSettings;
    } catch (error: any) {
      set({ error: error.message, loading: false });
      return null;
    }
  },

  updateCollageSettings: async (collageId: string, settings: Partial<SceneSettings>) => {
    try {
      const currentCollage = get().currentCollage;
      if (!currentCollage) throw new Error('No current collage');
      const mergedSettings = deepMerge(currentCollage.settings, settings);
      const { data, error } = await supabase
        .from('collage_settings')
        .update({ settings: mergedSettings })
        .eq('collage_id', collageId)
        .select()
        .single();
      if (error) throw error;
      set(state => ({
        currentCollage: state.currentCollage ? { ...state.currentCollage, settings: mergedSettings } : null
      }));
      return data;
    } catch (error: any) {
      throw error;
    }
  },

  updateCollageName: async (collageId: string, name: string) => {
    try {
      const { data, error } = await supabase
        .from('collages')
        .update({ name })
        .eq('id', collageId)
        .select()
        .single();
      if (error) throw error;
      set(state => ({
        currentCollage: state.currentCollage ? { ...state.currentCollage, name } : null,
        collages: state.collages.map((collage: any) => collage.id === collageId ? { ...collage, name } : collage)
      }));
      return data;
    } catch (error: any) {
      throw error;
    }
  },

  uploadPhoto: async (collageId: string, file: File) => {
    try {
      const MAX_FILE_SIZE = 10 * 1024 * 1024;
      if (file.size > MAX_FILE_SIZE) throw new Error('File size exceeds 10MB limit');
      const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validImageTypes.includes(file.type)) throw new Error('Invalid file type. Only images are supported.');
      const fileExt = file.name.split('.').pop();
      const fileName = `${collageId}/${nanoid()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('photos')
        .upload(fileName, file, { cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      const publicUrl = getFileUrl('photos', uploadData.path);
      const { data: photo, error: dbError } = await supabase
        .from('photos')
        .insert([{ collage_id: collageId, url: publicUrl }])
        .select()
        .single();
      if (dbError) {
        await supabase.storage.from('photos').remove([uploadData.path]);
        throw dbError;
      }
      get().addPhotoToState(photo as Photo);
      return photo as Photo;
    } catch (error: any) {
      throw error;
    }
  },

  deletePhoto: async (photoId: string) => {
    try {
      const originalPhotos = [...get().photos];
      get().removePhotoFromState(photoId);
      const { data: photo, error: fetchError } = await supabase
        .from('photos')
        .select('url')
        .eq('id', photoId)
        .maybeSingle();
      if (fetchError && fetchError.code !== 'PGRST116') {
        set({ photos: originalPhotos });
        throw fetchError;
      }
      if (!photo) return;
      const { error: deleteDbError } = await supabase
        .from('photos')
        .delete()
        .eq('id', photoId);
      if (deleteDbError && deleteDbError.code !== 'PGRST116') {
        set({ photos: originalPhotos });
        throw deleteDbError;
      }
      if (photo.url) {
        try {
          const url = new URL(photo.url);
          const pathParts = url.pathname.split('/');
          const storagePathIndex = pathParts.findIndex(part => part === 'photos');
          if (storagePathIndex !== -1) {
            const storagePath = pathParts.slice(storagePathIndex + 1).join('/');
            await supabase.storage.from('photos').remove([storagePath]);
          }
        } catch (urlError) {
          console.warn('Could not parse photo URL for storage cleanup:', urlError);
        }
      }
    } catch (error: any) {
      if (error.code === 'PGRST116' || error.message?.includes('0 rows')) return;
      throw error;
    }
  }
}));
