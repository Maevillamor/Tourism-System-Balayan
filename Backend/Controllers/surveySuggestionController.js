import * as surveySuggestionService from '../Services/surveySuggestionService.js';

export const getSuggestions = async (req, res) => {
  const { from, to, search } = req.query;

  try {
    const result = await surveySuggestionService.getSuggestions({ from, to, search });
    res.status(200).json(result);
  } catch (e) {
    console.log(e);
    res.status(e.statusCode || 500).json({
      message: e.statusCode ? e.message : 'Unable to load the client suggestions.',
    });
  }
};
