import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API is served under the same address, so sign-in cookies stay first-party.
const proxy = { '/api': process.env.API_URL || 'http://localhost:4000' };
export default defineConfig({ plugins: [react()], server: { port: 5180, strictPort: true, proxy }, preview: { port: 5180, strictPort: true, proxy } });
