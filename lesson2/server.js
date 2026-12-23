// Import Express, the web framework that handles HTTP requests and responses.
const express = require("express");

// Create the Express application instance. Every route and middleware is attached to it.
const app = express();

// Node's built-in "path" module, used to build file paths that work on any OS.
const path = require("path");

// Port the server listens on. Use the PORT env var if set, otherwise default to 3500.
const PORT = process.env.PORT || 3500;
const { logger } = require('./middleware/logger.js')
app.use(logger)

const errorHandler = require('./middleware/errorHandler.js')
const cors = require('cors')
const corsOptions = require('./config/corsOptions')
const cookieParser = require('cookie-parser')

app.use(cors.(corsOptions))
app.use(cookieParser())
// Middleware: automatically parse incoming JSON request bodies into req.body.
app.use(express.json());

// Middleware: serve any file inside the /public folder as a static resource.
// A request to /css/style.css resolves to public/css/style.css.
// The "/" prefix means this applies to every URL.
app.use("/", express.static(path.join(__dirname, "/public")));

// Attach the router defined in routes/root.js. It handles requests to the
// homepage ("/" and "/index.html") and returns the index.html page.
app.use("/", require("./routes/root"));

// Catch-all route: matches EVERY HTTP method (GET, POST, etc.) and ANY path
// that wasn't handled above, so it always responds with a 404.
app.all("/{*splat}", (req, res) => {
  // Set the HTTP status code to 404 (Not Found).
  res.status(404);

  // Respond in the format the client prefers, based on its Accept header.
  if (req.accepts("html")) {
    // Browser wants a webpage: send the custom 404 HTML file.
    res.sendFile(path.join(__dirname, "views", "404.html"));
  } else if (req.accepts("json")) {
    // API client wants JSON: send a small JSON error object.
    res.json({ message: "404 not found" });
  } else {
    // Anything else: fall back to plain text.
    res.type("txt").send("404 not found");
  }
});

app.use(errorHandler)
// Start the server and begin listening for incoming requests on PORT.
// The callback runs once the server is up and prints a confirmation message.
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
