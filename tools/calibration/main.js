/**
 * 「ICP-MS 檢量線計算機」核心邏輯 (Vanilla JS)
 * 遵守共同規格：純前端、原生 Canvas 繪圖、6位有效數字、品管提醒、支援 CSV 匯出
 */

// 測試資料常數
const TEST_STANDARDS = [
  { conc: 0, signal: 0.004 },
  { conc: 1, signal: 0.084 },
  { conc: 5, signal: 0.404 },
  { conc: 10, signal: 0.804 },
  { conc: 50, signal: 4.004 },
];

const TEST_SAMPLES = [
  { name: '樣品 A', signal: 0.244, dilution: 10 },
];

// 全域記憶體狀態
let standardsData = [
  { conc: '', signal: '' },
  { conc: '', signal: '' },
  { conc: '', signal: '' },
  { conc: '', signal: '' },
  { conc: '', signal: '' },
];

let samplesData = [
  { name: '樣品 1', signal: '', dilution: '1' },
];

let lastRegression = null;
let lastSampleResults = [];

// DOM 元素引用
const stdTableBody = document.getElementById('std-table-body');
const sampleTableBody = document.getElementById('sample-table-body');
const btnAddStd = document.getElementById('btn-add-std');
const btnAddSample = document.getElementById('btn-add-sample');
const btnCalc = document.getElementById('btn-calc');
const btnLoadTest = document.getElementById('btn-load-test');
const btnClear = document.getElementById('btn-clear');
const btnExportCsv = document.getElementById('btn-export-csv');

const warningContainer = document.getElementById('warning-container');
const warningList = document.getElementById('warning-list');
const metricSlope = document.getElementById('metric-slope');
const metricIntercept = document.getElementById('metric-intercept');
const metricR2 = document.getElementById('metric-r2');
const metricFormula = document.getElementById('metric-formula');
const qcBadgeContainer = document.getElementById('qc-badge-container');

const resultPanel = document.getElementById('result-panel');
const resultTableBody = document.getElementById('result-table-body');
const canvas = document.getElementById('calib-canvas');

/**
 * 格式化為 6 位有效數字
 */
function formatSigFigs(num, sigFigs = 6) {
  if (num === null || num === undefined || isNaN(num)) return '-';
  if (num === 0) return '0';
  const val = Number(num);
  // 使用 toPrecision 確保嚴格 6 位有效數字
  const prec = val.toPrecision(sigFigs);
  // 若為常規範圍數值，避免顯示不必要的科學記號
  if (Math.abs(val) >= 0.0001 && Math.abs(val) < 1e7 && prec.includes('e')) {
    return val.toLocaleString('en-US', {
      maximumSignificantDigits: sigFigs,
      minimumSignificantDigits: sigFigs,
      useGrouping: false,
    });
  }
  return prec;
}

/**
 * 渲染標準品動態表格
 */
function renderStdTable() {
  stdTableBody.innerHTML = standardsData
    .map((std, i) => `
      <tr data-index="${i}">
        <td style="color: var(--text-muted); font-weight: 500;">${i + 1}</td>
        <td>
          <input type="number" step="any" class="std-conc" data-index="${i}" value="${std.conc}" placeholder="例: 10">
        </td>
        <td>
          <input type="number" step="any" class="std-signal" data-index="${i}" value="${std.signal}" placeholder="例: 0.804">
        </td>
        <td style="text-align: center;">
          <button class="btn-del-row btn-del-std" data-index="${i}" title="刪除此列" type="button">&times;</button>
        </td>
      </tr>
    `)
    .join('');
}

/**
 * 渲染未知樣品動態表格
 */
function renderSampleTable() {
  sampleTableBody.innerHTML = samplesData
    .map((sample, i) => `
      <tr data-index="${i}">
        <td style="color: var(--text-muted); font-weight: 500;">${i + 1}</td>
        <td>
          <input type="text" class="sample-name" data-index="${i}" value="${escapeHtml(sample.name)}" placeholder="樣品名稱">
        </td>
        <td>
          <input type="number" step="any" class="sample-signal" data-index="${i}" value="${sample.signal}" placeholder="例: 0.244">
        </td>
        <td>
          <input type="number" step="any" class="sample-dil" data-index="${i}" value="${sample.dilution}" placeholder="預設 1">
        </td>
        <td style="text-align: center;">
          <button class="btn-del-row btn-del-sample" data-index="${i}" title="刪除此列" type="button">&times;</button>
        </td>
      </tr>
    `)
    .join('');
}

/**
 * 綁定輸入即時更新記憶體狀態
 */
