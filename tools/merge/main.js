/**
 * 「多批次結果彙整」核心邏輯 (Vanilla JS)
 * 遵守共同規格：純前端、異質欄位智慧相容、超標判定、雙視圖總表、支援 CSV 匯出
 */

// 內建示範資料 (DOC2 資料夾內容)
const DEMO_FILES = {
  limits: `Analyte,示範容許量 (mg/kg),LOQ (mg/kg)
Carbofuran,0.02,0.01
Imidacloprid,0.5,0.01
Acetamiprid,0.2,0.01
Chlorpyrifos,0.05,0.01
Fipronil,0.005,0.01`,

  batches: [
    {
      name: 'batch_20260920.csv',
      content: `Sample ID,Matrix,Analyte,Area,IS Area,Calc Conc (mg/kg)
V101,小白菜,Carbofuran,441,159028,<LOQ
V101,小白菜,Imidacloprid,409,154942,<LOQ
V101,小白菜,Acetamiprid,426,163629,<LOQ
V101,小白菜,Chlorpyrifos,425,140040,<LOQ
V101,小白菜,Fipronil,14230,144918,<LOQ
V102,番茄,Carbofuran,31973,153502,<LOQ
V102,番茄,Imidacloprid,344,144801,<LOQ
V102,番茄,Acetamiprid,698791,149133,0.1663
V102,番茄,Chlorpyrifos,373,147156,<LOQ
V102,番茄,Fipronil,3710,148269,<LOQ
V103,高麗菜,Carbofuran,409,148430,<LOQ
V103,高麗菜,Imidacloprid,428032,155869,0.1018
V103,高麗菜,Acetamiprid,387,169269,<LOQ
V103,高麗菜,Chlorpyrifos,381,151032,<LOQ
V103,高麗菜,Fipronil,382,159366,<LOQ
V104,小白菜,Carbofuran,34014,149728,<LOQ
V104,小白菜,Imidacloprid,425,150625,<LOQ
V104,小白菜,Acetamiprid,329,149526,<LOQ
V104,小白菜,Chlorpyrifos,482,134481,<LOQ
V104,小白菜,Fipronil,479,165114,<LOQ
V105,番茄,Carbofuran,384,153858,<LOQ
V105,番茄,Imidacloprid,486,157317,<LOQ
V105,番茄,Acetamiprid,415,147737,<LOQ
V105,番茄,Chlorpyrifos,353,152628,<LOQ
V105,番茄,Fipronil,401,147079,<LOQ
V106,高麗菜,Carbofuran,470,142860,<LOQ
V106,高麗菜,Imidacloprid,2555595,159313,0.6084
V106,高麗菜,Acetamiprid,365,164897,<LOQ
V106,高麗菜,Chlorpyrifos,171293,150951,0.0407
V106,高麗菜,Fipronil,458,162958,<LOQ`,
    },
    {
      name: 'batch_20260927.csv',
      content: `SampleID,基質,化合物,Peak Area,ISTD Area,Conc. mg/kg
V201,小白菜,CARBOFURAN,59268,171692,0.014
V201,小白菜,IMIDACLOPRID,945496,137485,0.225
V201,小白菜,ACETAMIPRID,527926,153393,0.1256
V201,小白菜,CHLORPYRIFOS,355,146136,<LOQ
V201,小白菜,FIPRONIL,8363,153484,<LOQ
V202,番茄,CARBOFURAN,378,157429,<LOQ
V202,番茄,IMIDACLOPRID,1439832,149913,0.3427
V202,番茄,ACETAMIPRID,395105,152016,0.094
V202,番茄,CHLORPYRIFOS,447,149762,<LOQ
V202,番茄,FIPRONIL,11646,144411,<LOQ
V203,高麗菜,CARBOFURAN,484,151247,<LOQ
V203,高麗菜,IMIDACLOPRID,447,163020,<LOQ
V203,高麗菜,ACETAMIPRID,460,155117,<LOQ
V203,高麗菜,CHLORPYRIFOS,376,149957,<LOQ
V203,高麗菜,FIPRONIL,51992,152393,0.0123
V204,小白菜,CARBOFURAN,470,166882,<LOQ
V204,小白菜,IMIDACLOPRID,572788,149972,0.1363
V204,小白菜,ACETAMIPRID,316,145088,<LOQ
V204,小白菜,CHLORPYRIFOS,395,150553,<LOQ
V204,小白菜,FIPRONIL,464,145990,<LOQ
V205,番茄,CARBOFURAN,97461,152315,0.0231
V205,番茄,IMIDACLOPRID,1759390,152213,0.4188
V205,番茄,ACETAMIPRID,463,158369,<LOQ
V205,番茄,CHLORPYRIFOS,446,149325,<LOQ
V205,番茄,FIPRONIL,401,150998,<LOQ
V206,高麗菜,CARBOFURAN,414,155088,<LOQ
V206,高麗菜,IMIDACLOPRID,463,150149,<LOQ
V206,高麗菜,ACETAMIPRID,460,144806,<LOQ
V206,高麗菜,CHLORPYRIFOS,405,142815,<LOQ
V206,高麗菜,FIPRONIL,1209,152005,<LOQ`,
    },
    {
      name: 'batch_20261004.csv',
      content: `Sample ID,Matrix,Analyte,Area,IS Area,Calc Conc (mg/kg)
V301,小白菜,Carbofuran,312,147274,<LOQ
V301,小白菜,Imidacloprid,1329362,145975,0.3164
V301,小白菜,Acetamiprid,198588,148610,0.0472
V301,小白菜,Chlorpyrifos,162080,145810,0.0385
V301,小白菜,Fipronil,487,141556,<LOQ
V302,番茄,Carbofuran,47950,152400,0.0113
V302,番茄,Imidacloprid,3422649,149266,0.8148
V302,番茄,Acetamiprid,701032,147247,0.1668
V302,番茄,Chlorpyrifos,403,155786,<LOQ
V302,番茄,Fipronil,22593,153956,<LOQ
V303,高麗菜,Carbofuran,388,161180,<LOQ
V303,高麗菜,Imidacloprid,366,148498,<LOQ
V303,高麗菜,Acetamiprid,341,160558,<LOQ
V303,高麗菜,Chlorpyrifos,328,165536,<LOQ
V303,高麗菜,Fipronil,409,155030,<LOQ
V304,小白菜,Carbofuran,20187,149684,<LOQ
V304,小白菜,Imidacloprid,486,150775,<LOQ
V304,小白菜,Acetamiprid,11831,146353,<LOQ
V304,小白菜,Chlorpyrifos,149153,152642,0.0354
V304,小白菜,Fipronil,3770,163393,<LOQ
V305,番茄,Carbofuran,58817,150526,0.0139
V305,番茄,Imidacloprid,4348675,142451,1.0353
V305,番茄,Acetamiprid,1055488,148851,0.2512
V305,番茄,Chlorpyrifos,365729,138446,0.087
V305,番茄,Fipronil,392,150440,<LOQ
V306,高麗菜,Carbofuran,116240,155488,0.0276
V306,高麗菜,Imidacloprid,966722,145894,0.2301
V306,高麗菜,Acetamiprid,489,146131,<LOQ
V306,高麗菜,Chlorpyrifos,102901,148385,0.0244
V306,高麗菜,Fipronil,12900,145683,<LOQ`,
    },
  ],
};

