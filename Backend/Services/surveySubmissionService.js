import * as M from '../Models/surveyModel.js';
import { validateSurvey } from './surveyValidation.js';
import { consumeSurveyLink } from './surveyLinkService.js';
import ValidationError from '../Utils/ValidationError.js';

// 2.2.1 Implement survey form and response submission (Backend)
export const createResponse = async (input) => {
  // Bawal ang direktang submit nang walang na-verify na reference number
  if (!input.token)
    throw new ValidationError(403, 'Please scan the QR code and enter your reference number to answer the survey.');

  const data = validateSurvey(input); // throws a 400 ValidationError when invalid
  const r = data.ratings || {};
  const sqd = (i) => (r[`SQD${i}`] !== undefined ? r[`SQD${i}`] : null);

  // 2.1.2: kung galing sa QR link, i-validate at i-mark as used (isang beses lang)
  const { release, type } = await consumeSurveyLink(input.token);

  try {
    const id = await M.insertResponse([
      data.clientType || null,
      data.date || null,
      data.sex || null,
      data.age ? Number(data.age) : null,
      data.region || null,
      data.service || null,
      data.cc1 || null,
      data.cc2 || null,
      data.cc3 || null,
      sqd(0), sqd(1), sqd(2), sqd(3), sqd(4), sqd(5), sqd(6), sqd(7), sqd(8),
      data.suggestions || null,
      type,
    ]);
    return { id };
  } catch (e) {
    if (release) await release(); // pumalya ang pag-save, ibalik ang link
    throw e;
  }
};