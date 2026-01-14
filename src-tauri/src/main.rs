// Death Audio Player - Punto de entrada principal
// Previene que se abra una ventana de consola en Windows en modo release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Ejecuta la aplicación Tauri definida en lib.rs
    death_audio_player_lib::run()
}

