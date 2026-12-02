import * as surveyResultModel from '../Models/surveyResultModel.js';
import ValidationError from '../Utils/ValidationError.js';

const SCALE = ['Strongly Disagree', 'Disagree', 'Neither Agree nor Disagree', 'Agree', 'Strongly Agree', 'N/A'];
const AGE_GROUPS = ['19 or lower', '20-34', '35-49', '50-64', '65 or higher', 'Not stated'];
const SEXES = ['Male', 'Female', 'Not stated'];

const isDate = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  new Date(text).toISOString().slice(0, 10) === text;

const badRequest = (message) => new ValidationError(400, message);

const getAgeGroup = (age) => {
  if (age === null || age === undefined) return 'Not stated';
  if (age <= 19) return '19 or lower';
  if (age <= 34) return '20-34';
  if (age <= 49) return '35-49';
  if (age <= 64) return '50-64';
  return '65 or higher';
};

const countBy = (rows, getLabel) => {
  const counts = {};
  rows.forEach((row) => {
    const label = getLabel(row);
    counts[label] = (counts[label] || 0) + 1;
  });
  return counts;
};

const toList = (counts, order) => {
  const labels = order || Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  return labels.map((label) => ({ label, total: counts[label] || 0 }));
};

const getCharterList = (responses, column) => {
  const counts = countBy(responses, (row) => row[column] || 'Not stated');
  return toList(counts, Object.keys(counts).sort());
};

export const getSurveyResults = async ({ from, to, service }) => {
  if (from && !isDate(from)) throw badRequest('Invalid start date. Use the format YYYY-MM-DD.');
  if (to && !isDate(to)) throw badRequest('Invalid end date. Use the format YYYY-MM-DD.');
  if (from && to && from > to) throw badRequest('The start date must not be later than the end date.');

  const responses = await surveyResultModel.fetchResponses(from, to, service);
  const serviceOptions = await surveyResultModel.fetchServices();

  const ratings = [];
  for (let i = 0; i <= 8; i++) {
    const counts = [0, 0, 0, 0, 0, 0];
    responses.forEach((response) => {
      const value = response[`sqd${i}`];
      if (value >= 0 && value <= 5) counts[value]++;
    });
    ratings.push({ id: `SQD${i}`, counts });
  }

  return {
    respondents: responses.length,
    serviceOptions,
    citizensCharter: {
      cc1: getCharterList(responses, 'cc1'),
      cc2: getCharterList(responses, 'cc2'),
      cc3: getCharterList(responses, 'cc3'),
    },
    scale: SCALE,
    ratings,
    profile: {
      clientTypes: toList(countBy(responses, (row) => row.client_type)),
      sexes: toList(countBy(responses, (row) => row.sex || 'Not stated'), SEXES),
      ageGroups: toList(countBy(responses, (row) => getAgeGroup(row.age)), AGE_GROUPS),
      regions: toList(countBy(responses, (row) => row.region || 'Not stated')),
      services: toList(countBy(responses, (row) => row.service)),
    },
  };
};
