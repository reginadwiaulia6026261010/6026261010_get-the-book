/**
 * Pure Node.js Auth & Role Guards (memanggil IdentityAuthorizationService)
 */

const identityAuthorizationService = require("../services/identityAuthorizationService");
const { extractBearerToken } = require("../core/httpHelpers");

async function requireAuth(ctx) {
  const token = extractBearerToken(ctx.req, ctx.query);
  const session = await identityAuthorizationService.verifySession(token);
  ctx.session = session;
  ctx.req.session = session;
}

function requireRole(...roles) {
  return async (ctx) => {
    identityAuthorizationService.authorizeRole(ctx.session, roles);
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
