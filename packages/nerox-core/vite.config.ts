// vite.config.ts
import typescript from '@rollup/plugin-typescript';
import path from 'path';
import { typescriptPaths } from 'rollup-plugin-typescript-paths';
import { defineConfig } from 'vite';

// Custom plugin to exclude unwanted directories
const excludeUnwantedDirs = () => ({
  name: 'exclude-unwanted-dirs',
  generateBundle(options, bundle) {
    // Remove any chunks that contain unwanted paths
    Object.keys(bundle).forEach((fileName) => {
      if (
        fileName.includes('node_modules/') ||
        fileName.includes('.vite/') ||
        fileName.includes('_virtual/') ||
        fileName.includes('packages/')
      ) {
        delete bundle[fileName];
      }
    });
  },
});

// eslint-disable-next-line import/no-default-export
export default defineConfig({
  plugins: [],
  // resolve: {
  //   alias: [
  //     {
  //       find: '~',
  //       replacement: path.resolve(__dirname, './lib'),
  //     },
  //   ],
  // },
  // server: {
  //   port: 3000,
  // },
  build: {
    manifest: false, // Disable manifest to avoid .vite directory
    minify: false,
    reportCompressedSize: true,
    emptyOutDir: true,
    lib: {
      entry: path.resolve(__dirname, 'lib/index.ts'),
      fileName: 'index',
      name: 'nerox-core',
      formats: ['es'],
    },
    rollupOptions: {
      external: [
        '@aptos-labs/ts-sdk',
        '@cetusprotocol/cetus-sui-clmm-sdk',
        '@mysten/sui',
        '@mysten/sui/client',
        '@mysten/sui/transactions',
        '@mysten/bcs',
        '@mysten/utils',
        '@panoraexchange/swap-sdk',
        '@raydium-io/raydium-sdk',
        '@solana/spl-token',
        '@solana/web3.js',
        'axios',
        'ethers',
        'borsh',
        'tslib',
        'buffer',
        'base64-js',
      ],
      output: {
        format: 'es',
        preserveModules: true,
        preserveModulesRoot: 'lib',
        entryFileNames: '[name].js',
        exports: 'named',
        dir: 'dist',
      },
      plugins: [
        typescriptPaths({
          preserveExtensions: true,
        }),
        typescript({
          sourceMap: true,
          declaration: true,
          outDir: 'dist',
          rootDir: 'lib',
          module: 'ESNext',
          exclude: ['node_modules/**', '**/*.test.ts', '**/test/**'],
        }),
      ],
    },
  },
});
