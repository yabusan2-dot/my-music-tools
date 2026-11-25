import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  // GitHub Pages（サブディレクトリ公開）でパスがズレないようにするための重要設定
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        sequencer: resolve(__dirname, 'sequencer/index.html'),
        // 今後他のツール（例: rhythm/index.html など）もビルドに含める場合はここに足していく
      },
    },
  },
});
