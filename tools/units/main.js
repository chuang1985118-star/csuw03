/**
 * 「稀釋與單位換算」核心邏輯 (Vanilla JS)
 * 遵守共同規格：純前端、無外部相依、容錯標記制、中文標示列號、支援 CSV 匯出
 */

// 內建 sample_results.csv 範例數據
const SAMPLE_CSV_DATA = `樣品編號,樣品類型,元素,上機濃度,單位,稀釋倍數,定容體積 (mL),樣品重 (g)
W-101,水樣,Pb,3.42,ug/L,1,,
W-102,水樣,Pb,0.0125,mg/L,5,,
W-103,水樣,Cd,0.86,ppb,10,,
W-104,水樣,As,12.3,µg/L,2,,
W-105,水樣,Cu,0.215,ppm,20,,
W-106,水樣,Cr,7.8,ng/mL,1,,
W-107 ,水樣,Ni,4.05,UG/L,50,,
S-201,土壤,Pb,25.6,ug/L,10,50,0.5012
S-202,土壤,Cd,0.94,ug/L,1,50,0.4987
S-203,土壤,Cu,0.0482,mg/L,10,50,0.5103
S-204,土壤,Zn,1.37,ppm,20,100,1.0021
S-205,土壤,As,18.9,ppb,5,50,0.4995
F-301,食品,Pb,0.62,ug/L,1,25,0.2508
F-302,食品,Cd,0.0011,mg/L,2,25,0.2496
F-303,食品,As,3.7,ng/mL,1,25,0.2501
F-304,食品,Hg,,ug/L,1,25,0.2512`;

// 全域狀態（記憶體即時存取，隨關即清）
let currentResults = [];
let currentHeaders = [];

// DOM 元素引用
const csvInput = document.getElementById('csv-input');
const fileInput = document.getElementById('file-input');
const uploadZone = document.getElementById('upload-zone');
const btnLoadSample = document.getElementById('btn-load-sample');
const btnCalc = document.getElementById('btn-calc');
const btnClear = document.getElementById('btn-clear');
const btnExportCsv = document.getElementById('btn-export-csv');

const warningContainer = document.getElementById('warning-container');
const warningList = document.getElementById('warning-list');
const resultPanel = document.getElementById('result-panel');
const statTotal = document.getElementById('stat-total');
const statSuccess = document.getElementById('stat-success');
const statWarn = document.getElementById('stat-warn');
const tableHead = document.getElementById('table-head');
const tableBody = document.getElementById('table-body');

/**
 * 簡易 CSV 解析器（支援雙引號欄位）
 */
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  function splitLine(line) {
    const fields = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        fields.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    fields.push(cur);
    return fields;
  }

  const headers = splitLine(lines[0]).map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const rawFields = splitLine(lines[i]);
    rows.push({
      lineNo: i + 1, // 行號（對齊實際檔案列號，第 1 列為標題）
      raw: lines[i],
      fields: rawFields,
    });
  }
  return { headers, rows };
}

/**
 * 單位正規化檢查
 * 回傳乘至基準 µg/L 的乘數係數
 */
function getUnitFactor(rawUnit) {
  if (!rawUnit) return { valid: false, reason: '未指定單位' };
  // 正規化：去掉空白、大寫轉小寫、替換 Unicode µ 為 u
  const u = rawUnit.trim().toLowerCase().replace(/\u00b5|\u03bc/g, 'u');

  switch (u) {
    case 'ug/l':
    case 'ppb':
    case 'ng/ml':
      return { valid: true, factor: 1.0 };
    case 'mg/l':
    case 'ppm':
      return { valid: true, factor: 1000.0 };
    default:
      return { valid: false, reason: `不支援的單位「${rawUnit.trim()}」` };
  }
}

/**
 * 執行批次換算與驗證
 */