function syncInputsToMemory() {
  document.querySelectorAll('.std-conc').forEach((input) => {
    standardsData[input.dataset.index].conc = input.value;
  });
  document.querySelectorAll('.std-signal').forEach((input) => {
    standardsData[input.dataset.index].signal = input.value;
  });
  document.querySelectorAll('.sample-name').forEach((input) => {
    samplesData[input.dataset.index].name = input.value;
  });
  document.querySelectorAll('.sample-signal').forEach((input) => {
    samplesData[input.dataset.index].signal = input.value;
  });
  document.querySelectorAll('.sample-dil').forEach((input) => {
    samplesData[input.dataset.index].dilution = input.value;
  });
}

/**
 * 線性迴歸計算（OLS）
 */
function calculateRegression(points) {
  const n = points.length;
  if (n < 2) return null;

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumX2 += p.x * p.x;
    sumY2 += p.y * p.y;
  }

  const denomX = n * sumX2 - sumX * sumX;
  const denomY = n * sumY2 - sumY * sumY;

  if (denomX === 0) {
    return { error: '所有標準品濃度皆相同，無法建立檢量線！' };
  }

  const slope = (n * sumXY - sumX * sumY) / denomX;
  const intercept = (sumY - slope * sumX) / n;

  let r2 = 0;
  if (denomY !== 0) {
    const numer = n * sumXY - sumX * sumY;
    r2 = (numer * numer) / (denomX * denomY);
    if (r2 > 1.0) r2 = 1.0;
  }

  return {
    slope,
    intercept,
    r2,
    points,
    maxX: Math.max(...points.map((p) => p.x)),
    minX: Math.min(...points.map((p) => p.x)),
  };
}

/**
 * 執行完整計算、檢驗與繪圖
 */
function performCalculation() {
  syncInputsToMemory();

  const warnings = [];
  const validStdPoints = [];

  // 1. 檢核標準品
  standardsData.forEach((row, idx) => {
    const lineNo = idx + 1;
    const cStr = String(row.conc).trim();
    const sStr = String(row.signal).trim();

    if (cStr === '' && sStr === '') {
      // 容許完全空白的末尾列不計入
      return;
    }

    if (cStr === '' || isNaN(Number(cStr))) {
      warnings.push(`標準品第 ${lineNo} 列：濃度為空值或非數值`);
      return;
    }
    if (sStr === '' || isNaN(Number(sStr))) {
      warnings.push(`標準品第 ${lineNo} 列：訊號為空值或非數值`);
      return;
    }

    validStdPoints.push({
      x: Number(cStr),
      y: Number(sStr),
      index: lineNo,
    });
  });

  if (validStdPoints.length < 2) {
    warnings.unshift('標準品至少需提供 2 組以上有效濃度與訊號！');
    showWarnings(warnings);
    return;
  }

  // 排序標準品（依濃度升冪）
  validStdPoints.sort((a, b) => a.x - b.x);

  // 2. 進行 OLS 迴歸計算
  const regression = calculateRegression(validStdPoints);
  if (regression.error) {
    warnings.push(regression.error);
    showWarnings(warnings);
    return;
  }
  lastRegression = regression;

  // 3. 檢核 R² 品質指標
  const isQcPass = regression.r2 >= 0.995;
  if (!isQcPass) {
    warnings.push(`品管警告：判定係數 R² = ${formatSigFigs(regression.r2, 6)} 未達標準 (R² < 0.995)，請檢視檢量線線性關係！`);
  }

  // 4. 計算未知樣品
  const sampleResults = [];
  samplesData.forEach((row, idx) => {
    const lineNo = idx + 1;
    const name = String(row.name || '').trim() || `樣品 ${lineNo}`;
    const sStr = String(row.signal).trim();
    const dStr = String(row.dilution).trim();

    if (sStr === '' && dStr === '') return; // 略過空白列

    if (sStr === '' || isNaN(Number(sStr))) {
      warnings.push(`未知樣品第 ${lineNo} 列 (${name})：訊號為空值或非數值，無法換算`);
      sampleResults.push({
        lineNo,
        name,
        signal: sStr,
        dilution: dStr,
        rawConc: null,
        finalConc: null,
        statusText: '無法換算 (缺少訊號)',
        hasError: true,
      });
      return;
    }

    const signalVal = Number(sStr);
    const dilutionVal = dStr !== '' && !isNaN(Number(dStr)) && Number(dStr) > 0 ? Number(dStr) : 1;

    // 換算濃度：(訊號 - 截距) / 斜率
    let rawConc = null;
    let finalConc = null;
    let statusText = '正常 (在檢量線範圍內)';
    let isOutOfRange = false;

    if (regression.slope === 0) {
      statusText = '無法換算 (斜率為 0)';
    } else {
      rawConc = (signalVal - regression.intercept) / regression.slope;
      finalConc = rawConc * dilutionVal;

      if (rawConc < 0) {
        statusText = '低於檢量線範圍';
        isOutOfRange = true;
      } else if (rawConc > regression.maxX) {
        statusText = '超出檢量線範圍';
        isOutOfRange = true;
      }
    }

    sampleResults.push({
      lineNo,
      name,
      signal: signalVal,
      dilution: dilutionVal,
      rawConc,
      finalConc,
      statusText,
      isOutOfRange,
      hasError: false,
    });
  });

  lastSampleResults = sampleResults;

  // 5. 更新畫面與 Canvas 繪圖
  showWarnings(warnings);
  updateMetricsDisplay(regression, isQcPass);
  drawCanvasChart(regression, sampleResults);
  renderResultsTable(sampleResults);
}

