// Content of the six steps (taken from docs/project_explanation.tex and README.md)

export const FIGURES = {
  "fig01_array.png": {
    title: "Linear array",
    caption: "128 elements; the red dots mark one 32-element receive sub-aperture (9.75 mm).",
  },
  "fig02_pulse_spectrum.png": {
    title: "Pulse and spectrum",
    caption: "Eq. 5 excitation pulse (top) vs the simulated pulse-echo (bottom), in time and frequency.",
  },
  "fig03_phantoms.png": {
    title: "Phantoms",
    caption: "Scatterer maps. Blue circle: anechoic cyst. Red circle: hyperechoic cyst.",
  },
  "fig04_channel_data.png": {
    title: "Raw channel data",
    caption: "Wire phantom echoes, time vs element. Each wire draws one curve, which DAS flattens.",
  },
  "fig05_point_psf.png": {
    title: "Point spread function",
    caption: "Point image, lateral profile (own DAS vs MUST dasmtx vs sinc theory) and axial profile.",
  },
  "fig06_wires.png": {
    title: "Wire phantom",
    caption: "Wires (60 dB), the 0.8 mm close pair (40 dB) and the lateral profile across the pair.",
  },
  "fig07_contrast.png": {
    title: "Contrast phantom",
    caption: "Cysts with 1 plane wave vs all angles compounded.",
  },
  "fig08_nsi_point.png": {
    title: "NSI point",
    caption: "Lateral profiles for DAS and NSI with c = 0.01, 0.03, 0.05, and the NSI point image.",
  },
  "fig09_nsi_pair.png": {
    title: "NSI close pair",
    caption: "DAS vs NSI on the close pair: NSI puts one false peak between the wires (artifact).",
  },
  "fig10_nsi_contrast.png": {
    title: "NSI contrast",
    caption: "Cysts with DAS vs NSI: thinner beam, but thin, weak speckle and lower CNR.",
  },
};

const TARGET_OPTIONS = {
  key: "target",
  label: "Phantom",
  choices: [
    { value: "all", label: "All three" },
    { value: "point", label: "Point" },
    { value: "wires", label: "Wires" },
    { value: "contrast", label: "Contrast" },
  ],
};

export const STEPS = [
  {
    id: 1,
    short: "Probe & pulse",
    title: "Probe and pulse",
    tool: "MUST getparam + simus",
    verb: "Exciting the piezo elements",
    intro:
      "Builds the L9-4/38-like linear array (128 elements, pitch 0.3048 mm, 5 MHz) and compares the ideal Gaussian pulse of Eq. 5 with the pulse-echo that MUST really produces for one scatterer.",
    eq: ["s(t) = e^(−t²/2σ²) · cos(2π f₀ t),   f₀ = 5 MHz", "λ = c / f ≈ 0.31 mm,   axial detail ≈ c / 2B"],
    options: [],
    figures: () => ["fig01_array.png", "fig02_pulse_spectrum.png"],
  },
  {
    id: 2,
    short: "Phantoms",
    title: "Virtual phantoms",
    tool: "lib/phantoms.py",
    verb: "Seeding the scatterers",
    intro:
      "Each phantom is a list of scatterers (x, z, reflection coefficient). A point tests resolution, wires test geometry, and a speckle field with two cysts tests contrast.",
    eq: ["anechoic cyst: strength × 0  →  dark", "hyperechoic cyst: strength × 4 (+12 dB)  →  bright"],
    options: [],
    figures: () => ["fig03_phantoms.png"],
  },
  {
    id: 3,
    short: "Plane waves → RF",
    title: "Plane-wave transmission and RF channel data",
    tool: "MUST txdelay + simus",
    verb: "Firing plane waves",
    intro:
      "Every element fires with a delay that tilts the wave front. MUST adds the echoes of all scatterers at all 128 elements, giving the raw RF data rf[angle, time, channel]. Noisy copies (35 dB and 10 dB SNR) can be saved too.",
    eq: ["τᵢ(θ) = xᵢ · sin θ / c   (+ constant so no delay is negative)", "z = c · t / 2"],
    options: [
      {
        key: "mode",
        label: "Simulation size",
        choices: [
          { value: "quick", label: "Quick", hint: "5 angles · ½ density · ~4 min" },
          { value: "medium", label: "Medium", hint: "21 angles · ½ density · ~15 min" },
          { value: "full", label: "Full", hint: "21 angles · full density · ~40 min" },
        ],
      },
      {
        key: "only",
        label: "Phantom",
        choices: [
          { value: "all", label: "All three" },
          { value: "point", label: "Point" },
          { value: "wires", label: "Wires" },
          { value: "contrast", label: "Contrast" },
        ],
      },
      {
        key: "noise",
        label: "Noisy copies",
        choices: [
          { value: true, label: "35 & 10 dB SNR" },
          { value: false, label: "No noise" },
        ],
      },
    ],
    figures: () => [],
  },
  {
    id: 4,
    short: "DAS beamforming",
    title: "Delay-and-sum beamforming, B-mode and measurements",
    tool: "lib/beamformer.py (own code)",
    verb: "Delaying and summing channels",
    intro:
      "For every pixel the code reads the 32 channels at the round-trip time, weights and adds them. Angles are summed before the envelope (compounding), then the envelope is log-compressed to a 60 dB B-mode image and measured.",
    eq: [
      "y(x,z) = Σᵢ wᵢ · sᵢ( t_tx(x,z) + t_rx,i(x,z) )",
      "E = |y + j·H{y}|,   E_dB = 20·log₁₀(E / max E)",
    ],
    options: [TARGET_OPTIONS],
    figures: (o) =>
      ({
        point: ["fig05_point_psf.png"],
        wires: ["fig04_channel_data.png", "fig06_wires.png"],
        contrast: ["fig07_contrast.png"],
        all: ["fig04_channel_data.png", "fig05_point_psf.png", "fig06_wires.png", "fig07_contrast.png"],
      })[o.target],
  },
  {
    id: 5,
    short: "NSI (optional)",
    title: "Null Subtraction Imaging (optional)",
    tool: "lib/beamformer.py · nsi_image",
    verb: "Subtracting the null beams",
    intro:
      "The same RF data is beamformed three times with different weights: zero-mean (ZM), DC1 = ZM + c and DC2 = DC1 mirrored. Subtracting the envelopes keeps only the narrow bridge at the null.",
    eq: ["E_NSI = (E_DC1 + E_DC2) / 2 − E_ZM", "smaller c → narrower but weaker peak"],
    options: [TARGET_OPTIONS],
    figures: (o) =>
      ({
        point: ["fig08_nsi_point.png"],
        wires: ["fig09_nsi_pair.png"],
        contrast: ["fig10_nsi_contrast.png"],
        all: ["fig08_nsi_point.png", "fig09_nsi_pair.png", "fig10_nsi_contrast.png"],
      })[o.target],
  },
  {
    id: 6,
    short: "Validation",
    title: "Validation suite",
    tool: "06_validate.py",
    verb: "Checking against theory and MUST",
    intro:
      "Automatic checks against known positions, theory, MUST's own dasmtx beamformer and the known truth in the phantoms. Each check prints PASS or FAIL with its accepted range.",
    eq: ["known positions · theory · second opinion (MUST) · known truth"],
    options: [],
    figures: () => [],
  },
];

export const DEFAULT_OPTIONS = {
  1: {},
  2: {},
  3: { mode: "quick", only: "all", noise: true },
  4: { target: "all" },
  5: { target: "all" },
  6: {},
};
