/**
 * Pembungkus fungsi async untuk route/controller Express
 * agar error Promise otomatis diteruskan ke middleware errorHandler.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
