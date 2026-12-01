import {defineConfig} from 'vite';
import {japanPlatformIndex} from './scripts/japan-platform-index.mjs';

export default defineConfig({publicDir:'public-japan', plugins:[japanPlatformIndex()]});
