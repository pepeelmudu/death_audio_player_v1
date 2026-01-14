/**
 * HotspotLayer.tsx
 * 
 * Componente que renderiza una capa de hotspots invisibles sobre una sección.
 * Los hotspots se definen en archivos JSON y permiten crear áreas clickeables
 * sobre las imágenes de fondo pixel-art.
 * 
 * Escala automáticamente según el tamaño de la ventana manteniendo
 * las coordenadas relativas al diseño base de 800x800.
 */

import React, { useEffect, useState, useCallback } from 'react';

/**
 * Interfaz que define la estructura de un hotspot individual
 */
export interface Hotspot {
  id: string;        // Identificador único del hotspot
  label: string;     // Etiqueta descriptiva (para accesibilidad)
  x: number;         // Posición X en píxeles (base 800x800)
  y: number;         // Posición Y en píxeles (base 800x800)
  w: number;         // Ancho del área clickeable
  h: number;         // Alto del área clickeable
  action: string;    // Acción asociada al hotspot
}

/**
 * Interfaz para la estructura del archivo JSON de hotspots
 */
export interface HotspotData {
  section: string;
  description: string;
  hotspots: Hotspot[];
}

/**
 * Props del componente HotspotLayer
 */
interface HotspotLayerProps {
  hotspots: Hotspot[];                    // Array de hotspots a renderizar
  onHotspotClick: (hotspotId: string) => void;  // Callback con el ID del hotspot
  baseWidth?: number;                     // Ancho base del diseño original (default 800)
  baseHeight?: number;                    // Alto base del diseño original (default 800)
  debug?: boolean;                        // Mostrar hotspots visualmente para debug
}

/**
 * HotspotLayer - Capa de áreas clickeables invisibles
 * 
 * Este componente crea botones absolutamente posicionados sobre el contenedor padre.
 * Los hotspots son invisibles por defecto pero pueden mostrarse en modo debug.
 * Las posiciones se escalan proporcionalmente al tamaño del contenedor.
 */
export const HotspotLayer: React.FC<HotspotLayerProps> = ({
  hotspots,
  onHotspotClick,
  baseWidth = 800,
  baseHeight = 800,
  debug = false,
}) => {
  const [containerSize, setContainerSize] = useState({ width: baseWidth, height: baseHeight });

  // Observar cambios de tamaño del contenedor
  const updateSize = useCallback(() => {
    // Usar el tamaño de la ventana ya que el contenedor es 100vmin
    const size = Math.min(window.innerWidth, window.innerHeight);
    setContainerSize({ width: size, height: size });
  }, []);

  useEffect(() => {
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [updateSize]);

  // Calcular factor de escala (ventana cuadrada, escala uniforme)
  const scale = containerSize.width / baseWidth;

  /**
   * Maneja el click en un hotspot
   * Previene la propagación del evento y ejecuta el callback
   */
  const handleClick = (hotspot: Hotspot, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Log del hotspot clickeado para debugging
    console.log(`🎯 Hotspot clicked: ${hotspot.id} (${hotspot.action})`);
    
    onHotspotClick(hotspot.id);
  };

  return (
    <div 
      className="hotspot-layer"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none', // Permite clicks pasen a través excepto en hotspots
        zIndex: 100,
      }}
    >
      {hotspots.map((hotspot) => (
        <button
          key={hotspot.id}
          className="hotspot-button"
          aria-label={hotspot.label}
          title={debug ? `${hotspot.id}: ${hotspot.action}` : undefined}
          onClick={(e) => handleClick(hotspot, e)}
          style={{
            position: 'absolute',
            // Escalar posición y tamaño según el contenedor
            left: `${hotspot.x * scale}px`,
            top: `${hotspot.y * scale}px`,
            width: `${hotspot.w * scale}px`,
            height: `${hotspot.h * scale}px`,
            // Estilo invisible por defecto, visible en modo debug
            backgroundColor: debug ? 'rgba(255, 0, 0, 0.3)' : 'transparent',
            border: debug ? '2px solid red' : 'none',
            cursor: 'pointer',
            pointerEvents: 'auto', // Habilitar clicks en este elemento
            padding: 0,
            margin: 0,
            outline: 'none',
            // Transición suave para hover
            transition: 'background-color 0.2s ease',
          }}
          onMouseEnter={(e) => {
            if (!debug) {
              // Efecto hover sutil incluso cuando no está en modo debug
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
            }
          }}
          onMouseLeave={(e) => {
            if (!debug) {
              (e.target as HTMLButtonElement).style.backgroundColor = 'transparent';
            }
          }}
        />
      ))}
    </div>
  );
};

export default HotspotLayer;
