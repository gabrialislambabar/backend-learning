// Import Express and its Router helper.
const express = require("express");

// Create a mini-app (router) that holds just the routes for this file.
// It gets mounted into the main app in server.js.
const router = express.Router();

// Node's "path" module for safe, cross-OS file paths.
const path = require("path");

// Handle GET requests matching:
//   /           (the root URL)
//   /index      (no extension)
//   /index.html (with extension)
// The regex is anchored with ^ and $, so it must match the whole path.
router.get(/^\/$|\/index(\.html)?/, (req, res) => {
  // Send the index.html file. "__dirname" is this file's folder (routes/),
  // so ".." steps up one level to lesson2/ before entering views/.
  res.sendFile(path.join(__dirname, "..", "views", "index.html"));
});

// Export the router so server.js can require() it and mount it with app.use.
module.exports = router;
