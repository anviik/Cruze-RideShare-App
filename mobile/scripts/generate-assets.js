/**
 * Generates placeholder Expo assets (icon, splash, adaptive-icon, favicon).
 * Run once after cloning: node scripts/generate-assets.js
 */
const { createCanvas } = (() => {
  try {
    return require('canvas');
  } catch {
    return null;
  }
})() || {};

const fs = require('fs');
const path = require('path');

const assetsDir = path.join(__dirname, '..', 'assets');
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

// If canvas is not available, write minimal 1x1 PNGs (valid PNG files)
// This ensures Expo can read the files without crashing on startup.
const MINIMAL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const assets = ['icon.png', 'splash.png', 'adaptive-icon.png', 'favicon.png'];

assets.forEach((name) => {
  const filePath = path.join(assetsDir, name);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, MINIMAL_PNG);
    console.log(`Created placeholder: assets/${name}`);
  } else {
    console.log(`Already exists: assets/${name}`);
  }
});

console.log('\nDone! Replace these placeholders with real app assets before publishing.\n');
