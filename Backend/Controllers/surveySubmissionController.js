import * as S from '../Services/surveySubmissionService.js';
import { describeDbError } from '../Utils/dbError.js';

export const create = async (req, res) => {
  try {
    const result = await S.createResponse(req.body ?? {});
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    if (!err.statusCode) console.error(err);
    const known = !err.statusCode && describeDbError(err);
    res.status(err.statusCode || known?.status || 500).json({
      success: false,
      message: known?.message || err.message,
      errors: err.errors,
    });
  }
};
