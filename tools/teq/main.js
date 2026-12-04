/**
 * 「戴奧辛 TEQ 計算機」核心邏輯 (Vanilla JS)
 * 遵守全站共同規格與 tools/teq/SPEC.md：
 * 純前端記憶體運算、WHO 2005 TEF 預設 + 自訂 CSV 覆蓋、
 * ND 多模式計算與並列比較、13C 回收率品管警示、原生 Canvas 長條圖與 UTF-8 BOM CSV 匯出。
 */

// 預設 WHO 2005 TEF 標準對照表（對應 DOC/WHO2005_TEF.csv）
const DEFAULT_WHO2005_TEF = [
  ['2,3,7,8-TeCDD', 1],
  ['1,2,3,7,8-PeCDD', 1],
  ['1,2,3,4,7,8-HxCDD', 0.1],
  ['1,2,3,6,7,8-HxCDD', 0.1],
  ['1,2,3,7,8,9-HxCDD', 0.1],
  ['1,2,3,4,6,7,8-HpCDD', 0.01],
  ['OCDD', 0.0003],
  ['2,3,7,8-TeCDF', 0.1],
  ['1,2,3,7,8-PeCDF', 0.03],
  ['2,3,4,7,8-PeCDF', 0.3],
  ['1,2,3,4,7,8-HxCDF', 0.1],
  ['1,2,3,6,7,8-HxCDF', 0.1],
  ['2,3,4,6,7,8-HxCDF', 0.1],
  ['1,2,3,7,8,9-HxCDF', 0.1],
  ['1,2,3,4,6,7,8-HpCDF', 0.01],
  ['1,2,3,4,7,8,9-HpCDF', 0.01],
  ['OCDF', 0.0003],
];

// 內建示範資料（對應 DOC/dioxin_congeners.csv：S01～S05 共 85 筆）
const DEMO_CONGENERS_CSV = `Sample,Congener,Conc (pg/g),DL (pg/g),13C Recovery (%)
S01,"2,3,7,8-TeCDD",ND,0.16,88.5
S01,"1,2,3,7,8-PeCDD",ND,0.071,76.5
S01,"1,2,3,4,7,8-HxCDD",ND,0.198,70.2
S01,"1,2,3,6,7,8-HxCDD",0.981,0.077,64.9
S01,"1,2,3,7,8,9-HxCDD",0.644,0.149,62.4
S01,"1,2,3,4,6,7,8-HpCDD",6.285,0.171,82.5
S01,OCDD,98.384,0.166,67.1
S01,"2,3,7,8-TeCDF",1.359,0.098,98.8
S01,"1,2,3,7,8-PeCDF",0.984,0.112,91.5
S01,"2,3,4,7,8-PeCDF",0.848,0.151,59.8
S01,"1,2,3,4,7,8-HxCDF",2.049,0.197,79.8
S01,"1,2,3,6,7,8-HxCDF",1.765,0.183,71.6
S01,"2,3,4,6,7,8-HxCDF",1.375,0.193,77.7
S01,"1,2,3,7,8,9-HxCDF",0.19,0.173,60.8
S01,"1,2,3,4,6,7,8-HpCDF",9.584,0.137,59.2
S01,"1,2,3,4,7,8,9-HpCDF",0.621,0.18,73
S01,OCDF,22.915,0.077,72.7
S02,"2,3,7,8-TeCDD",0.554,0.164,79.4
S02,"1,2,3,7,8-PeCDD",1.102,0.191,102.1
S02,"1,2,3,4,7,8-HxCDD",1.076,0.141,61.6
S02,"1,2,3,6,7,8-HxCDD",1.739,0.061,81.4
S02,"1,2,3,7,8,9-HxCDD",1.545,0.108,71.2
S02,"1,2,3,4,6,7,8-HpCDD",42.971,0.126,88.7
S02,OCDD,183.601,0.082,57
S02,"2,3,7,8-TeCDF",3.713,0.101,101.1
S02,"1,2,3,7,8-PeCDF",2.01,0.177,55.4
S02,"2,3,4,7,8-PeCDF",2.62,0.086,56.1
S02,"1,2,3,4,7,8-HxCDF",3.405,0.129,77.7
S02,"1,2,3,6,7,8-HxCDF",2.126,0.051,92.8
S02,"2,3,4,6,7,8-HxCDF",3.279,0.171,74.5
S02,"1,2,3,7,8,9-HxCDF",0.644,0.192,101
S02,"1,2,3,4,6,7,8-HpCDF",13.4,0.091,104.4
S02,"1,2,3,4,7,8,9-HpCDF",2.149,0.15,69.6
S02,OCDF,39.647,0.152,98.9
S03,"2,3,7,8-TeCDD",1.769,0.136,94.9
S03,"1,2,3,7,8-PeCDD",4.374,0.131,99.9
S03,"1,2,3,4,7,8-HxCDD",3.172,0.171,57.7
S03,"1,2,3,6,7,8-HxCDD",6.036,0.134,76.8
S03,"1,2,3,7,8,9-HxCDD",4.78,0.113,75.8
S03,"1,2,3,4,6,7,8-HpCDD",61.601,0.102,77.6
S03,OCDD,486.577,0.07,78
S03,"2,3,7,8-TeCDF",10.592,0.147,87.6
S03,"1,2,3,7,8-PeCDF",6.733,0.138,67.4
S03,"2,3,4,7,8-PeCDF",9.695,0.132,72.8
S03,"1,2,3,4,7,8-HxCDF",9.6,0.074,102.3
S03,"1,2,3,6,7,8-HxCDF",8.616,0.122,67.4
S03,"2,3,4,6,7,8-HxCDF",8.649,0.122,64.6
S03,"1,2,3,7,8,9-HxCDF",1.698,0.062,64.8
S03,"1,2,3,4,6,7,8-HpCDF",57.685,0.11,84.7
S03,"1,2,3,4,7,8,9-HpCDF",6.671,0.17,98.3
S03,OCDF,96.35,0.112,55.1
S04,"2,3,7,8-TeCDD",0.441,0.066,82.5
S04,"1,2,3,7,8-PeCDD",0.608,0.188,63.6
S04,"1,2,3,4,7,8-HxCDD",0.65,0.083,56.2
S04,"1,2,3,6,7,8-HxCDD",1.3,0.065,55.3
S04,"1,2,3,7,8,9-HxCDD",1.107,0.061,63.9
S04,"1,2,3,4,6,7,8-HpCDD",17.308,0.078,80.2
S04,OCDD,105.612,0.137,92.6
S04,"2,3,7,8-TeCDF",2.775,0.101,82.1
S04,"1,2,3,7,8-PeCDF",1.806,0.081,77.6
S04,"2,3,4,7,8-PeCDF",2.353,0.174,32.4
S04,"1,2,3,4,7,8-HxCDF",1.744,0.058,86.9
S04,"1,2,3,6,7,8-HxCDF",2.165,0.052,83
S04,"2,3,4,6,7,8-HxCDF",2.256,0.152,71
S04,"1,2,3,7,8,9-HxCDF",0.572,0.106,100.9
S04,"1,2,3,4,6,7,8-HpCDF",14.101,0.121,86.1
S04,"1,2,3,4,7,8,9-HpCDF",1.323,0.139,81.5
S04,OCDF,25.925,0.132,69
S05,"2,3,7,8-TeCDD",4.768,0.13,55.9
S05,"1,2,3,7,8-PeCDD",10.216,0.182,58
S05,"1,2,3,4,7,8-HxCDD",7.313,0.187,83.6
S05,"1,2,3,6,7,8-HxCDD",23.434,0.145,55.8
S05,"1,2,3,7,8,9-HxCDD",14.566,0.06,65.3
S05,"1,2,3,4,6,7,8-HpCDD",258.008,0.179,76.9
S05,OCDD,1430.262,0.121,66.5
S05,"2,3,7,8-TeCDF",25.496,0.194,58
S05,"1,2,3,7,8-PeCDF",24.525,0.191,81.3
S05,"2,3,4,7,8-PeCDF",29.508,0.062,84.5
S05,"1,2,3,4,7,8-HxCDF",34.014,0.115,94.6
S05,"1,2,3,6,7,8-HxCDF",26.452,0.194,102.7
S05,"2,3,4,6,7,8-HxCDF",42.597,0.115,77.2
S05,"1,2,3,7,8,9-HxCDF",5.839,0.189,93.1
S05,"1,2,3,4,6,7,8-HpCDF",253.244,0.083,57
S05,"1,2,3,4,7,8,9-HpCDF",21.216,0.099,76.7
S05,OCDF,266.515,0.165,68.8`;

