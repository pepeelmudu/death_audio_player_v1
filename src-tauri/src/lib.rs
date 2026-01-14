// Death Audio Player - Tauri Backend Library
// Este archivo contiene la lógica principal del backend de Tauri
// Gestiona múltiples ventanas: Main, Search/Downloads, Library
// Implementa aspect ratio 1:1 (cuadrado) forzado en todas las ventanas
// Incluye escaneo de biblioteca de música y configuración persistente

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, Listener, Emitter};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::path::{Path, PathBuf};
use std::fs;
use serde::{Deserialize, Serialize};
use walkdir::WalkDir;

/// Estado global para rastrear las ventanas abiertas y sus posiciones
struct WindowState {
    /// Posición X de la última ventana abierta (para posicionar la siguiente a la derecha)
    last_window_x: i32,
    /// Posición Y base para todas las ventanas
    base_y: i32,
}

impl Default for WindowState {
    fn default() -> Self {
        Self {
            last_window_x: 100,
            base_y: 100,
        }
    }
}

/// Tamaño de las ventanas (cuadradas) - 800x800
const WINDOW_SIZE: u32 = 800;
/// Espacio entre ventanas cuando se posicionan horizontalmente
const WINDOW_GAP: i32 = 20;

/// Extensiones de audio soportadas
const AUDIO_EXTENSIONS: &[&str] = &["mp3", "wav", "flac", "ogg", "m4a"];

/// Ruta por defecto de la biblioteca de música
const DEFAULT_LIBRARY_PATH: &str = r"C:\Users\lucas\Documents\Cursor\death_audio_player_v1_music";

// ============================================================================
// CONFIGURACIÓN PERSISTENTE
// ============================================================================

/// Estructura de configuración de la aplicación
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    /// Ruta a la carpeta de la biblioteca de música
    pub library_path: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            library_path: DEFAULT_LIBRARY_PATH.to_string(),
        }
    }
}

/// Estructura para representar una pista de audio escaneada
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioTrack {
    pub id: String,
    pub path: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration: Option<f64>,
}

/// Obtiene la ruta del archivo de configuración
fn get_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    
    // Crear directorio si no existe
    if !app_data_dir.exists() {
        fs::create_dir_all(&app_data_dir)
            .map_err(|e| format!("Failed to create app data dir: {}", e))?;
    }
    
    Ok(app_data_dir.join("config.json"))
}

/// Lee la configuración desde el archivo
fn read_config(app: &AppHandle) -> Result<AppConfig, String> {
    let config_path = get_config_path(app)?;
    
    if config_path.exists() {
        let content = fs::read_to_string(&config_path)
            .map_err(|e| format!("Failed to read config: {}", e))?;
        serde_json::from_str(&content)
            .map_err(|e| format!("Failed to parse config: {}", e))
    } else {
        // Retornar configuración por defecto si no existe
        Ok(AppConfig::default())
    }
}

/// Guarda la configuración en el archivo
fn write_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    let config_path = get_config_path(app)?;
    let content = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {}", e))?;
    fs::write(&config_path, content)
        .map_err(|e| format!("Failed to write config: {}", e))
}

// ============================================================================
// COMANDOS TAURI - CONFIGURACIÓN
// ============================================================================

/// Obtiene la configuración actual de la aplicación
#[tauri::command]
fn get_config(app: AppHandle) -> Result<AppConfig, String> {
    read_config(&app)
}

/// Establece la ruta de la biblioteca de música
#[tauri::command]
fn set_library_path(app: AppHandle, path: String) -> Result<AppConfig, String> {
    let mut config = read_config(&app)?;
    config.library_path = path;
    write_config(&app, &config)?;
    Ok(config)
}

// ============================================================================
// COMANDOS TAURI - ESCANEO DE BIBLIOTECA
// ============================================================================

