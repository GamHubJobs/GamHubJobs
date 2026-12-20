import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { siteCode } from './site-code.js';

// The API is served under the same address, so sign-in cookies stay first-party.
const proxy = { '/api': process.env.API_URL || 'http://localhost:4000' };
export default defineConfig({ plugins: [siteCode(), react(), tailwindcss()], server: { port: 5180, strictPort: true, proxy, fs: { allow: ['..'] } }, preview: { port: 5180, strictPort: true, proxy } });
