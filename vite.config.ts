import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

const uikitDist = resolve(__dirname, '../../UIKIT/easemob-uikit-vue/packages/uikit-im/dist')

export default defineConfig({
  plugins: [vue()],
  resolve: {
    dedupe: ['vue', 'pinia'],
    alias: [
      { find: '@easemob-community/uikit-im/websdk5', replacement: resolve(uikitDist, 'websdk5.js') },
      { find: '@easemob-community/uikit-im/theme', replacement: resolve(uikitDist, 'theme/index.css') },
      { find: '@easemob-community/uikit-im', replacement: resolve(uikitDist, 'easemob-uikit-im.js') },
      { find: '@', replacement: resolve(__dirname, 'src') }
    ]
  },
  server: {
    port: 5173,
    open: true,
    fs: {
      allow: [resolve(__dirname), resolve(__dirname, '../../UIKIT/easemob-uikit-vue')]
    }
  }
})
