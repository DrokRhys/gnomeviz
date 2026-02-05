#!/usr/bin/env python3
"""
GnomeViz Python Sidecar

Handles communication with AlphaGenome API and health score calculations.
Communicates with Rust backend via JSON over stdin/stdout.
"""

import argparse
import json
import sys
import time
import os
from typing import Optional, Any
from dataclasses import dataclass, asdict
from enum import Enum

from health_score import HealthScoreCalculator, ModalityWeights, ModalityDeltas
from rate_limiter import RateLimiter


class OutputType(Enum):
    """AlphaGenome output types"""
    RNA_SEQ = "rna_seq"
    SPLICING = "splicing"
    ACCESSIBILITY = "accessibility"
    TF_BINDING = "tf_binding"
    CONTACT_MAP = "contact_map"


@dataclass
class Variant:
    """Genomic variant representation"""
    chromosome: str
    position: int
    ref: str
    alt: str


@dataclass
class GenomicInterval:
    """Genomic interval for predictions"""
    chromosome: str
    start: int
    end: int


@dataclass
class PredictionRequest:
    """Request for variant prediction"""
    variant: Variant
    interval: GenomicInterval
    tissue: str
    output_types: list[OutputType] = None

    def __post_init__(self):
        if self.output_types is None:
            self.output_types = list(OutputType)