/// Escanea recursivamente una carpeta en busca de archivos de audio
/// Si no se proporciona path, usa el de la configuración
#[tauri::command]
fn scan_library(app: AppHandle, path: Option<String>) -> Result<Vec<AudioTrack>, String> {
    // Obtener la ruta a escanear
    let scan_path = match path {
        Some(p) => p,
        None => {
            let config = read_config(&app)?;
            config.library_path
        }
    };
    
    let scan_path = Path::new(&scan_path);
    
    // Verificar que la carpeta existe
    if !scan_path.exists() {
        return Err(format!("Library path does not exist: {}", scan_path.display()));
    }
    
    if !scan_path.is_dir() {
        return Err(format!("Library path is not a directory: {}", scan_path.display()));
    }
    
    let mut tracks: Vec<AudioTrack> = Vec::new();
    let mut id_counter: u64 = 1;
    
    // Escanear recursivamente
    for entry in WalkDir::new(scan_path)
        .follow_links(true)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        let path = entry.path();
        
        // Solo procesar archivos
        if !path.is_file() {
            continue;
        }
        
        // Verificar extensión
        if let Some(ext) = path.extension() {
            let ext_lower = ext.to_string_lossy().to_lowercase();
            
            if AUDIO_EXTENSIONS.contains(&ext_lower.as_str()) {
                // Extraer título del nombre del archivo (sin extensión)
                let title = path.file_stem()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_else(|| "Unknown".to_string());
                
                // Intentar extraer artista/álbum de la estructura de carpetas
                // Estructura esperada: .../Artist/Album/track.mp3
                let mut artist: Option<String> = None;
                let mut album: Option<String> = None;
                
                if let Some(parent) = path.parent() {
                    album = parent.file_name()
                        .map(|s| s.to_string_lossy().to_string());
                    
                    if let Some(grandparent) = parent.parent() {
                        // Solo usar como artista si no es la raíz de la biblioteca
                        if grandparent != scan_path {
                            artist = grandparent.file_name()
                                .map(|s| s.to_string_lossy().to_string());
                        }
                    }
                }
                
                tracks.push(AudioTrack {
                    id: format!("track_{}", id_counter),
                    path: path.to_string_lossy().to_string(),
                    title,
                    artist,
                    album,
                    duration: None, // Se puede obtener con metadata de audio más adelante
                });
                
                id_counter += 1;
            }
        }
    }
    
    // Ordenar por path para consistencia
    tracks.sort_by(|a, b| a.path.cmp(&b.path));
    
    println!("📁 Scanned library: found {} tracks", tracks.len());
    
    Ok(tracks)
}

/// Estructura para representar una carpeta/álbum
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FolderInfo {
    pub name: String,
    pub path: String,
    pub track_count: usize,
    pub is_album: bool,
}

/// Lista las subcarpetas de un directorio (para navegación por álbumes)
#[tauri::command]
fn list_folders(path: String) -> Result<Vec<FolderInfo>, String> {
    let dir_path = Path::new(&path);
    
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Path does not exist or is not a directory: {}", path));
    }
    
    let mut folders: Vec<FolderInfo> = Vec::new();
    
    // Leer entradas del directorio
    let entries = fs::read_dir(dir_path)
        .map_err(|e| format!("Failed to read directory: {}", e))?;
    
    for entry in entries.filter_map(|e| e.ok()) {
        let entry_path = entry.path();
        
        if entry_path.is_dir() {
            let name = entry_path.file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| "Unknown".to_string());
            
            // Contar archivos de audio en esta carpeta (no recursivo)
            let track_count = fs::read_dir(&entry_path)
                .map(|entries| {
                    entries.filter_map(|e| e.ok())
                        .filter(|e| {
                            if let Some(ext) = e.path().extension() {
                                let ext_lower = ext.to_string_lossy().to_lowercase();
                                AUDIO_EXTENSIONS.contains(&ext_lower.as_str())
                            } else {
                                false
                            }
                        })
                        .count()
                })
                .unwrap_or(0);
            
            // Es un álbum si tiene archivos de audio directamente
            let is_album = track_count > 0;
            
            folders.push(FolderInfo {
                name,
                path: entry_path.to_string_lossy().to_string(),
                track_count,
                is_album,
            });
        }
    }
    
    // Ordenar alfabéticamente
    folders.sort_by(|a, b| a.name.cmp(&b.name));
    
    Ok(folders)
}

/// Escanea solo una carpeta específica (no recursivo) para obtener tracks
#[tauri::command]
fn scan_folder(path: String) -> Result<Vec<AudioTrack>, String> {
    let dir_path = Path::new(&path);
    
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Path does not exist or is not a directory: {}", path));
    }
    
    let mut tracks: Vec<AudioTrack> = Vec::new();
    let mut id_counter: u64 = 1;
    
    // Obtener nombre del álbum (carpeta actual) y artista (carpeta padre)
    let album = dir_path.file_name()
        .map(|s| s.to_string_lossy().to_string());
    let artist = dir_path.parent()
        .and_then(|p| p.file_name())
        .map(|s| s.to_string_lossy().to_string());
    
    // Leer archivos de la carpeta
    let entries = fs::read_dir(dir_path)
        .map_err(|e| format!("Failed to read directory: {}", e))?;
    
    for entry in entries.filter_map(|e| e.ok()) {
        let entry_path = entry.path();
        
        if !entry_path.is_file() {
            continue;
        }
        
        if let Some(ext) = entry_path.extension() {
            let ext_lower = ext.to_string_lossy().to_lowercase();
            
            if AUDIO_EXTENSIONS.contains(&ext_lower.as_str()) {
                let title = entry_path.file_stem()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_else(|| "Unknown".to_string());
                
                tracks.push(AudioTrack {
                    id: format!("track_{}", id_counter),
                    path: entry_path.to_string_lossy().to_string(),
                    title,
                    artist: artist.clone(),
                    album: album.clone(),
                    duration: None,
                });
                
                id_counter += 1;
            }
        }
    }
    
    // Ordenar por nombre de archivo
    tracks.sort_by(|a, b| a.title.cmp(&b.title));
    
    Ok(tracks)
}

