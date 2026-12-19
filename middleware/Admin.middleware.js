const { sendError } = require("../utils/responseFormatter");

// Grants access to Admin and Super Admin
module.exports = function (req, res, next) {
  if (req.user.role !== "admin" && req.user.role !== "superadmin") {
    return sendError(res, "Access denied.", null, 403);
  }

  next();
};
