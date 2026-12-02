import * as surveyResultService from '../Services/surveyResultService.js';

export const getSurveyResults = async (req, res) => {
  const { from, to, service } = req.query;

  try {
    const results = await surveyResultService.getSurveyResults({ from, to, service });
    res.status(200).json(results);
  } catch (e) {
    console.log(e);
    res.status(e.statusCode || 500).json({
      message: e.statusCode ? e.message : 'Unable to load the survey results.',
    });
  }
};
