(function () {
  'use strict';

  var DATA = window.GADAKV_DATA || null;

  var MODEL_LABELS = {
    llama: 'LLaMA-3.1-8B-Instruct',
    mistral: 'Mistral-7B-Instruct-v0.2'
  };

  var METHOD_KEYS = ['ada-snap', 'ada-pyramid', 'dyn'];
  var METHOD_LABELS = {
    'ada-snap': 'AdaSnapKV',
    'ada-pyramid': 'AdaPyr',
    dyn: 'G-AdaKV'
  };

  var CATEGORY_ORDER = [
    'Single-Doc QA',
    'Multi-Doc QA',
    'Summarization',
    'Few-Shot',
    'Synthetic',
    'Code'
  ];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function formatInt(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  function formatSigned(n) {
    var v = n.toFixed(2);
    return n >= 0 ? '+' + v : v;
  }

  /* ================= 1. COPY BUTTONS ================= */
  function initCopyButtons() {
    var buttons = document.querySelectorAll('[data-copy-target]');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-copy-target');
        var target = document.getElementById(targetId);
        if (!target) {
          return;
        }
        var text = target.textContent || '';
        var originalLabel = btn.getAttribute('data-original-label') || btn.textContent;
        btn.setAttribute('data-original-label', originalLabel);

        function markCopied() {
          btn.textContent = 'Copied!';
          btn.classList.add('is-copied');
          window.setTimeout(function () {
            btn.textContent = originalLabel;
            btn.classList.remove('is-copied');
          }, 1800);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(markCopied).catch(function () {
            fallbackCopy(text, markCopied);
          });
        } else {
          fallbackCopy(text, markCopied);
        }
      });
    });
  }

  function fallbackCopy(text, onDone) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'copy-helper-area';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (_err) {
      // Clipboard access unavailable; leave silently without native alert dialogs.
    }
    document.body.removeChild(area);
  }

  /* ================= 2. IMAGE LIGHTBOX ================= */
  function initLightbox() {
    var overlay = document.getElementById('lightbox');
    var imgEl = document.getElementById('lightbox-img');
    var capEl = document.getElementById('lightbox-caption');
    var closeBtn = document.getElementById('lightbox-close');
    if (!overlay || !imgEl || !capEl || !closeBtn) {
      return;
    }

    function openLightbox(src, alt, caption) {
      imgEl.setAttribute('src', src);
      imgEl.setAttribute('alt', alt || 'Zoomed figure');
      capEl.textContent = caption || alt || '';
      overlay.classList.add('is-open');
    }

    function closeLightbox() {
      overlay.classList.remove('is-open');
      imgEl.setAttribute('src', '');
    }

    var figs = document.querySelectorAll('.zoomable-fig');
    figs.forEach(function (fig) {
      fig.addEventListener('click', function () {
        openLightbox(
          fig.getAttribute('src') || '',
          fig.getAttribute('alt') || '',
          fig.getAttribute('data-caption') || ''
        );
      });
    });

    closeBtn.addEventListener('click', closeLightbox);
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) {
        closeLightbox();
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && overlay.classList.contains('is-open')) {
        closeLightbox();
      }
    });
  }

  /* ================= 3. INTERACTIVE DEMO SIMULATOR ================= */
  function viridisColor(t) {
    var stops = [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37]
    ];
    var clamped = Math.max(0, Math.min(1, t));
    var scaled = clamped * (stops.length - 1);
    var idx = Math.floor(scaled);
    var frac = scaled - idx;
    var c0 = stops[idx];
    var c1 = stops[Math.min(stops.length - 1, idx + 1)];
    var r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
    var g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
    var b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function applyAlphaSafeguard(empMatrix, budgetNum, alpha) {
    if (Math.abs(alpha - 0.2) < 1e-6) {
      return empMatrix.map(function (row) { return row.slice(); });
    }
    return empMatrix.map(function (row) {
      return row.map(function (val) {
        var raw = Math.max(0, (val - 0.2 * budgetNum) / 0.8);
        return Math.max(0, Math.round((1 - alpha) * raw + alpha * budgetNum));
      });
    });
  }

  function initDemoSimulator() {
    var root = document.getElementById('demo-root');
    if (!root || !DATA) {
      return;
    }

    var modelSel = document.getElementById('demo-model');
    var taskSel = document.getElementById('demo-task');
    var budgetSel = document.getElementById('demo-budget');
    var alphaInput = document.getElementById('demo-alpha');
    var alphaVal = document.getElementById('demo-alpha-val');
    var runBtn = document.getElementById('demo-run-btn');
    var infoBox = document.getElementById('demo-task-info');
    var kpiL0 = document.getElementById('kpi-l0');
    var kpiPeak = document.getElementById('kpi-peak');
    var kpiPeakLayer = document.getElementById('kpi-peak-layer');
    var kpiSpread = document.getElementById('kpi-spread');
    var scoreMain = document.getElementById('demo-score-main');
    var scoreAware = document.getElementById('demo-score-aware');
    var scoreOverall = document.getElementById('demo-score-overall');
    var heatCanvas = document.getElementById('heatmap-canvas');
    var profCanvas = document.getElementById('profile-canvas');
    var readout = document.getElementById('heatmap-tooltip-bar');
    var regShallowPct = document.getElementById('regime-shallow-pct');
    var regShallowSub = document.getElementById('regime-shallow-sub');
    var regMidPct = document.getElementById('regime-mid-pct');
    var regMidSub = document.getElementById('regime-mid-sub');
    var regDeepPct = document.getElementById('regime-deep-pct');
    var regDeepSub = document.getElementById('regime-deep-sub');

    DATA.tasks.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name + ' (' + t.category + ')';
      if (t.id === 'qasper') {
        opt.selected = true;
      }
      taskSel.appendChild(opt);
    });

    var currentState = null;

    function getTaskMeta(taskId) {
      for (var i = 0; i < DATA.tasks.length; i++) {
        if (DATA.tasks[i].id === taskId) {
          return DATA.tasks[i];
        }
      }
      return DATA.tasks[0];
    }

    function sumRange(arr, start, end) {
      var total = 0;
      for (var i = start; i <= end; i++) {
        total += arr[i];
      }
      return total;
    }

    function drawHeatmap(matrix, maxVal) {
      var dpr = window.devicePixelRatio || 1;
      var cssW = Math.max(300, heatCanvas.clientWidth || 720);
      var cssH = 380;
      heatCanvas.width = Math.round(cssW * dpr);
      heatCanvas.height = Math.round(cssH * dpr);
      var ctx = heatCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var padL = 56;
      var padR = 76;
      var padT = 22;
      var padB = 34;
      var plotW = cssW - padL - padR;
      var plotH = cssH - padT - padB;
      var rows = 32;
      var cols = 8;
      var cellW = plotW / cols;
      var cellH = plotH / rows;

      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#fcfdff';
      ctx.fillRect(0, 0, cssW, cssH);

      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var v = matrix[r][c];
          ctx.fillStyle = viridisColor(maxVal > 0 ? v / maxVal : 0);
          ctx.fillRect(padL + c * cellW, padT + r * cellH, cellW + 0.5, cellH + 0.5);
        }
      }

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.fillStyle = '#334155';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var c2 = 0; c2 < cols; c2++) {
        ctx.fillText('H' + c2, padL + (c2 + 0.5) * cellW, padT + plotH + 8);
      }

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var r2 = 0; r2 < rows; r2 += 4) {
        ctx.fillText('L' + r2, padL - 8, padT + (r2 + 0.5) * cellH);
      }
      ctx.fillText('L31', padL - 8, padT + 31.5 * cellH);

      // Legend colorbar
      var barX = padL + plotW + 18;
      var barW = 14;
      for (var y = 0; y < plotH; y++) {
        ctx.fillStyle = viridisColor(1 - y / plotH);
        ctx.fillRect(barX, padT + y, barW, 1.5);
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(barX, padT, barW, plotH);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.fillText(formatInt(maxVal), barX + barW + 6, padT + 4);
      ctx.fillText(formatInt(maxVal / 2), barX + barW + 6, padT + plotH / 2);
      ctx.fillText('0', barX + barW + 6, padT + plotH - 4);

      return { padL: padL, padT: padT, plotW: plotW, plotH: plotH, cellW: cellW, cellH: cellH };
    }

    function drawProfile(gLayers, pLayers, uniformLayer) {
      var dpr = window.devicePixelRatio || 1;
      var cssW = Math.max(300, profCanvas.clientWidth || 720);
      var cssH = 230;
      profCanvas.width = Math.round(cssW * dpr);
      profCanvas.height = Math.round(cssH * dpr);
      var ctx = profCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var padL = 56;
      var padR = 18;
      var padT = 18;
      var padB = 34;
      var plotW = cssW - padL - padR;
      var plotH = cssH - padT - padB;
      var maxY = Math.max(uniformLayer * 1.3, Math.max.apply(null, gLayers), Math.max.apply(null, pLayers)) * 1.08;

      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#fcfdff';
      ctx.fillRect(0, 0, cssW, cssH);

      // Horizontal grid lines
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.font = '600 10px Segoe UI, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var t = 0; t <= 4; t++) {
        var val = (maxY * t) / 4;
        var y = padT + plotH - (val / maxY) * plotH;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
        ctx.fillText(formatInt(val), padL - 6, y);
      }

      // G-AdaKV bars
      var step = plotW / 32;
      var barW = Math.max(3, step * 0.68);
      for (var l = 0; l < 32; l++) {
        var bh = (gLayers[l] / maxY) * plotH;
        var bx = padL + l * step + (step - barW) / 2;
        var by = padT + plotH - bh;
        ctx.fillStyle = '#28b463';
        ctx.fillRect(bx, by, barW, bh);
      }

      // Uniform dashed line
      var uy = padT + plotH - (uniformLayer / maxY) * plotH;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padL, uy);
      ctx.lineTo(padL + plotW, uy);
      ctx.stroke();
      ctx.restore();

      // PyramidKV coral line
      ctx.strokeStyle = '#cb4335';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (var l2 = 0; l2 < 32; l2++) {
        var px = padL + (l2 + 0.5) * step;
        var py = padT + plotH - (pLayers[l2] / maxY) * plotH;
        if (l2 === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();

      // X ticks
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var l3 = 0; l3 < 32; l3 += 4) {
        ctx.fillText('L' + l3, padL + (l3 + 0.5) * step, padT + plotH + 8);
      }
      ctx.fillText('L31', padL + 31.5 * step, padT + plotH + 8);
    }

    function renderSimulation() {
      var model = modelSel.value;
      var taskId = taskSel.value;
      var budgetStr = budgetSel.value;
      var budgetNum = parseInt(budgetStr, 10);
      var alpha = parseFloat(alphaInput.value);
      alphaVal.textContent = alpha.toFixed(2);

      var taskMeta = getTaskMeta(taskId);
      var alloc = DATA.allocations[model][taskId][budgetStr];
      var gMatrix = applyAlphaSafeguard(alloc.gadakv, budgetNum, alpha);
      var pMatrix = alloc.pyramid;

      var gLayers = gMatrix.map(function (row) {
        return row.reduce(function (a, b) { return a + b; }, 0);
      });
      var pLayers = pMatrix.map(function (row) {
        return row.reduce(function (a, b) { return a + b; }, 0);
      });

      var totalTokens = gLayers.reduce(function (a, b) { return a + b; }, 0);
      var maxHeadVal = 0;
      for (var r = 0; r < 32; r++) {
        for (var c = 0; c < 8; c++) {
          if (gMatrix[r][c] > maxHeadVal) {
            maxHeadVal = gMatrix[r][c];
          }
        }
      }

      var minLayer = Math.min.apply(null, gLayers);
      var maxLayer = Math.max.apply(null, gLayers);
      var midPeakVal = -1;
      var midPeakIdx = 4;
      for (var li = 4; li <= 20; li++) {
        if (gLayers[li] > midPeakVal) {
          midPeakVal = gLayers[li];
          midPeakIdx = li;
        }
      }

      // Info box
      infoBox.replaceChildren();
      infoBox.appendChild(el('strong', '', 'Model: '));
      infoBox.appendChild(document.createTextNode(MODEL_LABELS[model] + '  '));
      infoBox.appendChild(el('br'));
      infoBox.appendChild(el('strong', '', 'Task: '));
      infoBox.appendChild(document.createTextNode(taskMeta.name + ' · ' + taskMeta.category + ' (' + taskMeta.metric + ')'));
      infoBox.appendChild(el('br'));
      infoBox.appendChild(el('strong', '', 'Sample Context: '));
      infoBox.appendChild(document.createTextNode(formatInt(alloc.qLen) + ' tokens · Total Allocated: ' + formatInt(totalTokens)));

      // KPIs
      kpiL0.textContent = formatInt(gLayers[0]);
      kpiPeak.textContent = formatInt(midPeakVal);
      kpiPeakLayer.textContent = 'layer ' + midPeakIdx;
      kpiSpread.textContent = minLayer > 0 ? (maxLayer / minLayer).toFixed(1) + '×' : '-';

      // Real LongBench Question-Aware task scores (HPO)
      var key = taskMeta.csvKey;
      var awDyn = DATA.accuracy[model][budgetStr].dyn[key];
      var awPyr = DATA.accuracy[model][budgetStr]['ada-pyramid'][key];
      var awSnap = DATA.accuracy[model][budgetStr]['ada-snap'][key];
      var avgDyn = DATA.accuracy[model][budgetStr].dyn.Average;
      var avgPyr = DATA.accuracy[model][budgetStr]['ada-pyramid'].Average;
      var avgSnap = DATA.accuracy[model][budgetStr]['ada-snap'].Average;

      scoreMain.textContent = awDyn.toFixed(2) + ' ' + taskMeta.metric;
      scoreAware.textContent = 'Task — G-AdaKV: ' + awDyn.toFixed(2) + ' | AdaPyr: ' + awPyr.toFixed(2) + ' (' + formatSigned(awDyn - awPyr) + ') | AdaSnap: ' + awSnap.toFixed(2) + ' (' + formatSigned(awDyn - awSnap) + ')';
      scoreOverall.textContent = 'Overall 16-Task Avg (B=' + budgetStr + ') — G-AdaKV: ' + avgDyn.toFixed(2) + ' | AdaPyr: ' + avgPyr.toFixed(2) + ' | AdaSnap: ' + avgSnap.toFixed(2);

      // Regime cards
      var shallowTok = sumRange(gLayers, 0, 3);
      var midTok = sumRange(gLayers, 8, 16);
      var deepTok = sumRange(gLayers, 20, 31);
      var pShallowTok = sumRange(pLayers, 0, 3);
      var pMidTok = sumRange(pLayers, 8, 16);
      var pDeepTok = sumRange(pLayers, 20, 31);

      regShallowPct.textContent = ((shallowTok / totalTokens) * 100).toFixed(1) + '%';
      regShallowSub.textContent = formatInt(shallowTok) + ' tok (Pyr: ' + formatInt(pShallowTok) + ')';
      regMidPct.textContent = ((midTok / totalTokens) * 100).toFixed(1) + '%';
      regMidSub.textContent = formatInt(midTok) + ' tok (Pyr: ' + formatInt(pMidTok) + ')';
      regDeepPct.textContent = ((deepTok / totalTokens) * 100).toFixed(1) + '%';
      regDeepSub.textContent = formatInt(deepTok) + ' tok (Pyr: ' + formatInt(pDeepTok) + ')';

      var geo = drawHeatmap(gMatrix, maxHeadVal);
      drawProfile(gLayers, pLayers, budgetNum * 8);

      currentState = {
        geo: geo,
        gMatrix: gMatrix,
        pMatrix: pMatrix
      };
    }

    heatCanvas.addEventListener('mousemove', function (ev) {
      if (!currentState) {
        return;
      }
      var rect = heatCanvas.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var g = currentState.geo;
      if (x < g.padL || x >= g.padL + g.plotW || y < g.padT || y >= g.padT + g.plotH) {
        return;
      }
      var col = Math.min(7, Math.max(0, Math.floor((x - g.padL) / g.cellW)));
      var row = Math.min(31, Math.max(0, Math.floor((y - g.padT) / g.cellH)));
      var gv = currentState.gMatrix[row][col];
      var pv = currentState.pMatrix[row][col];
      var diff = gv - pv;
      var diffTxt = diff >= 0 ? '+' + diff : String(diff);
      readout.textContent = 'Layer ' + row + ', Head H' + col + '  |  G-AdaKV: ' + gv + ' tokens  |  PyramidKV: ' + pv + ' tokens  |  Δ = ' + diffTxt;
    });

    runBtn.addEventListener('click', renderSimulation);
    modelSel.addEventListener('change', renderSimulation);
    taskSel.addEventListener('change', renderSimulation);
    budgetSel.addEventListener('change', renderSimulation);
    alphaInput.addEventListener('input', renderSimulation);
    window.addEventListener('resize', renderSimulation);

    renderSimulation();
  }

  /* ================= 4. RESULTS EXPLORER ================= */
  function rankClasses(vals) {
    var uniqueSorted = vals.slice().sort(function (a, b) { return b - a; });
    var best = uniqueSorted[0];
    var second = uniqueSorted[0];
    for (var i = 1; i < uniqueSorted.length; i++) {
      if (uniqueSorted[i] < best - 1e-9) {
        second = uniqueSorted[i];
        break;
      }
    }
    return vals.map(function (v) {
      if (Math.abs(v - best) < 1e-9) {
        return 'm-h';
      }
      if (second < best - 1e-9 && Math.abs(v - second) < 1e-9) {
        return 'm-s';
      }
      return '';
    });
  }

  function initResultsExplorer() {
    var root = document.getElementById('results-root');
    if (!root || !DATA) {
      return;
    }

    var state = {
      model: 'llama',
      budget: 'all'
    };

    var table = document.getElementById('full-results-table');
    var titleEl = document.getElementById('results-table-title');
    var profTable = document.getElementById('profiling-results-table');
    var profSub = document.getElementById('profiling-table-subtitle');
    var filterBtns = root.querySelectorAll('.filter-pill');

    function renderTables() {
      var budgets = state.budget === 'all' ? ['128', '256', '512', '1024', '2048'] : [state.budget];
      titleEl.textContent = 'LongBench 16-Task Performance — ' + MODEL_LABELS[state.model] + ' (Question-Aware)';

      // Build accuracy table
      table.replaceChildren();
      var thead = el('thead');
      var trTop = el('tr');
      var thTask = el('th', '', 'Dataset');
      thTask.setAttribute('rowspan', '2');
      var thMetric = el('th', '', 'Metric');
      thMetric.setAttribute('rowspan', '2');
      trTop.appendChild(thTask);
      trTop.appendChild(thMetric);

      budgets.forEach(function (b) {
        var thB = el('th', '', 'B = ' + b);
        thB.setAttribute('colspan', '3');
        trTop.appendChild(thB);
      });
      thead.appendChild(trTop);

      var trSub = el('tr', 'sub-head');
      budgets.forEach(function () {
        METHOD_KEYS.forEach(function (m) {
          trSub.appendChild(el('th', '', METHOD_LABELS[m]));
        });
      });
      thead.appendChild(trSub);
      table.appendChild(thead);

      var tbody = el('tbody');
      var dataSlice = DATA.accuracy[state.model];

      CATEGORY_ORDER.forEach(function (catName) {
        var catTasks = DATA.tasks.filter(function (t) { return t.category === catName; });
        var catTr = el('tr', 'cat-row');
        var catTd = el('td', '', catName);
        catTd.setAttribute('colspan', String(2 + budgets.length * 3));
        catTr.appendChild(catTd);
        tbody.appendChild(catTr);

        catTasks.forEach(function (t) {
          var tr = el('tr');
          tr.appendChild(el('td', 'cell-left', t.name));
          tr.appendChild(el('td', '', t.metric));

          budgets.forEach(function (b) {
            var vals = METHOD_KEYS.map(function (m) { return dataSlice[b][m][t.csvKey]; });
            var classes = rankClasses(vals);
            for (var i = 0; i < vals.length; i++) {
              tr.appendChild(el('td', classes[i], vals[i].toFixed(2)));
            }
          });
          tbody.appendChild(tr);
        });
      });

      var avgTr = el('tr', 'avg-row');
      avgTr.appendChild(el('td', 'cell-left', 'Overall Average'));
      avgTr.appendChild(el('td', '', 'Mean'));
      budgets.forEach(function (b) {
        var vals = METHOD_KEYS.map(function (m) { return dataSlice[b][m].Average; });
        var classes = rankClasses(vals);
        for (var i = 0; i < vals.length; i++) {
          avgTr.appendChild(el('td', classes[i], vals[i].toFixed(2)));
        }
      });
      tbody.appendChild(avgTr);
      table.appendChild(tbody);

      // Build profiling table (measured at B = 128, 256, 512)
      var pSlice = DATA.profiling[state.model];
      var profBudgets = budgets.filter(function (b) {
        return Object.prototype.hasOwnProperty.call(pSlice, b);
      });
      if (profBudgets.length === 0) {
        profBudgets = ['128', '256', '512'];
        profSub.textContent = 'Measured on ' + MODEL_LABELS[state.model] + ' (Profiling measured at B = 128–512):';
      } else {
        profSub.textContent = 'Measured on ' + MODEL_LABELS[state.model] + ' (Question-Aware, B = ' + profBudgets.join(', ') + '):';
      }

      profTable.replaceChildren();
      var pHead = el('thead');
      var pHr = el('tr');
      ['B', 'Method', 'Gen. Time (s)', 'Peak Mem (MB)', 'Comp. Ratio', 'KV Update (ms)'].forEach(function (h) {
        pHr.appendChild(el('th', '', h));
      });
      pHead.appendChild(pHr);
      profTable.appendChild(pHead);

      var pBody = el('tbody');
      profBudgets.forEach(function (b) {
        METHOD_KEYS.forEach(function (m) {
          var row = pSlice[b][m];
          var tr = el('tr');
          tr.appendChild(el('td', '', b));
          tr.appendChild(el('td', 'cell-left', METHOD_LABELS[m]));
          tr.appendChild(el('td', '', row.genTime.toFixed(3)));
          tr.appendChild(el('td', '', formatInt(row.peakMemMB)));
          tr.appendChild(el('td', '', m === 'dyn' ? 'dynamic' : row.compRatio.toFixed(3)));
          var kvCell = el('td', m === 'dyn' ? 'm-h' : '', m === 'dyn' ? '0 (native)' : formatInt(row.kvUpdateMs));
          tr.appendChild(kvCell);
          pBody.appendChild(tr);
        });
      });
      profTable.appendChild(pBody);
    }

    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-filter');
        var val = btn.getAttribute('data-value');
        state[key] = val;
        filterBtns.forEach(function (other) {
          if (other.getAttribute('data-filter') === key) {
            other.classList.toggle('is-active', other === btn);
          }
        });
        renderTables();
      });
    });

    renderTables();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initCopyButtons();
    initLightbox();
    initDemoSimulator();
    initResultsExplorer();
  });
})();
