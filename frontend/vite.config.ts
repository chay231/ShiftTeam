import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin/vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const backendProxy = {
    '/api': {
      target: env.VITE_DEV_API_TARGET || 'http://localhost:5080',
      changeOrigin: true,
    },
  };

  return {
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
  };
});
