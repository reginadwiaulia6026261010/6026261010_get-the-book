/**
 * Pure Node.js HTTP Router (tanpa Express)
 * Mendukung method HTTP, parameter dinamis (:applicationId, :documentId),
 * query string, dan rantai handler/middleware async.
 */

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, ...handlers) {
    const paramNames = [];
    const regexSource = pattern
      .replace(/\/+$/, "")
      .replace(/:([a-zA-Z0-9_]+)/g, (_match, paramName) => {
        paramNames.push(paramName);
        return "([^/]+)";
      });

    const regex = new RegExp(`^${regexSource || "/"}$`);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      regex,
      paramNames,
      handlers,
    });
  }

  get(pattern, ...handlers) {
    this.add("GET", pattern, ...handlers);
  }

  post(pattern, ...handlers) {
    this.add("POST", pattern, ...handlers);
  }

  patch(pattern, ...handlers) {
    this.add("PATCH", pattern, ...handlers);
  }

  delete(pattern, ...handlers) {
    this.add("DELETE", pattern, ...handlers);
  }

  match(method, pathname) {
    const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const upperMethod = method.toUpperCase();

    for (const route of this.routes) {
      if (route.method !== upperMethod) continue;
      const matched = cleanPath.match(route.regex);
      if (!matched) continue;

      const params = {};
      route.paramNames.forEach((name, idx) => {
        params[name] = decodeURIComponent(matched[idx + 1]);
      });

      return { handlers: route.handlers, params };
    }

    return null;
  }
}

module.exports = Router;
