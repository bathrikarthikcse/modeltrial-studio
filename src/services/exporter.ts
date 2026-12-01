import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ALGORITHMS } from '../config/algorithms';
import {
  APP_DESCRIPTOR,
  APP_NAME,
  APP_TAGLINE,
  APP_VERSION,
  BRAND_ATTRIBUTION,
  PARENT_BRAND_NAME,
} from '../config/constants';
import {
  ArenaComparison,
  ChartConfig,
  ClassificationMetrics,
  DataRow,
  Dataset,
  FeatureEngineeringOperation,
  HealthDiagnostic,
  PreprocessingOperation,
  RegressionMetrics,
  TrainedModelResult,
} from '../types';
import { formatBytes, formatDurationMs, formatNumber, formatPercent } from '../utils/format';

export interface ReportPayload {
  title: string;
  authorNote?: string;
  originalDataset: Dataset | null;
  activeDataset: Dataset | null;
  targetColumn: string;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  activeModel: TrainedModelResult | null;
  arenaResults: TrainedModelResult[];
  savedCharts: ChartConfig[];
  diagnostics: HealthDiagnostic[];
  latestArena?: ArenaComparison | null;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRowsToCsv(rows: DataRow[], columns: string[], filename: string): string {
  const csv = Papa.unparse(rows, { columns });
  if (typeof document !== 'undefined') {
    triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  }
  return csv;
}

export function exportExperimentJson(payload: ReportPayload, filename = 'mlbench-experiment-report.json'): string {
  const cleanModel = payload.activeModel
    ? (({ predictFn: _fn, ...rest }) => rest)(payload.activeModel)
    : null;

  const doc = {
    application: APP_NAME,
    descriptor: APP_DESCRIPTOR,
    parentBrand: PARENT_BRAND_NAME,
    attribution: BRAND_ATTRIBUTION,
    tagline: APP_TAGLINE,
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    title: payload.title,
    dataset: payload.activeDataset
      ? {
          name: payload.activeDataset.name,
          fingerprint: payload.activeDataset.fingerprint,
          rows: payload.activeDataset.quality.rowCount,
          columns: payload.activeDataset.quality.colCount,
          missingCells: payload.activeDataset.quality.missingCells,
          duplicateRows: payload.activeDataset.quality.duplicateRows,
          columnTypes: payload.activeDataset.columnTypes,
        }
      : null,
    targetColumn: payload.targetColumn,
    preprocessingOps: payload.preprocessingOps,
    featureEngineeringOps: payload.featureEngineeringOps,
    model: cleanModel,
    arenaComparison: payload.arenaResults.map(({ predictFn: _fn, ...rest }) => rest),
    diagnostics: payload.diagnostics,
    savedCharts: payload.savedCharts,
  };

  const json = JSON.stringify(doc, null, 2);
  if (typeof document !== 'undefined') {
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), filename);
  }
  return json;
}