const ND_MODE_META = {
  lb: { key: 'lb', label: '下限值 (ND = 0)', short: 'LB (ND=0)' },
  mb: { key: 'mb', label: '中間值 (ND = 1/2 DL)', short: 'MB (1/2 DL)' },
  ub: { key: 'ub', label: '上限值 (ND = 1 DL)', short: 'UB (1 DL)' },
  compare: { key: 'compare', label: '三模式並列比較 (LB / MB / UB)', short: '三模式比較' },
};

// 全域記憶體狀態（隨關即清）
let activeTefMap = buildDefaultTefMap();
let tefSourceLabel = 'WHO 2005（預設 17 項）';
let isCustomTef = false;
let lastCalculation = null; // { samples, rows, mode, recMin, recMax }
let selectedSampleFilter = 'ALL';
let activeDetailNdMode = 'mb';

// DOM 元素參考
const warningContainer = document.getElementById('warning-container');
const warningList = document.getElementById('warning-list');

const tefSourceBadge = document.getElementById('tef-source-badge');
const btnResetTef = document.getElementById('btn-reset-tef');
const ndModeSelect = document.getElementById('nd-mode-select');
const recMinInput = document.getElementById('rec-min');
const recMaxInput = document.getElementById('rec-max');

const boxTefUpload = document.getElementById('box-tef-upload');
const inputTefFile = document.getElementById('input-tef-file');

const boxSampleUpload = document.getElementById('box-sample-upload');
const inputSampleFile = document.getElementById('input-sample-file');
const sampleFileTag = document.getElementById('sample-file-tag');
const dataTextarea = document.getElementById('data-textarea');

const btnLoadDemo = document.getElementById('btn-load-demo');
const btnClear = document.getElementById('btn-clear');
const btnCalculate = document.getElementById('btn-calculate');

const resultsSection = document.getElementById('results-section');
const statSamples = document.getElementById('stat-samples');
const statRows = document.getElementById('stat-rows');
const statNd = document.getElementById('stat-nd');
const statQcFail = document.getElementById('stat-qc-fail');
const statQcPill = document.getElementById('stat-qc-pill');
const qcSummaryNote = document.getElementById('qc-summary-note');

