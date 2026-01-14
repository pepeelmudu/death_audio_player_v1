/**
 * ManagerSection.tsx
 * 
 * Sección inferior que maneja descargas y gestión de archivos.
 * Esta sección es flexible y ocupa el espacio restante de la ventana.
 */

import { useRef, useEffect } from 'react';
import { usePlayerStore } from '../store/usePlayerStore';
import type { Download } from '../store/usePlayerStore';

/**
 * ManagerSection - Gestión de descargas y archivos
 * 
 * Características:
 * - Muestra descargas en progreso
 * - Permite agregar nuevas descargas (placeholder)
 * - Área flexible que se expande para llenar el espacio disponible
 */
export const ManagerSection: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Estado global de descargas
  const { downloads, addDownload } = usePlayerStore();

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
   * Simula agregar una descarga de prueba
   * TODO: Implementar descarga real con Tauri
   */
  const handleAddTestDownload = () => {
    const testDownload: Download = {
      id: `download-${Date.now()}`,
      url: 'https://example.com/test-track.mp3',
      progress: 0,
      status: 'downloading',
      filename: `test-track-${Math.floor(Math.random() * 1000)}.mp3`,
    };
    
    addDownload(testDownload);
    console.log(`📥 Added download: ${testDownload.filename}`);
    
    // Simular progreso de descarga
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        console.log(`✅ Download complete: ${testDownload.filename}`);
      }
      // Nota: En una implementación real, esto actualizaría el store
    }, 500);
  };

  /**
   * Obtiene el color según el estado de la descarga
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

  /**
   * Obtiene el texto del estado
   */
  const getStatusText = (status: Download['status']): string => {
    switch (status) {
      case 'pending': return 'PENDING';
      case 'downloading': return 'DOWNLOADING';
      case 'completed': return 'COMPLETE';
      case 'error': return 'ERROR';
      default: return 'UNKNOWN';
    }
  };

  return (
    <section 
      ref={containerRef}
      className="manager-section"
      style={{
        position: 'relative',
        width: '100%',
        flex: 1, // Ocupa el espacio restante
        minHeight: '150px',
        overflow: 'hidden',
        backgroundColor: '#0a0a1a',
      }}
    >
      {/* Fondo pixel-art del manager */}
      <div 
        className="manager-background"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: `
            linear-gradient(180deg, 
              #0a0a1a 0%, 
              #0f0f23 50%, 
              #0a0a1a 100%
            )
          `,
          // Patrón de grid estilo terminal
          backgroundImage: `
            linear-gradient(rgba(233, 69, 96, 0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(233, 69, 96, 0.03) 1px, transparent 1px)
          `,
          backgroundSize: '20px 20px',
          imageRendering: 'pixelated',
        }}
      />

      {/* Título de la sección */}
      <div 
        className="manager-header"
        style={{
          position: 'relative',
          padding: '10px 15px',
          borderBottom: '2px solid #e94560',
          color: '#e94560',
          fontFamily: '"Press Start 2P", "Courier New", monospace',
          fontSize: '10px',
          textShadow: '1px 1px 0 #000',
          zIndex: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span>DOWNLOAD MANAGER</span>
        
        {/* Botón para agregar descarga de prueba */}
        <button
          onClick={handleAddTestDownload}
          style={{
            backgroundColor: 'transparent',
            border: '2px solid #e94560',
            color: '#e94560',
            padding: '4px 8px',
            fontFamily: '"Press Start 2P", "Courier New", monospace',
            fontSize: '8px',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            (e.target as HTMLButtonElement).style.backgroundColor = '#e94560';
            (e.target as HTMLButtonElement).style.color = '#000';
          }}
          onMouseLeave={(e) => {
            (e.target as HTMLButtonElement).style.backgroundColor = 'transparent';
            (e.target as HTMLButtonElement).style.color = '#e94560';
          }}
        >
          + ADD TEST
        </button>
      </div>

      {/* Lista de descargas */}
      <div 
        className="manager-downloads"
        style={{
          position: 'relative',
          height: 'calc(100% - 40px)',
          overflowY: 'auto',
          overflowX: 'hidden',
          zIndex: 10,
          padding: '10px 15px',
          scrollbarWidth: 'thin',
          scrollbarColor: '#e94560 #1a1a2e',
        }}
      >
        {downloads.map((download) => (
          <div
            key={download.id}
            className="download-item"
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: '10px',
              marginBottom: '8px',
              backgroundColor: 'rgba(26, 26, 46, 0.8)',
              border: '1px solid rgba(233, 69, 96, 0.3)',
            }}
          >
            {/* Fila superior: nombre y estado */}
            <div 
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
              }}
            >
              <span 
                style={{
                  color: '#ccc',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '8px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1,
                }}
              >
                {download.filename}
              </span>
              
              <span 
                style={{
                  color: getStatusColor(download.status),
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: '7px',
                  marginLeft: '10px',
                }}
              >
                {getStatusText(download.status)}
              </span>
            </div>

            {/* Barra de progreso */}
            <div 
              style={{
                width: '100%',
                height: '8px',
                backgroundColor: '#0a0a1a',
                border: '1px solid #333',
              }}
            >
              <div 
                style={{
                  width: `${download.progress}%`,
                  height: '100%',
                  backgroundColor: getStatusColor(download.status),
                  transition: 'width 0.3s ease',
                  imageRendering: 'pixelated',
                }}
              />
            </div>

            {/* Porcentaje */}
            <div 
              style={{
                marginTop: '4px',
                textAlign: 'right',
                color: '#666',
                fontFamily: '"Press Start 2P", "Courier New", monospace',
                fontSize: '7px',
              }}
            >
              {Math.round(download.progress)}%
            </div>
          </div>
        ))}

        {/* Mensaje cuando no hay descargas */}
        {downloads.length === 0 && (
          <div 
            style={{
              padding: '30px 20px',
              textAlign: 'center',
              color: '#444',
              fontFamily: '"Press Start 2P", "Courier New", monospace',
              fontSize: '9px',
            }}
          >
            NO ACTIVE DOWNLOADS
            <br />
            <span style={{ fontSize: '7px', marginTop: '10px', display: 'block', color: '#333' }}>
              Click "+ ADD TEST" to simulate a download
            </span>
          </div>
        )}
      </div>
    </section>
  );
};

export default ManagerSection;

