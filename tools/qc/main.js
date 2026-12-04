/**
 * 「QC 管制圖」核心邏輯 (Vanilla JS)
 * 遵守全站共同規格與 tools/qc/SPEC.md：
 * 純前端記憶體運算、自動統計 (Mean ± 2SD/3SD) 與手動固定界線切換、
 * 越界與連續偏移趨勢判定 (2-2s, 7-x̄)、原生 Canvas 管制折線圖與 UTF-8 BOM CSV 匯出。
 */

// 內建示範資料（對應 DOC/lcs_pb_recovery.csv：40 天 Pb LCS 品管數據）
const DEMO_QC_CSV = `Date,QC Sample,Element,Recovery (%)
2026-08-01,LCS,Pb,99.7
2026-08-02,LCS,Pb,100
2026-08-03,LCS,Pb,101.6
2026-08-04,LCS,Pb,97
2026-08-05,LCS,Pb,100.3
2026-08-06,LCS,Pb,98.4
2026-08-07,LCS,Pb,100
2026-08-08,LCS,Pb,100.3
2026-08-09,LCS,Pb,102.2
2026-08-10,LCS,Pb,97
2026-08-11,LCS,Pb,101.6
2026-08-12,LCS,Pb,102.1
2026-08-13,LCS,Pb,98.2
2026-08-14,LCS,Pb,96.1
2026-08-15,LCS,Pb,97.9
2026-08-16,LCS,Pb,99.5
2026-08-17,LCS,Pb,102.3
2026-08-18,LCS,Pb,103
2026-08-19,LCS,Pb,95.2
2026-08-20,LCS,Pb,96.3
2026-08-21,LCS,Pb,104.7
2026-08-22,LCS,Pb,99.5
2026-08-23,LCS,Pb,98.4
2026-08-24,LCS,Pb,104.6
2026-08-25,LCS,Pb,101.1
2026-08-26,LCS,Pb,101.3
2026-08-27,LCS,Pb,98.9
2026-08-28,LCS,Pb,109.4
2026-08-29,LCS,Pb,94
2026-08-30,LCS,Pb,104.7
2026-08-31,LCS,Pb,100.6
2026-09-01,LCS,Pb,100.6
2026-09-02,LCS,Pb,103.8
2026-09-03,LCS,Pb,105.9
2026-09-04,LCS,Pb,105.9
2026-09-05,LCS,Pb,100.9
2026-09-06,LCS,Pb,99.5
2026-09-07,LCS,Pb,90.5
2026-09-08,LCS,Pb,94.3
2026-09-09,LCS,Pb,101`;

// 全域記憶體狀態（隨關即清）
let parsedGroups = new Map(); // key -> { key, label, qcSample, element, rows }
let activeGroupKey = '';
let activeEvaluation = null; // 當前組別計算結果

// DOM 元素參考
const warningContainer = document.getElementById('warning-container');
const warningList = document.getElementById('warning-list');

const limitModeBadge = document.getElementById('limit-mode-badge');
const limitModeRadios = document.querySelectorAll('input[name="limit-mode"]');
const manualLimitsBox = document.getElementById('manual-limits-box');
const manualLclInput = document.getElementById('manual-lcl');
const manualLwlInput = document.getElementById('manual-lwl');
const manualClInput = document.getElementById('manual-cl');
const manualUwlInput = document.getElementById('manual-uwl');
const manualUclInput = document.getElementById('manual-ucl');

const boxQcUpload = document.getElementById('box-qc-upload');
const inputQcFile = document.getElementById('input-qc-file');
const qcFileTag = document.getElementById('qc-file-tag');
const dataTextarea = document.getElementById('data-textarea');

const btnLoadDemo = document.getElementById('btn-load-demo');
const btnClear = document.getElementById('btn-clear');
const btnCalculate = document.getElementById('btn-calculate');

const resultsSection = document.getElementById('results-section');
const groupSelect = document.getElementById('group-select');

const statCount = document.getElementById('stat-count');
const statCl = document.getElementById('stat-cl');
const statSd = document.getElementById('stat-sd');
const statWl = document.getElementById('stat-wl');
const statClRange = document.getElementById('stat-cl-range');
const statAlerts = document.getElementById('stat-alerts');
const statAlertPill = document.getElementById('stat-alert-pill');
const qcConclusionBanner = document.getElementById('qc-conclusion-banner');

