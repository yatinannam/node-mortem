/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

// The browser itself enforces the promise on the page: no other host can be called.
export const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' blob: data:",
  "base-uri 'none'",
  "form-action 'none'",
  'connect-src https://api.deps.dev https://registry.npmjs.org https://api.npmjs.org https://api.osv.dev https://api.github.com https://raw.githubusercontent.com',
].join('; ');

export const contentSecurityPolicy = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
      injectTo: 'head-prepend',
    },
  ],
} satisfies Plugin;

export default defineConfig({
  base: '/node-mortem/',
  plugins: [contentSecurityPolicy],
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], unstubGlobals: true },
});