/**
 * 呈現警示與錯誤提示
 */
function showWarnings(warnings) {
  if (warnings.length > 0) {
    warningList.innerHTML = warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    warningContainer.classList.add('active');
  } else {
    warningList.innerHTML = '';
    warningContainer.classList.remove('active');
  }
}

/**
 * 更新迴歸指標卡片
 */
function updateMetricsDisplay(reg, isQcPass) {
  metricSlope.textContent = formatSigFigs(reg.slope, 6);
  metricIntercept.textContent = formatSigFigs(reg.intercept, 6);
  metricR2.textContent = formatSigFigs(reg.r2, 6);

  const sign = reg.intercept >= 0 ? '+' : '-';
  const absIntercept = Math.abs(reg.intercept);
  metricFormula.textContent = `y = ${formatSigFigs(reg.slope, 6)} x ${sign} ${formatSigFigs(absIntercept, 6)}`;

  if (isQcPass) {
    qcBadgeContainer.innerHTML = `<span class="qc-badge qc-pass">✓ 線性良好 (R² ≥ 0.995)</span>`;
    metricR2.style.color = '#15803d';
  } else {
    qcBadgeContainer.innerHTML = `<span class="qc-badge qc-fail">⚠️ R² 未達標 (< 0.995)</span>`;
    metricR2.style.color = '#da1e28';
  }
}

/**
 * Canvas 繪製檢量線圖表
 */
