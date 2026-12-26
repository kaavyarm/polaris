// Domain color system — categorical, readable on white cards with periwinkle theme
export interface ColorSet {
  bg: string;
  text: string;
  border: string;
}

export const DOMAIN_COLORS: Record<string, ColorSet> = {
  "Communication":         { bg: "#eef2ff", text: "#3730a3", border: "#c7d2fe" },
  "Social Interaction":    { bg: "#e8f7f4", text: "#1a4e42", border: "#90ccc4" },
  "Sensory Processing":    { bg: "#fdf5ec", text: "#6b4218", border: "#e0c898" },
  "Repetitive Behaviors":  { bg: "#fdf2f8", text: "#6b1e52", border: "#dba8cc" },
  "Emotional Regulation":  { bg: "#fff0f0", text: "#9a1f1f", border: "#e8b0b0" },
  "Daily Function":        { bg: "#eef8f0", text: "#1e5230", border: "#90cca0" },
  "Other":                 { bg: "#f4f5ff", text: "#4b4680", border: "#c7c7f0" },
};

export const DOMAIN_SHORT: Record<string, string> = {
  "Communication":        "Comm",
  "Social Interaction":   "Social",
  "Sensory Processing":   "Sensory",
  "Repetitive Behaviors": "Behaviours",
  "Emotional Regulation": "Emotional",
  "Daily Function":       "Daily Life",
  "Other":                "Other",
};
