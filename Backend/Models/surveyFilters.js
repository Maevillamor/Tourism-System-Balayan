// Iisang date filter para sa Survey Responses, analytics, charts at suggestions,
// para pare-pareho ang bilang. Kapag walang survey_date ang sagot, created_at ang gamit.
export const SURVEY_DAY = 'COALESCE(survey_date, DATE(created_at))';

export function surveyWhere({ from, to, service, serviceLike, clientType, responseType, search } = {}) {
  const where = [];
  const params = [];
  if (from) { where.push(`${SURVEY_DAY} >= ?`); params.push(from); }
  if (to) { where.push(`${SURVEY_DAY} <= ?`); params.push(to); }
  if (service) { where.push('service = ?'); params.push(service); }
  if (serviceLike) { where.push('service LIKE ?'); params.push(`%${serviceLike}%`); }
  if (clientType) { where.push('client_type = ?'); params.push(clientType); }
  if (responseType) { where.push('response_type = ?'); params.push(responseType); }
  if (search) { where.push('suggestions LIKE ?'); params.push(`%${search}%`); }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}