export function exportReportToXlsx(payload: ReportPayload, filename = 'mlbench-experiment-report.xlsx'): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Overview
  const overviewRows = [
    ['Property', 'Value'],
    ['Report Title', payload.title],
    ['Generated At', new Date().toISOString()],
    ['Platform', `${APP_NAME} — ${APP_DESCRIPTOR} v${APP_VERSION}`],
    ['Parent Brand', BRAND_ATTRIBUTION],
    ['Dataset Name', payload.activeDataset?.name ?? 'None'],
    ['Dataset Fingerprint', payload.activeDataset?.fingerprint ?? '—'],
    ['Rows', payload.activeDataset?.quality.rowCount ?? 0],
    ['Columns', payload.activeDataset?.quality.colCount ?? 0],
    ['Missing Cells', payload.activeDataset?.quality.missingCells ?? 0],
    ['Duplicate Rows', payload.activeDataset?.quality.duplicateRows ?? 0],
    ['Target Column', payload.targetColumn || '—'],
    ['Active Algorithm', payload.activeModel ? ALGORITHMS[payload.activeModel.config.algorithm].name : '—'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(overviewRows), 'Overview');

  // Sheet 2: Column Profiles
  if (payload.activeDataset) {
    const profileRows = payload.activeDataset.columns.map((col) => {
      const p = payload.activeDataset!.profiles[col];
      return {
        Column: col,
        Type: p.inferredType,
        Missing: p.missingCount,
        MissingPct: Number((p.missingPct * 100).toFixed(2)),
        Unique: p.uniqueCount,
        Mean: p.mean ?? '',
        Median: p.median ?? '',
        StdDev: p.std ?? '',
        Min: p.min ?? '',
        Max: p.max ?? '',
        OutliersIQR: p.outlierCountIQR ?? 0,
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(profileRows), 'Column Profiles');
  }

  // Sheet 3: Model Evaluation & Predictions
  if (payload.activeModel) {
    const m = payload.activeModel;
    const evalRows =
      m.evaluation.problemType === 'classification'
        ? (() => {
            const tr = m.evaluation.trainMetrics as ClassificationMetrics;
            const te = m.evaluation.testMetrics as ClassificationMetrics;
            return [
              { Metric: 'Accuracy', Train: tr.accuracy, Test: te.accuracy },
              { Metric: 'Precision (Macro)', Train: tr.precisionMacro, Test: te.precisionMacro },
              { Metric: 'Recall (Macro)', Train: tr.recallMacro, Test: te.recallMacro },
              { Metric: 'F1-Score (Macro)', Train: tr.f1Macro, Test: te.f1Macro },
              { Metric: 'ROC-AUC', Train: tr.rocAuc ?? '—', Test: te.rocAuc ?? '—' },
            ];
          })()
        : (() => {
            const tr = m.evaluation.trainMetrics as RegressionMetrics;
            const te = m.evaluation.testMetrics as RegressionMetrics;
            return [
              { Metric: 'MAE', Train: tr.mae, Test: te.mae },
              { Metric: 'MSE', Train: tr.mse, Test: te.mse },
              { Metric: 'RMSE', Train: tr.rmse, Test: te.rmse },
              { Metric: 'R²', Train: tr.r2, Test: te.r2 },
            ];
          })();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(evalRows), 'Evaluation Metrics');

    const predRows = m.evaluation.yTrueTest.slice(0, 5000).map((actual, i) => ({
      RowIndex: m.evaluation.testRowIndices[i],
      Actual: actual,
      Predicted: m.evaluation.yPredTest[i],
      Residual: m.evaluation.residuals ? m.evaluation.residuals[i] : '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(predRows), 'Test Predictions');
  }

  // Sheet 4: Health Checks
  if (payload.diagnostics.length > 0) {
    const diagRows = payload.diagnostics.map((d) => ({
      Name: d.name,
      Severity: d.severity,
      Status: d.resolved ? 'Resolved' : 'Open',
      Evidence: d.evidence,
      Recommendation: d.recommendation,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(diagRows), 'Health Diagnostics');
  }

  // Sheet 5: Processed Dataset Sample
  if (payload.activeDataset) {
    const sampleRows = payload.activeDataset.rows.slice(0, 2000);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'Dataset');
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const bytes = new Uint8Array(out);
  if (typeof document !== 'undefined') {
    triggerBlobDownload(
      new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename
    );
  }
  return bytes;
}

function drawPdfBrandMark(doc: jsPDF, x: number, y: number): void {
  // Compact obsidian square badge + crisp flask-and-nodes emblem in purple & cyan
  doc.setFillColor(9, 9, 15);
  doc.roundedRect(x, y, 26, 26, 5, 5, 'F');
  doc.setDrawColor(139, 92, 246);
  doc.setLineWidth(1.2);
  // Flask body outline
  doc.line(x + 9, y + 6, x + 13, y + 6);
  doc.line(x + 12.2, y + 6, x + 12.2, y + 11);
  doc.line(x + 12.2, y + 11, x + 16.5, y + 19.5);
  doc.line(x + 16.5, y + 19.5, x + 5.5, y + 19.5);
  doc.line(x + 5.5, y + 19.5, x + 9.8, y + 11);
  doc.line(x + 9.8, y + 11, x + 9.8, y + 6);
  // Liquid accent
  doc.setFillColor(6, 182, 212);
  doc.triangle(x + 7.2, y + 18.5, x + 14.8, y + 18.5, x + 11, y + 14, 'F');
  // Connected nodes on right
  doc.setDrawColor(6, 182, 212);
  doc.setLineWidth(0.9);
  doc.line(x + 15, y + 12, x + 19.5, y + 9);
  doc.line(x + 19.5, y + 9, x + 21.5, y + 14);
  doc.line(x + 21.5, y + 14, x + 19, y + 19);
  doc.setFillColor(168, 85, 247);
  doc.circle(x + 19.5, y + 9, 1.5, 'F');
  doc.setFillColor(6, 182, 212);
  doc.circle(x + 21.5, y + 14, 1.5, 'F');
  doc.circle(x + 19, y + 19, 1.4, 'F');
}

export function buildPdfDocument(payload: ReportPayload): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 44;

  const addSectionHeading = (num: string, title: string) => {
    if (y > 730) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(25, 35, 55);
    doc.text(`${num}. ${title}`, 40, y);
    y += 16;
  };

  const addBody = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(60, 70, 85);
    const lines = doc.splitTextToSize(text, pageW - 80);
    for (const line of lines) {
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, 40, y);
      y += 13;
    }
    y += 6;
  };

  // Official MLBench PDF Header with Emblem
  drawPdfBrandMark(doc, 40, y - 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.title || `${APP_NAME} Experiment Report`, 76, y + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${BRAND_ATTRIBUTION} · ${APP_DESCRIPTOR} v${APP_VERSION} · ${new Date().toLocaleString()}`,
    76,
    y + 22
  );
  y += 42;

  // 1. Experiment Overview
  addSectionHeading('1', 'Experiment Overview');
  addBody(
    `Active Dataset: ${payload.activeDataset?.name ?? 'None'} | Fingerprint: ${
      payload.activeDataset?.fingerprint ?? '—'
    } | Target Column: ${payload.targetColumn || 'Not Selected'} | Active Model: ${
      payload.activeModel ? ALGORITHMS[payload.activeModel.config.algorithm].name : 'None'
    }`
  );

  // 2. Dataset Description
  addSectionHeading('2', 'Dataset Description');
  if (payload.activeDataset) {
    const ds = payload.activeDataset;
    addBody(
      `Dimensions: ${ds.quality.rowCount} rows × ${ds.quality.colCount} columns (${formatBytes(
        ds.fileSizeBytes
      )}). Types: ${ds.quality.typeCounts.numeric} numeric, ${ds.quality.typeCounts.categorical} categorical, ${ds.quality.typeCounts.boolean} boolean, ${ds.quality.typeCounts.date} date.`
    );
  } else {
    addBody('No active dataset loaded.');
  }

  // 3. Dataset Quality & 4. Missing-value analysis
  addSectionHeading('3', 'Dataset Quality & Missing-Value Analysis');
  if (payload.activeDataset) {
    const q = payload.activeDataset.quality;
    addBody(
      `Missing Cells: ${q.missingCells} (${formatPercent(q.missingPct)}) | Duplicate Rows: ${
        q.duplicateRows
      } | IQR Outliers: ${q.totalOutliersIQR} | Constant Columns: ${
        q.constantColumns.join(', ') || 'None'
      } | Potential IDs: ${q.potentialIdColumns.join(', ') || 'None'}`
    );

    const colTable = payload.activeDataset.columns.slice(0, 20).map((col) => {
      const p = payload.activeDataset!.profiles[col];
      return [
        col,
        p.inferredType,
        `${p.missingCount} (${formatPercent(p.missingPct)})`,
        String(p.uniqueCount),
        p.mean !== undefined ? formatNumber(p.mean, 2) : '—',
        p.std !== undefined ? formatNumber(p.std, 2) : '—',
      ];
    });
    autoTable(doc, {
      startY: y,
      head: [['Column', 'Type', 'Missing', 'Unique', 'Mean', 'Std Dev']],
      body: colTable,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
      margin: { left: 40, right: 40 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  // 5. Preprocessing & 6. Feature Engineering
  addSectionHeading('4', 'Preprocessing Steps & Feature Engineering');
  addBody(
    `Applied Preprocessing Operations (${payload.preprocessingOps.length}): ${
      payload.preprocessingOps.length > 0
        ? payload.preprocessingOps.map((op) => op.type).join(', ')
        : 'None'
    }. Engineered Features (${payload.featureEngineeringOps.length}): ${
      payload.featureEngineeringOps.length > 0
        ? payload.featureEngineeringOps.map((f) => `${f.outputName} (${f.type})`).join(', ')
        : 'None'
    }.`
  );

  // 7. Model Configuration & 8. Validation Methodology
  addSectionHeading('5', 'Model Configuration & Validation Methodology');
  if (payload.activeModel) {
    const m = payload.activeModel;
    addBody(
      `Algorithm: ${ALGORITHMS[m.config.algorithm].name} (${m.config.problemType}) | Train/Test Split: ${Math.round(
        m.config.trainRatio * 100
      )}% / ${Math.round((1 - m.config.trainRatio) * 100)}% | Validation: ${
        m.config.validationStrategy
      } | Seed: ${m.config.randomSeed} | Training Time: ${formatDurationMs(m.trainingTimeMs)}`
    );
    addBody(
      `Data-Leakage Guardrail: All preprocessing statistics (imputation, scaling, encoding, outlier fences) were fitted strictly on the training fold and applied independently to the held-out test fold.`
    );

    // 9. Evaluation Metrics
    addSectionHeading('6', 'Evaluation Metrics');
    const metricRows =
      m.evaluation.problemType === 'classification'
        ? (() => {
            const tr = m.evaluation.trainMetrics as ClassificationMetrics;
            const te = m.evaluation.testMetrics as ClassificationMetrics;
            return [
              ['Accuracy', formatPercent(tr.accuracy, 2), formatPercent(te.accuracy, 2)],
              ['Precision (Macro)', formatPercent(tr.precisionMacro, 2), formatPercent(te.precisionMacro, 2)],
              ['Recall (Macro)', formatPercent(tr.recallMacro, 2), formatPercent(te.recallMacro, 2)],
              ['F1-Score (Macro)', formatPercent(tr.f1Macro, 2), formatPercent(te.f1Macro, 2)],
              ['ROC-AUC', tr.rocAuc !== undefined ? formatNumber(tr.rocAuc, 3) : '—', te.rocAuc !== undefined ? formatNumber(te.rocAuc, 3) : '—'],
            ];
          })()
        : (() => {
            const tr = m.evaluation.trainMetrics as RegressionMetrics;
            const te = m.evaluation.testMetrics as RegressionMetrics;
            return [
              ['MAE', formatNumber(tr.mae, 4), formatNumber(te.mae, 4)],
              ['MSE', formatNumber(tr.mse, 4), formatNumber(te.mse, 4)],
              ['RMSE', formatNumber(tr.rmse, 4), formatNumber(te.rmse, 4)],
              ['R²', formatNumber(tr.r2, 4), formatNumber(te.r2, 4)],
            ];
          })();

    autoTable(doc, {
      startY: y,
      head: [['Metric', 'Train Split', 'Test Split']],
      body: metricRows,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
      margin: { left: 40, right: 40 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  } else {
    addBody('No trained model evaluated yet.');
  }

  // 10. Model Comparisons (Arena)
  addSectionHeading('7', 'Experiment Arena Model Comparisons');
  if (payload.arenaResults.length > 0) {
    const arenaRows = payload.arenaResults.map((r) => {
      const primary =
        r.evaluation.problemType === 'classification'
          ? `Acc: ${formatPercent((r.evaluation.testMetrics as ClassificationMetrics).accuracy, 1)} | F1: ${formatPercent((r.evaluation.testMetrics as ClassificationMetrics).f1Macro, 1)}`
          : `R²: ${formatNumber((r.evaluation.testMetrics as RegressionMetrics).r2, 3)} | RMSE: ${formatNumber((r.evaluation.testMetrics as RegressionMetrics).rmse, 3)}`;
      return [
        ALGORITHMS[r.config.algorithm].name,
        primary,
        formatDurationMs(r.trainingTimeMs),
      ];
    });
    autoTable(doc, {
      startY: y,
      head: [['Algorithm', 'Test Performance', 'Runtime']],
      body: arenaRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
      margin: { left: 40, right: 40 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  } else {
    addBody('No multi-model Arena comparison recorded.');
  }

  // 11. Explainability & 12. Health Diagnostics
  addSectionHeading('8', 'Explainability & Experiment Health Findings');
  if (payload.activeModel && payload.activeModel.permutationImportance.length > 0) {
    const topImp = payload.activeModel.permutationImportance
      .slice(0, 6)
      .map((i) => `${i.feature} (${formatNumber(i.importance, 4)})`)
      .join(', ');
    addBody(`Top Permutation Importances (Test Split): ${topImp}. Note: Permutation importance reflects predictive association, not causal effect.`);
  }
  if (payload.diagnostics.length > 0) {
    const diagRows = payload.diagnostics.slice(0, 10).map((d) => [d.name, d.severity.toUpperCase(), d.evidence]);
    autoTable(doc, {
      startY: y,
      head: [['Diagnostic', 'Severity', 'Evidence']],
      body: diagRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [71, 85, 105] },
      margin: { left: 40, right: 40 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  // 13. Limitations & Conclusion
  addSectionHeading('9', 'Limitations & Conclusion');
  addBody(
    'All models trained locally in browser memory using deterministic seeded splits. Observed associations and feature importances do not establish causal relationships. Verify external validity before production deployment.'
  );

  // Page footers with Campus Fern attribution
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 150);
    doc.text(
      `${BRAND_ATTRIBUTION} · ${APP_TAGLINE} · Page ${p} of ${totalPages}`,
      40,
      doc.internal.pageSize.getHeight() - 24
    );
  }

  return doc;
}

export function exportReportToPdf(payload: ReportPayload, filename = 'mlbench-experiment-report.pdf'): void {
  const doc = buildPdfDocument(payload);
  doc.save(filename);
}

export async function exportExperimentZip(payload: ReportPayload, filename = 'mlbench-experiment-package.zip'): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('experiment-report.json', exportReportPayloadString(payload));

  if (payload.activeDataset) {
    zip.file(
      'dataset-active.csv',
      Papa.unparse(payload.activeDataset.rows, { columns: payload.activeDataset.columns })
    );
  }
  if (payload.activeModel) {
    const preds = payload.activeModel.evaluation.yTrueTest.map((actual, i) => ({
      rowIndex: payload.activeModel!.evaluation.testRowIndices[i],
      actual,
      predicted: payload.activeModel!.evaluation.yPredTest[i],
      residual: payload.activeModel!.evaluation.residuals?.[i] ?? '',
    }));
    zip.file('test-predictions.csv', Papa.unparse(preds));
  }
  const pdfDoc = buildPdfDocument(payload);
  const pdfArrayBuffer = pdfDoc.output('arraybuffer');
  zip.file('experiment-report.pdf', pdfArrayBuffer);

  const content = await zip.generateAsync({ type: 'uint8array' });
  if (typeof document !== 'undefined') {
    triggerBlobDownload(new Blob([content as unknown as BlobPart], { type: 'application/zip' }), filename);
  }
  return content;
}

function exportReportPayloadString(payload: ReportPayload): string {
  const cleanModel = payload.activeModel
    ? (({ predictFn: _fn, ...rest }) => rest)(payload.activeModel)
    : null;
  return JSON.stringify(
    {
      application: APP_NAME,
      descriptor: APP_DESCRIPTOR,
      parentBrand: PARENT_BRAND_NAME,
      attribution: BRAND_ATTRIBUTION,
      tagline: APP_TAGLINE,
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      title: payload.title,
      targetColumn: payload.targetColumn,
      preprocessingOps: payload.preprocessingOps,
      featureEngineeringOps: payload.featureEngineeringOps,
      model: cleanModel,
      diagnostics: payload.diagnostics,
      savedCharts: payload.savedCharts,
    },
    null,
    2
  );
}

export function exportSvgElementAsSvg(svgEl: SVGSVGElement, filename = 'chart.svg'): void {
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgEl);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

export function exportSvgElementAsPng(svgEl: SVGSVGElement, filename = 'chart.png'): void {
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const rect = svgEl.getBoundingClientRect();
    const w = Math.max(800, rect.width * 2 || 1200);
    const h = Math.max(500, rect.height * 2 || 700);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-card') || '#ffffff';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) triggerBlobDownload(pngBlob, filename);
        URL.revokeObjectURL(url);
      }, 'image/png');
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.src = url;
}
