import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@easemob-community/uikit-im/theme'
import '@easemob-community/uikit-im/websdk5'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