const chartModeLabel = document.getElementById('chart-mode-label');
const teqChartCanvas = document.getElementById('teq-chart');

const summaryTableHead = document.getElementById('summary-table-head');
const summaryTableBody = document.getElementById('summary-table-body');
const sampleFilterSelect = document.getElementById('sample-filter-select');
const detailNdModeSelect = document.getElementById('detail-nd-mode');
const detailTableBody = document.getElementById('detail-table-body');

const btnExportSummary = document.getElementById('btn-export-summary');
const btnExportDetails = document.getElementById('btn-export-details');

/**
 * 建立預設 WHO 2005 TEF 查表 Map（key 為小寫標準化名稱）
 */
function buildDefaultTefMap() {
  const map = new Map();
  DEFAULT_WHO2005_TEF.forEach(([name, tef]) => {
    map.set(normalizeCongenerKey(name), { name, tef });
  });
  return map;
}

function normalizeCongenerKey(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, '');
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

function formatNum(value, decimals = 4) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  if (Math.abs(value) >= 1000) {
    return value.toFixed(3);
  }
  if (Math.abs(value) < 0.0001) {
    return value.toExponential(3);
  }
  return Number(value.toFixed(decimals)).toString();
}

function showErrors(errors) {
  if (errors && errors.length > 0) {
    warningList.innerHTML = errors.map((msg) => `<li>${escapeHtml(msg)}</li>`).join('');
    warningContainer.classList.add('active');
  } else {
    warningList.innerHTML = '';
    warningContainer.classList.remove('active');
  }
}

/**
 * 解析單行 CSV 或 TSV（支援雙引號包覆逗號，如 "2,3,7,8-TeCDD"）
 */
function splitDelimitedLine(line, delimiter) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * 解析多行 CSV / Excel Tab 貼上文字，保留真實 1-based 列號
 */
function parseTableText(rawText) {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/);

  const nonEmptyLines = [];
  for (let i = 0; i < rawLines.length; i++) {
    if (rawLines[i].trim().length > 0) {
      nonEmptyLines.push({ lineNo: i + 1, text: rawLines[i] });
    }
  }

  if (nonEmptyLines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headerLine = nonEmptyLines[0].text;
  const delimiter = headerLine.includes('\t') ? '\t' : ',';
  const headers = splitDelimitedLine(headerLine, delimiter);

  const rows = [];
  for (let i = 1; i < nonEmptyLines.length; i++) {
    const item = nonEmptyLines[i];
    rows.push({
      lineNo: item.lineNo,
      fields: splitDelimitedLine(item.text, delimiter),
    });
  }
  return { headers, rows };
}

/**
 * 解析並套用自訂 TEF CSV
 */
function handleCustomTefText(text, fileName) {
  const { headers, rows } = parseTableText(text);
  const errors = [];

  if (headers.length === 0 || rows.length === 0) {
    showErrors(['自訂 TEF 檔案內容為空，請確認包含標題列與 TEF 係數資料。']);
    return;
  }

  const normHeaders = headers.map((h) => h.toLowerCase().replace(/[\s\-_()]/g, ''));
  const idxCongener = normHeaders.findIndex((h) =>
    ['congener', '同源物', '化合物', 'analyte'].some((k) => h.includes(k))
  );
  const idxTef = normHeaders.findIndex((h) => h === 'tef' || h.includes('tef'));

  if (idxCongener === -1 || idxTef === -1) {
    showErrors(['自訂 TEF 檔案缺少必要欄位：請確認標頭包含 Congener（同源物）與 TEF。']);
    return;
  }

  const newMap = new Map();
  rows.forEach((row) => {
    if (row.fields.length <= Math.max(idxCongener, idxTef)) {
      errors.push(`TEF 檔第 ${row.lineNo} 列欄位數不足，無法解析`);
      return;
    }
    const name = row.fields[idxCongener].trim();
    const tefStr = row.fields[idxTef].trim();
    const tefVal = Number(tefStr);

    if (!name) {
      errors.push(`TEF 檔第 ${row.lineNo} 列缺少同源物名稱`);
      return;
    }
    if (tefStr === '' || !Number.isFinite(tefVal) || tefVal < 0) {
      errors.push(`TEF 檔第 ${row.lineNo} 列 TEF 數值格式錯誤：請輸入大於或等於 0 的數字`);
      return;
    }
    newMap.set(normalizeCongenerKey(name), { name, tef: tefVal });
  });

  if (errors.length > 0) {
    showErrors(errors);
    return;
  }

  activeTefMap = newMap;
  isCustomTef = true;
  tefSourceLabel = `自訂：${fileName}（${newMap.size} 項）`;
  updateTefBadge();
  showErrors([]);

  // 若畫面上已有輸入資料則自動重新計算
  if (dataTextarea.value.trim()) {
    runCalculation();
  }
}

function resetTefToDefault() {
  activeTefMap = buildDefaultTefMap();
  isCustomTef = false;
  tefSourceLabel = 'WHO 2005（預設 17 項）';
  inputTefFile.value = '';
  updateTefBadge();
  if (dataTextarea.value.trim()) {
    runCalculation();
  }
}

function updateTefBadge() {
  tefSourceBadge.textContent = `TEF：${tefSourceLabel}`;
  btnResetTef.hidden = !isCustomTef;
}

/**
 * 找出樣品資料欄位索引
 */
