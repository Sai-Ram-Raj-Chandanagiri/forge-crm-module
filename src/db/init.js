const { Pool } = require("pg");

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || "postgresql://postgres:8277788@localhost:5432/forge_crm",
});

async function initDatabase() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id SERIAL PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        industry VARCHAR(100),
        website VARCHAR(300),
        phone VARCHAR(50),
        address TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS contacts (
        id SERIAL PRIMARY KEY,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(200) UNIQUE,
        phone VARCHAR(50),
        job_title VARCHAR(150),
        company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
        status VARCHAR(30) DEFAULT 'lead',
        source VARCHAR(50),
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS activities (
        id SERIAL PRIMARY KEY,
        contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
        type VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Seed some sample data if empty
    const { rows } = await client.query("SELECT COUNT(*) FROM companies");
    if (parseInt(rows[0].count) === 0) {
      await client.query(`
        INSERT INTO companies (name, industry, website, phone) VALUES
          ('Acme Corp', 'Technology', 'https://acme.example.com', '+1-555-0100'),
          ('GreenLeaf Foundation', 'Non-Profit', 'https://greenleaf.example.org', '+1-555-0200'),
          ('Urban Builders LLC', 'Construction', 'https://urbanbuilders.example.com', '+1-555-0300');

        INSERT INTO contacts (first_name, last_name, email, phone, job_title, company_id, status, source) VALUES
          ('Alice', 'Johnson', 'alice@acme.example.com', '+1-555-0101', 'CTO', 1, 'customer', 'referral'),
          ('Bob', 'Smith', 'bob@greenleaf.example.org', '+1-555-0201', 'Director', 2, 'lead', 'website'),
          ('Carol', 'Williams', 'carol@urbanbuilders.example.com', '+1-555-0301', 'Project Manager', 3, 'prospect', 'event'),
          ('Dave', 'Brown', 'dave@acme.example.com', '+1-555-0102', 'Developer', 1, 'customer', 'referral'),
          ('Eve', 'Davis', 'eve@greenleaf.example.org', '+1-555-0202', 'Volunteer Coordinator', 2, 'lead', 'social_media');
      `);
      console.log("Sample data seeded");
    }
  } finally {
    client.release();
  }
}

module.exports = { pool, initDatabase };
