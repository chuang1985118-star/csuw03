/**
 * 「我的實驗室工具箱」首頁邏輯 (Vanilla JS)
 * 職責：讀取 tools.json，動態渲染工具卡片；清單為空時呈現「尚無工具」空狀態。
 */

import toolsFallback from './tools.json';

// 安全轉義 HTML 標籤
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 載入工具資料
async function fetchToolsList() {
  try {
    const response = await fetch('./tools.json', { cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data)) return data;
    }
  } catch (err) {
    console.warn('無法從網路讀取 tools.json，改用打包時之資料：', err);
  }
  return Array.isArray(toolsFallback) ? toolsFallback : [];
}

// 渲染工具卡片或空狀態
function renderTools(tools) {
  const container = document.getElementById('tools-container');
  const countBadge = document.getElementById('tool-count');

  if (!container) return;

  // 更新計數標籤
  if (countBadge) {
    countBadge.textContent = `共 ${tools.length} 個工具`;
  }

  // 1. 若無工具，顯示規範要求之「尚無工具」空狀態
  if (!tools || tools.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📦</div>
        <h3 class="empty-title">尚無工具</h3>
        <p class="empty-desc">
          目前尚未登記任何實驗室小工具。<br>
          請於 <code>tools.json</code> 登記工具資訊，並於 <code>tools/</code> 目錄建立對應頁面。
        </p>
      </div>
    `;
    return;
  }

  // 2. 有工具時，動態生成各工具卡片
  container.innerHTML = tools
    .map((tool) => {
      const name = escapeHtml(tool.name || '未命名工具');
      const desc = escapeHtml(tool.description || '暫無說明');
      const path = escapeHtml(tool.path || '#');

      return `
        <a class="tool-card" href="${path}">
          <div class="tool-card-body">
            <div class="tool-card-header">
              <span class="tool-icon">🔬</span>
              <h3 class="tool-name">${name}</h3>
            </div>
            <p class="tool-description">${desc}</p>
          </div>
          <div class="tool-card-footer">
            <span class="tool-link-text">開啟工具 &rarr;</span>
          </div>
        </a>
      `;
    })
    .join('');
}

// 初始化
async function init() {
  const tools = await fetchToolsList();
  renderTools(tools);
}

document.addEventListener('DOMContentLoaded', init);