function findSampleColumnIndices(headers) {
  const norm = headers.map((h) => h.toLowerCase().replace(/[\s\-_()%]/g, ''));
  const findCol = (aliases) => norm.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  return {
    sample: findCol(['sampleid', 'sample', '樣品編號', '樣品']),
    congener: findCol(['congener', '同源物', '化合物', 'analyte']),
    conc: findCol(['conc', 'concentration', '實測濃度', '濃度']),
    dl: findCol(['dl', 'detectionlimit', '偵測極限']),
    recovery: findCol(['13crecovery', 'recovery', '回收率']),
  };
}

/**
 * 解析樣品輸入資料與參數檢核，回傳 { errors, records, recMin, recMax }
 */
function parseAndValidateSampleInput() {
  const errors = [];
  const rawText = dataTextarea.value;

  const recMin = Number(recMinInput.value);
  const recMax = Number(recMaxInput.value);
  if (!Number.isFinite(recMin) || !Number.isFinite(recMax) || recMin < 0 || recMin >= recMax) {
    errors.push('13C 回收率合格範圍設定有誤：下限須大於等於 0 且小於上限。');
  }

  if (!rawText.trim()) {
    errors.push('請先貼上檢測數據、上傳 CSV 檔，或點擊「載入示範資料（S01～S05）」。');
    return { errors, records: [], recMin, recMax };
  }

  const { headers, rows } = parseTableText(rawText);
  if (headers.length === 0 || rows.length === 0) {
    errors.push('檢測數據內容不完整，請確認包含標題列與至少 1 列樣品數據。');
    return { errors, records: [], recMin, recMax };
  }

  const cols = findSampleColumnIndices(headers);
  const missingCols = [];
  if (cols.sample === -1) missingCols.push('Sample（樣品編號）');
  if (cols.congener === -1) missingCols.push('Congener（同源物）');
  if (cols.conc === -1) missingCols.push('Conc（實測濃度）');
  if (cols.dl === -1) missingCols.push('DL（偵測極限）');
  if (cols.recovery === -1) missingCols.push('13C Recovery（回收率）');

  if (missingCols.length > 0) {
    errors.push(`缺少必要欄位：${missingCols.join('、')}`);
    return { errors, records: [], recMin, recMax };
  }

  const maxRequiredIdx = Math.max(cols.sample, cols.congener, cols.conc, cols.dl, cols.recovery);
  const records = [];

  rows.forEach((row) => {
    if (row.fields.length <= maxRequiredIdx) {
      errors.push(`第 ${row.lineNo} 列欄位數不足，無法解析`);
      return;
    }

    const sampleId = row.fields[cols.sample].trim();
    const congenerRaw = row.fields[cols.congener].trim();
    const concRaw = row.fields[cols.conc].trim();
    const dlRaw = row.fields[cols.dl].trim();
    const recRaw = row.fields[cols.recovery].trim();

    if (!sampleId) {
      errors.push(`第 ${row.lineNo} 列缺少樣品編號（Sample）`);
      return;
    }
    if (!congenerRaw) {
      errors.push(`第 ${row.lineNo} 列缺少同源物名稱（Congener）`);
      return;
    }

    const isNd = concRaw.toUpperCase() === 'ND';
    const concNum = Number(concRaw);
    if (!isNd && (concRaw === '' || !Number.isFinite(concNum) || concNum < 0)) {
      errors.push(`第 ${row.lineNo} 列濃度格式錯誤：請輸入非負數值或 ND（目前為「${concRaw || '空白'}」）`);
      return;
    }

    const dlNum = Number(dlRaw);
    if (dlRaw === '' || !Number.isFinite(dlNum) || dlNum < 0) {
      errors.push(`第 ${row.lineNo} 列偵測極限（DL）格式錯誤：請輸入大於或等於 0 的數值（目前為「${dlRaw || '空白'}」）`);
      return;
    }

    const recNum = Number(recRaw.replace(/%$/, ''));
    if (recRaw === '' || !Number.isFinite(recNum)) {
      errors.push(`第 ${row.lineNo} 列 13C 回收率格式錯誤：請輸入有效數值（目前為「${recRaw || '空白'}」）`);
      return;
    }

    const tefEntry = activeTefMap.get(normalizeCongenerKey(congenerRaw));
    if (!tefEntry) {
      errors.push(`第 ${row.lineNo} 列同源物「${congenerRaw}」在目前 TEF 對照表中找不到對應係數`);
      return;
    }

    const usedLb = isNd ? 0 : concNum;
    const usedMb = isNd ? 0.5 * dlNum : concNum;
    const usedUb = isNd ? dlNum : concNum;

    let qcStatus = '合格';
    if (recNum < recMin) {
      qcStatus = '回收率偏低';
    } else if (recNum > recMax) {
      qcStatus = '回收率偏高';
    }

    records.push({
      lineNo: row.lineNo,
      sampleId,
      congener: tefEntry.name,
      isNd,
      concRaw: isNd ? 'ND' : concNum,
      dl: dlNum,
      recovery: recNum,
      qcStatus,
      isQcAlert: qcStatus !== '合格',
      tef: tefEntry.tef,
      used: { lb: usedLb, mb: usedMb, ub: usedUb },
      teq: {
        lb: usedLb * tefEntry.tef,
        mb: usedMb * tefEntry.tef,
        ub: usedUb * tefEntry.tef,
      },
    });
  });

  return { errors, records, recMin, recMax };
}

/**
 * 依樣品彙整計算結果
 */
