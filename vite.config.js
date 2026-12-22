const tailwindcss = require('@tailwindcss/vite').default;
const react = require('@vitejs/plugin-react').default;
const fs = require('node:fs');
const path = require('node:path');
const { defineConfig } = require('vite');

module.exports = defineConfig(function configureVite() {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle: function copySourceAssets(error) {
          if (error) return;

          const distDirectory = path.resolve(__dirname, 'dist');
          const sourceAssets = path.resolve(__dirname, 'src/assets');
          const outputAssets = path.resolve(distDirectory, 'src/assets');
          if (fs.existsSync(distDirectory) && fs.existsSync(sourceAssets)) {
            fs.cpSync(sourceAssets, outputAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