function executeConversion(csvText) {
  const { headers, rows } = parseCSV(csvText);
  if (headers.length === 0 || rows.length === 0) {
    alert('請輸入或上傳有效的 CSV 資料！');
    return;
  }

  // 動態找尋對應欄位索引
  const idxId = headers.findIndex((h) => h.includes('樣品編號'));
  const idxType = headers.findIndex((h) => h.includes('樣品類型'));
  const idxConc = headers.findIndex((h) => h.includes('上機濃度'));
  const idxUnit = headers.findIndex((h) => h.includes('單位'));
  const idxDil = headers.findIndex((h) => h.includes('稀釋倍數'));
  const idxVol = headers.findIndex((h) => h.includes('定容體積'));
  const idxWeight = headers.findIndex((h) => h.includes('樣品重'));

  if (idxId === -1 || idxType === -1 || idxConc === -1) {
    alert('CSV 標題列缺少必要欄位（需包含：樣品編號、樣品類型、上機濃度等）！');
    return;
  }

  const warnings = [];
  const results = [];

  rows.forEach((row) => {
    const f = row.fields;
    // 取值並清除多餘頭尾空白
    const sampleId = (f[idxId] || '').trim();
    const sampleType = (f[idxType] || '').trim();
    const rawConc = (f[idxConc] || '').trim();
    const rawUnit = idxUnit !== -1 ? (f[idxUnit] || '').trim() : '';
    const rawDil = idxDil !== -1 ? (f[idxDil] || '').trim() : '';
    const rawVol = idxVol !== -1 ? (f[idxVol] || '').trim() : '';
    const rawWeight = idxWeight !== -1 ? (f[idxWeight] || '').trim() : '';

    let reportConc = '';
    let reportUnit = '';
    let rowError = null;

    // 1. 檢查上機濃度
    if (rawConc === '' || isNaN(Number(rawConc))) {
      rowError = `第 ${row.lineNo} 列 (${sampleId || '未知編號'})：上機濃度為空值或非有效數值，無法換算`;
      reportConc = '無法換算 (缺少數值)';
      reportUnit = '-';
    } else {
      const concNum = Number(rawConc);

      // 2. 檢查單位
      const unitCheck = getUnitFactor(rawUnit);
      if (!unitCheck.valid) {
        rowError = `第 ${row.lineNo} 列 (${sampleId || '未知編號'})：${unitCheck.reason}`;
        reportConc = '無法換算 (單位錯誤)';
        reportUnit = '-';
      } else {
        // 3. 稀釋倍數處理（若空或非法預設為 1）
        const dilNum = rawDil !== '' && !isNaN(Number(rawDil)) && Number(rawDil) > 0 ? Number(rawDil) : 1;

        // 4. 依樣品基質分流換算
        if (sampleType === '水樣' || sampleType.includes('水')) {
          // 水樣換算：報告單位 µg/L
          const calcVal = concNum * unitCheck.factor * dilNum;
          reportConc = calcVal.toFixed(2);
          reportUnit = 'µg/L';
        } else if (sampleType === '土壤' || sampleType === '食品' || sampleType.includes('土') || sampleType.includes('食')) {
          // 固體換算：檢查體積與重量
          if (rawVol === '' || isNaN(Number(rawVol)) || rawWeight === '' || isNaN(Number(rawWeight)) || Number(rawWeight) <= 0) {
            rowError = `第 ${row.lineNo} 列 (${sampleId || '未知編號'})：${sampleType}缺少定容體積或有效樣品秤重，無法換算`;
            reportConc = '無法換算 (缺少體積/重量)';
            reportUnit = 'mg/kg';
          } else {
            const volNum = Number(rawVol);
            const weightNum = Number(rawWeight);
            // 公式：[上機濃度(µg/L) * DF * 定容體積(mL)] / [樣品重(g) * 1000]
            const calcVal = (concNum * unitCheck.factor * dilNum * volNum) / (weightNum * 1000);
            reportConc = calcVal.toFixed(2);
            reportUnit = 'mg/kg';
          }
        } else {
          rowError = `第 ${row.lineNo} 列 (${sampleId || '未知編號'})：未知的樣品類型「${sampleType}」，無法套用公式`;
          reportConc = '無法換算 (未知基質)';
          reportUnit = '-';
        }
      }
    }

    if (rowError) {
      warnings.push(rowError);
    }

    // 將原欄位對齊 headers 長度（若後面空白欄位被縮減則補空）
    const alignedFields = headers.map((_, i) => (f[i] !== undefined ? f[i].trim() : ''));

    results.push({
      lineNo: row.lineNo,
      sampleId: sampleId,
      fields: alignedFields,
      reportConc: reportConc,
      reportUnit: reportUnit,
      hasError: !!rowError,
      errorMsg: rowError,
    });
  });

  currentHeaders = [...headers, '報告濃度', '報告單位'];
  currentResults = results;

  // 渲染畫面
  renderWarnings(warnings);
  renderResultsTable(headers, results);
}