// 全域記憶體狀態
let loadedBatchFiles = []; // [{ name, content }]
let loadedLimitsContent = null;
let lastExceedResults = [];
let lastLongResults = [];
let lastWideResults = null;

// DOM 元素引用
const boxBatches = document.getElementById('box-batches');
const inputBatches = document.getElementById('input-batches');
const batchTags = document.getElementById('batch-tags');

const boxLimits = document.getElementById('box-limits');
const inputLimits = document.getElementById('input-limits');
const limitsTag = document.getElementById('limits-tag');

const btnLoadDemo = document.getElementById('btn-load-demo');
const btnRunMerge = document.getElementById('btn-run-merge');
const btnClear = document.getElementById('btn-clear');

const warningContainer = document.getElementById('warning-container');
const warningList = document.getElementById('warning-list');

const exceedPanel = document.getElementById('exceed-panel');
const exceedBadge = document.getElementById('exceed-badge');
const exceedTableBody = document.getElementById('exceed-table-body');
const btnExportExceed = document.getElementById('btn-export-exceed');

const masterPanel = document.getElementById('master-panel');
const tabBtnLong = document.getElementById('tab-btn-long');
const tabBtnWide = document.getElementById('tab-btn-wide');
const paneLong = document.getElementById('pane-long');
const paneWide = document.getElementById('pane-wide');
const longTableBody = document.getElementById('long-table-body');
const wideTableHead = document.getElementById('wide-table-head');
const wideTableBody = document.getElementById('wide-table-body');

