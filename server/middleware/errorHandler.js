import mongoose from 'mongoose';
import HttpError from './HttpError.js';

// Translate any thrown value into an HttpError; unknown errors become a generic 500.
function normalize(err) {
  if (err instanceof HttpError) return err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return new HttpError(400, 'Validation failed', details);
  }
  if (err instanceof mongoose.Error.CastError) {
    return new HttpError(400, 'Invalid id');
  }
  if (err?.code === 11000) {
    const details = Object.keys(err.keyPattern ?? {}).map((field) => ({
      field,
      message: `${field} already exists`,
    }));
    return new HttpError(409, 'Duplicate value', details);
  }
  // express.json() failure on malformed body
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    return new HttpError(400, 'Invalid JSON');
  }
  if (err?.type === 'entity.too.large') {
    return new HttpError(413, 'Request body too large');
  }
  return null;
}

// Four parameters: Express recognises this as the error handler.
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const known = normalize(err);
  if (!known) {
    console.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
    return res
      .status(500)
      .json({ error: { status: 500, message: 'Internal server error' } });
  }

  const body = { status: known.status, message: known.message };
  if (known.details) body.details = known.details;
  res.status(known.status).json({ error: body });
}
