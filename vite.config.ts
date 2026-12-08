import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // GitHub Pages（サブディレクトリ公開）でパスがズレないようにするための重要設定
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        sequencer: fileURLToPath(new URL('./sequencer/index.html', import.meta.url)),
        // 今後他のツール（例: rhythm/index.html など）もビルドに含める場合はここに足していく
      },
    },
  },
});
