import { defineConfig, type PluginOption } from 'vite'
import react                                          from '@vitejs/plugin-react-swc'
import tailwindcss                                    from '@tailwindcss/vite'
import tsconfigPaths                                  from 'vite-tsconfig-paths'
import { visualizer }                                 from 'rollup-plugin-visualizer'
import path                                           from 'path'

export default defineConfig(({ mode }) => {

  const isAnalyze = mode === 'analyze'

  return {

    /* ─── Plugins ───────────────────────────────────────────── */
    plugins: [
      react(),
      tailwindcss(),

      tsconfigPaths({
        projects: ['./tsconfig.app.json'],
      }),

      isAnalyze && (visualizer({
        filename:   './dist/stats.html',
        open:       false,
        gzipSize:   true,
        brotliSize: true,
        template:   'treemap',
      }) as PluginOption),

    ].filter(Boolean),


    /* ─── Aliases ───────────────────────────────────────────── */
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },


    /* ─── Servidor de desenvolvimento ──────────────────────── */
    server: {
      port:       5173,
      strictPort: true,
      open:       false,

    },


    /* ─── Build de produção ─────────────────────────────────── */
    build: {
      target:               'es2022',
      outDir:               'dist',
      sourcemap:            mode === 'development',
      chunkSizeWarningLimit: 500,

      // Converte pacotes CJS mistos para ESM (resolve base64-js)
      commonjsOptions: {
        transformMixedEsModules: true,
      },

      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('@react-pdf/renderer') ||
                id.includes('@react-pdf')) {
              return 'vendor-react-pdf'
            }
            if (id.includes('fast-xml-parser')) {
              return 'vendor-xml-parser'
            }
            if (id.includes('jszip')) {
              return 'vendor-jszip'
            }
            if (id.includes('node_modules/react/')  ||
                id.includes('node_modules/react-dom/')) {
              return 'vendor-react'
            }
            if (id.includes('/src/utils/')) {
              return 'utils'
            }
          },

          chunkFileNames:  'assets/[name]-[hash].js',
          entryFileNames:  'assets/[name]-[hash].js',
          assetFileNames:  'assets/[name]-[hash].[ext]',
        },
      },
    },


    /* ─── Variáveis de ambiente ─────────────────────────────── */
    envPrefix: 'VITE_',


    /* ─── Otimizações de pré-bundling ───────────────────────── */
    optimizeDeps: {
      include: [
        'fast-xml-parser',
        // Força pre-bundle do react-pdf e dependências CJS
        '@react-pdf/renderer',
        'base64-js',
      ],
    },

  }
})
