/**
 * PlayerSection.tsx
 * 
 * DEPRECATED: Este componente ya no se usa directamente.
 * MainWindow ahora renderiza los overlays y hotspots directamente.
 * Se mantiene por compatibilidad pero puede ser eliminado.
 */

import React from 'react';
import { usePlayerStore } from '../store/usePlayerStore';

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
 * PlayerSection - Componente legacy para mostrar info del reproductor
 * @deprecated Use MainWindow overlays instead
 */
export const PlayerSection: React.FC = () => {
  const { currentTrack, isPlaying } = usePlayerStore();

  return (
    <section 
      className="player-section"
      style={{
        position: 'relative',
        width: '100%',
        height: '200px',
        overflow: 'hidden',
        backgroundColor: '#1a1a2e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: '"Courier New", Consolas, monospace',
      }}
    >
      <div style={{ textAlign: 'center', color: '#666' }}>
        <div style={{ marginBottom: '10px', color: isPlaying ? '#00ff88' : '#888' }}>
          {isPlaying ? '▶ PLAYING' : '⏸ STOPPED'}
        </div>
        {currentTrack ? (
          <>
            <div style={{ color: '#e94560', fontSize: '14px' }}>{currentTrack.title}</div>
            <div style={{ color: '#888', fontSize: '12px' }}>{currentTrack.artist}</div>
            <div style={{ color: '#666', fontSize: '10px' }}>{formatTime(currentTrack.duration)}</div>
          </>
        ) : (
          <div>NO TRACK LOADED</div>
        )}
      </div>
    </section>
  );
};

export default PlayerSection;