function aggregateBySample(records) {
  const sampleMap = new Map();

  records.forEach((rec) => {
    if (!sampleMap.has(rec.sampleId)) {
      sampleMap.set(rec.sampleId, {
        sampleId: rec.sampleId,
        totalCount: 0,
        detectedCount: 0,
        ndCount: 0,
        qcAlertCount: 0,
        qcAlerts: [],
        teq: { lb: 0, mb: 0, ub: 0 },
        items: [],
      });
    }
    const sample = sampleMap.get(rec.sampleId);
    sample.totalCount += 1;
    if (rec.isNd) {
      sample.ndCount += 1;
    } else {
      sample.detectedCount += 1;
    }
    if (rec.isQcAlert) {
      sample.qcAlertCount += 1;
      sample.qcAlerts.push(`${rec.congener} (${rec.recovery}%)`);
    }
    sample.teq.lb += rec.teq.lb;
    sample.teq.mb += rec.teq.mb;
    sample.teq.ub += rec.teq.ub;
    sample.items.push(rec);
  });

  return Array.from(sampleMap.values());
}

/**
 * 執行主計算流程並刷新結果畫面
 */
function runCalculation() {
  const { errors, records, recMin, recMax } = parseAndValidateSampleInput();

  if (errors.length > 0) {
    showErrors(errors);
    resultsSection.hidden = true;
    lastCalculation = null;
    return;
  }

  showErrors([]);
  const samples = aggregateBySample(records);
  const mode = ndModeSelect.value;

  lastCalculation = {
    samples,
    records,
    mode,
    recMin,
    recMax,
  };

  if (mode !== 'compare') {
    activeDetailNdMode = mode;
    detailNdModeSelect.value = mode;
    detailNdModeSelect.hidden = true;
  } else {
    detailNdModeSelect.hidden = false;
    activeDetailNdMode = detailNdModeSelect.value || 'mb';
  }

  // 更新樣品下拉選單
  const prevFilter = selectedSampleFilter;
  const sampleIds = samples.map((s) => s.sampleId);
  sampleFilterSelect.innerHTML = [
    '<option value="ALL">全部樣品</option>',
    ...sampleIds.map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(id)}</option>`),
  ].join('');
  selectedSampleFilter = sampleIds.includes(prevFilter) ? prevFilter : 'ALL';
  sampleFilterSelect.value = selectedSampleFilter;

  resultsSection.hidden = false;
  renderAllResults();
}

/**
 * 渲染全部結果區塊（摘要卡、圖表、樣品總表、明細表）
 */
function renderAllResults() {
  if (!lastCalculation) return;
  renderSummaryBanner(lastCalculation);
  renderTeqChart(lastCalculation);
  renderSummaryTable(lastCalculation);
  renderDetailTable(lastCalculation);
}

function renderSummaryBanner({ samples, records, recMin, recMax }) {
  const ndCount = records.filter((r) => r.isNd).length;
  const qcAlerts = records.filter((r) => r.isQcAlert);

  statSamples.textContent = samples.length;
  statRows.textContent = records.length;
  statNd.textContent = ndCount;
  statQcFail.textContent = qcAlerts.length;

  if (qcAlerts.length > 0) {
    statQcPill.classList.add('has-alert');
    qcSummaryNote.className = 'qc-summary-note qc-warn';
    const previewList = qcAlerts
      .slice(0, 5)
      .map((r) => `${r.sampleId} 的 ${r.congener}（${r.recovery}%，${r.qcStatus}）`)
      .join('、');
    const extra = qcAlerts.length > 5 ? ` 等共 ${qcAlerts.length} 筆` : '';
    qcSummaryNote.textContent =
      `⚠️ 共計算 ${samples.length} 個樣品（${records.length} 筆紀錄），發現 ${qcAlerts.length} 筆 13C 回收率超出 ${recMin}%～${recMax}% 範圍：${previewList}${extra}。異常筆數仍已照常計入總 TEQ，建議複驗或備註。`;
  } else {
    statQcPill.classList.remove('has-alert');
    qcSummaryNote.className = 'qc-summary-note qc-ok';
    qcSummaryNote.textContent = `✓ 共計算 ${samples.length} 個樣品（${records.length} 筆紀錄），所有 13C 回收率皆落在 ${recMin}%～${recMax}% 合格範圍內。`;
  }
}

/**
 * 使用純原生 HTML5 Canvas 繪製各樣品總 TEQ 比較長條圖
 */
function renderTeqChart({ samples, mode }) {
  const meta = ND_MODE_META[mode] || ND_MODE_META.mb;
  chartModeLabel.textContent = meta.label;

  const canvas = teqChartCanvas;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = Math.max(620, Math.min(920, samples.length * 145 + 160));
  const cssHeight = 360;

  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.maxWidth = `${cssWidth}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.clearRect(0, 0, cssWidth, cssHeight);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const padding = { top: 46, right: 28, bottom: 58, left: 74 };
  const plotW = cssWidth - padding.left - padding.right;
  const plotH = cssHeight - padding.top - padding.bottom;

  // 取得最大數值以設定 Y 軸比例
  let maxVal = 0;
  samples.forEach((s) => {
    if (mode === 'compare') {
      maxVal = Math.max(maxVal, s.teq.lb, s.teq.mb, s.teq.ub);
    } else {
      maxVal = Math.max(maxVal, s.teq[mode]);
    }
  });
  const yMax = maxVal > 0 ? maxVal * 1.18 : 1;

  // 繪製水平格線與 Y 軸刻度
  const yTicks = 5;
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  for (let i = 0; i <= yTicks; i++) {
    const val = (yMax / yTicks) * i;
    const y = padding.top + plotH - (val / yMax) * plotH;

    ctx.strokeStyle = i === 0 ? '#94a3b8' : '#eef2f6';
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#525252';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatNum(val, 2), padding.left - 8, y);
  }

  // Y 軸線與單位名稱
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + plotH);
  ctx.stroke();

  ctx.fillStyle = '#525252';
  ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('總 TEQ (pg WHO-TEQ/g)', padding.left, padding.top - 14);

  // 繪製長條與圖例
  const groupW = plotW / Math.max(samples.length, 1);

  if (mode === 'compare') {
    const series = [
      { key: 'lb', label: 'ND=0 (LB)', color: '#60a5fa' },
      { key: 'mb', label: '1/2 DL (MB)', color: '#0f62fe' },
      { key: 'ub', label: '1 DL (UB)', color: '#1e3a8a' },
    ];
    drawChartLegend(ctx, cssWidth - padding.right, 16, series);

    const barGap = 4;
    const barW = Math.min(28, Math.max(10, (groupW * 0.68 - barGap * 2) / 3));
    const totalGroupBarsW = barW * 3 + barGap * 2;

    samples.forEach((sample, idx) => {
      const centerX = padding.left + groupW * (idx + 0.5);
      const startX = centerX - totalGroupBarsW / 2;

      series.forEach((s, sIdx) => {
        const val = sample.teq[s.key];
        const barH = (val / yMax) * plotH;
        const x = startX + sIdx * (barW + barGap);
        const y = padding.top + plotH - barH;

        ctx.fillStyle = s.color;
        ctx.fillRect(x, y, barW, barH);

        // 僅在中間或較寬時標註數值避免重疊
        if (sIdx === 1 || barW >= 22) {
          ctx.fillStyle = '#1f2937';
          ctx.font = '10px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(formatNum(val, 2), x + barW / 2, y - 3);
        }
      });

      drawSampleXLabel(ctx, sample, centerX, padding.top + plotH + 18);
    });
  } else {
    const barW = Math.min(54, Math.max(18, groupW * 0.48));
    samples.forEach((sample, idx) => {
      const val = sample.teq[mode];
      const barH = (val / yMax) * plotH;
      const centerX = padding.left + groupW * (idx + 0.5);
      const x = centerX - barW / 2;
      const y = padding.top + plotH - barH;

      ctx.fillStyle = sample.qcAlertCount > 0 ? '#d97706' : '#0f62fe';
      ctx.fillRect(x, y, barW, barH);

      ctx.fillStyle = '#161616';
      ctx.font = 'bold 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(formatNum(val, 3), centerX, y - 5);

      drawSampleXLabel(ctx, sample, centerX, padding.top + plotH + 18);
    });
  }
}