class AlphaGenomeClient:
    """Client for AlphaGenome API with caching and rate limiting"""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.environ.get("ALPHAGENOME_API_KEY")
        self.rate_limiter = RateLimiter(max_requests=30, window_seconds=60)
        self.model = None

        if self.api_key:
            self._initialize_model()

    def _initialize_model(self):
        """Initialize the AlphaGenome model client"""
        try:
            # Try to import AlphaGenome
            from alphagenome.models import dna_client
            self.model = dna_client.create(self.api_key)
        except ImportError:
            # AlphaGenome not installed - use mock for development
            self.model = None
        except Exception as e:
            print(f"Warning: Could not initialize AlphaGenome: {e}", file=sys.stderr)
            self.model = None

    def predict_variant(self, request: PredictionRequest) -> dict[str, Any]:
        """
        Request variant prediction from AlphaGenome API

        Returns prediction outputs including expression, splicing, etc.
        """
        # Wait for rate limiter
        self.rate_limiter.wait()

        if self.model is None:
            # Return mock data for development
            return self._mock_prediction(request)

        try:
            from alphagenome.data import genome

            interval = genome.Interval(
                chromosome=request.interval.chromosome,
                start=request.interval.start,
                end=request.interval.end
            )

            variant = genome.Variant(
                chromosome=request.variant.chromosome,
                position=request.variant.position,
                ref=request.variant.ref,
                alt=request.variant.alt
            )

            # Map tissue to UBERON ontology term
            ontology_term = self._tissue_to_ontology(request.tissue)

            # Request outputs
            output_types = [self._map_output_type(ot) for ot in request.output_types]

            outputs = self.model.predict_variant(
                interval=interval,
                variant=variant,
                ontology_terms=[ontology_term],
                requested_outputs=output_types
            )

            return self._format_outputs(outputs, request)

        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "outputs": None
            }

    def _mock_prediction(self, request: PredictionRequest) -> dict[str, Any]:
        """Generate mock prediction data for development"""
        import random
        import math

        # Generate mock track data
        interval_length = request.interval.end - request.interval.start
        num_bins = min(1000, interval_length // 128)

        def generate_track(baseline=0.5, noise=0.1):
            return {
                "values": [baseline + random.gauss(0, noise) for _ in range(num_bins)],
                "start": request.interval.start,
                "resolution": 128
            }

        # Generate mock deltas (difference between ref and alt)
        def mock_delta():
            return random.gauss(0, 1)

        outputs = {
            "rna_seq": {
                "ref": generate_track(0.5, 0.1),
                "alt": generate_track(0.5, 0.15),
                "delta": mock_delta()
            },
            "splicing": {
                "ref": generate_track(0.3, 0.05),
                "alt": generate_track(0.3, 0.08),
                "delta": mock_delta()
            },
            "accessibility": {
                "ref": generate_track(0.4, 0.1),
                "alt": generate_track(0.4, 0.12),
                "delta": mock_delta()
            },
            "tf_binding": {
                "ref": generate_track(0.2, 0.05),
                "alt": generate_track(0.2, 0.07),
                "delta": mock_delta()
            },
            "contact_map": {
                "interactions": [
                    {
                        "region1": {
                            "chromosome": request.interval.chromosome,
                            "start": request.interval.start + i * 10000,
                            "end": request.interval.start + i * 10000 + 5000
                        },
                        "region2": {
                            "chromosome": request.interval.chromosome,
                            "start": request.interval.start + (i + 3) * 10000,
                            "end": request.interval.start + (i + 3) * 10000 + 5000
                        },
                        "strength": random.uniform(0.1, 0.9),
                        "delta": mock_delta() * 0.1
                    }
                    for i in range(5)
                ]
            }
        }

        # Calculate health score deltas
        deltas = ModalityDeltas(
            expression=outputs["rna_seq"]["delta"],
            splicing=outputs["splicing"]["delta"],
            accessibility=outputs["accessibility"]["delta"],
            tf_binding=outputs["tf_binding"]["delta"],
            contact_map=sum(i["delta"] for i in outputs["contact_map"]["interactions"]) / 5,
            conservation=random.uniform(0, 1)  # Mock conservation score
        )

        return {
            "success": True,
            "outputs": outputs,
            "deltas": asdict(deltas)
        }

    def _tissue_to_ontology(self, tissue: str) -> str:
        """Map tissue name to UBERON ontology term"""
        # Common tissue mappings
        tissue_map = {
            "liver": "UBERON:0002107",
            "heart": "UBERON:0000948",
            "brain": "UBERON:0000955",
            "lung": "UBERON:0002048",
            "kidney": "UBERON:0002113",
            "skin": "UBERON:0002097",
            "blood": "UBERON:0000178",
            "muscle": "UBERON:0001630",
            "pancreas": "UBERON:0001264",
            "colon": "UBERON:0001155",
            "stomach": "UBERON:0000945",
            "small_intestine": "UBERON:0002108",
            "spleen": "UBERON:0002106",
            "thyroid": "UBERON:0002046",
            "adrenal": "UBERON:0002369",
            "testis": "UBERON:0000473",
            "ovary": "UBERON:0000992",
            "prostate": "UBERON:0002367",
            "breast": "UBERON:0000310",
            "bone_marrow": "UBERON:0002371",
        }

        return tissue_map.get(tissue.lower(), "UBERON:0001157")  # Default to liver

    def _map_output_type(self, output_type: OutputType):
        """Map our OutputType to AlphaGenome OutputType"""
        try:
            from alphagenome.models.dna import OutputType as AGOutputType
            mapping = {
                OutputType.RNA_SEQ: AGOutputType.RNA_SEQ,
                OutputType.SPLICING: AGOutputType.SPLICING,
                OutputType.ACCESSIBILITY: AGOutputType.ACCESSIBILITY,
                OutputType.TF_BINDING: AGOutputType.TF_BINDING,
                OutputType.CONTACT_MAP: AGOutputType.CONTACT_MAP,
            }
            return mapping[output_type]
        except ImportError:
            return output_type.value

    def _format_outputs(self, outputs: Any, request: PredictionRequest) -> dict[str, Any]:
        """Format AlphaGenome outputs for return"""
        # This would need to be adapted based on actual AlphaGenome output format
        return {
            "success": True,
            "outputs": outputs,
            "deltas": {}  # Extract deltas from outputs
        }


def handle_request(client: AlphaGenomeClient, calculator: HealthScoreCalculator, request: dict) -> dict:
    """Handle a request from the Rust backend"""
    action = request.get("action")
    payload = request.get("payload", {})

    if action == "predict_variant":
        # Parse variant prediction request
        variant = Variant(**payload["variant"])
        interval = GenomicInterval(**payload["interval"])
        tissue = payload.get("tissue", "liver")

        pred_request = PredictionRequest(
            variant=variant,
            interval=interval,
            tissue=tissue
        )

        result = client.predict_variant(pred_request)
        return {
            "success": result.get("success", False),
            "data": result,
            "error": result.get("error")
        }

    elif action == "calculate_health_score":
        # Calculate health score from deltas
        deltas = ModalityDeltas(**payload.get("deltas", {}))
        preset = payload.get("preset")

        if preset:
            weights = ModalityWeights.from_preset(preset)
        else:
            weights = ModalityWeights()

        score = calculator.calculate(deltas, weights)

        return {
            "success": True,
            "data": {
                "score": score,
                "category": calculator.categorize(score),
                "deltas": asdict(deltas)
            },
            "error": None
        }

    elif action == "get_presets":
        # Return available presets
        presets = calculator.get_presets()
        return {
            "success": True,
            "data": presets,
            "error": None
        }

    elif action == "ping":
        # Health check
        return {
            "success": True,
            "data": {"status": "ok", "timestamp": time.time()},
            "error": None
        }

    else:
        return {
            "success": False,
            "data": None,
            "error": f"Unknown action: {action}"
        }


def main():
    parser = argparse.ArgumentParser(description="GnomeViz Python Sidecar")
    parser.add_argument("--api-key", help="AlphaGenome API key")
    parser.add_argument("--request", help="JSON request (for single request mode)")
    parser.add_argument("--interactive", action="store_true", help="Run in interactive mode (read from stdin)")
    args = parser.parse_args()

    # Initialize clients
    client = AlphaGenomeClient(api_key=args.api_key)
    calculator = HealthScoreCalculator()

    if args.request:
        # Single request mode
        try:
            request = json.loads(args.request)
            response = handle_request(client, calculator, request)
            print(json.dumps(response))
        except json.JSONDecodeError as e:
            print(json.dumps({
                "success": False,
                "data": None,
                "error": f"Invalid JSON: {e}"
            }))
        sys.exit(0)

    # Interactive mode - read JSON lines from stdin
    print(json.dumps({"status": "ready"}), flush=True)

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        try:
            request = json.loads(line)
            response = handle_request(client, calculator, request)
            print(json.dumps(response), flush=True)
        except json.JSONDecodeError as e:
            print(json.dumps({
                "success": False,
                "data": None,
                "error": f"Invalid JSON: {e}"
            }), flush=True)
        except Exception as e:
            print(json.dumps({
                "success": False,
                "data": None,
                "error": str(e)
            }), flush=True)


if __name__ == "__main__":
    main()