// ============================================================================
// COMANDOS PARA COMUNICACIÓN ENTRE VENTANAS
// ============================================================================

/// Payload para añadir track a playlist
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddToPlaylistPayload {
    pub track: AudioTrack,
}

/// Payload para reproducir track
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayTrackPayload {
    pub track: AudioTrack,
    pub add_album_tracks: Option<Vec<AudioTrack>>,
}

/// Emite evento a la ventana principal para añadir track a playlist
#[tauri::command]
fn emit_add_to_playlist(app: AppHandle, track: AudioTrack) -> Result<(), String> {
    println!("📤 Emitting add_to_playlist for: {}", track.title);
    
    // Emitir a la ventana principal
    if let Some(main_window) = app.get_webview_window("main") {
        main_window.emit("add_to_playlist", AddToPlaylistPayload { track })
            .map_err(|e| e.to_string())?;
    }
    
    Ok(())
}

/// Emite evento a la ventana principal para reproducir track
#[tauri::command]
fn emit_play_track(app: AppHandle, track: AudioTrack, album_tracks: Option<Vec<AudioTrack>>) -> Result<(), String> {
    println!("📤 Emitting play_track for: {}", track.title);
    
    // Emitir a la ventana principal
    if let Some(main_window) = app.get_webview_window("main") {
        main_window.emit("play_track", PlayTrackPayload { 
            track, 
            add_album_tracks: album_tracks 
        }).map_err(|e| e.to_string())?;
    }
    
    Ok(())
}

/// Guard flag para prevenir loops de resize
/// Usamos AtomicBool para thread-safety
static RESIZE_GUARD: AtomicBool = AtomicBool::new(false);

/// Configura el listener de resize para mantener aspect ratio 1:1 en una ventana
fn setup_aspect_ratio_listener(window: &tauri::WebviewWindow) {
    let window_clone = window.clone();
    
    window.listen("tauri://resize", move |_event| {
        // Verificar si ya estamos procesando un resize (evitar loop)
        if RESIZE_GUARD.swap(true, Ordering::SeqCst) {
            return;
        }
        
        // Obtener tamaño actual
        if let Ok(size) = window_clone.inner_size() {
            let width = size.width;
            let height = size.height;
            
            // Solo ajustar si no es cuadrado
            if width != height {
                // Usar el mayor de los dos para mantener el tamaño
                let new_size = width.max(height);
                
                // Aplicar nuevo tamaño cuadrado
                let _ = window_clone.set_size(tauri::Size::Physical(
                    tauri::PhysicalSize::new(new_size, new_size)
                ));
            }
        }
        
        // Liberar el guard después de un pequeño delay
        // Usamos spawn para no bloquear
        let guard_reset = || {
            std::thread::sleep(std::time::Duration::from_millis(50));
            RESIZE_GUARD.store(false, Ordering::SeqCst);
        };
        std::thread::spawn(guard_reset);
    });
}

/// Comando para abrir la ventana de búsqueda/descargas
/// Si ya está abierta, la enfoca en lugar de crear una nueva
#[tauri::command]
async fn open_search_window(app: AppHandle, state: tauri::State<'_, Mutex<WindowState>>) -> Result<(), String> {
    let window_label = "search";
    
    // Verificar si la ventana ya existe
    if let Some(window) = app.get_webview_window(window_label) {
        // La ventana existe, enfocarla
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }
    
    // Calcular posición para la nueva ventana
    let (x, y) = {
        let mut state = state.lock().map_err(|e| e.to_string())?;
        let x = state.last_window_x + WINDOW_SIZE as i32 + WINDOW_GAP;
        state.last_window_x = x;
        (x, state.base_y)
    };
    
    // Crear nueva ventana de búsqueda
    let window = WebviewWindowBuilder::new(
        &app,
        window_label,
        WebviewUrl::App("/?window=search".into())
    )
    .title("Search & Downloads")
    .inner_size(WINDOW_SIZE as f64, WINDOW_SIZE as f64)
    .position(x as f64, y as f64)
    .resizable(true)
    .decorations(true)
    .build()
    .map_err(|e| e.to_string())?;
    
    // Configurar listener para mantener aspect ratio 1:1
    setup_aspect_ratio_listener(&window);
    
    Ok(())
}