function drawCanvasChart(reg, samples) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.width;
  const height = canvas.height;

  // 清空畫布
  ctx.clearRect(0, 0, width, height);

  // 邊界留白
  const padding = { top: 40, right: 30, bottom: 50, left: 65 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  // 決定坐標軸範圍
  const stdMaxX = Math.max(...reg.points.map((p) => p.x));
  const sampleMaxX = Math.max(0, ...samples.filter((s) => s.rawConc !== null).map((s) => s.rawConc));
  const rawMaxX = Math.max(stdMaxX, sampleMaxX);
  const maxX = rawMaxX > 0 ? rawMaxX * 1.15 : 10;

  const stdMaxY = Math.max(...reg.points.map((p) => p.y));
  const sampleMaxY = Math.max(0, ...samples.filter((s) => typeof s.signal === 'number').map((s) => s.signal));
  const rawMaxY = Math.max(stdMaxY, sampleMaxY);
  const maxY = rawMaxY > 0 ? rawMaxY * 1.15 : 1;

  // 坐標映射函式
  const scaleX = (val) => padding.left + (val / maxX) * plotWidth;
  const scaleY = (val) => padding.top + plotHeight - (val / maxY) * plotHeight;

  // 1. 繪製背景與格線
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#f0f2f5';
  ctx.lineWidth = 1;

  const xTicks = 5;
  for (let i = 0; i <= xTicks; i++) {
    const val = (maxX / xTicks) * i;
    const x = scaleX(val);
    ctx.beginPath();
    ctx.moveTo(x, padding.top);
    ctx.lineTo(x, padding.top + plotHeight);
    ctx.stroke();

    // X 刻度文字
    ctx.fillStyle = '#6e6e6e';
    ctx.font = '11px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(Number(val.toPrecision(3)), x, height - padding.bottom + 18);
  }

  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const val = (maxY / yTicks) * i;
    const y = scaleY(val);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotWidth, y);
    ctx.stroke();

    // Y 刻度文字
    ctx.fillStyle = '#6e6e6e';
    ctx.font = '11px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Number(val.toPrecision(3)), padding.left - 8, y + 4);
  }

  // 2. 繪製坐標軸
  ctx.strokeStyle = '#8d8d8d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + plotHeight);
  ctx.lineTo(padding.left + plotWidth, padding.top + plotHeight);
  ctx.stroke();

  // 軸標題
  ctx.fillStyle = '#161616';
  ctx.font = 'bold 12px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('標準品濃度 (µg/L)', padding.left + plotWidth / 2, height - 12);

  ctx.save();
  ctx.translate(18, padding.top + plotHeight / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('訊號強度 (Intensity / CPS)', 0, 0);
  ctx.restore();

  // 3. 繪製迴歸直線 y = ax + b
  const startX = 0;
  const startY = reg.slope * startX + reg.intercept;
  const endX = maxX;
  const endY = reg.slope * endX + reg.intercept;

  ctx.strokeStyle = '#0f62fe';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(scaleX(startX), scaleY(startY));
  ctx.lineTo(scaleX(endX), scaleY(endY));
  ctx.stroke();

  // 4. 繪製標準品點 (藍色)
  for (const pt of reg.points) {
    const px = scaleX(pt.x);
    const py = scaleY(pt.y);

    ctx.fillStyle = '#0f62fe';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // 5. 繪製未知樣品點 (橘色標註在回歸線上)
  for (const s of samples) {
    if (s.rawConc !== null && s.rawConc >= 0 && typeof s.signal === 'number') {
      const px = scaleX(s.rawConc);
      const py = scaleY(s.signal);

      ctx.fillStyle = '#ff832b';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 樣品名稱文字標註
      ctx.fillStyle = '#ba4300';
      ctx.font = 'bold 11px -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(` ${s.name}`, px + 6, py - 4);
    }
  }

  // 6. 圖表上方標註方程式與 R²
  ctx.fillStyle = '#161616';
  ctx.font = '12px Consolas, monospace';
  ctx.textAlign = 'left';
  const sign = reg.intercept >= 0 ? '+' : '-';
  const formulaText = `y = ${formatSigFigs(reg.slope, 6)}x ${sign} ${formatSigFigs(Math.abs(reg.intercept), 6)}`;
  ctx.fillText(formulaText, padding.left + 10, padding.top + 20);

  ctx.fillStyle = reg.r2 >= 0.995 ? '#15803d' : '#da1e28';
  ctx.font = 'bold 12px Consolas, monospace';
  ctx.fillText(`R² = ${formatSigFigs(reg.r2, 6)}`, padding.left + 10, padding.top + 38);
}

/**
 * 渲染未知樣品結果表格
 */
function renderResultsTable(sampleResults) {
  resultPanel.classList.add('active');

  resultTableBody.innerHTML = sampleResults
    .map((s) => {
      let rawDisplay = '-';
      let finalDisplay = '-';
      let tagHtml = '';

      if (s.hasError) {
        tagHtml = `<span class="range-error-tag">${escapeHtml(s.statusText)}</span>`;
      } else if (s.rawConc !== null) {
        if (s.rawConc < 0) {
          rawDisplay = `<span style="color:#da1e28;">${formatSigFigs(s.rawConc, 6)}</span>`;
          finalDisplay = `<span style="color:#da1e28;">${formatSigFigs(s.finalConc, 6)}</span>`;
          tagHtml = `<span class="range-error-tag">低於檢量線範圍</span>`;
        } else {
          rawDisplay = formatSigFigs(s.rawConc, 6);
          finalDisplay = formatSigFigs(s.finalConc, 6);
          if (s.isOutOfRange) {
            tagHtml = `<span class="range-warning-tag">超出檢量線範圍</span>`;
          } else {
            tagHtml = `<span style="color:#15803d; font-weight:500;">✓ 正常範圍</span>`;
          }
        }
      }

      return `
        <tr>
          <td style="color: var(--text-muted);">${s.lineNo}</td>
          <td style="font-weight: 600;">${escapeHtml(s.name)}</td>
          <td>${s.signal !== null ? s.signal : '-'}</td>
          <td>${s.dilution}</td>
          <td class="col-conc">${rawDisplay}</td>
          <td class="col-conc" style="color: var(--primary-color);">${finalDisplay}</td>
          <td>${tagHtml}</td>
        </tr>
      `;
    })
    .join('');

  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * 匯出計算結果為 CSV
 */
function exportResultCSV() {
  if (!lastRegression || lastSampleResults.length === 0) {
    alert('目前尚無檢量線計算結果可供匯出！');
    return;
  }

  const escapeCsv = (str) => {
    const s = String(str ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [];

  // 1. 檢量線參數區
  lines.push(['【ICP-MS 檢量線計算結果報告】']);
  lines.push(['檢量線迴歸模型', '一般最小平方法 (OLS, y = ax + b)']);
  lines.push(['斜率 (a)', formatSigFigs(lastRegression.slope, 6)]);
  lines.push(['截距 (b)', formatSigFigs(lastRegression.intercept, 6)]);
  lines.push(['判定係數 (R²)', formatSigFigs(lastRegression.r2, 6)]);
  lines.push(['線性品管判定', lastRegression.r2 >= 0.995 ? '符合標準 (R² >= 0.995)' : '未達標 (R² < 0.995)']);
  lines.push([]);

  // 2. 標準品點
  lines.push(['【標準品檢量點】']);
  lines.push(['序號', '濃度 (µg/L)', '訊號 (Intensity)']);
  lastRegression.points.forEach((pt, i) => {
    lines.push([i + 1, pt.x, pt.y]);
  });
  lines.push([]);

  // 3. 未知樣品結果表
  lines.push(['【未知樣品換算結果】']);
  lines.push(['序號', '樣品名稱', '訊號', '稀釋倍數', '未稀釋濃度 (µg/L)', '最終報告濃度 (µg/L)', '狀態說明']);
  lastSampleResults.forEach((s) => {
    lines.push([
      s.lineNo,
      s.name,
      s.signal,
      s.dilution,
      s.rawConc !== null ? formatSigFigs(s.rawConc, 6) : '-',
      s.finalConc !== null ? formatSigFigs(s.finalConc, 6) : '-',
      s.statusText,
    ]);
  });

  const csvContent = '\uFEFF' + lines.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  link.download = `ICP-MS_檢量線計算結果_${timestamp}.csv`;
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

/**
 * 載入測試資料
 */
function loadTestData() {
  standardsData = TEST_STANDARDS.map((s) => ({ conc: s.conc, signal: s.signal }));
  samplesData = TEST_SAMPLES.map((s) => ({ name: s.name, signal: s.signal, dilution: s.dilution }));
  renderStdTable();
  renderSampleTable();
  // 載入後自動計算與繪圖
  performCalculation();
}

/**
 * 清空重填
 */
function clearAll() {
  standardsData = [
    { conc: '', signal: '' },
    { conc: '', signal: '' },
    { conc: '', signal: '' },
    { conc: '', signal: '' },
    { conc: '', signal: '' },
  ];
  samplesData = [
    { name: '樣品 1', signal: '', dilution: '1' },
  ];
  lastRegression = null;
  lastSampleResults = [];

  renderStdTable();
  renderSampleTable();

  metricSlope.textContent = '-';
  metricIntercept.textContent = '-';
  metricR2.textContent = '-';
  metricFormula.textContent = '-';
  qcBadgeContainer.innerHTML = '';

  warningContainer.classList.remove('active');
  warningList.innerHTML = '';
  resultPanel.classList.remove('active');
  resultTableBody.innerHTML = '';

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// 事件綁定
function setupEvents() {
  // 標準品增刪列
  btnAddStd.addEventListener('click', () => {
    syncInputsToMemory();
    standardsData.push({ conc: '', signal: '' });
    renderStdTable();
  });

  stdTableBody.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-del-std')) {
      syncInputsToMemory();
      const idx = parseInt(e.target.dataset.index, 10);
      if (standardsData.length > 2) {
        standardsData.splice(idx, 1);
        renderStdTable();
      } else {
        alert('標準品至少需保留 2 列！');
      }
    }
  });

  // 未知樣品增刪列
  btnAddSample.addEventListener('click', () => {
    syncInputsToMemory();
    samplesData.push({ name: `樣品 ${samplesData.length + 1}`, signal: '', dilution: '1' });
    renderSampleTable();
  });

  sampleTableBody.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-del-sample')) {
      syncInputsToMemory();
      const idx = parseInt(e.target.dataset.index, 10);
      if (samplesData.length > 1) {
        samplesData.splice(idx, 1);
        renderSampleTable();
      } else {
        alert('樣品至少需保留 1 列！');
      }
    }
  });

  // 操作按鈕
  btnCalc.addEventListener('click', performCalculation);
  btnLoadTest.addEventListener('click', loadTestData);
  btnClear.addEventListener('click', clearAll);
  btnExportCsv.addEventListener('click', exportResultCSV);
}

// 頁面載入後初始化
document.addEventListener('DOMContentLoaded', () => {
  renderStdTable();
  renderSampleTable();
  setupEvents();
});