function drawSampleXLabel(ctx, sample, x, y) {
  ctx.fillStyle = sample.qcAlertCount > 0 ? '#b45309' : '#161616';
  ctx.font = 'bold 12px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const label = sample.qcAlertCount > 0 ? `${sample.sampleId} ⚠` : sample.sampleId;
  ctx.fillText(label, x, y);
}

function drawChartLegend(ctx, rightX, topY, series) {
  let cursorX = rightX;
  ctx.font = '11px -apple-system, sans-serif';
  ctx.textBaseline = 'middle';

  for (let i = series.length - 1; i >= 0; i--) {
    const item = series[i];
    const textW = ctx.measureText(item.label).width;
    cursorX -= textW;
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, cursorX, topY);

    cursorX -= 16;
    ctx.fillStyle = item.color;
    ctx.fillRect(cursorX, topY - 5, 11, 11);
    cursorX -= 14;
  }
}

/**
 * 渲染樣品總 TEQ 摘要表
 */
function renderSummaryTable({ samples, mode }) {
  if (mode === 'compare') {
    summaryTableHead.innerHTML = `
      <tr>
        <th>樣品編號</th>
        <th class="num-cell">檢出項數 / 總項數</th>
        <th class="num-cell">ND 項數</th>
        <th class="num-cell">下限 TEQ (ND=0)</th>
        <th class="num-cell">中間值 TEQ (1/2 DL)</th>
        <th class="num-cell">上限 TEQ (1 DL)</th>
        <th class="num-cell">回收率異常</th>
        <th>品管狀態</th>
      </tr>
    `;
  } else {
    const label = ND_MODE_META[mode].short;
    summaryTableHead.innerHTML = `
      <tr>
        <th>樣品編號</th>
        <th class="num-cell">檢出項數 / 總項數</th>
        <th class="num-cell">ND 項數</th>
        <th class="num-cell">總 TEQ [${escapeHtml(label)}] (pg WHO-TEQ/g)</th>
        <th class="num-cell">回收率異常</th>
        <th>品管狀態</th>
      </tr>
    `;
  }

  summaryTableBody.innerHTML = samples
    .map((s) => {
      const isSelected = selectedSampleFilter === s.sampleId;
      const rowClasses = ['summary-row-clickable'];
      if (isSelected) rowClasses.push('row-selected');
      if (s.qcAlertCount > 0) rowClasses.push('row-qc-alert');

      const qcBadge =
        s.qcAlertCount > 0
          ? `<span class="status-tag status-warn">⚠️ 有異常（${s.qcAlertCount} 筆）</span>`
          : `<span class="status-tag status-pass">✓ 合格</span>`;

      const teqCells =
        mode === 'compare'
          ? `
            <td class="num-cell">${formatNum(s.teq.lb, 4)}</td>
            <td class="num-cell"><strong>${formatNum(s.teq.mb, 4)}</strong></td>
            <td class="num-cell">${formatNum(s.teq.ub, 4)}</td>
          `
          : `<td class="num-cell"><strong>${formatNum(s.teq[mode], 4)}</strong></td>`;

      return `
        <tr class="${rowClasses.join(' ')}" data-sample-id="${escapeHtml(s.sampleId)}">
          <td><strong>${escapeHtml(s.sampleId)}</strong></td>
          <td class="num-cell">${s.detectedCount} / ${s.totalCount}</td>
          <td class="num-cell">${s.ndCount}</td>
          ${teqCells}
          <td class="num-cell">${s.qcAlertCount}</td>
          <td>${qcBadge}</td>
        </tr>
      `;
    })
    .join('');

  // 綁定點擊列快速篩選明細表
  summaryTableBody.querySelectorAll('tr[data-sample-id]').forEach((tr) => {
    tr.addEventListener('click', () => {
      const id = tr.getAttribute('data-sample-id');
      selectedSampleFilter = selectedSampleFilter === id ? 'ALL' : id;
      sampleFilterSelect.value = selectedSampleFilter;
      renderSummaryTable(lastCalculation);
      renderDetailTable(lastCalculation);
    });
  });
}

