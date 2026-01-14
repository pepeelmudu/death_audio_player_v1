/**
 * SearchWindow.tsx
 * 
 * Ventana de búsqueda y descargas de Death Audio Player.
 * Usa bg2_pixel_800.png como fondo (800x800).
 * 
 * Contiene:
 * - Barra de búsqueda
 * - Resultados de búsqueda
 * - Lista de descargas activas
 */

import { useEffect, useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { usePlayerStore } from '../../store/usePlayerStore';
import type { Download } from '../../store/usePlayerStore';

// Fondo secundario
import secondaryBg from '../../assets/bg2_pixel_800.png';

const BASE_SIZE = 800;

/**
 * SearchWindow - Ventana de búsqueda y gestión de descargas
 */
export const SearchWindow: React.FC = () => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [scale, setScale] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{id: string; title: string; artist: string; duration: string}>>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Estado global de descargas
  const { downloads, addDownload, updateDownloadProgress, setDownloadStatus } = usePlayerStore();

  // Precargar la imagen de fondo
  useEffect(() => {
    const img = new Image();
    img.onload = () => setImageLoaded(true);
    img.src = secondaryBg;
  }, []);

  // Calcular escala
  const updateScale = useCallback(() => {
    const size = Math.min(window.innerWidth, window.innerHeight);
    setScale(size / BASE_SIZE);
  }, []);

  useEffect(() => {
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [updateScale]);

  /**
   * Maneja la búsqueda (placeholder)
   */
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    console.log(`🔍 Searching for: ${searchQuery}`);
    
    // Simular resultados
    setTimeout(() => {
      setSearchResults([
        { id: '1', title: `${searchQuery} - Result 1`, artist: 'Artist A', duration: '3:45' },
        { id: '2', title: `${searchQuery} - Result 2`, artist: 'Artist B', duration: '4:12' },
        { id: '3', title: `${searchQuery} - Result 3`, artist: 'Artist C', duration: '2:58' },
      ]);
      setIsSearching(false);
    }, 500);
  };

  /**
   * Inicia una descarga (placeholder)
   */
  const handleDownload = (result: {id: string; title: string; artist: string}) => {
    const newDownload: Download = {
      id: `download-${Date.now()}-${result.id}`,
      url: `https://example.com/${result.id}`,
      progress: 0,
      status: 'downloading',
      filename: `${result.artist} - ${result.title}.mp3`,
    };
    
    addDownload(newDownload);
    console.log(`📥 Started download: ${newDownload.filename}`);
    
    // Simular progreso
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 10;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setDownloadStatus(newDownload.id, 'completed');
      } else {
        updateDownloadProgress(newDownload.id, progress);
      }
    }, 300);
  };

  /**
   * Cierra esta ventana
   */
  const handleClose = async () => {
    try {
      await invoke('close_window', { label: 'search' });
    } catch (error) {
      console.error('Error closing window:', error);
    }
  };

  /**
   * Color según estado de descarga
   */
  const getStatusColor = (status: Download['status']): string => {
    switch (status) {
      case 'pending': return '#888';
      case 'downloading': return '#00ff88';
      case 'completed': return '#e94560';
      case 'error': return '#ff4444';
      default: return '#666';
    }
  };

  // Estilos base
  const baseFont: React.CSSProperties = {
    fontFamily: '"Courier New", Consolas, monospace',
    imageRendering: 'pixelated',
  };

  return (
    <div 
      className="window-container search-window"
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
          backgroundSize: 'contain',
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
          marginBottom: `${20 * scale}px`,
        }}>
          <h1 style={{
            color: '#e94560',
            fontSize: `${Math.max(10, 14 * scale)}px`,
            letterSpacing: '2px',
            textShadow: '2px 2px 0 #000',
            margin: 0,
          }}>
            SEARCH & DOWNLOADS
          </h1>
          <button 
            onClick={handleClose}
            style={{
              width: `${30 * scale}px`,
              height: `${30 * scale}px`,
              background: 'rgba(233, 69, 96, 0.3)',
              border: '2px solid #e94560',
              color: '#e94560',
              fontSize: `${Math.max(10, 14 * scale)}px`,
              cursor: 'pointer',
              ...baseFont,
            }}
          >
            ✕
          </button>
        </div>

        {/* Barra de búsqueda */}
        <div style={{
          display: 'flex',
          gap: `${10 * scale}px`,
          marginBottom: `${20 * scale}px`,
        }}>
          <input
            type="text"
            placeholder="Search for music..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            style={{
              flex: 1,
              padding: `${10 * scale}px`,
              background: 'rgba(0, 0, 0, 0.5)',
              border: '2px solid #333',
              color: '#fff',
              fontSize: `${Math.max(8, 10 * scale)}px`,
              ...baseFont,
            }}
          />
          <button 
            onClick={handleSearch}
            disabled={isSearching}
            style={{
              padding: `${10 * scale}px ${20 * scale}px`,
              background: '#e94560',
              border: 'none',
              color: '#000',
              fontSize: `${Math.max(10, 14 * scale)}px`,
              cursor: 'pointer',
              opacity: isSearching ? 0.5 : 1,
              ...baseFont,
            }}
          >
            {isSearching ? '...' : '🔍'}
          </button>
        </div>

        {/* Resultados */}
        <div style={{
          flex: 1,
          background: 'rgba(0, 0, 0, 0.3)',
          border: '2px solid rgba(233, 69, 96, 0.3)',
          padding: `${10 * scale}px`,
          marginBottom: `${20 * scale}px`,
          overflowY: 'auto',
        }}>
          <h2 style={{
            color: '#e94560',
            fontSize: `${Math.max(8, 10 * scale)}px`,
            marginBottom: `${10 * scale}px`,
            borderBottom: '1px solid rgba(233, 69, 96, 0.3)',
            paddingBottom: `${5 * scale}px`,
          }}>
            RESULTS
          </h2>
          {searchResults.length === 0 ? (
            <div style={{ color: '#666', fontSize: `${Math.max(7, 9 * scale)}px` }}>
              {searchQuery ? 'No results found' : 'Enter a search term'}
            </div>
          ) : (
            searchResults.map((result) => (
              <div key={result.id} style={{
                display: 'flex',
                alignItems: 'center',
                padding: `${8 * scale}px`,
                marginBottom: `${4 * scale}px`,
                background: 'rgba(15, 15, 35, 0.8)',
                border: '1px solid #333',
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: '#fff', fontSize: `${Math.max(7, 9 * scale)}px` }}>{result.title}</div>
                  <div style={{ color: '#666', fontSize: `${Math.max(6, 8 * scale)}px` }}>{result.artist}</div>
                </div>
                <span style={{ color: '#00ff88', fontSize: `${Math.max(7, 9 * scale)}px`, marginRight: `${10 * scale}px` }}>
                  {result.duration}
                </span>
                <button 
                  onClick={() => handleDownload(result)}
                  style={{
                    padding: `${6 * scale}px ${10 * scale}px`,
                    background: 'transparent',
                    border: '2px solid #00ff88',
                    color: '#00ff88',
                    cursor: 'pointer',
                    fontSize: `${Math.max(10, 12 * scale)}px`,
                    ...baseFont,
                  }}
                >
                  ⬇
                </button>
              </div>
            ))
          )}
        </div>

        {/* Descargas */}
        <div style={{
          height: `${200 * scale}px`,
          background: 'rgba(0, 0, 0, 0.3)',
          border: '2px solid rgba(233, 69, 96, 0.3)',
          padding: `${10 * scale}px`,
          overflowY: 'auto',
        }}>
          <h2 style={{
            color: '#e94560',
            fontSize: `${Math.max(8, 10 * scale)}px`,
            marginBottom: `${10 * scale}px`,
            borderBottom: '1px solid rgba(233, 69, 96, 0.3)',
            paddingBottom: `${5 * scale}px`,
          }}>
            DOWNLOADS ({downloads.length})
          </h2>
          {downloads.length === 0 ? (
            <div style={{ color: '#666', fontSize: `${Math.max(7, 9 * scale)}px` }}>
              No active downloads
            </div>
          ) : (
            downloads.map((download) => (
              <div key={download.id} style={{
                display: 'flex',
                alignItems: 'center',
                padding: `${6 * scale}px`,
                marginBottom: `${4 * scale}px`,
                background: 'rgba(15, 15, 35, 0.8)',
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: '#fff', fontSize: `${Math.max(6, 8 * scale)}px` }}>{download.filename}</div>
                  <div style={{ color: getStatusColor(download.status), fontSize: `${Math.max(5, 7 * scale)}px` }}>
                    {download.status.toUpperCase()}
                  </div>
                </div>
                <div style={{
                  width: `${150 * scale}px`,
                  height: `${8 * scale}px`,
                  background: '#0a0a1a',
                  border: '1px solid #333',
                  marginRight: `${10 * scale}px`,
                }}>
                  <div style={{
                    width: `${download.progress}%`,
                    height: '100%',
                    background: getStatusColor(download.status),
                  }} />
                </div>
                <span style={{ color: '#666', fontSize: `${Math.max(6, 8 * scale)}px`, width: `${40 * scale}px` }}>
                  {Math.round(download.progress)}%
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default SearchWindow;
