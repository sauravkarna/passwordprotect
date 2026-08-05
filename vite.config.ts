import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/** Strict CSP for production / preview (no inline scripts). */
const prodCsp = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join('; ')

/**
 * Dev CSP must allow Vite HMR + React Fast Refresh preamble
 * (inline scripts / eval). Do not use this in production.
 */
const devCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' ws: wss:",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join('; ')

const baseSecurityHeaders = {
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

/** Inject strict CSP meta only into production HTML (not during `vite` / HMR). */
function prodCspMeta(): Plugin {
  return {
    name: 'prod-csp-meta',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.server) return html
        const tag = `<meta http-equiv="Content-Security-Policy" content="${prodCsp}" />`
        return html.replace('</head>', `    ${tag}\n  </head>`)
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    prodCspMeta(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'icon-192.png',
        'icon-512.png',
        'apple-touch-icon.png',
      ],
      manifest: {
        id: '/',
        name: 'PasswordProtect',
        short_name: 'PasswordProtect',
        description: 'Offline encrypted password vault',
        theme_color: '#2563eb',
        background_color: '#f4f6fb',
        display: 'standalone',
        display_override: ['standalone', 'browser'],
        orientation: 'any',
        start_url: '/',
        scope: '/',
        lang: 'en',
        categories: ['utilities', 'security'],
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        // Service worker stays off during `vite` HMR (install will not appear).
        // Use `npm run build && npm run preview` to test Chrome Install / PWA.
        enabled: false,
      },
    }),
  ],
  server: {
    headers: {
      ...baseSecurityHeaders,
      'Content-Security-Policy': devCsp,
    },
  },
  preview: {
    headers: {
      ...baseSecurityHeaders,
      'Content-Security-Policy': prodCsp,
    },
  },
})
