/**
 * Middleware factory to validate request body, query, or params with a Zod schema.
 *
 * @param {import('zod').ZodSchema} schema
 * @param {'body' | 'query' | 'params'} [source='body']
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issue = result.error.issues[0];
      const message = issue ? `${issue.path.join('.') || 'field'}: ${issue.message}` : 'Validation error';
      const err = new Error(message);
      err.statusCode = 400;
      err.details = result.error.format();
      return next(err);
    }
    req[source] = result.data;
    next();
  };
}

export default validate;