const chartTitle = document.getElementById('chart-title');
const qcChartCanvas = document.getElementById('qc-chart');
const btnExportCsv = document.getElementById('btn-export-csv');

const chkOnlyIssues = document.getElementById('chk-only-issues');
const thDeviation = document.getElementById('th-deviation');
const detailTableBody = document.getElementById('detail-table-body');

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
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

function getSelectedLimitMode() {
  const checked = document.querySelector('input[name="limit-mode"]:checked');
  return checked ? checked.value : 'auto';
}

function syncModeUI() {
  const mode = getSelectedLimitMode();
  if (mode === 'manual') {
    manualLimitsBox.hidden = false;
    limitModeBadge.textContent = '模式：手動設定固定界線';
  } else {
    manualLimitsBox.hidden = true;
    limitModeBadge.textContent = '模式：自動統計界線（平均值 ± SD）';
  }
}

/**
 * 解析單行 CSV 或 TSV（支援雙引號包覆）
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

function findColumnIndices(headers) {
  const norm = headers.map((h) => h.toLowerCase().replace(/[\s\-_()%]/g, ''));
  const findCol = (aliases) => norm.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  return {
    date: findCol(['date', 'rundate', '檢測日期', '日期']),
    qcSample: findCol(['qcsample', 'sample', '品管樣品']),
    element: findCol(['element', 'analyte', '元素', '化合物', '項目']),
    recovery: findCol(['recovery', '回收率']),
  };
}

/**
 * 檢核輸入資料與界線設定，並依 (QC Sample, Element) 分組
 */
