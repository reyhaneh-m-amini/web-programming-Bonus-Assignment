import HttpError from './HttpError.js';

export default function notFound(req, _res, next) {
  next(new HttpError(404, `Cannot ${req.method} ${req.originalUrl}`));
}
