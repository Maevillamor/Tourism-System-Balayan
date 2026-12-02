import { pool } from '../Config/db.js';
import { surveyWhere } from './surveyFilters.js';

export const fetchResponses = async (from, to, service) => {
  const { clause, params } = surveyWhere({ from, to, service });
  const [rows] = await pool.query(
    `SELECT client_type, sex, age, region, service, cc1, cc2, cc3,
            sqd0, sqd1, sqd2, sqd3, sqd4, sqd5, sqd6, sqd7, sqd8
       FROM survey_responses ${clause}`,
    params
  );
  return rows;
};

export const fetchServices = async () => {
  const [rows] = await pool.query('SELECT DISTINCT service FROM survey_responses ORDER BY service');
  return rows.map((row) => row.service);
};
