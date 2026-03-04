/**
 * REST API endpoints for programmatic access and data bridges.
 * These endpoints are used by FORGE workspace bridges to sync data.
 */
const express = require("express");
const router = express.Router();
const { pool } = require("../db/init");

// ── Contacts API ──

// GET /api/contacts — list all contacts (JSON)
router.get("/contacts", async (req, res) => {
  try {
    const { status, since } = req.query;
    let query = `
      SELECT c.*, co.name as company_name
      FROM contacts c
      LEFT JOIN companies co ON c.company_id = co.id
    `;
    const params = [];
    const conditions = [];

    if (status) {
      params.push(status);
      conditions.push(`c.status = $${params.length}`);
    }
    if (since) {
      params.push(since);
      conditions.push(`c.updated_at > $${params.length}`);
    }
    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY c.updated_at DESC";

    const result = await pool.query(query, params);
    res.json({ contacts: result.rows, total: result.rows.length });
  } catch (err) {
    console.error("API contacts error:", err);
    res.status(500).json({ error: "Failed to fetch contacts" });
  }
});

// POST /api/contacts — create a contact (JSON)
router.post("/contacts", async (req, res) => {
  const { first_name, last_name, email, phone, job_title, company_id, status, source, notes } =
    req.body;
  if (!first_name || !last_name) {
    return res.status(400).json({ error: "first_name and last_name are required" });
  }
  try {
    const result = await pool.query(
      `INSERT INTO contacts (first_name, last_name, email, phone, job_title, company_id, status, source, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [first_name, last_name, email || null, phone || null, job_title || null, company_id || null, status || "lead", source || null, notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("API create contact error:", err);
    res.status(500).json({ error: err.detail || "Failed to create contact" });
  }
});

// GET /api/contacts/:id — get a single contact
router.get("/contacts/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, co.name as company_name
       FROM contacts c
       LEFT JOIN companies co ON c.company_id = co.id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Contact not found" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch contact" });
  }
});

// DELETE /api/contacts/:id — delete a contact
router.delete("/contacts/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM contacts WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete contact" });
  }
});

// ── Companies API ──

// GET /api/companies — list all companies
router.get("/companies", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT co.*, COUNT(c.id)::int as contact_count
       FROM companies co
       LEFT JOIN contacts c ON c.company_id = co.id
       GROUP BY co.id
       ORDER BY co.name`
    );
    res.json({ companies: result.rows, total: result.rows.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch companies" });
  }
});

// POST /api/companies — create a company
router.post("/companies", async (req, res) => {
  const { name, industry, website, phone, address, notes } = req.body;
  if (!name) {
    return res.status(400).json({ error: "name is required" });
  }
  try {
    const result = await pool.query(
      `INSERT INTO companies (name, industry, website, phone, address, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [name, industry || null, website || null, phone || null, address || null, notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Failed to create company" });
  }
});

// ── Bridge Data Endpoint ──

// POST /api/data — Generic bridge receiver (accepts data from bridges)
router.post("/data", async (req, res) => {
  const { bridgeId, data } = req.body;
  console.log(`[CRM Bridge] Received data from bridge ${bridgeId}:`, JSON.stringify(data).slice(0, 200));

  // If bridge sends contacts, try to upsert them
  if (data?.contacts && Array.isArray(data.contacts)) {
    let imported = 0;
    for (const contact of data.contacts) {
      try {
        await pool.query(
          `INSERT INTO contacts (first_name, last_name, email, status, source, notes)
           VALUES ($1, $2, $3, $4, 'bridge', $5)
           ON CONFLICT (email) DO UPDATE SET
             first_name = EXCLUDED.first_name,
             last_name = EXCLUDED.last_name,
             updated_at = NOW()`,
          [
            contact.first_name || contact.name?.split(" ")[0] || "Unknown",
            contact.last_name || contact.name?.split(" ").slice(1).join(" ") || "Contact",
            contact.email,
            contact.status || "lead",
            `Synced from bridge ${bridgeId}`,
          ]
        );
        imported++;
      } catch (err) {
        console.error(`[CRM Bridge] Import error:`, err.message);
      }
    }
    return res.json({ success: true, imported });
  }

  res.json({ success: true, received: true });
});

// GET /api/data — Generic bridge source (provides data to bridges)
router.get("/data", async (req, res) => {
  try {
    const contacts = await pool.query(
      `SELECT c.*, co.name as company_name
       FROM contacts c
       LEFT JOIN companies co ON c.company_id = co.id
       ORDER BY c.updated_at DESC
       LIMIT 100`
    );
    res.json({ contacts: contacts.rows, total: contacts.rows.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch data" });
  }
});

module.exports = router;
