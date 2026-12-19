/**
 * Vercel Serverless Entry Point
 * Meneruskan seluruh request /api/* ke Pure Node.js handler di src/app.js
 */

const handleRequest = require("../src/app");

module.exports = handleRequest;
