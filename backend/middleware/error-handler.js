function notFoundHandler(_request, response) {
  response.status(404).json({ error: "Route not found" });
}

function errorHandler(error, _request, response, _next) {
  if (response.headersSent) return;

  const requestedStatus = error.statusCode || error.status;
  const statusCode = Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus < 600
    ? requestedStatus
    : 500;

  if (statusCode >= 500) {
    console.error("Unhandled API error", error.code || error.name || "unknown");
  }

  response.status(statusCode).json({
    error: statusCode >= 500 ? "Internal server error" : error.message,
  });
}

module.exports = { notFoundHandler, errorHandler };
