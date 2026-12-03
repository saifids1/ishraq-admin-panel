import * as XLSX from "xlsx";

/**
 * Fetches every page from a paginated API and returns the mapped rows.
 *
 * @param {Object} options
 * @param {Function} options.fetchPage  - (pageNo, pageSize) => Promise<{ data, totalPages }>
 * @param {Function} [options.mapRow]   - maps one API item to a row object
 * @param {number}   [options.pageSize=100]
 */
export const fetchAllPages = async ({ fetchPage, mapRow = (item) => item, pageSize = 100 }) => {
  const allRows = [];
  let pageNo = 1;
  let totalPages = 1;

  while (pageNo <= totalPages) {
    const result = await fetchPage(pageNo, pageSize);
    const items = Array.isArray(result?.data) ? result.data : [];

    allRows.push(...items.map(mapRow));

    totalPages = Math.max(1, result?.totalPages ?? 1);
    if (items.length === 0) break;
    pageNo += 1;
  }

  return allRows;
};

/**
 * Builds and downloads an Excel file.
 *
 * @param {Object} options
 * @param {Array<{header: string, key: string, width?: number}>} options.columns
 *        - header: column title in the sheet
 *        - key:    property name on each row object
 *        - width:  optional column width in characters
 * @param {Array<Object>} options.rows       - rows already mapped to plain objects
 * @param {string}        options.sheetName  - worksheet name
 * @param {string}        options.fileName   - file name without extension
 */
export const downloadExcel = ({ columns, rows, sheetName = "Sheet1", fileName = "export" }) => {
  const data = rows.map((row, index) => {
    const record = {};
    columns.forEach((column) => {
      record[column.header] =
        column.key === "__index" ? index + 1 : row[column.key] ?? "";
    });
    return record;
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  worksheet["!cols"] = columns.map((column) => ({ wch: column.width ?? 20 }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${fileName}-${dateStamp}.xlsx`);
};

/**
 * One-call export: fetches all pages, then downloads the file.
 * Returns the number of exported rows, or 0 if there was nothing to export.
 */
export const exportListToExcel = async ({
  fetchPage,
  mapRow,
  columns,
  sheetName,
  fileName,
  search = "",
  pageSize = 100,
}) => {
  const rows = await fetchAllPages({ fetchPage, mapRow, pageSize });
  if (rows.length === 0) return 0;

  const baseName = search ? `${fileName}-filtered` : fileName;
  downloadExcel({ columns, rows, sheetName, fileName: baseName });

  return rows.length;
};