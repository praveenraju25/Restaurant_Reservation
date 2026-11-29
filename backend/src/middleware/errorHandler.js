export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error?.name === 'ValidationError') {
    return res.status(400).json({ message: 'Please check the submitted information.', details: error.message });
  }
  if (error?.name === 'CastError') {
    return res.status(400).json({ message: 'The requested record identifier is invalid.' });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ message: 'A record with the same unique value already exists.' });
  }

  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    message: status >= 500 ? 'An unexpected server error occurred.' : error.message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { details: error.message } : {})
  });
}