/**
 * 渲染 17 種同源物貢獻明細表
 */
function renderDetailTable({ samples, records, mode }) {
  const ndKey = mode === 'compare' ? activeDetailNdMode : mode;
  const sampleTotals = new Map(samples.map((s) => [s.sampleId, s.teq[ndKey]]));

  const visibleRows =
    selectedSampleFilter === 'ALL'
      ? records
      : records.filter((r) => r.sampleId === selectedSampleFilter);

  detailTableBody.innerHTML = visibleRows
    .map((r) => {
      const total = sampleTotals.get(r.sampleId) || 0;
      const itemTeq = r.teq[ndKey];
      const contribPct = total > 0 ? (itemTeq / total) * 100 : 0;

      const concDisplay = r.isNd
        ? `<span class="status-tag status-nd">ND</span>`
        : formatNum(r.concRaw, 4);

      let qcTag = `<span class="status-tag status-pass">合格</span>`;
      if (r.qcStatus === '回收率偏低') {
        qcTag = `<span class="status-tag status-fail">⚠️ 回收率偏低</span>`;
      } else if (r.qcStatus === '回收率偏高') {
        qcTag = `<span class="status-tag status-warn">⚠️ 回收率偏高</span>`;
      }

      return `
        <tr class="${r.isQcAlert ? 'row-qc-alert' : ''}">
          <td><strong>${escapeHtml(r.sampleId)}</strong></td>
          <td>${escapeHtml(r.congener)}</td>
          <td class="num-cell">${concDisplay}</td>
          <td class="num-cell">${formatNum(r.dl, 4)}</td>
          <td class="num-cell">${formatNum(r.used[ndKey], 4)}</td>
          <td class="num-cell">${r.tef}</td>
          <td class="num-cell"><strong>${formatNum(itemTeq, 5)}</strong></td>
          <td class="num-cell">
            <div class="contrib-cell">
              <div class="contrib-bar-bg"><div class="contrib-bar-fill" style="width:${Math.min(100, contribPct).toFixed(1)}%"></div></div>
              <span>${contribPct.toFixed(2)}%</span>
            </div>
          </td>
          <td class="num-cell">${r.recovery}%</td>
          <td>${qcTag}</td>
        </tr>
      `;
    })
    .join('');
}

/**
 * 產生並下載含 UTF-8 BOM 的 CSV 檔案
 */
