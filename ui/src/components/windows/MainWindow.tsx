/**
 * MainWindow.tsx
 * 
 * Ventana principal de la aplicación Death Audio Player.
 * Renderiza el fondo pixel-art bg1_full_v1_pixel_800.png (800x800)
 * con overlays de UI posicionados absolutamente y hotspots invisibles.
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { HotspotLayer } from '../HotspotLayer';
import { LibraryPanel } from '../LibraryPanel';
import { usePlayerStore } from '../../store/usePlayerStore';

// Assets
import mainBg from '../../assets/bg1_full_v1_pixel_800.png';
import sliderSkull from '../../assets/calavera_slider.png';

// Layout y hotspots JSON
import layoutData from '../../skin/layout.main.json';
import hotspotsData from '../../skin/hotspots.main.json';

// Tamaño base del diseño
const BASE_SIZE = 800;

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
 * MainWindow - Ventana principal con Player y Playlist
 */
export const MainWindow: React.FC = () => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [containerSize, setContainerSize] = useState(BASE_SIZE);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Estado global del reproductor
  const { 
    currentTrack,
    currentTime,
    duration, // Duración real del audio (actualizada por AudioController)
    isPlaying, 
    isMuted,
    isShuffled,
    volume,
    playlist,
    selectedTrackIndex,
    togglePlayPause, 
    nextTrack, 
    previousTrack,
    toggleMute,
    toggleShuffle,
    setVolume,
    setCurrentTime,
    selectTrack,
    playTrackAtIndex
  } = usePlayerStore();

  // Precargar la imagen de fondo
  useEffect(() => {
    const img = new Image();
    img.onload = () => setImageLoaded(true);
    img.src = mainBg;
  }, []);

  // Calcular tamaño del contenedor basado en el elemento real
  const updateSize = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // Usar el menor de width/height para mantener cuadrado
      const size = Math.min(rect.width, rect.height);
      setContainerSize(size);
    } else {
      // Fallback: usar el tamaño de la ventana
      const size = Math.min(window.innerWidth, window.innerHeight);
      setContainerSize(size);
    }
  }, []);

  useEffect(() => {
    updateSize();
    window.addEventListener('resize', updateSize);
    // También actualizar después de un pequeño delay para asegurar que el DOM está listo
    const timer = setTimeout(updateSize, 100);
    return () => {
      window.removeEventListener('resize', updateSize);
      clearTimeout(timer);
    };
  }, [updateSize]);

  // Factor de escala: las coordenadas en el JSON son para 800x800
  const scale = containerSize / BASE_SIZE;
  
  // DEBUG: Log para verificar valores
  console.log('DEBUG MainWindow:', { containerSize, scale, windowInner: { w: window.innerWidth, h: window.innerHeight } });

  /**
   * Maneja los clicks en los hotspots
   */
  const handleHotspotClick = async (hotspotId: string) => {
    const hotspot = hotspotsData.hotspots.find(h => h.id === hotspotId);
    if (!hotspot) return;
    
    console.log(`🎯 Hotspot: ${hotspot.action}`);
    
    switch (hotspot.action) {
      case 'library':
        // Toggle panel lateral de biblioteca y expandir/contraer ventana
        if (!isLibraryOpen) {
          // Abrir: primero expandir ventana, luego mostrar panel
          try {
            await invoke('expand_window');
            setIsLibraryOpen(true);
            console.log('📚 Library panel opened, window expanded to 1600x800');
          } catch (error) {
            console.error('Error expanding window:', error);
          }
        } else {
          // Cerrar: primero ocultar panel, luego contraer ventana
          setIsLibraryOpen(false);
          try {
            await invoke('collapse_window');
            console.log('📚 Library panel closed, window collapsed to 800x800');
          } catch (error) {
            console.error('Error collapsing window:', error);
          }
        }
        break;
        
      case 'search':
        try {
          await invoke('open_search_window');
          console.log('🔍 Search window opened/focused');
        } catch (error) {
          console.error('Error opening search window:', error);
        }
        break;
        
      case 'settings':
        console.log('⚙️ Settings clicked (not implemented)');
        break;
        
      case 'previous':
        previousTrack();
        console.log('⏮️ Previous track');
        break;
        
      case 'next':
        nextTrack();
        console.log('⏭️ Next track');
        break;
        
      case 'play':
        if (!isPlaying) {
          togglePlayPause();
          console.log('▶️ Play');
        }
        break;
        
      case 'pause':
        if (isPlaying) {
          togglePlayPause();
          console.log('⏸️ Pause');
        }
        break;
        
      case 'shuffle':
        toggleShuffle();
        console.log(`🔀 Shuffle: ${!isShuffled ? 'ON' : 'OFF'}`);
        break;
        
      case 'mute':
        toggleMute();
        console.log(`🔇 Mute: ${!isMuted ? 'ON' : 'OFF'}`);
        break;
    }
  };

  /**
   * Maneja click en item de playlist (seleccionar)
   */
  const handlePlaylistClick = (index: number) => {
    selectTrack(index);
    console.log(`📋 Selected track ${index + 1}`);
  };

  /**
   * Maneja doble click en item de playlist (reproducir)
   */
  const handlePlaylistDoubleClick = (index: number) => {
    playTrackAtIndex(index);
    console.log(`▶️ Playing track ${index + 1}: ${playlist[index]?.title}`);
  };

  // Obtener las áreas de overlay del layout
  const { overlays } = layoutData;

  // DEBUG: Activar para ver los bordes de los overlays
  const DEBUG_OVERLAYS = false;

  // Estilo base para overlays (posicionamiento absoluto escalado)
  const getOverlayStyle = (area: { x: number; y: number; w: number; h: number }): React.CSSProperties => ({
    position: 'absolute',
    left: area.x * scale,
    top: area.y * scale,
    width: area.w * scale,
    height: area.h * scale,
    overflow: 'hidden',
    fontFamily: '"Courier New", Consolas, monospace',
    imageRendering: 'pixelated',
    WebkitFontSmoothing: 'none',
    textRendering: 'optimizeSpeed',
    // IMPORTANTE: z-index para estar sobre el fondo
    zIndex: 50,
    // DEBUG: bordes visibles
    border: DEBUG_OVERLAYS ? '3px solid #ff0000' : 'none',
    backgroundColor: DEBUG_OVERLAYS ? 'rgba(255,0,0,0.3)' : 'transparent',
  });

  return (
    <div 
      className="main-window-wrapper"
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#0a0a1a',
      }}
    >
      {/* Contenedor principal del player - siempre 800x800 */}
      <div 
        ref={containerRef}
        className="window-container main-window"
        style={{
          position: 'relative',
          width: '800px',
          minWidth: '800px',
          height: '800px',
          overflow: 'hidden',
          backgroundColor: '#0a0a1a',
        }}
      >
      {/* Fondo pixel-perfect 800x800 */}
      <div 
        className="window-background"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundImage: imageLoaded ? `url(${mainBg})` : 'none',
          backgroundSize: '100% 100%',
          backgroundPosition: 'top left',
          backgroundRepeat: 'no-repeat',
          imageRendering: 'pixelated',
        }}
      />

      {/* ========== OVERLAY: Time Display ========== */}
      <div 
        className="overlay-time"
        style={{
          ...getOverlayStyle(overlays.time_display),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#d52869',
          fontSize: `${Math.max(17, 34 * scale)}px`,
          fontWeight: 'bold',
          letterSpacing: '2px',
          textShadow: '0 0 10px #d52869, 0 0 20px #d52869, 0 0 30px #d5286980',
        }}
      >
        <span style={{ 
          fontSize: `${Math.max(14, 20 * scale)}px`, 
          marginBottom: `${4 * scale}px`,
          fontFamily: '"Old English Text MT", "Times New Roman", serif',
          textTransform: 'uppercase',
        }}>
          {isPlaying ? '▶ PLAYING' : '■ STOPPED'}
        </span>
        <span style={{ 
          fontSize: `${Math.max(22, 45 * scale)}px`,
          fontFamily: '"Old English Text MT", "Times New Roman", serif',
        }}>
          {formatTime(currentTime)}
        </span>
        <span style={{ 
          fontSize: `${Math.max(14, 20 * scale)}px`, 
          opacity: 0.7, 
          marginTop: `${4 * scale}px`,
          fontFamily: '"Old English Text MT", "Times New Roman", serif',
        }}>
          / {formatTime(duration || currentTrack?.duration || 0)}
        </span>
      </div>

      {/* ========== OVERLAY: Title Display (Marquee) ========== */}
      <div 
        className="overlay-title"
        style={{
          ...getOverlayStyle(overlays.title_display),
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'inline-block',
            whiteSpace: 'nowrap',
            color: '#d52869',
            fontSize: `${Math.max(10, 14 * scale)}px`,
            fontWeight: 'bold',
            letterSpacing: '1px',
            textShadow: '0 0 8px #d52869, 0 0 15px #d5286980',
            animation: currentTrack ? 'marquee 15s linear infinite' : 'none',
            paddingLeft: '100%',
          }}
        >
          {currentTrack 
            ? `${currentTrack.artist} - ${currentTrack.album || 'Unknown Album'} - ${currentTrack.title}`
            : 'NO TRACK LOADED'
          }
        </div>
      </div>

      {/* ========== OVERLAY: Format Display ========== */}
      <div 
        className="overlay-format"
        style={{
          ...getOverlayStyle(overlays.format_display),
          display: 'flex',
          alignItems: 'center',
          color: '#d52869',
          opacity: 0.8,
          fontSize: `${Math.max(7, 9 * scale)}px`,
          letterSpacing: '1px',
          textShadow: '0 0 6px #d52869, 0 0 12px #d5286960',
          paddingLeft: `${8 * scale}px`,
        }}
      >
        MP3 • 320 Kbps • 44.1 kHz • Stereo
      </div>

      {/* ========== OVERLAY: Aux Display ========== */}
      <div 
        className="overlay-aux"
        style={{
          ...getOverlayStyle(overlays.aux_display),
          display: 'flex',
          alignItems: 'center',
          color: '#d52869',
          opacity: 0.8,
          fontSize: `${Math.max(7, 9 * scale)}px`,
          fontWeight: 'bold',
          letterSpacing: '1px',
          textShadow: '0 0 6px #d52869, 0 0 12px #d5286960',
          paddingLeft: `${8 * scale}px`,
        }}
      >
        {isShuffled ? '🔀 SHUFFLE • ' : ''}{isPlaying ? 'PLAYING' : isMuted ? 'MUTED' : 'READY'}
      </div>

      {/* ========== SLIDER: Progress Bar ========== */}
      <div 
        className="progress-bar-container"
        style={{
          ...getOverlayStyle(overlays.progress_bar),
          overflow: 'visible', // Permitir que la calavera se salga
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
        }}
        onClick={(e) => {
          if (!currentTrack || duration <= 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const clickX = e.clientX - rect.left;
          const percentage = clickX / rect.width;
          const newTime = percentage * duration;
          setCurrentTime(Math.max(0, Math.min(newTime, duration)));
          console.log(`📍 Seek to ${Math.round(percentage * 100)}%`);
        }}
      >
        {/* Fondo de la barra */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(213, 40, 105, 0.2)',
          borderRadius: `${2 * scale}px`,
        }} />
        {/* Progreso - usa duration del store (actualizada por AudioController) */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%',
          height: '100%',
          backgroundColor: '#d52869',
          borderRadius: `${2 * scale}px`,
          boxShadow: '0 0 10px #d52869, 0 0 20px #d5286980',
          transition: 'width 0.1s linear',
        }} />
        {/* Calavera slider - posicionada en el extremo del progreso */}
        <img 
          src={sliderSkull}
          alt="slider"
          style={{
            position: 'absolute',
            top: '50%',
            left: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%',
            transform: 'translate(-50%, -50%)',
            height: `${Math.max(20, 32 * scale)}px`,
            width: 'auto',
            imageRendering: 'pixelated',
            pointerEvents: 'none',
            transition: 'left 0.1s linear',
            filter: 'drop-shadow(0 0 4px #d52869)',
          }}
        />
      </div>

      {/* ========== SLIDER: Volume Bar ========== */}
      <div 
        className="volume-bar-container"
        style={{
          ...getOverlayStyle(overlays.volume_bar),
          overflow: 'visible', // Permitir que la calavera se salga
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const clickX = e.clientX - rect.left;
          const percentage = clickX / rect.width;
          setVolume(Math.max(0, Math.min(1, percentage)));
          console.log(`🔊 Volume: ${Math.round(percentage * 100)}%`);
        }}
      >
        {/* Fondo de la barra - gris si está muteado */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: isMuted ? 'rgba(100, 100, 100, 0.3)' : 'rgba(0, 255, 136, 0.2)',
          borderRadius: `${2 * scale}px`,
          transition: 'background-color 0.1s ease',
        }} />
        {/* Nivel de volumen - muestra 0 si está muteado */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${isMuted ? 0 : volume * 100}%`,
          height: '100%',
          backgroundColor: '#00ff88',
          borderRadius: `${2 * scale}px`,
          boxShadow: '0 0 10px #00ff88, 0 0 20px #00ff8880',
          transition: 'width 0.1s ease',
        }} />
        {/* Calavera slider - posicionada en el extremo del volumen (0 si muteado) */}
        <img 
          src={sliderSkull}
          alt="slider"
          style={{
            position: 'absolute',
            top: '50%',
            left: `${isMuted ? 0 : volume * 100}%`,
            transform: 'translate(-50%, -50%)',
            height: `${Math.max(20, 32 * scale)}px`,
            width: 'auto',
            imageRendering: 'pixelated',
            pointerEvents: 'none',
            transition: 'left 0.1s ease',
            filter: `drop-shadow(0 0 4px ${isMuted ? '#666' : '#00ff88'})`,
          }}
        />
      </div>

      {/* ========== OVERLAY: Playlist Area ========== */}
      <div 
        className="overlay-playlist"
        style={{
          ...getOverlayStyle(overlays.playlist_area),
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: `${4 * scale}px`,
        }}
      >
        {playlist.length === 0 ? (
          <div style={{
            color: '#d52869',
            fontSize: `${Math.max(8, 10 * scale)}px`,
            textAlign: 'center',
            paddingTop: `${20 * scale}px`,
            textShadow: '0 0 8px #d52869',
          }}>
            PLAYLIST EMPTY
          </div>
        ) : (
          playlist.map((track, index) => (
            <div
              key={track.id}
              onClick={() => handlePlaylistClick(index)}
              onDoubleClick={() => handlePlaylistDoubleClick(index)}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: `${2 * scale}px ${4 * scale}px`,
                marginBottom: `${1 * scale}px`,
                cursor: 'pointer',
                backgroundColor: selectedTrackIndex === index 
                  ? 'rgba(213, 40, 105, 0.3)' 
                  : currentTrack?.id === track.id 
                    ? 'rgba(213, 40, 105, 0.2)'
                    : 'transparent',
                borderLeft: currentTrack?.id === track.id 
                  ? `${2 * scale}px solid #d52869` 
                  : `${2 * scale}px solid transparent`,
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (selectedTrackIndex !== index && currentTrack?.id !== track.id) {
                  e.currentTarget.style.backgroundColor = 'rgba(213, 40, 105, 0.15)';
                }
              }}
              onMouseLeave={(e) => {
                if (selectedTrackIndex !== index && currentTrack?.id !== track.id) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
            >
              {/* INDEX - ARTIST - ALBUM - TITLE */}
              <span style={{
                flex: 1,
                color: '#d52869',
                fontSize: `${Math.max(9, 12 * scale)}px`,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                fontWeight: currentTrack?.id === track.id ? 'bold' : 'normal',
                textShadow: currentTrack?.id === track.id ? '0 0 8px #d52869, 0 0 15px #d5286980' : '0 0 4px #d5286950',
              }}>
                {(index + 1).toString().padStart(2, '0')} - {track.artist} - {track.album || 'Unknown'} - {track.title}
              </span>
              
              {/* Duration */}
              <span style={{
                marginLeft: `${8 * scale}px`,
                color: '#d52869',
                opacity: currentTrack?.id === track.id ? 1 : 0.7,
                fontSize: `${Math.max(9, 12 * scale)}px`,
                textAlign: 'right',
                flexShrink: 0,
                textShadow: currentTrack?.id === track.id ? '0 0 6px #d52869' : 'none',
              }}>
                {formatTime(track.duration)}
              </span>
            </div>
          ))
        )}
      </div>

      {/* ========== HOTSPOT LAYER ========== */}
      <HotspotLayer 
        hotspots={hotspotsData.hotspots}
        onHotspotClick={handleHotspotClick}
        baseWidth={BASE_SIZE}
        baseHeight={BASE_SIZE}
        debug={false}
      />
      </div>

      {/* ========== LIBRARY PANEL (lateral 800x800) ========== */}
      <LibraryPanel 
        isOpen={isLibraryOpen}
        onClose={async () => {
          setIsLibraryOpen(false);
          try {
            await invoke('collapse_window');
            console.log('📚 Library panel closed via X button');
          } catch (error) {
            console.error('Error collapsing window:', error);
          }
        }}
      />
    </div>
  );
};

export default MainWindow;
