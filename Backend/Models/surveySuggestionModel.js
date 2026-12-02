import { pool } from '../Config/db.js';
import { SURVEY_DAY, surveyWhere } from './surveyFilters.js';

export const fetchSuggestions = async (from, to, search) => {
  const { clause, params } = surveyWhere({ from, to, search });
  const [rows] = await pool.query(
    `SELECT id, ${SURVEY_DAY} AS date, suggestions
       FROM survey_responses
       ${clause ? `${clause} AND` : 'WHERE'} suggestions IS NOT NULL AND TRIM(suggestions) <> ''
      ORDER BY date DESC, id DESC`,
    params
  );
  return rows;
};
