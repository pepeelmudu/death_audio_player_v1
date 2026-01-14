/**
 * usePlayerStore.ts
 * 
 * Estado global de la aplicación usando Zustand.
 * Maneja el estado del reproductor, playlist, biblioteca y descargas.
 * 
 * IMPORTANTE: Usa localStorage para sincronizar la playlist entre ventanas.
 * El audio real es controlado por AudioController que escucha este store.
 */

import { create } from 'zustand';

// Clave para localStorage
const PLAYLIST_STORAGE_KEY = 'death_audio_player_playlist';
const CURRENT_TRACK_KEY = 'death_audio_player_current_track';

/**
 * Interfaz para representar una pista de audio
 */
export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number; // duración en segundos (0 si desconocida)
  path: string;     // ruta absoluta al archivo de audio
}

/**
 * Interfaz para representar una descarga en progreso
 */
export interface Download {
  id: string;
  url: string;
  progress: number; // 0-100
  status: 'pending' | 'downloading' | 'completed' | 'error';
  filename: string;
}

/**
 * Carga la playlist desde localStorage
 */
const loadPlaylistFromStorage = (): Track[] => {
  try {
    const stored = localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Error loading playlist from storage:', e);
  }
  return [];
};

/**
 * Guarda la playlist en localStorage
 */
const savePlaylistToStorage = (playlist: Track[]) => {
  try {
    localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(playlist));
    // Disparar evento para que otras ventanas se enteren
    window.dispatchEvent(new StorageEvent('storage', {
      key: PLAYLIST_STORAGE_KEY,
      newValue: JSON.stringify(playlist)
    }));
  } catch (e) {
    console.error('Error saving playlist to storage:', e);
  }
};

/**
 * Carga el track actual desde localStorage
 */