function parseAndValidateAll() {
  const errors = [];
  const limitMode = getSelectedLimitMode();
  let manualLimits = null;

  if (limitMode === 'manual') {
    const lcl = Number(manualLclInput.value);
    const lwl = Number(manualLwlInput.value);
    const cl = Number(manualClInput.value);
    const uwl = Number(manualUwlInput.value);
    const ucl = Number(manualUclInput.value);

    if (![lcl, lwl, cl, uwl, ucl].every(Number.isFinite)) {
      errors.push('手動界線設定錯誤：請確認 LCL、LWL、CL、UWL、UCL 皆為有效數值。');
    } else if (!(lcl < lwl && lwl < cl && cl < uwl && uwl < ucl)) {
      errors.push('手動界線設定錯誤：必須滿足 LCL < LWL < CL < UWL < UCL。');
    } else {
      manualLimits = { lcl, lwl, cl, uwl, ucl };
    }
  }

  const rawText = dataTextarea.value;
  if (!rawText.trim()) {
    errors.push('請先貼上品管數據、上傳 CSV 檔，或點擊「載入示範資料（40 天 Pb LCS）」。');
    return { errors, groups: new Map(), limitMode, manualLimits };
  }

  const { headers, rows } = parseTableText(rawText);
  if (headers.length === 0 || rows.length === 0) {
    errors.push('品管數據內容不完整，請確認包含標題列與至少 2 列數據。');
    return { errors, groups: new Map(), limitMode, manualLimits };
  }

  const cols = findColumnIndices(headers);
  const missingCols = [];
  if (cols.date === -1) missingCols.push('Date（日期）');
  if (cols.qcSample === -1) missingCols.push('QC Sample（品管樣品）');
  if (cols.element === -1) missingCols.push('Element（元素）');
  if (cols.recovery === -1) missingCols.push('Recovery (%)（回收率）');

  if (missingCols.length > 0) {
    errors.push(`缺少必要欄位：${missingCols.join('、')}`);
    return { errors, groups: new Map(), limitMode, manualLimits };
  }

  const maxIdx = Math.max(cols.date, cols.qcSample, cols.element, cols.recovery);
  const groups = new Map();

  rows.forEach((row) => {
    if (row.fields.length <= maxIdx) {
      errors.push(`第 ${row.lineNo} 列欄位數不足，無法解析`);
      return;
    }

    const dateStr = row.fields[cols.date].trim();
    const qcSample = row.fields[cols.qcSample].trim();
    const element = row.fields[cols.element].trim();
    const recRaw = row.fields[cols.recovery].trim();

    if (!dateStr) {
      errors.push(`第 ${row.lineNo} 列缺少日期（Date）`);
      return;
    }
    if (!qcSample) {
      errors.push(`第 ${row.lineNo} 列缺少品管樣品名稱（QC Sample）`);
      return;
    }
    if (!element) {
      errors.push(`第 ${row.lineNo} 列缺少元素名稱（Element）`);
      return;
    }

    const recVal = Number(recRaw.replace(/%$/, ''));
    if (recRaw === '' || !Number.isFinite(recVal)) {
      errors.push(`第 ${row.lineNo} 列回收率格式錯誤：請輸入有效數值（目前為「${recRaw || '空白'}」）`);
      return;
    }

    const key = `${qcSample}|||${element}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        label: `${qcSample} - ${element}`,
        qcSample,
        element,
        rows: [],
      });
    }
    groups.get(key).rows.push({
      lineNo: row.lineNo,
      date: dateStr,
      qcSample,
      element,
      recovery: recVal,
    });
  });

  if (errors.length === 0 && groups.size === 0) {
    errors.push('沒有解析到任何有效的品管資料列。');
  }

  return { errors, groups, limitMode, manualLimits };
}

/**
 * 計算單一組別的統計界線並執行 4 項品管規則判定
 */
function evaluateGroup(group, limitMode, manualLimits) {
  const rows = group.rows;
  const n = rows.length;
  const values = rows.map((r) => r.recovery);
  const mean = values.reduce((sum, v) => sum + v, 0) / n;
  const variance =
    n > 1 ? values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);

  const limits =
    limitMode === 'manual'
      ? { ...manualLimits }
      : {
          cl: mean,
          uwl: mean + 2 * sd,
          lwl: mean - 2 * sd,
          ucl: mean + 3 * sd,
          lcl: mean - 3 * sd,
        };

  let consecutiveAboveCl = 0;
  let consecutiveBelowCl = 0;
  let consecutiveAboveUwl = 0;
  let consecutiveBelowLwl = 0;

  const evaluatedRows = rows.map((row, idx) => {
    const x = row.recovery;
    const rules = [];
    let severity = 'normal'; // 'normal' | 'warning' | 'alert'

    // 1. 單點超出管制線 (失控)
    if (x > limits.ucl) {
      rules.push(`超出上管制線 UCL（>${limits.ucl.toFixed(2)}%）`);
      severity = 'alert';
    } else if (x < limits.lcl) {
      rules.push(`低於下管制線 LCL（<${limits.lcl.toFixed(2)}%）`);
      severity = 'alert';
    } else if (x > limits.uwl) {
      // 2. 單點落在警戒區 (UWL < x <= UCL)
      rules.push(`超出上警戒線 UWL（>${limits.uwl.toFixed(2)}%）`);
      severity = 'warning';
    } else if (x < limits.lwl) {
      // 2. 單點落在警戒區 (LCL <= x < LWL)
      rules.push(`低於下警戒線 LWL（<${limits.lwl.toFixed(2)}%）`);
      severity = 'warning';
    }

    // 3. 連續 2 點同側超過警戒線 (2-2s)
    if (x > limits.uwl) {
      consecutiveAboveUwl += 1;
      consecutiveBelowLwl = 0;
      if (consecutiveAboveUwl >= 2) {
        rules.push(`連續 ${consecutiveAboveUwl} 點同側超過上警戒線 (2-2s，前一點 ${rows[idx - 1].date})`);
        severity = 'alert';
      }
    } else if (x < limits.lwl) {
      consecutiveBelowLwl += 1;
      consecutiveAboveUwl = 0;
      if (consecutiveBelowLwl >= 2) {
        rules.push(`連續 ${consecutiveBelowLwl} 點同側低於下警戒線 (2-2s，前一點 ${rows[idx - 1].date})`);
        severity = 'alert';
      }
    } else {
      consecutiveAboveUwl = 0;
      consecutiveBelowLwl = 0;
    }

    // 4. 連續 7 點位於中心線同側 (7-x̄)
    if (x > limits.cl) {
      consecutiveAboveCl += 1;
      consecutiveBelowCl = 0;
      if (consecutiveAboveCl >= 7) {
        rules.push(`連續 ${consecutiveAboveCl} 點位於中心線上方 (7-x̄ 系統偏移)`);
        severity = 'alert';
      }
    } else if (x < limits.cl) {
      consecutiveBelowCl += 1;
      consecutiveAboveCl = 0;
      if (consecutiveBelowCl >= 7) {
        rules.push(`連續 ${consecutiveBelowCl} 點位於中心線下方 (7-x̄ 系統偏移)`);
        severity = 'alert';
      }
    } else {
      consecutiveAboveCl = 0;
      consecutiveBelowCl = 0;
    }

    const zScore = sd > 0 ? (x - mean) / sd : 0;
    const diffFromCl = x - limits.cl;

    let statusLabel = '正常';
    if (severity === 'alert') statusLabel = '異常（失控/趨勢）';
    else if (severity === 'warning') statusLabel = '警戒';

    return {
      index: idx + 1,
      ...row,
      zScore,
      diffFromCl,
      severity,
      statusLabel,
      rules,
    };
  });

  const alertRows = evaluatedRows.filter((r) => r.severity === 'alert');
  const warningRows = evaluatedRows.filter((r) => r.severity === 'warning');

  return {
    group,
    limitMode,
    n,
    mean,
    sd,
    limits,
    rows: evaluatedRows,
    alertCount: alertRows.length,
    warningCount: warningRows.length,
  };
}

/**
 * 執行主計算流程並渲染畫面
 */
function runCalculation() {
  const { errors, groups, limitMode, manualLimits } = parseAndValidateAll();

  if (errors.length > 0) {
    showErrors(errors);
    resultsSection.hidden = true;
    activeEvaluation = null;
    return;
  }

  parsedGroups = groups;
  const groupKeys = Array.from(groups.keys());
  if (!groups.has(activeGroupKey)) {
    activeGroupKey = groupKeys[0];
  }

  const selectedGroup = groups.get(activeGroupKey);
  if (selectedGroup.rows.length < 2) {
    showErrors([`組別「${selectedGroup.label}」有效數據只有 ${selectedGroup.rows.length} 筆，至少需提供 2 筆才能計算管制圖。`]);
    resultsSection.hidden = true;
    activeEvaluation = null;
    return;
  }

  showErrors([]);
  groupSelect.innerHTML = groupKeys
    .map((k) => {
      const g = groups.get(k);
      return `<option value="${escapeHtml(k)}">${escapeHtml(g.label)}（${g.rows.length} 筆）</option>`;
    })
    .join('');
  groupSelect.value = activeGroupKey;

  activeEvaluation = evaluateGroup(selectedGroup, limitMode, manualLimits);
  resultsSection.hidden = false;
  renderAllResults();
}

function renderAllResults() {
  if (!activeEvaluation) return;
  renderSummary(activeEvaluation);
  drawQcChart(activeEvaluation);
  renderDetailTable(activeEvaluation);
}

function renderSummary(evalData) {
  const { group, limitMode, n, sd, limits, rows, alertCount, warningCount } = evalData;

  statCount.textContent = `${n} 筆`;
  statCl.textContent = `${limits.cl.toFixed(2)}%`;
  statSd.textContent = `${sd.toFixed(2)}%`;
  statWl.textContent = `${limits.lwl.toFixed(2)}% ～ ${limits.uwl.toFixed(2)}%`;
  statClRange.textContent = `${limits.lcl.toFixed(2)}% ～ ${limits.ucl.toFixed(2)}%`;
  statAlerts.textContent = `${alertCount} / ${warningCount}`;

  statAlertPill.classList.remove('has-alert', 'has-warn');
  if (alertCount > 0) {
    statAlertPill.classList.add('has-alert');
  } else if (warningCount > 0) {
    statAlertPill.classList.add('has-warn');
  }

  const modeText = limitMode === 'manual' ? '手動固定界線' : '自動統計界線';
  chartTitle.textContent = `QC 管制折線圖 — ${group.label}（${modeText}）`;

  const issueRows = rows.filter((r) => r.severity !== 'normal');
  if (alertCount > 0) {
    qcConclusionBanner.className = 'qc-conclusion-banner qc-alert';
    const preview = issueRows
      .slice(0, 4)
      .map((r) => `${r.date}（${r.recovery}%：${r.rules[0]}）`)
      .join('；');
    const extra = issueRows.length > 4 ? ` 等共 ${issueRows.length} 筆` : '';
    qcConclusionBanner.textContent = `🚨 發現 ${alertCount} 筆異常、${warningCount} 筆警戒：${preview}${extra}。建議檢查儀器穩定度或當日檢驗紀錄。`;
  } else if (warningCount > 0) {
    qcConclusionBanner.className = 'qc-conclusion-banner qc-warn';
    const preview = issueRows
      .slice(0, 4)
      .map((r) => `${r.date}（${r.recovery}%）`)
      .join('、');
    qcConclusionBanner.textContent = `⚠️ 無失控異常，但有 ${warningCount} 筆落在警戒區（±2 SD～±3 SD）：${preview}，請持續觀察後續趨勢。`;
  } else {
    qcConclusionBanner.className = 'qc-conclusion-banner qc-ok';
    qcConclusionBanner.textContent = `✓ ${group.label} 共 ${n} 筆數據全數落在正常範圍內，未觸發越界或連續偏移趨勢異常。`;
  }
}

/**
 * 使用純原生 HTML5 Canvas 繪製 QC 管制折線圖
 */
function drawQcChart(evalData) {
  const { limits, rows } = evalData;
  const canvas = qcChartCanvas;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = Math.max(680, Math.min(940, rows.length * 22 + 200));
  const cssHeight = 400;

  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.maxWidth = `${cssWidth}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.clearRect(0, 0, cssWidth, cssHeight);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const padding = { top: 44, right: 112, bottom: 64, left: 64 };
  const plotW = cssWidth - padding.left - padding.right;
  const plotH = cssHeight - padding.top - padding.bottom;

  const allValues = rows.map((r) => r.recovery).concat([limits.lcl, limits.ucl]);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(rawMax - rawMin, 2);
  const yMin = rawMin - span * 0.14;
  const yMax = rawMax + span * 0.14;

  const scaleX = (idx) =>
    rows.length === 1
      ? padding.left + plotW / 2
      : padding.left + (idx / (rows.length - 1)) * plotW;
  const scaleY = (val) => padding.top + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

  // 背景水平淡格線與 Y 軸刻度
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const yTickCount = 5;
  for (let i = 0; i <= yTickCount; i++) {
    const val = yMin + ((yMax - yMin) / yTickCount) * i;
    const y = scaleY(val);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#525252';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${val.toFixed(1)}%`, padding.left - 8, y);
  }

  // Y / X 主軸線
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + plotH);
  ctx.lineTo(padding.left + plotW, padding.top + plotH);
  ctx.stroke();

  // 繪製 5 條水平管制/警戒/中心線
  const refLines = [
    { name: 'UCL', val: limits.ucl, color: '#dc2626', dash: [6, 4], width: 1.5 },
    { name: 'UWL', val: limits.uwl, color: '#d97706', dash: [4, 4], width: 1.3 },
    { name: 'CL', val: limits.cl, color: '#0f62fe', dash: [], width: 1.8 },
    { name: 'LWL', val: limits.lwl, color: '#d97706', dash: [4, 4], width: 1.3 },
    { name: 'LCL', val: limits.lcl, color: '#dc2626', dash: [6, 4], width: 1.5 },
  ];

  refLines.forEach((line) => {
    const y = scaleY(line.val);
    ctx.save();
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width;
    ctx.setLineDash(line.dash);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotW, y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = line.color;
    ctx.font = 'bold 11px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${line.name} (${line.val.toFixed(1)}%)`, padding.left + plotW + 8, y);
  });

  // 繪製時間序列折線
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  rows.forEach((row, idx) => {
    const x = scaleX(idx);
    const y = scaleY(row.recovery);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 繪製數據圓點與異常數值標註
  rows.forEach((row, idx) => {
    const x = scaleX(idx);
    const y = scaleY(row.recovery);

    let fill = '#0f62fe';
    let radius = 4;
    if (row.severity === 'warning') {
      fill = '#d97706';
      radius = 5.5;
    } else if (row.severity === 'alert') {
      fill = '#dc2626';
      radius = 6.5;
    }

    if (row.severity !== 'normal') {
      ctx.beginPath();
      ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
      ctx.fillStyle = row.severity === 'alert' ? 'rgba(220, 38, 38, 0.18)' : 'rgba(217, 119, 6, 0.2)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    if (row.severity !== 'normal') {
      ctx.fillStyle = row.severity === 'alert' ? '#b91c1c' : '#b45309';
      ctx.font = 'bold 10px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      const placeBelow = y < padding.top + 24;
      ctx.textBaseline = placeBelow ? 'top' : 'bottom';
      ctx.fillText(`${row.recovery}%`, x, placeBelow ? y + radius + 5 : y - radius - 5);
    }
  });

  // X 軸日期刻度（自動控制間隔避免文字重疊）
  const maxTicks = Math.min(rows.length, 9);
  const step = Math.max(1, Math.ceil((rows.length - 1) / Math.max(maxTicks - 1, 1)));
  ctx.fillStyle = '#525252';
  ctx.font = '11px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let idx = 0; idx < rows.length; idx += step) {
    const x = scaleX(idx);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, padding.top + plotH);
    ctx.lineTo(x, padding.top + plotH + 5);
    ctx.stroke();

    ctx.fillText(rows[idx].date, x, padding.top + plotH + 9);
  }
  // 確保最後一個日期刻度有標出（若與前一個距離足夠）
  const lastIdx = rows.length - 1;
  if (lastIdx > 0 && lastIdx % step >= Math.ceil(step / 2)) {
    const x = scaleX(lastIdx);
    ctx.fillText(rows[lastIdx].date, x, padding.top + plotH + 9);
  }

  // 圖表上方圖例
  const legendItems = [
    { label: '正常', color: '#0f62fe' },
    { label: '警戒 (±2SD 區間)', color: '#d97706' },
    { label: '失控 / 趨勢異常', color: '#dc2626' },
  ];
  let lx = padding.left;
  ctx.font = '11.5px -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  legendItems.forEach((item) => {
    ctx.beginPath();
    ctx.arc(lx + 5, 18, 5, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, lx + 14, 18);
    lx += ctx.measureText(item.label).width + 32;
  });
}

