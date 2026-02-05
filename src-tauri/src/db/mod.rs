//! Database module for GnomeViz
//!
//! SQLite database with genomic range indexes for fast overlap queries

use rusqlite::{Connection, Result, params};
use std::path::Path;
use std::sync::Mutex;

use crate::models::*;

/// Database state managed by Tauri
pub struct DbState(pub Mutex<Connection>);

/// Initialize the database with the required schema
pub fn init_database(path: &Path) -> Result<Connection> {
    let conn = Connection::open(path)?;

    // Enable WAL mode for better concurrent read performance
    conn.execute_batch("PRAGMA journal_mode=WAL;")?;
    conn.execute_batch("PRAGMA foreign_keys=ON;")?;

    create_schema(&conn)?;
    create_indexes(&conn)?;

    Ok(conn)
}

fn create_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        r#"
        -- Projects table
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            reference_genome TEXT NOT NULL DEFAULT 'GRCh38',
            settings_json TEXT DEFAULT '{}',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        -- Variants table
        CREATE TABLE IF NOT EXISTS variants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            chromosome TEXT NOT NULL,
            position INTEGER NOT NULL,
            ref TEXT NOT NULL,
            alt TEXT NOT NULL,
            rs_id TEXT,
            quality REAL,
            filter TEXT,
            info_json TEXT,
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        );

        -- Genes table
        CREATE TABLE IF NOT EXISTS genes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            name TEXT,
            chromosome TEXT NOT NULL,
            start INTEGER NOT NULL,
            end INTEGER NOT NULL,
            strand TEXT NOT NULL CHECK (strand IN ('+', '-')),
            biotype TEXT NOT NULL DEFAULT 'protein_coding'
        );

        -- Exons table
        CREATE TABLE IF NOT EXISTS exons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            gene_id INTEGER NOT NULL,
            transcript_id TEXT NOT NULL,
            exon_number INTEGER NOT NULL,
            start INTEGER NOT NULL,
            end INTEGER NOT NULL,
            FOREIGN KEY (gene_id) REFERENCES genes(id) ON DELETE CASCADE
        );

        -- Regulatory elements table
        CREATE TABLE IF NOT EXISTS regulatory_elements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            element_type TEXT NOT NULL,
            chromosome TEXT NOT NULL,
            start INTEGER NOT NULL,
            end INTEGER NOT NULL,
            tissue TEXT,
            score REAL
        );

        -- Predictions table (cached API responses)
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            variant_id INTEGER NOT NULL,
            interval_chromosome TEXT NOT NULL,
            interval_start INTEGER NOT NULL,
            interval_end INTEGER NOT NULL,
            tissue TEXT NOT NULL,
            ref_blob BLOB,
            alt_blob BLOB,
            outputs_json TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (variant_id) REFERENCES variants(id) ON DELETE CASCADE
        );

        -- Health scores table
        CREATE TABLE IF NOT EXISTS health_scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            variant_id INTEGER NOT NULL UNIQUE,
            score REAL NOT NULL,
            category TEXT NOT NULL CHECK (category IN ('Low', 'Moderate', 'High')),
            deltas_json TEXT NOT NULL DEFAULT '{}',
            preset_used TEXT,
            calculated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (variant_id) REFERENCES variants(id) ON DELETE CASCADE
        );

        -- Contact interactions table
        CREATE TABLE IF NOT EXISTS contact_interactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            prediction_id INTEGER NOT NULL,
            region1_chromosome TEXT NOT NULL,
            region1_start INTEGER NOT NULL,
            region1_end INTEGER NOT NULL,
            region2_chromosome TEXT NOT NULL,
            region2_start INTEGER NOT NULL,
            region2_end INTEGER NOT NULL,
            strength REAL NOT NULL,
            delta REAL NOT NULL,
            FOREIGN KEY (prediction_id) REFERENCES predictions(id) ON DELETE CASCADE
        );

        -- API request queue for batch processing
        CREATE TABLE IF NOT EXISTS api_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            variant_id INTEGER NOT NULL,
            priority INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
            error_message TEXT,
            retry_count INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (variant_id) REFERENCES variants(id) ON DELETE CASCADE
        );
        "#,
    )?;

    Ok(())
}

fn create_indexes(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        r#"
        -- Genomic range indexes for fast overlap queries
        -- Note: These are B-tree indexes, not GenomicSQLite GRI indexes
        -- For production, consider using GenomicSQLite extension

        CREATE INDEX IF NOT EXISTS idx_variants_region
            ON variants(project_id, chromosome, position);

        CREATE INDEX IF NOT EXISTS idx_genes_region
            ON genes(chromosome, start, end);

        CREATE INDEX IF NOT EXISTS idx_exons_gene
            ON exons(gene_id, start, end);

        CREATE INDEX IF NOT EXISTS idx_regulatory_region
            ON regulatory_elements(chromosome, start, end);

        CREATE INDEX IF NOT EXISTS idx_predictions_variant
            ON predictions(variant_id);

        CREATE INDEX IF NOT EXISTS idx_health_scores_variant
            ON health_scores(variant_id);

        CREATE INDEX IF NOT EXISTS idx_api_queue_status
            ON api_queue(status, priority DESC, created_at);
        "#,
    )?;

    Ok(())
}

