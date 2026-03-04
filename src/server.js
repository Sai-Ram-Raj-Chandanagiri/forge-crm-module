const express = require("express");
const path = require("path");
const helmet = require("helmet");
const morgan = require("morgan");
const { initDatabase } = require("./db/init");
const contactRoutes = require("./routes/contacts");
const companyRoutes = require("./routes/companies");
const apiRoutes = require("./routes/api");

const app = express();
const PORT = process.env.PORT || 3000;

// Security
app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: false, // Allow iframe embedding for FORGE sandbox/workspace
  })
);

// Logging
app.use(morgan("short"));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use("/css", express.static(path.join(__dirname, "../public/css")));

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", module: "forge-crm", version: "1.0.0" });
});

// Routes
app.use("/contacts", contactRoutes);
app.use("/companies", companyRoutes);
app.use("/api", apiRoutes);

// Dashboard (home page)
app.get("/", async (req, res) => {
  const { pool } = require("./db/init");
  try {
    const [contactsResult, companiesResult] = await Promise.all([
      pool.query("SELECT COUNT(*) FROM contacts"),
      pool.query("SELECT COUNT(*) FROM companies"),
    ]);
    const recentContacts = await pool.query(
      "SELECT c.*, co.name as company_name FROM contacts c LEFT JOIN companies co ON c.company_id = co.id ORDER BY c.created_at DESC LIMIT 5"
    );
    res.render("dashboard", {
      contactCount: parseInt(contactsResult.rows[0].count),
      companyCount: parseInt(companiesResult.rows[0].count),
      recentContacts: recentContacts.rows,
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    res.render("error", { message: "Failed to load dashboard" });
  }
});

// Initialize DB and start server
async function start() {
  try {
    await initDatabase();
    console.log("Database initialized");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`FORGE CRM Module running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start:", err);
    process.exit(1);
  }
}

start();
