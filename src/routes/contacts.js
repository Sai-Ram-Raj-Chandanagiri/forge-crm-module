const express = require("express");
const router = express.Router();
const { pool } = require("../db/init");

// List contacts
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, co.name as company_name
       FROM contacts c
       LEFT JOIN companies co ON c.company_id = co.id
       ORDER BY c.created_at DESC`
    );
    const companies = await pool.query("SELECT id, name FROM companies ORDER BY name");

    if (req.headers.accept === "application/json") {
      return res.json(result.rows);
    }
    res.render("contacts/list", {
      contacts: result.rows,
      companies: companies.rows,
    });
  } catch (err) {
    console.error("List contacts error:", err);
    res.status(500).render("error", { message: "Failed to load contacts" });
  }
});

// Create contact form
router.get("/new", async (req, res) => {
  const companies = await pool.query("SELECT id, name FROM companies ORDER BY name");
  res.render("contacts/form", { contact: null, companies: companies.rows });
});

// Create contact
router.post("/", async (req, res) => {
  const { first_name, last_name, email, phone, job_title, company_id, status, source, notes } =
    req.body;
  try {
    await pool.query(
      `INSERT INTO contacts (first_name, last_name, email, phone, job_title, company_id, status, source, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        first_name,
        last_name,
        email || null,
        phone || null,
        job_title || null,
        company_id || null,
        status || "lead",
        source || null,
        notes || null,
      ]
    );
    res.redirect("/contacts");
  } catch (err) {
    console.error("Create contact error:", err);
    const companies = await pool.query("SELECT id, name FROM companies ORDER BY name");
    res.render("contacts/form", {
      contact: req.body,
      companies: companies.rows,
      error: err.detail || "Failed to create contact",
    });
  }
});

// View single contact
router.get("/:id", async (req, res) => {
  try {
    const contact = await pool.query(
      `SELECT c.*, co.name as company_name
       FROM contacts c
       LEFT JOIN companies co ON c.company_id = co.id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (contact.rows.length === 0) {
      return res.status(404).render("error", { message: "Contact not found" });
    }
    const activities = await pool.query(
      "SELECT * FROM activities WHERE contact_id = $1 ORDER BY created_at DESC LIMIT 20",
      [req.params.id]
    );
    res.render("contacts/detail", {
      contact: contact.rows[0],
      activities: activities.rows,
    });
  } catch (err) {
    console.error("View contact error:", err);
    res.status(500).render("error", { message: "Failed to load contact" });
  }
});

// Delete contact
router.post("/:id/delete", async (req, res) => {
  try {
    await pool.query("DELETE FROM contacts WHERE id = $1", [req.params.id]);
    res.redirect("/contacts");
  } catch (err) {
    console.error("Delete contact error:", err);
    res.redirect("/contacts");
  }
});

module.exports = router;
