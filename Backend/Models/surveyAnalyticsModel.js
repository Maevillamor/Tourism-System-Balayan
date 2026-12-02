import { pool } from '../Config/db.js';
import { surveyWhere } from './surveyFilters.js';

const NOT_APPLICABLE = 5;
const QUESTIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

// Kinukuwenta sa database (hindi na kinukuha lahat ng sagot papunta sa Node).
// Score = rating + 1 (1-5); favorable = Agree (3) o Strongly Agree (4); N/A (5) ay hindi kasama.
export const aggregateRatings = async (from, to, service) => {
  const { clause, params } = surveyWhere({ from, to, service });
  const cols = QUESTIONS.map((i) => `
    SUM(sqd${i} <> ${NOT_APPLICABLE}) AS answers${i},
    SUM(CASE WHEN sqd${i} <> ${NOT_APPLICABLE} THEN sqd${i} + 1 ELSE 0 END) AS score${i},
    SUM(sqd${i} IN (3, 4)) AS favorable${i}`).join(',');
  const [[row]] = await pool.query(`SELECT COUNT(*) AS respondents, ${cols} FROM survey_responses ${clause}`, params);
  return row;
};

export const fetchServices = async () => {
  const [rows] = await pool.query('SELECT DISTINCT service FROM survey_responses ORDER BY service');
  return rows.map((row) => row.service);
};