/**
 * 渲染繁體中文警示清單
 */
function renderWarnings(warnings) {
  if (warnings.length > 0) {
    warningList.innerHTML = warnings.map((msg) => `<li>${escapeHtml(msg)}</li>`).join('');
    warningContainer.classList.add('active');
  } else {
    warningList.innerHTML = '';
    warningContainer.classList.remove('active');
  }
}

/**
 * 渲染結果表格與統計數值
 */
function renderResultsTable(headers, results) {
  resultPanel.classList.add('active');

  const totalCount = results.length;
  const warnCount = results.filter((r) => r.hasError).length;
  const successCount = totalCount - warnCount;

  statTotal.textContent = `共 ${totalCount} 筆`;
  statSuccess.textContent = `成功 ${successCount} 筆`;

  if (warnCount > 0) {
    statWarn.style.display = 'inline-block';
    statWarn.textContent = `異常 ${warnCount} 筆`;
  } else {
    statWarn.style.display = 'none';
  }

  // 1. 表頭
  const thHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('') +
    `<th class="col-report">報告濃度</th>` +
    `<th class="col-report">報告單位</th>`;
  tableHead.innerHTML = `<tr>${thHtml}</tr>`;

  // 2. 表身
  const trHtml = results
    .map((r) => {
      const rowClass = r.hasError ? 'row-has-error' : '';
      const tdOriginal = r.fields.map((val) => `<td>${escapeHtml(val)}</td>`).join('');
      const reportTd = r.hasError
        ? `<td class="col-report"><span class="error-tag">${escapeHtml(r.reportConc)}</span></td>`
        : `<td class="col-report">${escapeHtml(r.reportConc)}</td>`;
      const unitTd = `<td class="col-report-unit">${escapeHtml(r.reportUnit)}</td>`;

      return `<tr class="${rowClass}">${tdOriginal}${reportTd}${unitTd}</tr>`;
    })
    .join('');

  tableBody.innerHTML = trHtml;

  // 平滑滾動至結果區塊
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * 匯出計算結果為 CSV 檔案
 */
function exportResultCSV() {
  if (currentResults.length === 0) {
    alert('目前尚無換算結果可供匯出！');
    return;
  }

  const escapeCsvField = (str) => {
    const s = String(str || '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headerLine = currentHeaders.map(escapeCsvField).join(',');
  const rowLines = currentResults.map((r) => {
    const rowData = [...r.fields, r.reportConc, r.reportUnit];
    return rowData.map(escapeCsvField).join(',');
  });

  // 加入 UTF-8 BOM (\uFEFF) 確保 Excel 開啟繁體中文時不亂碼
  const csvContent = '\uFEFF' + [headerLine, ...rowLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  link.download = `稀釋與單位換算結果_${timestamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 輔助函式：HTML 轉義防注入
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 綁定事件監聽器
function setupEvents() {
  // 載入範例資料按鈕
  btnLoadSample.addEventListener('click', () => {
    csvInput.value = SAMPLE_CSV_DATA;
  });

  // 開始換算按鈕
  btnCalc.addEventListener('click', () => {
    const text = csvInput.value.trim();
    if (!text) {
      alert('請先輸入 CSV 文字或上傳 CSV 檔案！');
      return;
    }
    executeConversion(text);
  });

  // 清空重填按鈕
  btnClear.addEventListener('click', () => {
    csvInput.value = '';
    currentResults = [];
    currentHeaders = [];
    warningContainer.classList.remove('active');
    warningList.innerHTML = '';
    resultPanel.classList.remove('active');
    tableHead.innerHTML = '';
    tableBody.innerHTML = '';
  });

  // 匯出 CSV 按鈕
  btnExportCsv.addEventListener('click', exportResultCSV);

  // 檔案上傳區點擊
  uploadZone.addEventListener('click', () => fileInput.click());

  // 檔案選取變更
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      readFile(file);
    }
  });

  // 拖曳上傳互動
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });

  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('dragover');
  });

  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) {
      readFile(file);
    }
  });
}

function readFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    csvInput.value = e.target.result;
    // 讀取完成後自動執行換算
    executeConversion(e.target.result);
  };
  reader.onerror = () => {
    alert('讀取檔案失敗，請檢查檔案格式！');
  };
  reader.readAsText(file, 'UTF-8');
}

// 頁面載入完成後初始化
document.addEventListener('DOMContentLoaded', setupEvents);