/**
 * 渲染每日品管判定明細表
 */
function renderDetailTable(evalData) {
  const { limitMode, rows } = evalData;
  const onlyIssues = chkOnlyIssues.checked;
  const visibleRows = onlyIssues ? rows.filter((r) => r.severity !== 'normal') : rows;

  thDeviation.textContent =
    limitMode === 'manual' ? '與中心線差值 (%)' : '偏離中心線 (Z-score)';

  if (visibleRows.length === 0) {
    detailTableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; color:#6b7280; padding:1.5rem;">
          目前沒有異常或警戒項目 🎉
        </td>
      </tr>
    `;
    return;
  }

  detailTableBody.innerHTML = visibleRows
    .map((r) => {
      let rowClass = '';
      let badge = '<span class="status-tag status-pass">✓ 正常</span>';
      if (r.severity === 'alert') {
        rowClass = 'row-alert';
        badge = `<span class="status-tag status-fail">🚨 ${escapeHtml(r.statusLabel)}</span>`;
      } else if (r.severity === 'warning') {
        rowClass = 'row-warning';
        badge = `<span class="status-tag status-warn">⚠️ ${escapeHtml(r.statusLabel)}</span>`;
      }

      const deviationText =
        limitMode === 'manual'
          ? `${r.diffFromCl >= 0 ? '+' : ''}${r.diffFromCl.toFixed(2)}%`
          : `${r.zScore >= 0 ? '+' : ''}${r.zScore.toFixed(2)} SD`;

      const rulesText = r.rules.length > 0 ? r.rules.join('；') : '—';

      return `
        <tr class="${rowClass}">
          <td>${r.index}</td>
          <td><strong>${escapeHtml(r.date)}</strong></td>
          <td>${escapeHtml(r.qcSample)}</td>
          <td>${escapeHtml(r.element)}</td>
          <td class="num-cell"><strong>${r.recovery}%</strong></td>
          <td class="num-cell">${deviationText}</td>
          <td>${badge}</td>
          <td>${escapeHtml(rulesText)}</td>
        </tr>
      `;
    })
    .join('');
}

/**
 * 匯出含 UTF-8 BOM 的 QC 判定結果 CSV
 */
function exportQcCsv() {
  if (!activeEvaluation) return;
  const { group, limitMode, n, mean, sd, limits, rows } = activeEvaluation;

  const escapeCsvCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const summaryLines = [
    ['組別', group.label],
    ['界線模式', limitMode === 'manual' ? '手動固定界線' : '自動統計界線 (Mean ± SD)'],
    ['有效筆數', n],
    ['平均值 (Mean %)', mean.toFixed(3)],
    ['標準差 (SD %)', sd.toFixed(3)],
    ['LCL / LWL / CL / UWL / UCL (%)', `${limits.lcl.toFixed(2)} / ${limits.lwl.toFixed(2)} / ${limits.cl.toFixed(2)} / ${limits.uwl.toFixed(2)} / ${limits.ucl.toFixed(2)}`],
    [],
  ];

  const headers = [
    '序號',
    '日期',
    '品管樣品',
    '元素',
    '回收率 (%)',
    limitMode === 'manual' ? '與中心線差值 (%)' : 'Z-score (SD倍數)',
    '判定狀態',
    '觸發規則說明',
  ];

  const dataLines = rows.map((r) => [
    r.index,
    r.date,
    r.qcSample,
    r.element,
    r.recovery,
    limitMode === 'manual' ? r.diffFromCl.toFixed(2) : r.zScore.toFixed(3),
    r.statusLabel,
    r.rules.length > 0 ? r.rules.join('；') : '正常',
  ]);

  const allLines = [...summaryLines, headers, ...dataLines]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + allLines], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `qc_chart_${group.qcSample}_${group.element}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 綁定上傳區拖曳與點擊
 */
function setupDropzone() {
  boxQcUpload.addEventListener('click', () => inputQcFile.click());
  boxQcUpload.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputQcFile.click();
    }
  });

  const loadFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      dataTextarea.value = e.target.result;
      qcFileTag.innerHTML = `<span class="file-tag">已載入檔案：${escapeHtml(file.name)}</span>`;
      activeGroupKey = '';
      runCalculation();
    };
    reader.readAsText(file, 'UTF-8');
  };

  inputQcFile.addEventListener('change', (e) => {
    if (e.target.files[0]) loadFile(e.target.files[0]);
  });

  boxQcUpload.addEventListener('dragover', (e) => {
    e.preventDefault();
    boxQcUpload.classList.add('dragover');
  });
  boxQcUpload.addEventListener('dragleave', () => boxQcUpload.classList.remove('dragover'));
  boxQcUpload.addEventListener('drop', (e) => {
    e.preventDefault();
    boxQcUpload.classList.remove('dragover');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
}

function loadDemoData() {
  dataTextarea.value = DEMO_QC_CSV;
  qcFileTag.innerHTML = '<span class="file-tag">已載入示範資料：lcs_pb_recovery.csv (40 筆)</span>';
  activeGroupKey = '';
  runCalculation();
}

function clearAll() {
  dataTextarea.value = '';
  inputQcFile.value = '';
  qcFileTag.innerHTML = '';
  parsedGroups = new Map();
  activeGroupKey = '';
  activeEvaluation = null;
  chkOnlyIssues.checked = false;
  resultsSection.hidden = true;
  showErrors([]);
}

// 初始化綁定
document.addEventListener('DOMContentLoaded', () => {
  syncModeUI();
  setupDropzone();

  limitModeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      syncModeUI();
      if (dataTextarea.value.trim()) runCalculation();
    });
  });

  [manualLclInput, manualLwlInput, manualClInput, manualUwlInput, manualUclInput].forEach((el) => {
    el.addEventListener('change', () => {
      if (getSelectedLimitMode() === 'manual' && dataTextarea.value.trim()) {
        runCalculation();
      }
    });
  });

  btnLoadDemo.addEventListener('click', loadDemoData);
  btnClear.addEventListener('click', clearAll);
  btnCalculate.addEventListener('click', runCalculation);

  groupSelect.addEventListener('change', () => {
    activeGroupKey = groupSelect.value;
    runCalculation();
  });

  chkOnlyIssues.addEventListener('change', () => {
    if (activeEvaluation) renderDetailTable(activeEvaluation);
  });

  btnExportCsv.addEventListener('click', exportQcCsv);
});
