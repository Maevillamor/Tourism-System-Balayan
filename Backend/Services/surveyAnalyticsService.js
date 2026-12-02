import * as surveyAnalyticsModel from '../Models/surveyAnalyticsModel.js';
import ValidationError from '../Utils/ValidationError.js';

const round = (number, decimals) => Number(number.toFixed(decimals));

const isDate = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  new Date(text).toISOString().slice(0, 10) === text;

const badRequest = (message) => new ValidationError(400, message);

export const getSurveySummary = async ({ from, to, service }) => {
  if (from && !isDate(from)) throw badRequest('Invalid start date. Use the format YYYY-MM-DD.');
  if (to && !isDate(to)) throw badRequest('Invalid end date. Use the format YYYY-MM-DD.');
  if (from && to && from > to) throw badRequest('The start date must not be later than the end date.');

  const [row, services] = await Promise.all([
    surveyAnalyticsModel.aggregateRatings(from, to, service),
    surveyAnalyticsModel.fetchServices(),
  ]);

  const questions = [];
  let allAnswers = 0;
  let allScore = 0;
  let allFavorable = 0;

  for (let i = 0; i <= 8; i++) {
    const answers = Number(row[`answers${i}`]) || 0;
    const score = Number(row[`score${i}`]) || 0;
    const favorable = Number(row[`favorable${i}`]) || 0;

    questions.push({
      id: `SQD${i}`,
      answers,
      average: answers ? round(score / answers, 2) : null,
      favorable,
      favorablePercent: answers ? round((favorable / answers) * 100, 1) : null,
    });

    allAnswers += answers;
    allScore += score;
    allFavorable += favorable;
  }

  return {
    respondents: Number(row.respondents) || 0,
    services,
    overall: {
      answers: allAnswers,
      average: allAnswers ? round(allScore / allAnswers, 2) : null,
      favorablePercent: allAnswers ? round((allFavorable / allAnswers) * 100, 1) : null,
    },
    questions,
  };
};