const btnExportLong = document.getElementById('btn-export-long');
const btnExportWide = document.getElementById('btn-export-wide');

/**
 * 簡易 CSV 行分割器
 */
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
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
        fields.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    fields.push(cur.trim());
    return fields;
  }

  const headers = splitLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    rows.push({
      lineNo: i + 1,
      fields: splitLine(lines[i]),
    });
  }
  return { headers, rows };
}

/**
 * 農藥名稱標準化字典
 */
const ANALYTE_MAP = {
  carbofuran: 'Carbofuran',
  imidacloprid: 'Imidacloprid',
  acetamiprid: 'Acetamiprid',
  chlorpyrifos: 'Chlorpyrifos',
  fipronil: 'Fipronil',
};

function normalizeAnalyte(rawName) {
  if (!rawName) return '';
  const key = rawName.trim().toLowerCase();
  return ANALYTE_MAP[key] || (rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase());
}

/**
 * 欄位索引對齊
 */
function getColumnIndices(headers) {
  const norm = headers.map((h) => h.toLowerCase().replace(/[\s\-_]/g, ''));
  const findIdx = (keywords) => norm.findIndex((h) => keywords.some((k) => h.includes(k)));

  return {
    sampleId: findIdx(['sampleid', 'sample', '樣品編號']),
    matrix: findIdx(['matrix', '基質', '種類']),
    analyte: findIdx(['analyte', '化合物', '農藥名稱', 'compound']),
    area: findIdx(['peakarea', 'area', '訊號面積', '層析面積']),
    isArea: findIdx(['istdarea', 'isarea', '內標面積', '內標']),
    conc: findIdx(['calcconc', 'conc', '濃度']),
  };
}

/**
 * 解析法規限制表
 */
function parseLimits(limitsCsvText) {
  const { headers, rows } = parseCSV(limitsCsvText);
  const limitsMap = new Map();

  const idxAnalyte = headers.findIndex((h) => h.toLowerCase().includes('analyte') || h.includes('農藥') || h.includes('化合物'));
  const idxLimit = headers.findIndex((h) => h.includes('容許量') || h.toLowerCase().includes('limit') || h.toLowerCase().includes('mrl'));
  const idxLOQ = headers.findIndex((h) => h.includes('loq'));

  rows.forEach((r) => {
    const rawName = r.fields[idxAnalyte !== -1 ? idxAnalyte : 0];
    const stdName = normalizeAnalyte(rawName);
    const limitVal = parseFloat(r.fields[idxLimit !== -1 ? idxLimit : 1]);
    const loqVal = idxLOQ !== -1 ? parseFloat(r.fields[idxLOQ]) : null;

    if (stdName) {
      limitsMap.set(stdName, {
        limit: !isNaN(limitVal) ? limitVal : null,
        loq: !isNaN(loqVal) ? loqVal : null,
      });
    }
  });

  return limitsMap;
}

/**
 * 執行多批次彙整與判定
 */
