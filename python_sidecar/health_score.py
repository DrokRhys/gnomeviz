"""
Health Score Calculator

Implements the health score algorithm:
HealthScore(v) = 100 * sigmoid(Σ wᵢ * Δᵢ(v) / σᵢ)

Categories:
- 0-30: Low (green)
- 31-60: Moderate (yellow)
- 61-100: High (red)
"""

import math
from dataclasses import dataclass, field, asdict
from typing import Optional


@dataclass
class ModalityDeltas:
    """Delta values from variant effect prediction"""
    expression: Optional[float] = None    # RNA-seq expression change
    splicing: Optional[float] = None      # Splice site disruption
    accessibility: Optional[float] = None # Chromatin accessibility
    tf_binding: Optional[float] = None    # TF binding change
    contact_map: Optional[float] = None   # Hi-C contact disruption
    conservation: Optional[float] = None  # Phylogenetic conservation


@dataclass
class ModalityWeights:
    """Weights for each modality in health score calculation"""
    expression: float = 0.25
    splicing: float = 0.25
    accessibility: float = 0.15
    tf_binding: float = 0.15
    contact_map: float = 0.10
    conservation: float = 0.10

    @classmethod
    def from_preset(cls, preset: str) -> "ModalityWeights":
        """Create weights from a preset name"""
        presets = {
            "default": cls(),
            "cancer_focus": cls(
                expression=0.35,
                splicing=0.20,
                accessibility=0.15,
                tf_binding=0.15,
                contact_map=0.10,
                conservation=0.05
            ),
            "rare_disease_splicing": cls(
                expression=0.15,
                splicing=0.45,
                accessibility=0.10,
                tf_binding=0.10,
                contact_map=0.10,
                conservation=0.10
            ),
            "regulatory_variant": cls(
                expression=0.15,
                splicing=0.10,
                accessibility=0.30,
                tf_binding=0.30,
                contact_map=0.10,
                conservation=0.05
            ),
            "structural_impact": cls(
                expression=0.15,
                splicing=0.15,
                accessibility=0.10,
                tf_binding=0.10,
                contact_map=0.35,
                conservation=0.15
            ),
        }
        return presets.get(preset, cls())


@dataclass
class StandardDeviations:
    """
    Standard deviations for normalizing delta values.
    These should be calibrated on real data.
    """
    expression: float = 1.0
    splicing: float = 1.0
    accessibility: float = 1.0
    tf_binding: float = 1.0
    contact_map: float = 1.0
    conservation: float = 1.0


class HealthScoreCalculator:
    """Calculator for variant health scores"""

    def __init__(self, sigmas: Optional[StandardDeviations] = None):
        self.sigmas = sigmas or StandardDeviations()

    def calculate(
        self,
        deltas: ModalityDeltas,
        weights: Optional[ModalityWeights] = None
    ) -> float:
        """
        Calculate health score from modality deltas.

        HealthScore(v) = 100 * sigmoid(Σ wᵢ * Δᵢ(v) / σᵢ)

        Args:
            deltas: Delta values from variant effect prediction
            weights: Optional custom weights (default weights if not provided)

        Returns:
            Health score between 0 and 100
        """
        if weights is None:
            weights = ModalityWeights()

        # Calculate weighted sum of normalized deltas
        weighted_sum = 0.0

        if deltas.expression is not None:
            weighted_sum += weights.expression * abs(deltas.expression) / self.sigmas.expression

        if deltas.splicing is not None:
            weighted_sum += weights.splicing * abs(deltas.splicing) / self.sigmas.splicing

        if deltas.accessibility is not None:
            weighted_sum += weights.accessibility * abs(deltas.accessibility) / self.sigmas.accessibility

        if deltas.tf_binding is not None:
            weighted_sum += weights.tf_binding * abs(deltas.tf_binding) / self.sigmas.tf_binding

        if deltas.contact_map is not None:
            weighted_sum += weights.contact_map * abs(deltas.contact_map) / self.sigmas.contact_map

        if deltas.conservation is not None:
            weighted_sum += weights.conservation * deltas.conservation / self.sigmas.conservation

        # Apply sigmoid transformation
        score = 100.0 * self._sigmoid(weighted_sum)

        return round(score, 2)

    @staticmethod
    def _sigmoid(x: float) -> float:
        """Sigmoid function"""
        return 1.0 / (1.0 + math.exp(-x))

    @staticmethod
    def categorize(score: float) -> str:
        """
        Categorize health score.

        Returns:
            "Low" (0-30), "Moderate" (31-60), or "High" (61-100)
        """
        if score <= 30:
            return "Low"
        elif score <= 60:
            return "Moderate"
        else:
            return "High"

    @staticmethod
    def category_color(category: str) -> str:
        """Get color for category"""
        colors = {
            "Low": "#22c55e",      # Green
            "Moderate": "#eab308", # Yellow
            "High": "#ef4444",     # Red
        }
        return colors.get(category, "#6b7280")

    def get_presets(self) -> list[dict]:
        """Get all available presets"""
        return [
            {
                "name": "default",
                "description": "Balanced weights across all modalities",
                "weights": asdict(ModalityWeights())
            },
            {
                "name": "cancer_focus",
                "description": "Increased weight on expression changes for cancer-related variants",
                "weights": asdict(ModalityWeights.from_preset("cancer_focus"))
            },
            {
                "name": "rare_disease_splicing",
                "description": "Increased weight on splice site disruption for rare disease analysis",
                "weights": asdict(ModalityWeights.from_preset("rare_disease_splicing"))
            },
            {
                "name": "regulatory_variant",
                "description": "Increased weights on accessibility and TF binding for regulatory variants",
                "weights": asdict(ModalityWeights.from_preset("regulatory_variant"))
            },
            {
                "name": "structural_impact",
                "description": "Increased weight on contact map changes for structural impact assessment",
                "weights": asdict(ModalityWeights.from_preset("structural_impact"))
            },
        ]


# Example usage
if __name__ == "__main__":
    calculator = HealthScoreCalculator()

    # Example deltas
    deltas = ModalityDeltas(
        expression=1.5,
        splicing=0.3,
        accessibility=0.8,
        tf_binding=0.5,
        contact_map=0.2,
        conservation=0.7
    )

    # Calculate with default weights
    score = calculator.calculate(deltas)
    category = calculator.categorize(score)
    print(f"Default preset: Score = {score}, Category = {category}")

    # Calculate with cancer focus preset
    weights = ModalityWeights.from_preset("cancer_focus")
    score = calculator.calculate(deltas, weights)
    category = calculator.categorize(score)
    print(f"Cancer focus preset: Score = {score}, Category = {category}")