const loadCurrentTrackFromStorage = (): { track: Track | null; isPlaying: boolean } => {
  try {
    const stored = localStorage.getItem(CURRENT_TRACK_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Error loading current track from storage:', e);
  }
  return { track: null, isPlaying: false };
};

/**
 * Guarda el track actual en localStorage
 */
const saveCurrentTrackToStorage = (track: Track | null, isPlaying: boolean) => {
  try {
    localStorage.setItem(CURRENT_TRACK_KEY, JSON.stringify({ track, isPlaying }));
    window.dispatchEvent(new StorageEvent('storage', {
      key: CURRENT_TRACK_KEY,
      newValue: JSON.stringify({ track, isPlaying })
    }));
  } catch (e) {
    console.error('Error saving current track to storage:', e);
  }
};

/**
 * Interfaz del estado del reproductor
 */
interface PlayerState {
  // Estado de reproducción
  currentTrack: Track | null;
  isPlaying: boolean;
  isMuted: boolean;
  isShuffled: boolean;
  volume: number;
  currentTime: number;
  duration: number; // Duración real del audio (actualizada por AudioController)
  
  // Lista de reproducción (playlist activa)
  playlist: Track[];
  selectedTrackIndex: number | null;
  
  // Biblioteca de música (todos los tracks escaneados)
  library: Track[];
  libraryPath: string;
  isScanning: boolean;
  
  // Descargas
  downloads: Download[];
  
  // Acciones del reproductor
  setCurrentTrack: (track: Track | null) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlayPause: () => void;
  setVolume: (volume: number) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  
  // Acciones de playlist
  setPlaylist: (tracks: Track[]) => void;
  addToPlaylist: (track: Track) => void;
  removeFromPlaylist: (trackId: string) => void;
  selectTrack: (index: number | null) => void;
  playTrackAtIndex: (index: number) => void;
  playTrack: (track: Track) => void;
  playNext: () => void;
  playPrevious: () => void;
  
  // Acciones de biblioteca
  setLibrary: (tracks: Track[]) => void;
  setLibraryPath: (path: string) => void;
  setIsScanning: (scanning: boolean) => void;
  addLibraryToPlaylist: () => void;
  
  // Acciones de descargas
  addDownload: (download: Download) => void;
  updateDownloadProgress: (id: string, progress: number) => void;
  setDownloadStatus: (id: string, status: Download['status']) => void;
  removeDownload: (id: string) => void;
  
  // Sincronización
  syncFromStorage: () => void;
}

// Cargar estado inicial desde localStorage
const initialPlaylist = loadPlaylistFromStorage();
const initialCurrentTrack = loadCurrentTrackFromStorage();

/**
 * Store principal del reproductor usando Zustand
 * Proporciona estado reactivo y acciones para toda la aplicación
 * El audio real es controlado por AudioController que escucha este store
 */
export const usePlayerStore = create<PlayerState>((set, get) => ({
  // Estado inicial (cargado desde localStorage si existe)
  currentTrack: initialCurrentTrack.track,
  isPlaying: false, // Siempre empezar pausado
  isMuted: false,
  isShuffled: false,
  volume: 0.8,
  currentTime: 0,
  duration: initialCurrentTrack.track?.duration || 0,
  playlist: initialPlaylist,
  selectedTrackIndex: null,
  library: [],
  libraryPath: '',
  isScanning: false,
  downloads: [],
  
  // ========== ACCIONES DEL REPRODUCTOR ==========
  
  setCurrentTrack: (track) => {
    set({ 
      currentTrack: track, 
      currentTime: 0,
      duration: track?.duration || 0
    });
    saveCurrentTrackToStorage(track, get().isPlaying);
  },
  
  setIsPlaying: (playing) => {
    set({ isPlaying: playing });
    saveCurrentTrackToStorage(get().currentTrack, playing);
  },
  
  togglePlayPause: () => {
    const { isPlaying, currentTrack, playlist } = get();
    
    // Si no hay pista actual, empezar con la primera
    if (!currentTrack && playlist.length > 0) {
      get().playTrackAtIndex(0);
      return;
    }
    
    const newIsPlaying = !isPlaying;
    set({ isPlaying: newIsPlaying });
    saveCurrentTrackToStorage(currentTrack, newIsPlaying);
  },
  
  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),
  
  setCurrentTime: (time) => set({ currentTime: time }),
  
  setDuration: (duration) => set({ duration }),
  
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
  
  toggleShuffle: () => set((state) => ({ isShuffled: !state.isShuffled })),
  
  nextTrack: () => get().playNext(),
  
  previousTrack: () => get().playPrevious(),
  
  // ========== ACCIONES DE PLAYLIST ==========
  
  setPlaylist: (tracks) => {
    set({ playlist: tracks });
    savePlaylistToStorage(tracks);
  },
  
  addToPlaylist: (track) => {
    const { playlist } = get();
    // Evitar duplicados
    if (playlist.some(t => t.path === track.path)) {
      console.log(`⚠️ Track already in playlist: ${track.title}`);
      return;
    }
    const newPlaylist = [...playlist, track];
    set({ playlist: newPlaylist });
    savePlaylistToStorage(newPlaylist);
    console.log(`➕ Added to playlist: ${track.title}`);
  },
  
  removeFromPlaylist: (trackId) => {
    const newPlaylist = get().playlist.filter((t) => t.id !== trackId);
    set({ playlist: newPlaylist });
    savePlaylistToStorage(newPlaylist);
  },
  
  selectTrack: (index) => set({ selectedTrackIndex: index }),
  
  playTrackAtIndex: (index) => {
    const { playlist } = get();
    
    if (index >= 0 && index < playlist.length) {
      const track = playlist[index];
      set({ 
        currentTrack: track, 
        isPlaying: true,
        selectedTrackIndex: index,
        currentTime: 0,
        duration: track.duration || 0
      });
      saveCurrentTrackToStorage(track, true);
      console.log(`▶️ Now playing: ${track.artist || 'Unknown'} - ${track.title}`);
    }
  },
  
  playTrack: (track) => {
    // Añadir a playlist si no está
    const { playlist } = get();
    const existingIndex = playlist.findIndex(t => t.path === track.path);
    
    if (existingIndex >= 0) {
      // Ya está en playlist, reproducir desde ahí
      get().playTrackAtIndex(existingIndex);
    } else {
      // Añadir al final y reproducir
      const newPlaylist = [...playlist, track];
      set({ 
        playlist: newPlaylist,
        currentTrack: track,
        isPlaying: true,
        selectedTrackIndex: newPlaylist.length - 1,
        currentTime: 0,
        duration: track.duration || 0
      });
      savePlaylistToStorage(newPlaylist);
      saveCurrentTrackToStorage(track, true);
      console.log(`▶️ Added and playing: ${track.artist || 'Unknown'} - ${track.title}`);
    }
  },
  
  playNext: () => {
    const { playlist, currentTrack, isShuffled } = get();
    if (playlist.length === 0) return;
    
    if (isShuffled) {
      // Modo shuffle: seleccionar pista aleatoria diferente a la actual
      let randomIndex;
      do {
        randomIndex = Math.floor(Math.random() * playlist.length);
      } while (playlist.length > 1 && playlist[randomIndex].id === currentTrack?.id);
      
      get().playTrackAtIndex(randomIndex);
    } else {
      // Modo normal: siguiente pista
      const currentIndex = currentTrack 
        ? playlist.findIndex((t) => t.id === currentTrack.id)
        : -1;
      const nextIndex = (currentIndex + 1) % playlist.length;
      get().playTrackAtIndex(nextIndex);
    }
  },
  
  playPrevious: () => {
    const { playlist, currentTrack, currentTime } = get();
    if (playlist.length === 0) return;
    
    // Si llevamos más de 3 segundos, reiniciar la canción actual
    if (currentTime > 3) {
      set({ currentTime: 0 });
      // AudioController detectará el cambio y hará seek
      return;
    }
    
    const currentIndex = currentTrack 
      ? playlist.findIndex((t) => t.id === currentTrack.id)
      : 0;
    const prevIndex = currentIndex <= 0 ? playlist.length - 1 : currentIndex - 1;
    get().playTrackAtIndex(prevIndex);
  },
  
  // ========== ACCIONES DE BIBLIOTECA ==========
  
  setLibrary: (tracks) => set({ library: tracks }),
  
  setLibraryPath: (path) => set({ libraryPath: path }),
  
  setIsScanning: (scanning) => set({ isScanning: scanning }),
  
  addLibraryToPlaylist: () => {
    const { library, playlist } = get();
    // Filtrar duplicados
    const newTracks = library.filter(t => !playlist.some(p => p.path === t.path));
    const newPlaylist = [...playlist, ...newTracks];
    set({ playlist: newPlaylist });
    savePlaylistToStorage(newPlaylist);
    console.log(`📚 Added ${newTracks.length} tracks from library to playlist`);
  },
  
  // ========== ACCIONES DE DESCARGAS ==========
  
  addDownload: (download) => set((state) => ({
    downloads: [...state.downloads, download]
  })),
  
  updateDownloadProgress: (id, progress) => set((state) => ({
    downloads: state.downloads.map((d) => 
      d.id === id ? { ...d, progress } : d
    )
  })),
  
  setDownloadStatus: (id, status) => set((state) => ({
    downloads: state.downloads.map((d) => 
      d.id === id ? { ...d, status } : d
    )
  })),
  
  removeDownload: (id) => set((state) => ({
    downloads: state.downloads.filter((d) => d.id !== id)
  })),
  
  // ========== SINCRONIZACIÓN ==========
  
  syncFromStorage: () => {
    const playlist = loadPlaylistFromStorage();
    const { track, isPlaying } = loadCurrentTrackFromStorage();
    set({ 
      playlist,
      currentTrack: track,
      // Solo sincronizar isPlaying si estamos en la ventana principal
      // Las otras ventanas no deberían controlar la reproducción
    });
    console.log(`🔄 Synced from storage: ${playlist.length} tracks`);
  },
}));

// Escuchar cambios en localStorage desde otras ventanas
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === PLAYLIST_STORAGE_KEY || event.key === CURRENT_TRACK_KEY) {
      console.log('📡 Storage changed from another window, syncing...');
      usePlayerStore.getState().syncFromStorage();
    }
  });
}