/// Comando para abrir la ventana de biblioteca
/// Si ya está abierta, la enfoca en lugar de crear una nueva
#[tauri::command]
async fn open_library_window(app: AppHandle, state: tauri::State<'_, Mutex<WindowState>>) -> Result<(), String> {
    let window_label = "library";
    
    // Verificar si la ventana ya existe
    if let Some(window) = app.get_webview_window(window_label) {
        // La ventana existe, enfocarla
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }
    
    // Calcular posición para la nueva ventana
    let (x, y) = {
        let mut state = state.lock().map_err(|e| e.to_string())?;
        let x = state.last_window_x + WINDOW_SIZE as i32 + WINDOW_GAP;
        state.last_window_x = x;
        (x, state.base_y)
    };
    
    // Crear nueva ventana de biblioteca
    let window = WebviewWindowBuilder::new(
        &app,
        window_label,
        WebviewUrl::App("/?window=library".into())
    )
    .title("Music Library")
    .inner_size(WINDOW_SIZE as f64, WINDOW_SIZE as f64)
    .position(x as f64, y as f64)
    .resizable(true)
    .decorations(true)
    .build()
    .map_err(|e| e.to_string())?;
    
    // Configurar listener para mantener aspect ratio 1:1
    setup_aspect_ratio_listener(&window);
    
    Ok(())
}

/// Comando para cerrar una ventana específica por su label
#[tauri::command]
async fn close_window(app: AppHandle, label: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(&label) {
        window.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Comando para obtener el label de la ventana actual
#[tauri::command]
fn get_current_window_label(window: tauri::Window) -> String {
    window.label().to_string()
}

/// Comando para expandir la ventana principal a 1600x800 (mostrar panel de biblioteca)
#[tauri::command]
async fn expand_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        // Desactivar el guard de aspect ratio temporalmente
        RESIZE_GUARD.store(true, Ordering::SeqCst);
        
        // Expandir a 1600x800
        window.set_size(tauri::Size::Physical(
            tauri::PhysicalSize::new(WINDOW_SIZE * 2, WINDOW_SIZE)
        )).map_err(|e| e.to_string())?;
        
        // Esperar un poco y liberar el guard
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(200));
            RESIZE_GUARD.store(false, Ordering::SeqCst);
        });
        
        println!("🔲 Window expanded to 1600x800");
    }
    Ok(())
}

/// Comando para contraer la ventana principal a 800x800 (ocultar panel de biblioteca)
#[tauri::command]
async fn collapse_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        // Desactivar el guard de aspect ratio temporalmente
        RESIZE_GUARD.store(true, Ordering::SeqCst);
        
        // Contraer a 800x800
        window.set_size(tauri::Size::Physical(
            tauri::PhysicalSize::new(WINDOW_SIZE, WINDOW_SIZE)
        )).map_err(|e| e.to_string())?;
        
        // Esperar un poco y liberar el guard
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(200));
            RESIZE_GUARD.store(false, Ordering::SeqCst);
        });
        
        println!("🔲 Window collapsed to 800x800");
    }
    Ok(())
}

/// Obtiene el tamaño actual de la ventana principal
#[tauri::command]
fn get_window_size(app: AppHandle) -> Result<(u32, u32), String> {
    if let Some(window) = app.get_webview_window("main") {
        let size = window.inner_size().map_err(|e| e.to_string())?;
        Ok((size.width, size.height))
    } else {
        Err("Main window not found".to_string())
    }
}

/// Función principal que configura y ejecuta la aplicación Tauri
/// Registra todos los comandos disponibles y plugins necesarios
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Estado global para gestión de ventanas
        .manage(Mutex::new(WindowState::default()))
        // Plugin para ejecutar comandos del sistema
        .plugin(tauri_plugin_shell::init())
        // Plugin para diálogos (selector de carpetas)
        .plugin(tauri_plugin_dialog::init())
        // Plugin para acceso al filesystem
        .plugin(tauri_plugin_fs::init())
        // Configurar listener de aspect ratio para la ventana principal al iniciar
        .setup(|app| {
            // Obtener la ventana principal y configurar el listener de aspect ratio
            if let Some(main_window) = app.get_webview_window("main") {
                setup_aspect_ratio_listener(&main_window);
            }
            
            // Crear configuración por defecto si no existe
            let config_result = read_config(app.handle());
            match config_result {
                Ok(config) => {
                    println!("📂 Library path: {}", config.library_path);
                }
                Err(_) => {
                    // Crear configuración por defecto
                    let _ = write_config(app.handle(), &AppConfig::default());
                    println!("📂 Created default config");
                }
            }
            
            Ok(())
        })
        // Registrar comandos invocables desde el frontend
        .invoke_handler(tauri::generate_handler![
            open_search_window,
            open_library_window,
            close_window,
            get_current_window_label,
            get_config,
            set_library_path,
            scan_library,
            list_folders,
            scan_folder,
            emit_add_to_playlist,
            emit_play_track,
            expand_window,
            collapse_window,
            get_window_size
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
