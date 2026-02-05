//! FASTA format parser for reference sequences

use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

use crate::commands::CommandError;

/// Parsed FASTA file with sequences indexed by name
pub struct FastaIndex {
    pub sequences: HashMap<String, FastaSequence>,
}

/// A single FASTA sequence
pub struct FastaSequence {
    pub name: String,
    pub description: Option<String>,
    pub sequence: String,
}

impl FastaIndex {
    /// Get a subsequence by chromosome name and position
    pub fn get_sequence(&self, chromosome: &str, start: u64, end: u64) -> Option<String> {
        let seq = self.sequences.get(chromosome)?;
        let start = start as usize;
        let end = end.min(seq.sequence.len() as u64) as usize;

        if start >= seq.sequence.len() {
            return None;
        }

        Some(seq.sequence[start..end].to_string())
    }
}

/// Parse a FASTA file
pub fn parse_fasta(path: &Path) -> Result<FastaIndex, CommandError> {
    let file = File::open(path).map_err(|e| CommandError::Io(e))?;

    // Check if gzipped
    let reader: Box<dyn BufRead> = if path.extension().map_or(false, |e| e == "gz") {
        let decoder = flate2::read::GzDecoder::new(file);
        Box::new(BufReader::new(decoder))
    } else {
        Box::new(BufReader::new(file))
    };

    let mut sequences = HashMap::new();
    let mut current_name: Option<String> = None;
    let mut current_desc: Option<String> = None;
    let mut current_seq = String::new();

    for line_result in reader.lines() {
        let line = line_result.map_err(|e| CommandError::Io(e))?;

        if line.starts_with('>') {
            // Save previous sequence
            if let Some(name) = current_name.take() {
                sequences.insert(
                    normalize_chromosome(&name),
                    FastaSequence {
                        name: name.clone(),
                        description: current_desc.take(),
                        sequence: std::mem::take(&mut current_seq),
                    },
                );
            }

            // Parse header
            let header = &line[1..];
            let parts: Vec<&str> = header.splitn(2, ' ').collect();
            current_name = Some(parts[0].to_string());
            current_desc = parts.get(1).map(|s| s.to_string());
        } else {
            // Sequence line
            current_seq.push_str(line.trim());
        }
    }

    // Save last sequence
    if let Some(name) = current_name {
        sequences.insert(
            normalize_chromosome(&name),
            FastaSequence {
                name: name.clone(),
                description: current_desc,
                sequence: current_seq,
            },
        );
    }

    Ok(FastaIndex { sequences })
}

fn normalize_chromosome(name: &str) -> String {
    let name = name.trim();
    if name.starts_with("chr") {
        name[3..].to_string()
    } else {
        name.to_string()
    }
}
