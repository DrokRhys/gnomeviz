//! Gene data commands

use tauri::State;

use crate::db::{self, DbState};
use crate::models::Gene;

use super::CommandError;

/// Get all genes (with pagination)
#[tauri::command]
pub fn get_genes(
    db: State<DbState>,
    chromosome: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> Result<Vec<Gene>, CommandError> {
    let conn = db.0.lock().unwrap();
    let limit = limit.unwrap_or(100);
    let _offset = offset.unwrap_or(0);

    // If chromosome specified, get genes in that region
    if let Some(chrom) = chromosome {
        return Ok(db::gene::get_in_region(&conn, &chrom, 0, u64::MAX)?);
    }

    // Otherwise return empty (genes should be queried by region)
    Ok(vec![])
}

/// Get a single gene with its exons
#[tauri::command]
pub fn get_gene_detail(
    db: State<DbState>,
    gene_id: i64,
) -> Result<Gene, CommandError> {
    let conn = db.0.lock().unwrap();

    let mut stmt = conn
        .prepare(
            "SELECT id, symbol, name, chromosome, start, end, strand, biotype
             FROM genes WHERE id = ?1",
        )
        .map_err(|e| CommandError::Database(e))?;

    let mut rows = stmt.query(rusqlite::params![gene_id]).map_err(|e| CommandError::Database(e))?;

    if let Some(row) = rows.next().map_err(|e| CommandError::Database(e))? {
        use crate::models::Strand;

        let strand_str: String = row.get(6).map_err(|e| CommandError::Database(e))?;
        let strand = if strand_str == "+" { Strand::Plus } else { Strand::Minus };

        let exons = db::gene::get_exons(&conn, gene_id)?;

        Ok(Gene {
            id: row.get(0).map_err(|e| CommandError::Database(e))?,
            symbol: row.get(1).map_err(|e| CommandError::Database(e))?,
            name: row.get(2).map_err(|e| CommandError::Database(e))?,
            chromosome: row.get(3).map_err(|e| CommandError::Database(e))?,
            start: row.get(4).map_err(|e| CommandError::Database(e))?,
            end: row.get(5).map_err(|e| CommandError::Database(e))?,
            strand,
            biotype: row.get(7).map_err(|e| CommandError::Database(e))?,
            exons,
        })
    } else {
        Err(CommandError::NotFound(format!("Gene {} not found", gene_id)))
    }
}

/// Get genes in a genomic region
#[tauri::command]
pub fn get_genes_in_region(
    db: State<DbState>,
    chromosome: String,
    start: u64,
    end: u64,
) -> Result<Vec<Gene>, CommandError> {
    let conn = db.0.lock().unwrap();

    let mut genes = db::gene::get_in_region(&conn, &chromosome, start, end)?;

    // Load exons for each gene
    for gene in &mut genes {
        gene.exons = db::gene::get_exons(&conn, gene.id)?;
    }

    Ok(genes)
}
