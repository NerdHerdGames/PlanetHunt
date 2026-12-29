import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**', '**/*.mp4'] },
  },
  build: { target: 'es2020', rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
})