function downloadCsv(filename, headers, rows) {
  const escapeCsvCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportSummaryCsv() {
  if (!lastCalculation) return;
  const { samples, mode, recMin, recMax } = lastCalculation;

  if (mode === 'compare') {
    const headers = [
      '樣品編號',
      '檢出項數',
      '總項數',
      'ND項數',
      '下限TEQ_ND=0 (pg WHO-TEQ/g)',
      '中間值TEQ_1/2DL (pg WHO-TEQ/g)',
      '上限TEQ_1DL (pg WHO-TEQ/g)',
      '13C回收率異常筆數',
      `品管狀態 (${recMin}%-${recMax}%)`,
      'TEF版本',
    ];
    const rows = samples.map((s) => [
      s.sampleId,
      s.detectedCount,
      s.totalCount,
      s.ndCount,
      s.teq.lb.toFixed(6),
      s.teq.mb.toFixed(6),
      s.teq.ub.toFixed(6),
      s.qcAlertCount,
      s.qcAlertCount > 0 ? `有異常 (${s.qcAlerts.join('; ')})` : '合格',
      tefSourceLabel,
    ]);
    downloadCsv('dioxin_teq_summary_compare.csv', headers, rows);
  } else {
    const modeLabel = ND_MODE_META[mode].short;
    const headers = [
      '樣品編號',
      '檢出項數',
      '總項數',
      'ND項數',
      `總TEQ_${modeLabel} (pg WHO-TEQ/g)`,
      '13C回收率異常筆數',
      `品管狀態 (${recMin}%-${recMax}%)`,
      'TEF版本',
    ];
    const rows = samples.map((s) => [
      s.sampleId,
      s.detectedCount,
      s.totalCount,
      s.ndCount,
      s.teq[mode].toFixed(6),
      s.qcAlertCount,
      s.qcAlertCount > 0 ? `有異常 (${s.qcAlerts.join('; ')})` : '合格',
      tefSourceLabel,
    ]);
    downloadCsv(`dioxin_teq_summary_${mode}.csv`, headers, rows);
  }
}

function exportDetailsCsv() {
  if (!lastCalculation) return;
  const { samples, records, mode } = lastCalculation;
  const ndKey = mode === 'compare' ? activeDetailNdMode : mode;
  const sampleTotals = new Map(samples.map((s) => [s.sampleId, s.teq[ndKey]]));
  const visibleRows =
    selectedSampleFilter === 'ALL'
      ? records
      : records.filter((r) => r.sampleId === selectedSampleFilter);

  const headers = [
    '樣品編號',
    '同源物',
    '實測濃度 (pg/g)',
    'DL (pg/g)',
    `代入濃度_${ND_MODE_META[ndKey].short} (pg/g)`,
    'TEF',
    '單項TEQ (pg WHO-TEQ/g)',
    '貢獻比例 (%)',
    '13C回收率 (%)',
    '品管狀態',
  ];

  const rows = visibleRows.map((r) => {
    const total = sampleTotals.get(r.sampleId) || 0;
    const itemTeq = r.teq[ndKey];
    const contribPct = total > 0 ? (itemTeq / total) * 100 : 0;
    return [
      r.sampleId,
      r.congener,
      r.concRaw,
      r.dl,
      r.used[ndKey],
      r.tef,
      itemTeq.toFixed(6),
      contribPct.toFixed(2),
      r.recovery,
      r.qcStatus,
    ];
  });

  const suffix = selectedSampleFilter === 'ALL' ? 'all' : selectedSampleFilter;
  downloadCsv(`dioxin_teq_details_${suffix}_${ndKey}.csv`, headers, rows);
}

/**
 * 綁定拖曳與點擊上傳
 */
function setupDropzone(boxEl, inputEl, onFileLoaded) {
  boxEl.addEventListener('click', () => inputEl.click());
  boxEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputEl.click();
    }
  });

  inputEl.addEventListener('change', (e) => {
    if (e.target.files[0]) {
      onFileLoaded(e.target.files[0]);
    }
  });

  boxEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    boxEl.classList.add('dragover');
  });
  boxEl.addEventListener('dragleave', () => boxEl.classList.remove('dragover'));
  boxEl.addEventListener('drop', (e) => {
    e.preventDefault();
    boxEl.classList.remove('dragover');
    if (e.dataTransfer.files[0]) {
      onFileLoaded(e.dataTransfer.files[0]);
    }
  });
}

function readCsvFile(file, callback) {
  const reader = new FileReader();
  reader.onload = (e) => callback(e.target.result, file.name);
  reader.readAsText(file, 'UTF-8');
}

function loadDemoData() {
  dataTextarea.value = DEMO_CONGENERS_CSV;
  sampleFileTag.innerHTML = '<span class="file-tag">已載入示範資料：dioxin_congeners.csv (85 筆)</span>';
  selectedSampleFilter = 'ALL';
  runCalculation();
}

function clearAll() {
  dataTextarea.value = '';
  inputSampleFile.value = '';
  sampleFileTag.innerHTML = '';
  selectedSampleFilter = 'ALL';
  lastCalculation = null;
  resultsSection.hidden = true;
  showErrors([]);
}

// 初始化事件綁定
document.addEventListener('DOMContentLoaded', () => {
  updateTefBadge();

  setupDropzone(boxSampleUpload, inputSampleFile, (file) => {
    readCsvFile(file, (text, name) => {
      dataTextarea.value = text;
      sampleFileTag.innerHTML = `<span class="file-tag">已載入檔案：${escapeHtml(name)}</span>`;
      selectedSampleFilter = 'ALL';
      runCalculation();
    });
  });

  setupDropzone(boxTefUpload, inputTefFile, (file) => {
    readCsvFile(file, (text, name) => {
      handleCustomTefText(text, name);
    });
  });

  btnResetTef.addEventListener('click', resetTefToDefault);
  btnLoadDemo.addEventListener('click', loadDemoData);
  btnClear.addEventListener('click', clearAll);
  btnCalculate.addEventListener('click', runCalculation);

  ndModeSelect.addEventListener('change', () => {
    if (lastCalculation) runCalculation();
  });
  recMinInput.addEventListener('change', () => {
    if (lastCalculation) runCalculation();
  });
  recMaxInput.addEventListener('change', () => {
    if (lastCalculation) runCalculation();
  });

  sampleFilterSelect.addEventListener('change', () => {
    selectedSampleFilter = sampleFilterSelect.value;
    if (lastCalculation) {
      renderSummaryTable(lastCalculation);
      renderDetailTable(lastCalculation);
    }
  });

  detailNdModeSelect.addEventListener('change', () => {
    activeDetailNdMode = detailNdModeSelect.value;
    if (lastCalculation) {
      renderDetailTable(lastCalculation);
    }
  });

  btnExportSummary.addEventListener('click', exportSummaryCsv);
  btnExportDetails.addEventListener('click', exportDetailsCsv);
});
