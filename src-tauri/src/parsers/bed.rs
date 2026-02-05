//! BED format parser for regulatory elements and genomic regions

use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

use crate::commands::CommandError;
use crate::models::{RegulatoryElement, RegulatoryType};

/// Parse a BED file into regulatory elements
pub fn parse_bed(path: &Path, element_type: RegulatoryType) -> Result<Vec<RegulatoryElement>, CommandError> {
    let file = File::open(path).map_err(|e| CommandError::Io(e))?;
    let reader = BufReader::new(file);

    let mut elements = Vec::new();

    for line_result in reader.lines() {
        let line = line_result.map_err(|e| CommandError::Io(e))?;

        // Skip header/comment lines
        if line.starts_with('#') || line.starts_with("track") || line.starts_with("browser") {
            continue;
        }

        if let Some(element) = parse_bed_line(&line, element_type.clone())? {
            elements.push(element);
        }
    }

    Ok(elements)
}

/// Parse a single BED line
fn parse_bed_line(line: &str, element_type: RegulatoryType) -> Result<Option<RegulatoryElement>, CommandError> {
    let fields: Vec<&str> = line.split('\t').collect();

    if fields.len() < 3 {
        return Ok(None); // Skip invalid lines
    }

    let chromosome = normalize_chromosome(fields[0]);
    let start: u64 = fields[1]
        .parse()
        .map_err(|_| CommandError::Parse(format!("Invalid start position: {}", fields[1])))?;
    let end: u64 = fields[2]
        .parse()
        .map_err(|_| CommandError::Parse(format!("Invalid end position: {}", fields[2])))?;

    // Optional score (column 5 in standard BED)
    let score = if fields.len() > 4 && fields[4] != "." {
        fields[4].parse().ok()
    } else {
        None
    };

    // Optional name/tissue (column 4)
    let tissue = if fields.len() > 3 && fields[3] != "." {
        Some(fields[3].to_string())
    } else {
        None
    };

    Ok(Some(RegulatoryElement {
        id: 0, // Set by database
        element_type,
        chromosome,
        start,
        end,
        tissue,
        score,
    }))
}

fn normalize_chromosome(chrom: &str) -> String {
    let chrom = chrom.trim();
    if chrom.starts_with("chr") {
        chrom[3..].to_string()
    } else {
        chrom.to_string()
    }
}
