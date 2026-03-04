const express = require("express");
const router = express.Router();
const { pool } = require("../db/init");

// List companies
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT co.*, COUNT(c.id) as contact_count
       FROM companies co
       LEFT JOIN contacts c ON c.company_id = co.id
       GROUP BY co.id
       ORDER BY co.created_at DESC`
    );

    if (req.headers.accept === "application/json") {
      return res.json(result.rows);
    }
    res.render("companies/list", { companies: result.rows });
  } catch (err) {
    console.error("List companies error:", err);
    res.status(500).render("error", { message: "Failed to load companies" });
  }
});

// Create company form
router.get("/new", (req, res) => {
  res.render("companies/form", { company: null });
});

// Create company
router.post("/", async (req, res) => {
  const { name, industry, website, phone, address, notes } = req.body;
  try {
    await pool.query(
      `INSERT INTO companies (name, industry, website, phone, address, notes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [name, industry || null, website || null, phone || null, address || null, notes || null]
    );
    res.redirect("/companies");
  } catch (err) {
    console.error("Create company error:", err);
    res.render("companies/form", {
      company: req.body,
      error: "Failed to create company",
    });
  }
});

// Delete company
router.post("/:id/delete", async (req, res) => {
  try {
    await pool.query("DELETE FROM companies WHERE id = $1", [req.params.id]);
    res.redirect("/companies");
  } catch (err) {
    console.error("Delete company error:", err);
    res.redirect("/companies");
  }
});

module.exports = router;