function executeMerge() {
  if (loadedBatchFiles.length === 0) {
    alert('請先上傳或載入至少一個批次檢測 CSV 檔案！');
    return;
  }

  const warnings = [];
  const limitsContent = loadedLimitsContent || DEMO_FILES.limits;
  const limitsMap = parseLimits(limitsContent);

  const mergedRecords = [];
  const exceedRecords = [];

  loadedBatchFiles.forEach((file) => {
    const { headers, rows } = parseCSV(file.content);
    if (headers.length === 0 || rows.length === 0) {
      warnings.push(`檔案「${file.name}」內容為空或無法解析。`);
      return;
    }

    const col = getColumnIndices(headers);
    if (col.sampleId === -1 || col.analyte === -1 || col.conc === -1) {
      warnings.push(`檔案「${file.name}」缺少必要標頭（樣品編號、農藥/化合物、濃度）。`);
      return;
    }

    // 由檔案名稱推導批次名稱（例如 batch_20260920.csv -> 2026-09-20）
    let batchLabel = file.name.replace(/\.csv$/i, '');
    const dateMatch = batchLabel.match(/\d{8}/);
    if (dateMatch) {
      const d = dateMatch[0];
      batchLabel = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    }

    rows.forEach((row) => {
      const f = row.fields;
      const sampleId = (f[col.sampleId] || '').trim();
      const matrix = col.matrix !== -1 ? (f[col.matrix] || '').trim() : '-';
      const rawAnalyte = (f[col.analyte] || '').trim();
      const analyte = normalizeAnalyte(rawAnalyte);
      const area = col.area !== -1 ? (f[col.area] || '').trim() : '-';
      const isArea = col.isArea !== -1 ? (f[col.isArea] || '').trim() : '-';
      const concStr = (f[col.conc] || '').trim();

      const limitInfo = limitsMap.get(analyte);
      const limitVal = limitInfo ? limitInfo.limit : null;

      let isExceed = false;
      let isLOQ = false;
      let statusText = '合格';
      let concNum = null;

      if (!concStr) {
        statusText = '未檢測/空值';
      } else if (concStr.toUpperCase().includes('LOQ') || concStr.startsWith('<')) {
        isLOQ = true;
        statusText = '未檢出 (合格)';
      } else {
        concNum = parseFloat(concStr);
        if (isNaN(concNum)) {
          warnings.push(`檔案「${file.name}」第 ${row.lineNo} 列 (${sampleId})：濃度數值格式錯誤「${concStr}」`);
          statusText = '格式錯誤';
        } else if (limitVal !== null) {
          if (concNum > limitVal) {
            isExceed = true;
            statusText = '超標';
          } else {
            statusText = '合格';
          }
        } else {
          statusText = '未定標準';
        }
      }

      const rec = {
        batch: batchLabel,
        sampleId,
        matrix,
        analyte,
        rawAnalyte,
        area,
        isArea,
        concStr,
        concNum,
        limitVal,
        isLOQ,
        isExceed,
        statusText,
      };

      mergedRecords.push(rec);

      if (isExceed) {
        exceedRecords.push(rec);
      }
    });
  });

  lastLongResults = mergedRecords;
  lastExceedResults = exceedRecords;

  // 建立交叉寬表資料 (Pivot Matrix)
  lastWideResults = buildPivotMatrix(mergedRecords);

  // 渲染畫面
  renderWarnings(warnings);
  renderExceedPanel(exceedRecords);
  renderMasterPanel(mergedRecords, lastWideResults);
}

/**
 * 建立樣品交叉分析寬表
 */
function buildPivotMatrix(records) {
  // 取得所有唯一農藥清單
  const allAnalytes = Array.from(new Set(records.map((r) => r.analyte))).filter(Boolean);

  // 依據批次 + 樣品編號分組
  const sampleMap = new Map();
  records.forEach((r) => {
    const key = `${r.batch}__${r.sampleId}`;
    if (!sampleMap.has(key)) {
      sampleMap.set(key, {
        batch: r.batch,
        sampleId: r.sampleId,
        matrix: r.matrix,
        analytes: {},
        hasExceed: false,
      });
    }
    const sample = sampleMap.get(key);
    sample.analytes[r.analyte] = r;
    if (r.isExceed) {
      sample.hasExceed = true;
    }
  });

  return {
    analytes: allAnalytes,
    samples: Array.from(sampleMap.values()),
  };
}

/**
 * 呈現警示清單
 */
