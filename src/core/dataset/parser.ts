import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FILE_LIMITS } from '../../config/constants';
import { DataRow, Dataset } from '../../types';
import { buildDataset } from './profiler';

export interface ParsedWorkbook {
  fileName: string;
  fileSizeBytes: number;
  sourceType: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  extractSheet: (sheetName: string) => Dataset;
}

function sanitizeColumnNames(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = (h ?? '').toString().trim() || `column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

export function validateFileBeforeParse(file: File): string | null {
  if (!file) return 'No file selected.';
  if (file.size === 0) return 'The selected file is empty (0 bytes).';
  if (file.size > FILE_LIMITS.maxFileSizeBytes) {
    return `File exceeds the browser safety limit of ${Math.round(FILE_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB.`;
  }
  const lower = file.name.toLowerCase();
  const validExt = FILE_LIMITS.acceptedExtensions.some((ext) => lower.endsWith(ext));
  if (!validExt) {
    return `Unsupported file format. Please upload ${FILE_LIMITS.acceptedExtensions.join(', ')}.`;
  }
  return null;
}

export function parseCsvString(
  csvText: string,
  fileName = 'dataset.csv',
  fileSizeBytes?: number
): Dataset {
  const trimmed = csvText.trim();
  if (!trimmed) {
    throw new Error('CSV content is empty.');
  }

  const parsed = Papa.parse<Record<string, unknown>>(trimmed, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
  }

  const rawFields = parsed.meta.fields ?? [];
  if (rawFields.length === 0) {
    throw new Error('No header columns detected in CSV file.');
  }

  const columns = sanitizeColumnNames(rawFields);
  const rawRows: DataRow[] = parsed.data.map((row) => {
    const mapped: DataRow = {};
    rawFields.forEach((origKey, idx) => {
      const val = row[origKey];
      mapped[columns[idx]] = val === undefined ? null : (val as DataRow[string]);
    });
    return mapped;
  });

  if (rawRows.length === 0) {
    throw new Error('CSV file contains headers but zero data rows.');
  }

  return buildDataset({
    name: fileName.replace(/\.(csv)$/i, ''),
    sourceType: 'csv',
    fileSizeBytes: fileSizeBytes ?? new Blob([csvText]).size,
    columns,
    rawRows,
  });
}

export async function parseDatasetFile(file: File): Promise<ParsedWorkbook> {
  const validationError = validateFileBeforeParse(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const lower = file.name.toLowerCase();

  if (lower.endsWith('.csv')) {
    const text = await file.text();
    const dataset = parseCsvString(text, file.name, file.size);
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      sourceType: 'csv',
      sheetNames: ['Sheet1'],
      extractSheet: () => dataset,
    };
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('Excel workbook contains no worksheets.');
  }

  const sourceType: 'xlsx' | 'xls' = lower.endsWith('.xls') ? 'xls' : 'xlsx';

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    sourceType,
    sheetNames: workbook.SheetNames,
    extractSheet: (sheetName: string) => {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) {
        throw new Error(`Worksheet "${sheetName}" was not found.`);
      }
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: null,
        blankrows: false,
      });
      if (aoa.length < 2) {
        throw new Error(`Worksheet "${sheetName}" must have a header row and at least one data row.`);
      }
      const rawHeaders = (aoa[0] ?? []).map((h) => (h === null || h === undefined ? '' : String(h)));
      const columns = sanitizeColumnNames(rawHeaders);
      const rawRows: DataRow[] = [];
      for (let r = 1; r < aoa.length; r++) {
        const line = aoa[r] ?? [];
        const hasAnyValue = line.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '');
        if (!hasAnyValue) continue;
        const rowObj: DataRow = {};
        for (let c = 0; c < columns.length; c++) {
          const val = line[c];
          rowObj[columns[c]] = val === undefined ? null : (val as DataRow[string]);
        }
        rawRows.push(rowObj);
      }

      if (rawRows.length === 0) {
        throw new Error(`Worksheet "${sheetName}" contains zero non-empty rows.`);
      }

      return buildDataset({
        name: file.name.replace(/\.(xlsx|xls)$/i, ''),
        sourceType,
        fileSizeBytes: file.size,
        columns,
        rawRows,
        sheetNames: workbook.SheetNames,
        activeSheet: sheetName,
      });
    },
  };
}
