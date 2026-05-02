// logging-middleware/logger.js
const axios = require("axios");

const LOG_API   = "http://20.207.122.201/evaluation-service/logs";
const API_TOKEN = "QkbpxH"; // Access code from your email

const VALID_STACKS   = ["backend", "frontend"];
const VALID_LEVELS   = ["debug", "info", "warn", "error", "fatal"];
const VALID_PACKAGES = [
  // backend only
  "cache", "controller", "cron_job", "db", "domain",
  "handler", "repository", "route", "service",
  // frontend only
  "api", "component", "hook", "page", "state", "style",
  // both
  "auth", "config", "middleware", "utils",
];

/**
 * Core reusable Log function
 * Log(stack, level, package, message)
 */
async function Log(stack, level, pkg, message) {
  // Validate inputs
  if (!VALID_STACKS.includes(stack)) {
    console.error(`[Logger] Invalid stack: "${stack}"`);
    return;
  }
  if (!VALID_LEVELS.includes(level)) {
    console.error(`[Logger] Invalid level: "${level}"`);
    return;
  }
  if (!VALID_PACKAGES.includes(pkg)) {
    console.error(`[Logger] Invalid package: "${pkg}"`);
    return;
  }

  try {
    const response = await axios.post(
      LOG_API,
      {
        stack:   stack,
        level:   level,
        package: pkg,
        message: message,
      },
      {
        headers: {
          "Content-Type":  "application/json",
          "Authorization": `Bearer ${API_TOKEN}`,
        },
      }
    );
    // Optionally print confirmation
    console.log(`[Logger] ${level.toUpperCase()} logged | logID: ${response.data.logID}`);
    return response.data;
  } catch (err) {
    console.error(`[Logger] Failed to send log:`, err.message);
  }
}

// ── Convenience wrappers ────────────────────────────────────────────

const logger = {
  debug: (pkg, message, stack = "backend") => Log(stack, "debug", pkg, message),
  info:  (pkg, message, stack = "backend") => Log(stack, "info",  pkg, message),
  warn:  (pkg, message, stack = "backend") => Log(stack, "warn",  pkg, message),
  error: (pkg, message, stack = "backend") => Log(stack, "error", pkg, message),
  fatal: (pkg, message, stack = "backend") => Log(stack, "fatal", pkg, message),

  // Express HTTP middleware
  middleware: () => (req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      Log("backend", "info", "middleware",
        `${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - start}ms)`
      );
    });
    next();
  },
};

module.exports = { Log, logger };