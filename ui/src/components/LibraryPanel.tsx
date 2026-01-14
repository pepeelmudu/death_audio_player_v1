/**
 * LibraryPanel.tsx
 * 
 * Panel lateral de biblioteca de música.
 * Se muestra a la derecha de la ventana principal cuando se activa.
 * Permite navegar por carpetas y añadir tracks a la playlist.
 */

import { useEffect, useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { usePlayerStore, type Track } from '../store/usePlayerStore';

// Fondo secundario
import secondaryBg from '../assets/bg2_pixel_800.png';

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
 * Formatea segundos a mm:ss
 */
const formatTime = (seconds: number): string => {
  if (!seconds || seconds < 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

interface LibraryPanelProps {
  isOpen: boolean;
  onClose: () => Promise<void>;
}

/**
 * LibraryPanel - Panel lateral de biblioteca musical
 */
export const LibraryPanel: React.FC<LibraryPanelProps> = ({ isOpen, onClose }) => {
  const [libraryPath, setLibraryPathState] = useState<string>('');
  const [currentPath, setCurrentPath] = useState<string>('');
  const [folders, setFolders] = useState<FolderInfo[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [isLoadingTracks, setIsLoadingTracks] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Estado global
  const { 
    playlist,
    addToPlaylist,
    setCurrentTrack,
    setIsPlaying
  } = usePlayerStore();

  /**
   * Carga las carpetas de un directorio
   */
  const loadFolders = useCallback(async (path: string) => {
    setIsLoadingFolders(true);
    setError(null);
    setCurrentPath(path);
    
    try {
      // Cargar subcarpetas
      const folderList = await invoke<FolderInfo[]>('list_folders', { path });
      setFolders(folderList);
      
      // Cargar tracks del directorio actual
      setIsLoadingTracks(true);
      const scannedTracks = await invoke<ScannedTrack[]>('scan_library', { path: path });
      
      // Filtrar solo tracks directamente en esta carpeta (no en subcarpetas)
      const directTracks = scannedTracks.filter(t => {
        const trackDir = t.path.substring(0, t.path.lastIndexOf('\\'));
        return trackDir === path;
      });
      
      const convertedTracks: Track[] = directTracks.map(t => ({
        id: t.id,
        title: t.title,
        artist: t.artist || 'Unknown Artist',
        album: t.album,
        duration: t.duration || 0,
        path: t.path,
      }));
      
      setTracks(convertedTracks);
      console.log(`📂 Loaded ${folderList.length} folders and ${convertedTracks.length} tracks from ${path}`);
    } catch (err) {
      console.error('Error loading folders:', err);
      setError(String(err));
      setFolders([]);
      setTracks([]);
    } finally {
      setIsLoadingFolders(false);
      setIsLoadingTracks(false);
    }
  }, []);

  // Cargar configuración inicial
  useEffect(() => {
    if (!isOpen) return;
    
    const loadConfig = async () => {
      try {
        const config = await invoke<AppConfig>('get_config');
        console.log('📁 Library config:', config);
        
        if (config.library_path) {
          setLibraryPathState(config.library_path);
          setCurrentPath(config.library_path);
          await loadFolders(config.library_path);
        }
      } catch (err) {
        console.error('Error loading config:', err);
        setError(String(err));
      }
    };
    
    loadConfig();
  }, [isOpen, loadFolders]);

  /**
   * Navega al directorio padre
   */
  const handleGoUp = async () => {
    if (currentPath === libraryPath) return;
    
    const parentPath = currentPath.split(/[/\\]/).slice(0, -1).join('\\');
    if (parentPath && parentPath.length >= libraryPath.length) {
      await loadFolders(parentPath);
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
        
        await loadFolders(selected);
      }
    } catch (err) {
      console.error('Error choosing folder:', err);
      setError(String(err));
    }
  };

  /**
   * Navega a una subcarpeta
   */
  const handleFolderClick = async (folder: FolderInfo) => {
    await loadFolders(folder.path);
  };

  /**
   * Maneja clic en un track (seleccionar)
   */
  const handleTrackClick = (track: Track) => {
    setSelectedTrackId(track.id);
  };

  /**
   * Maneja doble clic en un track (añadir a playlist y reproducir)
   */
  const handleTrackDoubleClick = (track: Track) => {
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
   * Añade un track a la playlist
   */
  const handleAddToPlaylist = (track: Track, e: React.MouseEvent) => {
    e.stopPropagation();
    addToPlaylist(track);
  };

  /**
   * Añade todos los tracks a la playlist
   */
  const handleAddAllToPlaylist = () => {
    tracks.forEach(track => {
      addToPlaylist(track);
    });
    console.log(`➕ Added ${tracks.length} tracks to playlist`);
  };

  // Si no está abierto, no renderizar nada
  if (!isOpen) return null;

  // Obtener nombre de la carpeta actual
  const currentFolderName = currentPath.split(/[/\\]/).pop() || 'Library';
  const canGoUp = currentPath !== libraryPath && libraryPath !== '';

  return (
    <div 
      className="library-panel"
      style={{
        width: '800px',
        minWidth: '800px',
        maxWidth: '800px',
        height: '800px',
        minHeight: '800px',
        maxHeight: '800px',
        backgroundColor: '#0a0a1a',
        backgroundImage: `url(${secondaryBg})`,
        backgroundSize: '800px 800px',
        backgroundPosition: 'top left',
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: '10px',
        color: '#d52869',
        overflow: 'hidden',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      {/* Header */}
      <div style={{
        padding: '10px',
        borderBottom: '1px solid #d52869',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#1a0a1a',
      }}>
        <span style={{ fontWeight: 'bold' }}>📚 LIBRARY</span>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: '1px solid #d52869',
            color: '#d52869',
            padding: '4px 8px',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: '10px',
          }}
        >
          ✕
        </button>
      </div>

      {/* Toolbar */}
      <div style={{
        padding: '8px',
        borderBottom: '1px solid #333',
        display: 'flex',
        gap: '8px',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}>
        {canGoUp && (
          <button
            onClick={handleGoUp}
            style={{
              background: '#2a1a2a',
              border: '1px solid #d52869',
              color: '#d52869',
              padding: '4px 8px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '10px',
            }}
          >
            ⬆ UP
          </button>
        )}
        <button
          onClick={handleChooseFolder}
          style={{
            background: '#2a1a2a',
            border: '1px solid #d52869',
            color: '#d52869',
            padding: '4px 8px',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: '10px',
          }}
        >
          📁 FOLDER
        </button>
        {tracks.length > 0 && (
          <button
            onClick={handleAddAllToPlaylist}
            style={{
              background: '#1a2a1a',
              border: '1px solid #28d569',
              color: '#28d569',
              padding: '4px 8px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '10px',
            }}
          >
            ➕ ADD ALL
          </button>
        )}
      </div>

      {/* Current path */}
      <div style={{
        padding: '6px 10px',
        backgroundColor: '#1a1a2a',
        fontSize: '9px',
        color: '#888',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        📂 {currentFolderName}
      </div>

      {/* Error message */}
      {error && (
        <div style={{
          padding: '10px',
          backgroundColor: '#2a1a1a',
          color: '#ff4444',
          fontSize: '9px',
        }}>
          ❌ {error}
        </div>
      )}

      {/* Content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '8px',
      }}>
        {/* Loading */}
        {(isLoadingFolders || isLoadingTracks) && (
          <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
            🔄 Loading...
          </div>
        )}

        {/* Folders */}
        {!isLoadingFolders && folders.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ 
              fontSize: '9px', 
              color: '#666', 
              marginBottom: '8px',
              textTransform: 'uppercase'
            }}>
              Folders ({folders.length})
            </div>
            {folders.map((folder) => (
              <div
                key={folder.path}
                onClick={() => handleFolderClick(folder)}
                style={{
                  padding: '8px',
                  marginBottom: '4px',
                  backgroundColor: '#1a1a2a',
                  border: '1px solid #333',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>📁 {folder.name}</span>
                {folder.track_count > 0 && (
                  <span style={{ color: '#666', fontSize: '9px' }}>
                    {folder.track_count} tracks
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tracks */}
        {!isLoadingTracks && tracks.length > 0 && (
          <div>
            <div style={{ 
              fontSize: '9px', 
              color: '#666', 
              marginBottom: '8px',
              textTransform: 'uppercase'
            }}>
              Tracks ({tracks.length})
            </div>
            {tracks.map((track) => {
              const isInPlaylist = playlist.some(t => t.path === track.path);
              const isSelected = selectedTrackId === track.id;
              
              return (
                <div
                  key={track.id}
                  onClick={() => handleTrackClick(track)}
                  onDoubleClick={() => handleTrackDoubleClick(track)}
                  style={{
                    padding: '8px',
                    marginBottom: '4px',
                    backgroundColor: isSelected ? '#2a1a2a' : '#1a1a2a',
                    border: `1px solid ${isSelected ? '#d52869' : '#333'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{ 
                      whiteSpace: 'nowrap', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis',
                      marginBottom: '2px'
                    }}>
                      🎵 {track.title}
                    </div>
                    <div style={{ fontSize: '8px', color: '#666' }}>
                      {track.artist} • {formatTime(track.duration)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleAddToPlaylist(track, e)}
                    disabled={isInPlaylist}
                    style={{
                      background: isInPlaylist ? '#1a2a1a' : '#2a1a2a',
                      border: `1px solid ${isInPlaylist ? '#28d569' : '#d52869'}`,
                      color: isInPlaylist ? '#28d569' : '#d52869',
                      padding: '4px 8px',
                      cursor: isInPlaylist ? 'default' : 'pointer',
                      fontFamily: 'inherit',
                      fontSize: '10px',
                      marginLeft: '8px',
                      opacity: isInPlaylist ? 0.6 : 1,
                    }}
                  >
                    {isInPlaylist ? '✓' : '+'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!isLoadingFolders && !isLoadingTracks && folders.length === 0 && tracks.length === 0 && (
          <div style={{ 
            textAlign: 'center', 
            padding: '40px 20px', 
            color: '#666' 
          }}>
            <div style={{ fontSize: '24px', marginBottom: '10px' }}>📂</div>
            <div>No music found</div>
            <div style={{ fontSize: '9px', marginTop: '10px' }}>
              Click "FOLDER" to select your music library
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
