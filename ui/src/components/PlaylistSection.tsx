/**
 * PlaylistSection.tsx
 * 
 * Sección media que muestra la lista de reproducción.
 * Combina un fondo pixel-art con una lista interactiva de pistas.
 */

import { useRef, useEffect } from 'react';
import { usePlayerStore } from '../store/usePlayerStore';
import type { Track } from '../store/usePlayerStore';

// Dimensiones base del diseño de la playlist (para futura implementación de escalado)
// const BASE_WIDTH = 500;
// const BASE_HEIGHT = 250;

/**
 * PlaylistSection - Lista de reproducción interactiva
 * 
 * Características:
 * - Muestra índice, título y duración de cada pista
 * - Click simple selecciona la pista
 * - Doble click reproduce la pista
 * - Resalta la pista actualmente seleccionada/reproduciendo
 */
export const PlaylistSection: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Estado global
  const { 
    playlist, 
    currentTrack, 
    selectedTrackIndex,
    selectTrack,
    playTrackAtIndex 
  } = usePlayerStore();

  /**
   * Efecto para manejar eventos del contenedor si es necesario en el futuro
   */
  useEffect(() => {
    // Placeholder para futuras funcionalidades que requieran el containerRef
    const container = containerRef.current;
    if (container) {
      // Reservado para futura implementación
    }
  }, []);

  /**
   * Maneja click simple en una pista (seleccionar)
   */
  const handleTrackClick = (index: number, track: Track) => {
    selectTrack(index);
    console.log(`📋 Selected track ${index + 1}: ${track.title}`);
  };

  /**
   * Maneja doble click en una pista (reproducir)
   */
  const handleTrackDoubleClick = (index: number, track: Track) => {
    playTrackAtIndex(index);
    console.log(`▶️ Playing track ${index + 1}: ${track.title}`);
  };

  /**
   * Formatea la duración en formato MM:SS
   */
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  /**
   * Formatea el índice con padding (01, 02, 03...)
   */
  const formatIndex = (index: number): string => {
    return (index + 1).toString().padStart(2, '0');
  };

  return (
    <section 
      ref={containerRef}
      className="playlist-section"
      style={{
        position: 'relative',
        width: '100%',
        height: '250px', // Altura fija para la sección de playlist
        overflow: 'hidden',
        backgroundColor: '#0f0f23',
      }}
    >
      {/* Fondo pixel-art de la playlist */}
      <div 
        className="playlist-background"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: `
            linear-gradient(180deg, 
              #0f0f23 0%, 
              #1a1a2e 50%, 
              #0f0f23 100%
            )
          `,
          // Patrón de líneas horizontales estilo retro
          backgroundImage: `
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 1px,
              rgba(233, 69, 96, 0.05) 1px,
              rgba(233, 69, 96, 0.05) 2px
            )
          `,
          imageRendering: 'pixelated',
        }}
      />

      {/* Título de la sección */}
      <div 
        className="playlist-header"
        style={{
          position: 'relative',
          padding: '10px 15px',
          borderBottom: '2px solid #e94560',
          color: '#e94560',
          fontFamily: '"Press Start 2P", "Courier New", monospace',
          fontSize: '10px',
          textShadow: '1px 1px 0 #000',
          zIndex: 10,
        }}
      >
        PLAYLIST [{playlist.length} TRACKS]
      </div>

      {/* Lista de pistas con scroll */}
      <div 
        className="playlist-tracks"
        style={{
          position: 'relative',
          height: 'calc(100% - 40px)',
          overflowY: 'auto',
          overflowX: 'hidden',
          zIndex: 10,
          // Estilo del scrollbar personalizado
          scrollbarWidth: 'thin',
          scrollbarColor: '#e94560 #1a1a2e',
        }}
      >
        {playlist.map((track, index) => {
          // Determinar si esta pista está seleccionada o reproduciéndose
          const isSelected = selectedTrackIndex === index;
          const isPlaying = currentTrack?.id === track.id;
          
          return (
            <div
              key={track.id}
              className="playlist-track-item"
              onClick={() => handleTrackClick(index, track)}
              onDoubleClick={() => handleTrackDoubleClick(index, track)}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 15px',
                cursor: 'pointer',
                // Estilos según estado
                backgroundColor: isPlaying 
                  ? 'rgba(233, 69, 96, 0.3)' 
                  : isSelected 
                    ? 'rgba(233, 69, 96, 0.15)' 
                    : 'transparent',
                borderLeft: isPlaying 
                  ? '3px solid #e94560' 
                  : '3px solid transparent',
                transition: 'background-color 0.15s ease',
                // Hover effect
                ...(isSelected || isPlaying ? {} : {
                  ':hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  }
                }),
              }}
              onMouseEnter={(e) => {
                if (!isSelected && !isPlaying) {
                  (e.currentTarget as HTMLDivElement).style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected && !isPlaying) {
                  (e.currentTarget as HTMLDivElement).style.backgroundColor = 'transparent';
                }
              }}
            >
              {/* Índice de la pista */}
              <span 
                style={{
                  width: '30px',
                  color: isPlaying ? '#00ff88' : '#666',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '10px',
                  flexShrink: 0,
                }}
              >
                {isPlaying ? '▶' : formatIndex(index)}
              </span>

              {/* Título de la pista */}
              <span 
                style={{
                  flex: 1,
                  color: isPlaying ? '#e94560' : isSelected ? '#fff' : '#ccc',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '9px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  paddingRight: '10px',
                }}
              >
                {track.title}
              </span>

              {/* Artista */}
              <span 
                style={{
                  width: '120px',
                  color: '#666',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '8px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  paddingRight: '10px',
                  flexShrink: 0,
                }}
              >
                {track.artist}
              </span>

              {/* Duración */}
              <span 
                style={{
                  width: '50px',
                  textAlign: 'right',
                  color: isPlaying ? '#00ff88' : '#888',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '9px',
                  flexShrink: 0,
                }}
              >
                {formatDuration(track.duration)}
              </span>
            </div>
          );
        })}

        {/* Mensaje cuando la playlist está vacía */}
        {playlist.length === 0 && (
          <div 
            style={{
              padding: '40px 20px',
              textAlign: 'center',
              color: '#666',
              fontFamily: '"Press Start 2P", "Courier New", monospace',
              fontSize: '10px',
            }}
          >
            NO TRACKS IN PLAYLIST
            <br />
            <span style={{ fontSize: '8px', marginTop: '10px', display: 'block' }}>
              Add tracks from the manager below
            </span>
          </div>
        )}
      </div>
    </section>
  );
};

export default PlaylistSection;

