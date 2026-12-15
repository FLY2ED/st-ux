import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 리포트 지도 보기용 지도만 따로 빌드한다. build-mapgl/에 만든 뒤 zari/mapgl.html, zari/m/assets/로 옮긴다 (zari/ 자체를 비우지 않게)
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: { outDir: 'build-mapgl', emptyOutDir: true, rollupOptions: { input: 'mapgl.html' } },
})
