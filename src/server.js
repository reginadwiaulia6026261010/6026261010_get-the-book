/**
 * Get The Book — Local Pure Node.js HTTP Server (npm start)
 */

const http = require("http");
const env = require("./config/env");
const handleRequest = require("./app");

const server = http.createServer(handleRequest);

server.listen(env.port, () => {
  console.log("=========================================================");
  console.log(`Get The Book (Pure Node.js) aktif di http://localhost:${env.port}`);
  console.log(`Halaman Pengguna : http://localhost:${env.port}/`);
  console.log(`Portal Admin     : http://localhost:${env.port}/admin`);
  console.log(`API Base URL     : http://localhost:${env.port}/api/v1`);
  console.log("=========================================================");
});