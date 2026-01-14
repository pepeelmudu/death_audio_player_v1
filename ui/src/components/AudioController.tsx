/**
 * AudioController.tsx
 * 
 * Componente invisible que controla la reproducción de audio real.
 * Escucha el estado de Zustand y controla un HTMLAudioElement.
 * Usa convertFileSrc de Tauri para convertir rutas locales a URLs reproducibles.
 */

import { useEffect, useRef, useCallback } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { usePlayerStore } from '../store/usePlayerStore';

export const AudioController: React.FC = () => {
  // Referencia al elemento de audio
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  // Estado del store
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isMuted = usePlayerStore((state) => state.isMuted);
  const volume = usePlayerStore((state) => state.volume);
  const currentTime = usePlayerStore((state) => state.currentTime);
  
  // Acciones del store
  const setCurrentTime = usePlayerStore((state) => state.setCurrentTime);
  const setDuration = usePlayerStore((state) => state.setDuration);
  const setIsPlaying = usePlayerStore((state) => state.setIsPlaying);
  const playNext = usePlayerStore((state) => state.playNext);
  
  // Referencia para evitar loops de actualización de tiempo
  const isSeekingRef = useRef(false);
  const lastTrackIdRef = useRef<string | null>(null);
  
  // Crear elemento de audio al montar
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;
    
    // Event listeners
    audio.addEventListener('loadedmetadata', () => {
      console.log(`🎵 Audio loaded: duration = ${audio.duration}s`);
      setDuration(audio.duration);
    });
    
    audio.addEventListener('timeupdate', () => {
      if (!isSeekingRef.current) {
        setCurrentTime(audio.currentTime);
      }
    });
    
    audio.addEventListener('ended', () => {
      console.log('🎵 Track ended, playing next...');
      playNext();
    });
    
    audio.addEventListener('error', (e) => {
      console.error('🔴 Audio error:', e);
      console.error('Audio src:', audio.src);
    });
    
    audio.addEventListener('canplay', () => {
      console.log('✅ Audio can play');
    });
    
    // Cleanup
    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, [setCurrentTime, setDuration, playNext]);
  
  // Cambiar fuente de audio cuando cambia el track
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    if (currentTrack && currentTrack.path) {
      // Solo cambiar si es un track diferente
      if (lastTrackIdRef.current !== currentTrack.id) {
        lastTrackIdRef.current = currentTrack.id;
        
        // Convertir ruta local a URL reproducible usando Tauri
        const audioUrl = convertFileSrc(currentTrack.path);
        console.log(`🎵 Loading track: ${currentTrack.title}`);
        console.log(`📂 Path: ${currentTrack.path}`);
        console.log(`🔗 URL: ${audioUrl}`);
        
        audio.src = audioUrl;
        audio.load();
        
        // Si isPlaying es true, reproducir automáticamente
        if (isPlaying) {
          audio.play().catch(err => {
            console.error('Failed to play:', err);
          });
        }
      }
    } else {
      // No hay track, pausar y limpiar
      audio.pause();
      audio.src = '';
      lastTrackIdRef.current = null;
    }
  }, [currentTrack, isPlaying]);
  
  // Controlar play/pause
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    
    if (isPlaying) {
      audio.play().catch(err => {
        console.error('Failed to play:', err);
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, setIsPlaying]);
  
  // Controlar volumen
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);
  
  // Manejar seek (cuando el usuario hace clic en la barra de progreso)
  const handleSeek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    
    isSeekingRef.current = true;
    audio.currentTime = time;
    
    // Resetear flag después de un pequeño delay
    setTimeout(() => {
      isSeekingRef.current = false;
    }, 100);
  }, []);
  
  // Detectar cambios en currentTime desde el store (seek desde UI)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    
    // Solo hacer seek si la diferencia es significativa (> 1 segundo)
    // Esto evita loops cuando el audio actualiza el tiempo
    const diff = Math.abs(audio.currentTime - currentTime);
    if (diff > 1) {
      handleSeek(currentTime);
    }
  }, [currentTime, handleSeek]);
  
  // Este componente no renderiza nada visible
  return null;
};

export default AudioController;
