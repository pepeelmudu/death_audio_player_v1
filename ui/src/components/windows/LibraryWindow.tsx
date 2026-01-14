/**
 * LibraryWindow.tsx
 * 
 * Ventana de biblioteca de música de Death Audio Player.
 * Usa bg2_pixel_800.png como fondo (800x800).
 * 
 * Permite navegar por carpetas/álbumes, añadir tracks a playlist y reproducir.
 * - Panel izquierdo: navegación por carpetas
 * - Panel derecho: lista de tracks del álbum seleccionado
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { usePlayerStore, type Track } from '../../store/usePlayerStore';

// Fondo secundario
import secondaryBg from '../../assets/bg2_pixel_800.png';

const BASE_SIZE = 800;

/**
 * Interfaz para track escaneado desde Rust
 */
interface ScannedTrack {
  id: string;
  path: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}

/**
 * Interfaz para carpeta/álbum
 */
interface FolderInfo {
  name: string;
  path: string;
  track_count: number;
  is_album: boolean;
}

/**
 * Interfaz para configuración de la app
 */
interface AppConfig {
  library_path: string;
}

/**
 * Formatea segundos a mm:ss
 */
const formatTime = (seconds: number): string => {
  if (!seconds || seconds < 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/**
 * LibraryWindow - Ventana de gestión de biblioteca musical
 */
export const LibraryWindow: React.FC = () => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [scale, setScale] = useState(1);
  const [libraryPath, setLibraryPathState] = useState<string>('');
  const [currentPath, setCurrentPath] = useState<string>(''); // Ruta actual de navegación
  const [folders, setFolders] = useState<FolderInfo[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [selectedFolderPath, setSelectedFolderPath] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [isLoadingTracks, setIsLoadingTracks] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Estado global
  const { 
    playlist,
    addToPlaylist,
    setPlaylist,
    setCurrentTrack,
    setIsPlaying
  } = usePlayerStore();

  // Precargar la imagen de fondo
  useEffect(() => {
    const img = new Image();
    img.onload = () => setImageLoaded(true);
    img.src = secondaryBg;
  }, []);

  // Calcular escala basada en el contenedor
  const updateScale = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const size = Math.min(rect.width, rect.height);
      setScale(size / BASE_SIZE);
    }
  }, []);

  useEffect(() => {
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [updateScale]);

  /**
   * Carga la configuración inicial
   */
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const config = await invoke<AppConfig>('get_config');
        console.log('📂 Config loaded:', config);
        setLibraryPathState(config.library_path);
        setCurrentPath(config.library_path);
        
        // Cargar carpetas del directorio raíz
        await loadFolders(config.library_path);
      } catch (err) {
        console.error('Error loading config:', err);
        setError(String(err));
      }
    };
    
    loadConfig();
  }, []);

  /**
   * Carga las subcarpetas de un directorio
   */
  const loadFolders = async (path: string) => {
    try {
      setIsLoadingFolders(true);
      setError(null);
      
      const folderList = await invoke<FolderInfo[]>('list_folders', { path });
      console.log(`📁 Found ${folderList.length} folders in ${path}`);
      setFolders(folderList);
      setCurrentPath(path);
    } catch (err) {
      console.error('Error loading folders:', err);
      setError(String(err));
    } finally {
      setIsLoadingFolders(false);
    }
  };

  /**
   * Carga los tracks de una carpeta específica
   */
  const loadTracks = async (path: string) => {
    try {
      setIsLoadingTracks(true);
      setError(null);
      setSelectedFolderPath(path);
      
      const trackList = await invoke<ScannedTrack[]>('scan_folder', { path });
      console.log(`🎵 Found ${trackList.length} tracks in ${path}`);
      
      const convertedTracks: Track[] = trackList.map(t => ({
        id: t.id,
        title: t.title,
        artist: t.artist || 'Unknown Artist',
        album: t.album,
        duration: t.duration || 0,
        path: t.path,
      }));
      
      setTracks(convertedTracks);
    } catch (err) {
      console.error('Error loading tracks:', err);
      setError(String(err));
    } finally {
      setIsLoadingTracks(false);
    }
  };

  /**
   * Maneja clic en una carpeta
   */
  const handleFolderClick = async (folder: FolderInfo) => {
    if (folder.is_album) {
      // Es un álbum con tracks, cargar tracks
      await loadTracks(folder.path);
    } else {
      // Es una carpeta con subcarpetas, navegar dentro
      await loadFolders(folder.path);
      setTracks([]);
      setSelectedFolderPath(null);
    }
  };

  /**
   * Navega al directorio padre
   */
  const handleGoUp = async () => {
    if (currentPath === libraryPath) return; // Ya estamos en la raíz
    
    const parentPath = currentPath.split(/[/\\]/).slice(0, -1).join('\\');
    if (parentPath && parentPath.length >= libraryPath.length) {
      await loadFolders(parentPath);
      setTracks([]);
      setSelectedFolderPath(null);
    }
  };

  /**
   * Abre el selector de carpetas
   */
  const handleChooseFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Select Music Library Folder',
      });
      
      if (selected && typeof selected === 'string') {
        console.log('📂 Selected folder:', selected);
        
        await invoke('set_library_path', { path: selected });
        setLibraryPathState(selected);
        setCurrentPath(selected);
        setTracks([]);
        setSelectedFolderPath(null);
        
        await loadFolders(selected);
      }
    } catch (err) {
      console.error('Error choosing folder:', err);
      setError(String(err));
    }
  };

  /**
   * Maneja clic en un track (seleccionar)
   */
  const handleTrackClick = (track: Track) => {
    setSelectedTrackId(track.id);
    console.log(`🎯 Selected: ${track.title}`);
  };

  /**
   * Maneja doble clic en un track (añadir a playlist y reproducir)
   * Usa el store de Zustand directamente
   */
  const handleTrackDoubleClick = (track: Track) => {
    console.log(`▶️ Double-click on: ${track.title}`);
    
    // Añadir todos los tracks del álbum a la playlist
    tracks.forEach(t => {
      addToPlaylist(t);
    });
    
    // Establecer el track actual y reproducir
    setCurrentTrack(track);
    setIsPlaying(true);
    
    console.log(`▶️ Playing: ${track.artist} - ${track.title}`);
  };

  /**
   * Añade un track a la playlist usando el store
   */
  const handleAddToPlaylist = (track: Track, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const exists = playlist.some(t => t.path === track.path);
    if (exists) {
      console.log(`⚠️ Track already in playlist: ${track.title}`);
      return;
    }
    
    addToPlaylist(track);
    console.log(`➕ Added to playlist: ${track.title}`);
  };

  /**
   * Añade todos los tracks del álbum actual a la playlist
   */
  const handleAddAllToPlaylist = () => {
    let addedCount = 0;
    
    tracks.forEach(track => {
      const exists = playlist.some(t => t.path === track.path);
      if (!exists) {
        addToPlaylist(track);
        addedCount++;
      }
    });
    
    console.log(`➕ Added ${addedCount} tracks to playlist`);
  };

  /**
   * Cierra esta ventana
   */
  const handleClose = async () => {
    try {
      await invoke('close_window', { label: 'library' });
    } catch (error) {
      console.error('Error closing window:', error);
    }
  };

  // Estilos base
  const baseFont: React.CSSProperties = {
    fontFamily: '"Courier New", Consolas, monospace',
    imageRendering: 'pixelated',
  };

  // ¿Estamos en la raíz de la biblioteca?
  const isAtRoot = currentPath === libraryPath;
  
  // Nombre de la carpeta actual
  const currentFolderName = currentPath.split(/[/\\]/).pop() || 'Library';

  return (
    <div 
      ref={containerRef}
      className="window-container library-window"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#0a0a1a',
      }}
    >
      {/* Fondo pixel-perfect */}
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundImage: imageLoaded ? `url(${secondaryBg})` : 'none',
          backgroundSize: '100% 100%',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          imageRendering: 'pixelated',
        }}
      />

      {/* Contenido */}
      <div style={{
        position: 'relative',
        zIndex: 10,
        padding: `${40 * scale}px`,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        ...baseFont,
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: `${10 * scale}px`,
        }}>
          <h1 style={{
            color: '#d52869',
            fontSize: `${Math.max(12, 16 * scale)}px`,
            letterSpacing: '2px',
            textShadow: '0 0 10px #d52869',
            margin: 0,
          }}>
            📚 MUSIC LIBRARY
          </h1>
          <button 
            onClick={handleClose}
            style={{
              width: `${28 * scale}px`,
              height: `${28 * scale}px`,
              background: 'rgba(213, 40, 105, 0.3)',
              border: '2px solid #d52869',
              color: '#d52869',
              fontSize: `${Math.max(10, 12 * scale)}px`,
              cursor: 'pointer',
              ...baseFont,
            }}
          >
            ✕
          </button>
        </div>

        {/* Barra de navegación */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: `${8 * scale}px`,
          marginBottom: `${10 * scale}px`,
          padding: `${6 * scale}px`,
          background: 'rgba(0, 0, 0, 0.5)',
          border: '1px solid rgba(213, 40, 105, 0.3)',
        }}>
          {/* Botón volver */}
          <button 
            onClick={handleGoUp}
            disabled={isAtRoot}
            style={{
              padding: `${4 * scale}px ${8 * scale}px`,
              background: 'transparent',
              border: '1px solid #d52869',
              color: '#d52869',
              fontSize: `${Math.max(8, 10 * scale)}px`,
              cursor: isAtRoot ? 'not-allowed' : 'pointer',
              opacity: isAtRoot ? 0.3 : 1,
              ...baseFont,
            }}
          >
            ⬆️ ..
          </button>
          
          {/* Ruta actual */}
          <span style={{ 
            flex: 1, 
            color: '#d52869', 
            fontSize: `${Math.max(7, 9 * scale)}px`,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            📂 {currentPath}
          </span>
          
          {/* Botón elegir carpeta */}
          <button 
            onClick={handleChooseFolder}
            style={{
              padding: `${4 * scale}px ${8 * scale}px`,
              background: 'transparent',
              border: '1px solid #00ff88',
              color: '#00ff88',
              fontSize: `${Math.max(6, 8 * scale)}px`,
              cursor: 'pointer',
              ...baseFont,
            }}
          >
            📁 Change
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div style={{
            padding: `${6 * scale}px`,
            marginBottom: `${8 * scale}px`,
            background: 'rgba(255, 0, 0, 0.2)',
            border: '1px solid #ff4444',
            color: '#ff4444',
            fontSize: `${Math.max(6, 8 * scale)}px`,
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Layout de dos columnas */}
        <div style={{
          flex: 1,
          display: 'flex',
          gap: `${10 * scale}px`,
          overflow: 'hidden',
        }}>
          {/* Panel izquierdo: Carpetas/Álbumes */}
          <div style={{
            width: `${280 * scale}px`,
            background: 'rgba(0, 0, 0, 0.4)',
            border: '2px solid rgba(213, 40, 105, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: `${6 * scale}px`,
              borderBottom: '1px solid rgba(213, 40, 105, 0.3)',
              background: 'rgba(213, 40, 105, 0.1)',
              color: '#d52869',
              fontSize: `${Math.max(7, 9 * scale)}px`,
              fontWeight: 'bold',
            }}>
              📁 FOLDERS ({folders.length})
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {isLoadingFolders ? (
                <div style={{ 
                  color: '#d52869', 
                  fontSize: `${Math.max(7, 9 * scale)}px`, 
                  textAlign: 'center', 
                  paddingTop: `${20 * scale}px` 
                }}>
                  🔍 Loading...
                </div>
              ) : folders.length === 0 ? (
                <div style={{ 
                  color: '#666', 
                  fontSize: `${Math.max(7, 9 * scale)}px`, 
                  textAlign: 'center', 
                  paddingTop: `${20 * scale}px` 
                }}>
                  No subfolders found
                </div>
              ) : (
                folders.map((folder) => (
                  <div 
                    key={folder.path}
                    onClick={() => handleFolderClick(folder)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: `${6 * scale}px`,
                      padding: `${6 * scale}px`,
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      background: selectedFolderPath === folder.path 
                        ? 'rgba(213, 40, 105, 0.3)' 
                        : 'transparent',
                      cursor: 'pointer',
                      transition: 'background 0.1s',
                    }}
                    onMouseEnter={(e) => {
                      if (selectedFolderPath !== folder.path) {
                        e.currentTarget.style.background = 'rgba(213, 40, 105, 0.15)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedFolderPath !== folder.path) {
                        e.currentTarget.style.background = 'transparent';
                      }
                    }}
                  >
                    <span style={{ fontSize: `${Math.max(10, 14 * scale)}px` }}>
                      {folder.is_album ? '💿' : '📁'}
                    </span>
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                      <div style={{ 
                        color: '#fff', 
                        fontSize: `${Math.max(7, 9 * scale)}px`,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {folder.name}
                      </div>
                      {folder.is_album && (
                        <div style={{ 
                          color: '#00ff88', 
                          fontSize: `${Math.max(6, 7 * scale)}px` 
                        }}>
                          {folder.track_count} tracks
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Panel derecho: Tracks del álbum */}
          <div style={{
            flex: 1,
            background: 'rgba(0, 0, 0, 0.4)',
            border: '2px solid rgba(213, 40, 105, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            {/* Header con botón añadir todo */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: `${6 * scale}px`,
              borderBottom: '1px solid rgba(213, 40, 105, 0.3)',
              background: 'rgba(213, 40, 105, 0.1)',
            }}>
              <span style={{
                color: '#d52869',
                fontSize: `${Math.max(7, 9 * scale)}px`,
                fontWeight: 'bold',
              }}>
                🎵 TRACKS ({tracks.length})
              </span>
              {tracks.length > 0 && (
                <button 
                  onClick={handleAddAllToPlaylist}
                  style={{
                    padding: `${3 * scale}px ${8 * scale}px`,
                    background: '#d52869',
                    border: 'none',
                    color: '#fff',
                    fontSize: `${Math.max(6, 8 * scale)}px`,
                    cursor: 'pointer',
                    ...baseFont,
                  }}
                >
                  ➕ Add All
                </button>
              )}
            </div>
            
            {/* Lista de tracks */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {isLoadingTracks ? (
                <div style={{ 
                  color: '#d52869', 
                  fontSize: `${Math.max(7, 9 * scale)}px`, 
                  textAlign: 'center', 
                  paddingTop: `${30 * scale}px` 
                }}>
                  🔍 Loading tracks...
                </div>
              ) : !selectedFolderPath ? (
                <div style={{ 
                  color: '#666', 
                  fontSize: `${Math.max(7, 9 * scale)}px`, 
                  textAlign: 'center', 
                  paddingTop: `${30 * scale}px` 
                }}>
                  ← Select an album to view tracks
                </div>
              ) : tracks.length === 0 ? (
                <div style={{ 
                  color: '#666', 
                  fontSize: `${Math.max(7, 9 * scale)}px`, 
                  textAlign: 'center', 
                  paddingTop: `${30 * scale}px` 
                }}>
                  No audio files in this folder
                </div>
              ) : (
                tracks.map((track, index) => (
                  <div 
                    key={track.id}
                    onClick={() => handleTrackClick(track)}
                    onDoubleClick={() => handleTrackDoubleClick(track)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: `${5 * scale}px ${6 * scale}px`,
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      background: selectedTrackId === track.id 
                        ? 'rgba(213, 40, 105, 0.3)' 
                        : 'transparent',
                      cursor: 'pointer',
                      transition: 'background 0.1s',
                      fontSize: `${Math.max(7, 9 * scale)}px`,
                    }}
                    onMouseEnter={(e) => {
                      if (selectedTrackId !== track.id) {
                        e.currentTarget.style.background = 'rgba(213, 40, 105, 0.1)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedTrackId !== track.id) {
                        e.currentTarget.style.background = 'transparent';
                      }
                    }}
                  >
                    {/* Número */}
                    <span style={{ 
                      width: `${25 * scale}px`, 
                      color: '#666',
                      flexShrink: 0,
                    }}>
                      {(index + 1).toString().padStart(2, '0')}
                    </span>
                    
                    {/* Título */}
                    <span style={{ 
                      flex: 1, 
                      color: '#fff',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      paddingRight: `${6 * scale}px`,
                    }}>
                      {track.title}
                    </span>
                    
                    {/* Duración */}
                    <span style={{ 
                      width: `${45 * scale}px`, 
                      color: '#00ff88',
                      textAlign: 'right',
                      flexShrink: 0,
                    }}>
                      {formatTime(track.duration)}
                    </span>
                    
                    {/* Botón añadir */}
                    <button 
                      onClick={(e) => handleAddToPlaylist(track, e)}
                      style={{
                        width: `${22 * scale}px`,
                        height: `${22 * scale}px`,
                        marginLeft: `${6 * scale}px`,
                        background: playlist.some(t => t.path === track.path) 
                          ? 'rgba(0, 255, 136, 0.3)' 
                          : 'transparent',
                        border: '1px solid #00ff88',
                        color: '#00ff88',
                        fontSize: `${Math.max(8, 10 * scale)}px`,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        ...baseFont,
                      }}
                      title={playlist.some(t => t.path === track.path) ? 'Already in playlist' : 'Add to playlist'}
                    >
                      {playlist.some(t => t.path === track.path) ? '✓' : '+'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: `${8 * scale}px`,
          color: '#666',
          fontSize: `${Math.max(6, 7 * scale)}px`,
          textAlign: 'center',
        }}>
          Double-click to play • Click + to add to playlist • Supported: MP3, WAV, FLAC, OGG, M4A
        </div>
      </div>
    </div>
  );
};

export default LibraryWindow;
