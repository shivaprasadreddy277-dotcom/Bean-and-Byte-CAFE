const { sendError } = require('../utils/response');

function errorHandler(err, _req, res, _next) {
  // Always log full stack server-side only
  console.error('[Server Error]', err.stack ?? err.message);

  // Mongoose ValidationError
  if (err.name === 'ValidationError') {
    const details = err.errors
      ? Object.values(err.errors)
          .map(function getMessage(error) {
            return error.message;
          })
          .filter(Boolean)
          .join('; ')
      : err.message;
    sendError(res, 400, details || 'Validation failed.');
    return;
  }

  // Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    sendError(res, 400, 'Invalid resource identifier format.');
    return;
  }

  // MongoDB duplicate key error (11000)
  if (err.code === 11000) {
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : 'field';
    sendError(res, 409, `A record with that ${field} already exists.`);
    return;
  }

  if (
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    err.name === 'MongooseServerSelectionError' ||
    (typeof err.code === 'string' &&
      ['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET'].includes(err.code))
  ) {
    sendError(res, 503, 'MongoDB is unavailable. Check the database connection and try again.');
    return;
  }

  // Malformed JSON body
  if (err instanceof SyntaxError && 'body' in err) {
    sendError(res, 400, 'Malformed JSON request payload.');
    return;
  }

  const statusCode =
    typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  const clientMessage =
    statusCode === 500
      ? 'An unexpected server error occurred. Please try again later.'
      : err.message || 'Request failed.';

  sendError(res, statusCode, clientMessage);
}

module.exports = { errorHandler };