// Project CRUD operations
pub mod project {
    use super::*;

    pub fn create(conn: &Connection, name: &str, reference_genome: &str, settings: &ProjectSettings) -> Result<i64> {
        let settings_json = serde_json::to_string(settings).unwrap_or_default();
        conn.execute(
            "INSERT INTO projects (name, reference_genome, settings_json) VALUES (?1, ?2, ?3)",
            params![name, reference_genome, settings_json],
        )?;
        Ok(conn.last_insert_rowid())
    }

    pub fn get_all(conn: &Connection) -> Result<Vec<Project>> {
        let mut stmt = conn.prepare(
            "SELECT id, name, reference_genome, settings_json, created_at, updated_at FROM projects ORDER BY updated_at DESC"
        )?;

        let projects = stmt.query_map([], |row| {
            let settings_json: String = row.get(3)?;
            let settings: ProjectSettings = serde_json::from_str(&settings_json).unwrap_or_default();

            Ok(Project {
                id: row.get(0)?,
                name: row.get(1)?,
                reference_genome: row.get(2)?,
                settings,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?;

        projects.collect()
    }

    pub fn get_by_id(conn: &Connection, id: i64) -> Result<Option<Project>> {
        let mut stmt = conn.prepare(
            "SELECT id, name, reference_genome, settings_json, created_at, updated_at FROM projects WHERE id = ?1"
        )?;

        let mut rows = stmt.query(params![id])?;

        if let Some(row) = rows.next()? {
            let settings_json: String = row.get(3)?;
            let settings: ProjectSettings = serde_json::from_str(&settings_json).unwrap_or_default();

            Ok(Some(Project {
                id: row.get(0)?,
                name: row.get(1)?,
                reference_genome: row.get(2)?,
                settings,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn delete(conn: &Connection, id: i64) -> Result<bool> {
        let rows = conn.execute("DELETE FROM projects WHERE id = ?1", params![id])?;
        Ok(rows > 0)
    }
}

// Variant operations
pub mod variant {
    use super::*;

    pub fn insert_batch(conn: &Connection, project_id: i64, variants: &[Variant]) -> Result<usize> {
        let mut count = 0;
        let mut stmt = conn.prepare(
            "INSERT INTO variants (project_id, chromosome, position, ref, alt, rs_id, quality, filter, info_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"
        )?;

        for v in variants {
            let info_json = v.info.as_ref().map(|i| serde_json::to_string(i).unwrap_or_default());
            stmt.execute(params![
                project_id,
                &v.chromosome,
                v.position,
                &v.reference,
                &v.alternate,
                &v.rs_id,
                v.quality,
                &v.filter,
                info_json,
            ])?;
            count += 1;
        }

        Ok(count)
    }

    pub fn get_by_project(conn: &Connection, project_id: i64, limit: u32, offset: u32) -> Result<Vec<Variant>> {
        let mut stmt = conn.prepare(
            "SELECT v.id, v.project_id, v.chromosome, v.position, v.ref, v.alt, v.rs_id, v.quality, v.filter, v.info_json,
                    h.id, h.score, h.category, h.deltas_json, h.preset_used, h.calculated_at
             FROM variants v
             LEFT JOIN health_scores h ON v.id = h.variant_id
             WHERE v.project_id = ?1
             ORDER BY v.chromosome, v.position
             LIMIT ?2 OFFSET ?3"
        )?;

        let variants = stmt.query_map(params![project_id, limit, offset], |row| {
            let health_score = if let Some(hs_id) = row.get::<_, Option<i64>>(10)? {
                let deltas_json: String = row.get(13)?;
                let deltas: ModalityDeltas = serde_json::from_str(&deltas_json).unwrap_or_default();
                let category_str: String = row.get(12)?;
                let category = match category_str.as_str() {
                    "Low" => HealthCategory::Low,
                    "Moderate" => HealthCategory::Moderate,
                    _ => HealthCategory::High,
                };

                Some(HealthScore {
                    id: hs_id,
                    variant_id: row.get(0)?,
                    score: row.get(11)?,
                    category,
                    deltas,
                    preset_used: row.get(14)?,
                    calculated_at: row.get(15)?,
                })
            } else {
                None
            };

            let info_json: Option<String> = row.get(9)?;
            let info = info_json.and_then(|j| serde_json::from_str(&j).ok());

            Ok(Variant {
                id: row.get(0)?,
                project_id: row.get(1)?,
                chromosome: row.get(2)?,
                position: row.get(3)?,
                reference: row.get(4)?,
                alternate: row.get(5)?,
                rs_id: row.get(6)?,
                quality: row.get(7)?,
                filter: row.get(8)?,
                info,
                health_score,
            })
        })?;

        variants.collect()
    }

    pub fn get_in_region(conn: &Connection, project_id: i64, chromosome: &str, start: u64, end: u64) -> Result<Vec<Variant>> {
        let mut stmt = conn.prepare(
            "SELECT v.id, v.project_id, v.chromosome, v.position, v.ref, v.alt, v.rs_id, v.quality, v.filter, v.info_json,
                    h.id, h.score, h.category, h.deltas_json, h.preset_used, h.calculated_at
             FROM variants v
             LEFT JOIN health_scores h ON v.id = h.variant_id
             WHERE v.project_id = ?1 AND v.chromosome = ?2 AND v.position >= ?3 AND v.position <= ?4
             ORDER BY v.position"
        )?;

        let variants = stmt.query_map(params![project_id, chromosome, start, end], |row| {
            let health_score = if let Some(hs_id) = row.get::<_, Option<i64>>(10)? {
                let deltas_json: String = row.get(13)?;
                let deltas: ModalityDeltas = serde_json::from_str(&deltas_json).unwrap_or_default();
                let category_str: String = row.get(12)?;
                let category = match category_str.as_str() {
                    "Low" => HealthCategory::Low,
                    "Moderate" => HealthCategory::Moderate,
                    _ => HealthCategory::High,
                };

                Some(HealthScore {
                    id: hs_id,
                    variant_id: row.get(0)?,
                    score: row.get(11)?,
                    category,
                    deltas,
                    preset_used: row.get(14)?,
                    calculated_at: row.get(15)?,
                })
            } else {
                None
            };

            let info_json: Option<String> = row.get(9)?;
            let info = info_json.and_then(|j| serde_json::from_str(&j).ok());

            Ok(Variant {
                id: row.get(0)?,
                project_id: row.get(1)?,
                chromosome: row.get(2)?,
                position: row.get(3)?,
                reference: row.get(4)?,
                alternate: row.get(5)?,
                rs_id: row.get(6)?,
                quality: row.get(7)?,
                filter: row.get(8)?,
                info,
                health_score,
            })
        })?;

        variants.collect()
    }
}

// Gene operations
pub mod gene {
    use super::*;

    pub fn get_in_region(conn: &Connection, chromosome: &str, start: u64, end: u64) -> Result<Vec<Gene>> {
        let mut stmt = conn.prepare(
            "SELECT id, symbol, name, chromosome, start, end, strand, biotype
             FROM genes
             WHERE chromosome = ?1 AND start <= ?3 AND end >= ?2
             ORDER BY start"
        )?;

        let genes: Vec<Gene> = stmt.query_map(params![chromosome, start, end], |row| {
            let strand_str: String = row.get(6)?;
            let strand = if strand_str == "+" { Strand::Plus } else { Strand::Minus };

            Ok(Gene {
                id: row.get(0)?,
                symbol: row.get(1)?,
                name: row.get(2)?,
                chromosome: row.get(3)?,
                start: row.get(4)?,
                end: row.get(5)?,
                strand,
                biotype: row.get(7)?,
                exons: vec![], // Load separately
            })
        })?.collect::<Result<Vec<_>>>()?;

        Ok(genes)
    }

    pub fn get_exons(conn: &Connection, gene_id: i64) -> Result<Vec<Exon>> {
        let mut stmt = conn.prepare(
            "SELECT id, gene_id, transcript_id, exon_number, start, end
             FROM exons
             WHERE gene_id = ?1
             ORDER BY exon_number"
        )?;

        let exons = stmt.query_map(params![gene_id], |row| {
            Ok(Exon {
                id: row.get(0)?,
                gene_id: row.get(1)?,
                transcript_id: row.get(2)?,
                exon_number: row.get(3)?,
                start: row.get(4)?,
                end: row.get(5)?,
            })
        })?;

        exons.collect()
    }
}

// Health score operations
pub mod health_score {
    use super::*;

    pub fn upsert(conn: &Connection, variant_id: i64, score: f64, deltas: &ModalityDeltas, preset: Option<&str>) -> Result<i64> {
        let category = HealthCategory::from_score(score);
        let category_str = match category {
            HealthCategory::Low => "Low",
            HealthCategory::Moderate => "Moderate",
            HealthCategory::High => "High",
        };
        let deltas_json = serde_json::to_string(deltas).unwrap_or_default();

        conn.execute(
            "INSERT INTO health_scores (variant_id, score, category, deltas_json, preset_used)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(variant_id) DO UPDATE SET
                score = excluded.score,
                category = excluded.category,
                deltas_json = excluded.deltas_json,
                preset_used = excluded.preset_used,
                calculated_at = CURRENT_TIMESTAMP",
            params![variant_id, score, category_str, deltas_json, preset],
        )?;

        Ok(conn.last_insert_rowid())
    }
}
