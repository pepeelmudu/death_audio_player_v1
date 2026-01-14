// Script para generar un icono placeholder para la aplicación
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const outputDir = path.join(__dirname, '..', 'src-tauri', 'icons');

// Crear directorio si no existe
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Crear un icono simple con un fondo oscuro y texto
async function generateIcon() {
  // Crear SVG con diseño pixel-art style
  const svg = `
    <svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
      <rect width="512" height="512" fill="#0f0f23"/>
      <rect x="64" y="64" width="384" height="384" fill="#1a1a2e" stroke="#e94560" stroke-width="8"/>
      <polygon points="200,150 200,362 380,256" fill="#e94560"/>
      <rect x="100" y="400" width="312" height="48" fill="#e94560"/>
    </svg>
  `;

  const sizes = [32, 128, 256, 512];
  
  for (const size of sizes) {
    const filename = size === 32 ? '32x32.png' : 
                     size === 128 ? '128x128.png' : 
                     size === 256 ? '128x128@2x.png' : 
                     'icon.png';
    
    await sharp(Buffer.from(svg))
      .resize(size, size)
      .png()
      .toFile(path.join(outputDir, filename));
    
    console.log(`Generated ${filename}`);
  }

  // Generar ICO para Windows (usando el PNG de 256x256)
  await sharp(Buffer.from(svg))
    .resize(256, 256)
    .png()
    .toFile(path.join(outputDir, 'icon.ico.png'));
  
  // Renombrar a .ico (sharp no genera ICO directamente, pero Tauri puede usar PNG)
  fs.renameSync(
    path.join(outputDir, 'icon.ico.png'),
    path.join(outputDir, 'icon.ico')
  );
  console.log('Generated icon.ico');

  // Generar ICNS placeholder (macOS) - solo copiamos el PNG
  fs.copyFileSync(
    path.join(outputDir, 'icon.png'),
    path.join(outputDir, 'icon.icns')
  );
  console.log('Generated icon.icns (placeholder)');

  console.log('\\nAll icons generated successfully!');
}

generateIcon().catch(console.error);

