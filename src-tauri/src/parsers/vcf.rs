//! VCF (Variant Call Format) parser
//!
//! Parses VCF files into Variant structs for database storage

use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

use crate::commands::CommandError;
use crate::models::Variant;

/// Parse a VCF file and return a vector of Variants
pub fn parse_vcf(path: &Path) -> Result<Vec<Variant>, CommandError> {
    let file = File::open(path).map_err(|e| CommandError::Io(e))?;

    // Check if gzipped
    let reader: Box<dyn BufRead> = if path.extension().map_or(false, |e| e == "gz") {
        let decoder = flate2::read::GzDecoder::new(file);
        Box::new(BufReader::new(decoder))
    } else {
        Box::new(BufReader::new(file))
    };

    let mut variants = Vec::new();

    for line_result in reader.lines() {
        let line = line_result.map_err(|e| CommandError::Io(e))?;

        // Skip header lines
        if line.starts_with('#') {
            continue;
        }

        if let Some(variant) = parse_vcf_line(&line)? {
            variants.push(variant);
        }
    }

    Ok(variants)
}

/// Parse a single VCF line into a Variant
fn parse_vcf_line(line: &str) -> Result<Option<Variant>, CommandError> {
    let fields: Vec<&str> = line.split('\t').collect();

    if fields.len() < 8 {
        return Err(CommandError::Parse(format!(
            "Invalid VCF line: expected at least 8 fields, got {}",
            fields.len()
        )));
    }

    let chromosome = normalize_chromosome(fields[0]);
    let position: u64 = fields[1]
        .parse()
        .map_err(|_| CommandError::Parse(format!("Invalid position: {}", fields[1])))?;

    let id = fields[2];
    let reference = fields[3].to_string();
    let alternate = fields[4].to_string();

    // Skip multi-allelic sites for simplicity (handle first alt only)
    let alternate = if alternate.contains(',') {
        alternate.split(',').next().unwrap_or(&alternate).to_string()
    } else {
        alternate
    };

    // Skip structural variants
    if alternate.starts_with('<') || alternate == "*" {
        return Ok(None);
    }

    let quality: Option<f64> = if fields[5] == "." {
        None
    } else {
        fields[5].parse().ok()
    };

    let filter = if fields[6] == "." {
        None
    } else {
        Some(fields[6].to_string())
    };

    // Parse INFO field
    let info = parse_info_field(fields[7]);

    let rs_id = if id == "." { None } else { Some(id.to_string()) };

    Ok(Some(Variant {
        id: 0, // Will be set by database
        project_id: 0, // Will be set on insert
        chromosome,
        position,
        reference,
        alternate,
        rs_id,
        quality,
        filter,
        info,
        health_score: None,
    }))
}

/// Normalize chromosome names (remove 'chr' prefix, handle MT/M)
fn normalize_chromosome(chrom: &str) -> String {
    let chrom = chrom.trim();

    // Remove 'chr' prefix if present
    let normalized = if chrom.starts_with("chr") {
        &chrom[3..]
    } else {
        chrom
    };

    // Normalize MT to M
    if normalized == "MT" {
        "M".to_string()
    } else {
        normalized.to_string()
    }
}

/// Parse VCF INFO field into JSON
fn parse_info_field(info: &str) -> Option<serde_json::Value> {
    if info == "." {
        return None;
    }

    let mut map = serde_json::Map::new();

    for item in info.split(';') {
        if let Some((key, value)) = item.split_once('=') {
            // Try to parse as number or keep as string
            if let Ok(num) = value.parse::<f64>() {
                map.insert(key.to_string(), serde_json::json!(num));
            } else if let Ok(num) = value.parse::<i64>() {
                map.insert(key.to_string(), serde_json::json!(num));
            } else {
                map.insert(key.to_string(), serde_json::json!(value));
            }
        } else {
            // Flag field (no value)
            map.insert(item.to_string(), serde_json::json!(true));
        }
    }

    if map.is_empty() {
        None
    } else {
        Some(serde_json::Value::Object(map))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_chromosome() {
        assert_eq!(normalize_chromosome("chr1"), "1");
        assert_eq!(normalize_chromosome("1"), "1");
        assert_eq!(normalize_chromosome("chrX"), "X");
        assert_eq!(normalize_chromosome("chrMT"), "M");
        assert_eq!(normalize_chromosome("MT"), "M");
    }

    #[test]
    fn test_parse_vcf_line() {
        let line = "chr1\t12345\trs123\tA\tG\t50\tPASS\tDP=100;AF=0.5";
        let variant = parse_vcf_line(line).unwrap().unwrap();

        assert_eq!(variant.chromosome, "1");
        assert_eq!(variant.position, 12345);
        assert_eq!(variant.reference, "A");
        assert_eq!(variant.alternate, "G");
        assert_eq!(variant.rs_id, Some("rs123".to_string()));
        assert_eq!(variant.quality, Some(50.0));
    }
}
