import * as M from '../Models/surveyModel.js';
import { surveyWhere } from '../Models/surveyFilters.js';

// 2.2.2 Implement survey response management (Backend)

const COLUMNS = [
  'id', 'survey_date', 'client_type', 'response_type', 'sex', 'age', 'region', 'service',
  'cc1', 'cc2', 'cc3',
  'sqd0', 'sqd1', 'sqd2', 'sqd3', 'sqd4', 'sqd5', 'sqd6', 'sqd7', 'sqd8',
  'suggestions',
];

// Exact match na ang service dahil picker (dropdown) na ang gamit sa admin
const buildFilters = ({ from, to, service, clientType, responseType } = {}) =>
  surveyWhere({ from, to, service, clientType, responseType });

// Listahan ng services na may survey response, para sa picker
export const getServiceOptions = () => M.listServices();

// List responses, optionally filtered by date range, service, client type, or response type
export const getAllResponses = async (filters) => {
  const { clause, params } = buildFilters(filters);
  return M.listResponses(clause, params);
};

// Details of one selected response (null when not found)
export const getResponseById = (id) => M.findResponse(id);

// Prepare responses as CSV text for export
const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // avoid spreadsheet formula injection
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const exportResponsesCsv = async (filters) => {
  const rows = await getAllResponses(filters);
  const lines = [COLUMNS.join(',')];
  rows.forEach((r) => lines.push(COLUMNS.map((c) => csvCell(r[c])).join(',')));
  return '\uFEFF' + lines.join('\r\n');
};
