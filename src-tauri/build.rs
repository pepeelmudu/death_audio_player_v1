// Build script para Tauri
// Este archivo se ejecuta antes de compilar el proyecto Rust

fn main() {
    // Genera el contexto de Tauri necesario para la compilación
    tauri_build::build()
}

