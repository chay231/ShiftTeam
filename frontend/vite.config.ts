import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin/vite';

const backendProxy = {
  '/api': {
    target: 'http://localhost:5080',
    changeOrigin: true,
  },
  '/backend': {
    target: 'http://localhost:5080',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/backend/, ''),
  },
};

export default defineConfig({
  plugins: [react(), stylex()],
  server: {port: 5173, proxy: backendProxy},
  preview: {proxy: backendProxy},
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          fiber: ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
