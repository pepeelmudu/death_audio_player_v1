/**
 * index.ts
 * 
 * Archivo barrel para exportar todos los componentes.
 * Facilita las importaciones desde otros archivos.
 */

// Componentes de secciones
export { PlayerSection } from './PlayerSection';
export { PlaylistSection } from './PlaylistSection';
export { ManagerSection } from './ManagerSection';
export { HotspotLayer } from './HotspotLayer';
export type { Hotspot, HotspotData } from './HotspotLayer';
export { LibraryPanel } from './LibraryPanel';

// Componentes de ventanas
export { MainWindow, SearchWindow, LibraryWindow } from './windows';
