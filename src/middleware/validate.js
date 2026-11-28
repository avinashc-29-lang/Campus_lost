const { validationResult } = require('express-validator');

/** Collect express-validator errors into a single 400 response. */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  return res.status(400).json({
    success: false,
    message: 'Validation failed. Please check the highlighted fields.',
    errors: result.array().map((e) => ({ field: e.path, message: e.msg }))
  });
}

module.exports = { validate };
