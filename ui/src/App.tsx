/**
 * App.tsx
 * 
 * Componente raíz de la aplicación Death Audio Player.
 * Detecta qué ventana debe renderizar basándose en el parámetro URL.
 */

import { useEffect, useState } from 'react';
import { MainWindow, SearchWindow, LibraryWindow } from './components/windows';
import { AudioController } from './components/AudioController';
import './App.css';

type WindowType = 'main' | 'search' | 'library';

function getWindowType(): WindowType {
  const params = new URLSearchParams(window.location.search);
  const windowParam = params.get('window');
  
  if (windowParam === 'search') return 'search';
  if (windowParam === 'library') return 'library';
  return 'main';
}

function App() {
  const [windowType, setWindowType] = useState<WindowType>('main');

  useEffect(() => {
    const type = getWindowType();
    setWindowType(type);
    console.log(`🪟 Window type: ${type}`);
  }, []);

  return (
    <div className="app-root">
      {windowType === 'main' && <AudioController />}
      {windowType === 'main' && <MainWindow />}
      {windowType === 'search' && <SearchWindow />}
      {windowType === 'library' && <LibraryWindow />}
    </div>
  );
}

export default App;
