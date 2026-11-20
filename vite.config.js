import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

// 自動探索 tools 目錄下的所有子工具 HTML 作為 Vite 多頁面入口
function getToolEntries() {
  const toolsDir = resolve(__dirname, 'tools');
  const entries = {
    main: resolve(__dirname, 'index.html'),
  };

  if (fs.existsSync(toolsDir)) {
    const items = fs.readdirSync(toolsDir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory()) {
        const indexPath = resolve(toolsDir, item.name, 'index.html');
        if (fs.existsSync(indexPath)) {
          entries[item.name] = indexPath;
        }
      }
    }
  }

  return entries;
}

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: getToolEntries(),
    },
  },
});
