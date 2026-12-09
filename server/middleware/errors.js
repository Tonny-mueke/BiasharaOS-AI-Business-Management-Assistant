import { HttpError } from '../utils/http.js'

export function notFound(req, res, next) {
  next(new HttpError(404, 'Not found.'))
}

// Express recognises an error handler by its four arguments.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  let status = 500
  let message = 'Something went wrong on our side.'
  if (error instanceof HttpError) {
    status = error.status
    message = error.message
  } else if (error.type === 'entity.parse.failed') {
    status = 400
    message = 'The request body is not valid JSON.'
  } else if (error.type === 'entity.too.large') {
    status = 413
    message = 'The request is too large.'
  } else if (error.expose && error.status < 500) {
    status = error.status
    message = 'The request could not be read.'
  } else {
    // Logged on the server only. The error object itself is not printed because
    // database errors carry the full SQL, including submitted values.
    console.error(error.stack)
  }

  res.status(status).json({ success: false, error: { message, details: error.details } })
}