function renderWarnings(warnings) {
  if (warnings.length > 0) {
    warningList.innerHTML = warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    warningContainer.classList.add('active');
  } else {
    warningList.innerHTML = '';
    warningContainer.classList.remove('active');
  }
}

/**
 * 渲染超標清單區塊 (Exceedance List)
 */
function renderExceedPanel(exceeds) {
  exceedPanel.classList.add('active');

  if (exceeds.length === 0) {
    exceedBadge.className = 'exceed-badge badge-zero-exceed';
    exceedBadge.textContent = '✓ 本次彙整未發現任何超標項目';
    exceedTableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">
          🎉 所有批次檢測結果均符合法規容許量或低於定量極限 (<LOQ)！
        </td>
      </tr>
    `;
    return;
  }

  exceedBadge.className = 'exceed-badge';
  exceedBadge.textContent = `⚠️ 共檢出 ${exceeds.length} 筆農藥超標項目！`;

  exceedTableBody.innerHTML = exceeds
    .map((rec, i) => `
      <tr class="row-exceed">
        <td style="color: var(--text-muted);">${i + 1}</td>
        <td><strong>${escapeHtml(rec.batch)}</strong></td>
        <td><strong>${escapeHtml(rec.sampleId)}</strong></td>
        <td>${escapeHtml(rec.matrix)}</td>
        <td style="color: #b91c1c; font-weight: 600;">${escapeHtml(rec.analyte)}</td>
        <td style="color: #b91c1c; font-weight: 700; font-family: Consolas, monospace;">${escapeHtml(rec.concStr)}</td>
        <td style="color: var(--text-secondary); font-family: Consolas, monospace;">${rec.limitVal !== null ? rec.limitVal : '-'}</td>
        <td><span class="status-tag status-exceed">超標</span></td>
      </tr>
    `)
    .join('');
}

/**
 * 渲染總表面板（長表與寬表）
 */
function renderMasterPanel(longRecords, wideData) {
  masterPanel.classList.add('active');

  // 1. 渲染明細長表
  longTableBody.innerHTML = longRecords
    .map((rec, i) => {
      let tagClass = 'status-pass';
      if (rec.isExceed) tagClass = 'status-exceed';
      else if (rec.isLOQ) tagClass = 'status-nd';

      return `
        <tr class="${rec.isExceed ? 'row-exceed' : ''}">
          <td style="color: var(--text-muted);">${i + 1}</td>
          <td>${escapeHtml(rec.batch)}</td>
          <td style="font-weight: 600;">${escapeHtml(rec.sampleId)}</td>
          <td>${escapeHtml(rec.matrix)}</td>
          <td>${escapeHtml(rec.analyte)}</td>
          <td style="font-family: Consolas, monospace;">${escapeHtml(rec.area)}</td>
          <td style="font-family: Consolas, monospace;">${escapeHtml(rec.isArea)}</td>
          <td style="font-family: Consolas, monospace; font-weight: 600; ${rec.isExceed ? 'color:#b91c1c;' : ''}">${escapeHtml(rec.concStr)}</td>
          <td style="font-family: Consolas, monospace;">${rec.limitVal !== null ? rec.limitVal : '-'}</td>
          <td><span class="status-tag ${tagClass}">${escapeHtml(rec.statusText)}</span></td>
        </tr>
      `;
    })
    .join('');

  // 2. 渲染交叉分析寬表
  const headHtml = `
    <tr>
      <th>來源批次</th>
      <th>樣品編號</th>
      <th>基質</th>
      ${wideData.analytes.map((a) => `<th>${escapeHtml(a)} (mg/kg)</th>`).join('')}
      <th>總體判定</th>
    </tr>
  `;
  wideTableHead.innerHTML = headHtml;

  const bodyHtml = wideData.samples
    .map((s) => {
      const cells = wideData.analytes
        .map((a) => {
          const r = s.analytes[a];
          if (!r) return `<td class="cell-nd">-</td>`;
          if (r.isExceed) {
            return `<td class="cell-exceed" title="容許量: ${r.limitVal}">${escapeHtml(r.concStr)} (超標)</td>`;
          }
          if (r.isLOQ) {
            return `<td class="cell-nd">&lt;LOQ</td>`;
          }
          return `<td class="cell-pass">${escapeHtml(r.concStr)}</td>`;
        })
        .join('');

      const overallBadge = s.hasExceed
        ? `<span class="status-tag status-exceed">含超標項目</span>`
        : `<span class="status-tag status-pass">全數合格</span>`;

      return `
        <tr class="${s.hasExceed ? 'row-exceed' : ''}">
          <td>${escapeHtml(s.batch)}</td>
          <td style="font-weight: 600;">${escapeHtml(s.sampleId)}</td>
          <td>${escapeHtml(s.matrix)}</td>
          ${cells}
          <td>${overallBadge}</td>
        </tr>
      `;
    })
    .join('');

  wideTableBody.innerHTML = bodyHtml;

  // 滾動至結果
  exceedPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * 匯出 CSV 輔助函式
 */
function downloadCSV(csvContent, filename) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvField(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// 匯出超標清單
function exportExceedCSV() {
  if (lastExceedResults.length === 0) {
    alert('目前尚無超標清單可供匯出！');
    return;
  }
  const headers = ['來源批次', '樣品編號', '基質', '農藥名稱', '檢測濃度 (mg/kg)', '法規容許量 (mg/kg)', '判定結果'];
  const rows = lastExceedResults.map((r) => [
    r.batch,
    r.sampleId,
    r.matrix,
    r.analyte,
    r.concStr,
    r.limitVal !== null ? r.limitVal : '-',
    '超標',
  ]);
  const csv = [headers.map(escapeCsvField).join(','), ...rows.map((row) => row.map(escapeCsvField).join(','))].join('\r\n');
  downloadCSV(csv, `農藥殘留超標清單_${Date.now()}.csv`);
}

// 匯出整合明細長表
function exportLongCSV() {
  if (lastLongResults.length === 0) {
    alert('目前尚無總表明細可供匯出！');
    return;
  }
  const headers = ['來源批次', '樣品編號', '基質', '農藥名稱', '訊號峰面積', '內標峰面積', '檢測濃度 (mg/kg)', '法規容許量 (mg/kg)', '判定結果'];
  const rows = lastLongResults.map((r) => [
    r.batch,
    r.sampleId,
    r.matrix,
    r.analyte,
    r.area,
    r.isArea,
    r.concStr,
    r.limitVal !== null ? r.limitVal : '-',
    r.statusText,
  ]);
  const csv = [headers.map(escapeCsvField).join(','), ...rows.map((row) => row.map(escapeCsvField).join(','))].join('\r\n');
  downloadCSV(csv, `多批次檢驗明細總表_${Date.now()}.csv`);
}

// 匯出交叉分析寬表
function exportWideCSV() {
  if (!lastWideResults || lastWideResults.samples.length === 0) {
    alert('目前尚無交叉寬表可供匯出！');
    return;
  }
  const headers = ['來源批次', '樣品編號', '基質', ...lastWideResults.analytes.map((a) => `${a} (mg/kg)`), '總體判定'];
  const rows = lastWideResults.samples.map((s) => {
    const analyteCells = lastWideResults.analytes.map((a) => {
      const r = s.analytes[a];
      return r ? r.concStr : '-';
    });
    return [s.batch, s.sampleId, s.matrix, ...analyteCells, s.hasExceed ? '含超標項目' : '全數合格'];
  });
  const csv = [headers.map(escapeCsvField).join(','), ...rows.map((row) => row.map(escapeCsvField).join(','))].join('\r\n');
  downloadCSV(csv, `多批次樣品交叉分析寬表_${Date.now()}.csv`);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * 載入示範資料
 */
function loadDemoData() {
  loadedBatchFiles = DEMO_FILES.batches.map((b) => ({ name: b.name, content: b.content }));
  loadedLimitsContent = DEMO_FILES.limits;

  updateTagsDisplay();
  executeMerge();
}

/**
 * 清空所有資料
 */
function clearAll() {
  loadedBatchFiles = [];
  loadedLimitsContent = null;
  lastExceedResults = [];
  lastLongResults = [];
  lastWideResults = null;

  batchTags.innerHTML = '';
  limitsTag.innerHTML = '';
  warningContainer.classList.remove('active');
  warningList.innerHTML = '';

  exceedPanel.classList.remove('active');
  masterPanel.classList.remove('active');
  exceedTableBody.innerHTML = '';
  longTableBody.innerHTML = '';
  wideTableHead.innerHTML = '';
  wideTableBody.innerHTML = '';
}

function updateTagsDisplay() {
  batchTags.innerHTML = loadedBatchFiles.map((b) => `<span class="file-tag">📄 ${escapeHtml(b.name)}</span>`).join('');
  limitsTag.innerHTML = loadedLimitsContent ? `<span class="file-tag">⚖️ 已載入法規標準 (pesticide_limits.csv)</span>` : '';
}

// 綁定檔案上傳與拖曳
function setupUploads() {
  // 批次檔案上傳點擊與變更
  boxBatches.addEventListener('click', () => inputBatches.click());
  inputBatches.addEventListener('change', (e) => {
    handleBatchFiles(Array.from(e.target.files));
  });

  boxBatches.addEventListener('dragover', (e) => {
    e.preventDefault();
    boxBatches.classList.add('dragover');
  });
  boxBatches.addEventListener('dragleave', () => boxBatches.classList.remove('dragover'));
  boxBatches.addEventListener('drop', (e) => {
    e.preventDefault();
    boxBatches.classList.remove('dragover');
    handleBatchFiles(Array.from(e.dataTransfer.files));
  });

  // 法規標準上傳點擊與變更
  boxLimits.addEventListener('click', () => inputLimits.click());
  inputLimits.addEventListener('change', (e) => {
    if (e.target.files[0]) {
      handleLimitsFile(e.target.files[0]);
    }
  });

  boxLimits.addEventListener('dragover', (e) => {
    e.preventDefault();
    boxLimits.classList.add('dragover');
  });
  boxLimits.addEventListener('dragleave', () => boxLimits.classList.remove('dragover'));
  boxLimits.addEventListener('drop', (e) => {
    e.preventDefault();
    boxLimits.classList.remove('dragover');
    if (e.dataTransfer.files[0]) {
      handleLimitsFile(e.dataTransfer.files[0]);
    }
  });
}

function handleBatchFiles(files) {
  const csvFiles = files.filter((f) => f.name.toLowerCase().endsWith('.csv'));
  if (csvFiles.length === 0) return;

  let loadedCount = 0;
  csvFiles.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      // 避免重複載入同名檔案
      loadedBatchFiles = loadedBatchFiles.filter((b) => b.name !== file.name);
      loadedBatchFiles.push({
        name: file.name,
        content: e.target.result,
      });
      loadedCount++;
      if (loadedCount === csvFiles.length) {
        updateTagsDisplay();
      }
    };
    reader.readAsText(file, 'UTF-8');
  });
}

function handleLimitsFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    loadedLimitsContent = e.target.result;
    updateTagsDisplay();
  };
  reader.readAsText(file, 'UTF-8');
}

// 視圖切換 Tab
function setupTabs() {
  tabBtnLong.addEventListener('click', () => {
    tabBtnLong.classList.add('active');
    tabBtnWide.classList.remove('active');
    paneLong.classList.add('active');
    paneWide.classList.remove('active');
  });

  tabBtnWide.addEventListener('click', () => {
    tabBtnWide.classList.add('active');
    tabBtnLong.classList.remove('active');
    paneWide.classList.add('active');
    paneLong.classList.remove('active');
  });
}

// 初始化綁定
document.addEventListener('DOMContentLoaded', () => {
  setupUploads();
  setupTabs();

  btnLoadDemo.addEventListener('click', loadDemoData);
  btnRunMerge.addEventListener('click', executeMerge);
  btnClear.addEventListener('click', clearAll);

  btnExportExceed.addEventListener('click', exportExceedCSV);
  btnExportLong.addEventListener('click', exportLongCSV);
  btnExportWide.addEventListener('click', exportWideCSV);
});
