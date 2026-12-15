import path from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

// Versión publicada, para saber en qué despliegue apareció cada error registrado.
// Vercel expone el commit al compilar; en otros entornos queda la versión del paquete.
const APP_VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || process.env.npm_package_version || '';

export default defineConfig({
	base: './', // Relative base for flexible deployment
	define: {
		'import.meta.env.VITE_APP_VERSION': JSON.stringify(APP_VERSION),
	},
	plugins: [
		react(),
		VitePWA({
			registerType: 'autoUpdate',
			injectRegister: 'auto',
			includeAssets: ['logo.png', 'logo.svg', 'icons/*.png'], // Logo e iconos de la app instalada
			manifest: {
				name: 'AmiOriente - Servicios', // Shorter name
				short_name: 'AmiOriente',
				id: 'amioriente-app-v1', // Updated ID
				description: 'La plataforma integral de servicios, domicilios y turismo en el Oriente Antioqueño.',
				theme_color: '#16a34a',
				background_color: '#ffffff',
				display: 'standalone',
				orientation: 'portrait',
				scope: '/',
				start_url: '/',
				categories: ['shopping', 'food', 'travel', 'lifestyle'],
				icons: [
					{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
					{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
					// Con margen propio: Android recorta el icono en círculo o cuadrado redondeado.
					{ src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
					{ src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' }
				]
			},
			workbox: {
				cleanupOutdatedCaches: true,
				// Avisos push (pantalla apagada): ver public/push-sw.js
				importScripts: ['push-sw.js'],
				// Precache all JS, CSS, HTML, and JSON files
				globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,woff,woff2,json}'],

				// Runtime caching strategies
				runtimeCaching: [
					// A propósito NO se guardan respuestas de la API de datos (pedidos, perfiles,
					// direcciones): en un teléfono compartido, el siguiente usuario podría verlas.
					// Cache images with Cache First strategy
					{
						urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
						handler: 'CacheFirst',
						options: {
							cacheName: 'images-cache',
							expiration: {
								maxEntries: 200,
								maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
							},
							cacheableResponse: {
								statuses: [0, 200]
							}
						}
					},
					// Cache Google Fonts
					{
						urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
						handler: 'CacheFirst',
						options: {
							cacheName: 'google-fonts-cache',
							expiration: {
								maxEntries: 30,
								maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
							},
							cacheableResponse: {
								statuses: [0, 200]
							}
						}
					},
					{
						urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
						handler: 'CacheFirst',
						options: {
							cacheName: 'google-fonts-files-cache',
							expiration: {
								maxEntries: 30,
								maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
							},
							cacheableResponse: {
								statuses: [0, 200]
							}
						}
					}
				],
				// Skip waiting for new service worker
				skipWaiting: true,
				clientsClaim: true
			},
			devOptions: {
				enabled: true, // Habilitar en desarrollo para pruebas
				type: 'module'
			}
		})
	],
	server: {
		cors: true,
		headers: {
			'Cross-Origin-Embedder-Policy': 'credentialless',
		},
		allowedHosts: true,
	},
	build: {
		// Navegadores mínimos: iPhone con iOS 14 o superior (Safari 14), Chrome/Android 90 o superior. Ver docs/COMPATIBILIDAD.md.
		target: ['es2020', 'safari14', 'chrome90', 'firefox90', 'edge90'],
		rollupOptions: {
			output: {
				// Separa dependencias estables para que el navegador las cachee entre despliegues
				manualChunks: {
					'vendor-react': ['react', 'react-dom', 'react-router-dom'],
					'vendor-supabase': ['@supabase/supabase-js'],
					'vendor-motion': ['framer-motion'],
				},
			},
		},
	},
	resolve: {
		extensions: ['.jsx', '.js', '.tsx', '.ts', '.json',],
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	}
});
