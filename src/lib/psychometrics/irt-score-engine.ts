/**
 * WordNest Data Moat — Zero-GPU Psychometrics & FSRS-VN Math Engine.
 *
 * Pure TypeScript, zero external dependencies, zero Node-specific APIs:
 * runs identically on Next.js (Node.js) and Cloudflare Workers (V8 isolates).
 *
 * Modules:
 * 1. `calibrateItemIrtLite`         — Empirical Bayes 2PL IRT-lite item calibration + auto QA flags
 * 2. `estimateThetaMap`             — Newton-Raphson MAP ability estimator (<= 5 iters, bounded step)
 * 3. `predictToeicScore`            — TOEIC 10–990 (step 5) score + 95% CI predictor
 * 4. `computeFsrsVnInitialDifficulty` — Empirical Bayes FSRS-VN initial difficulty prior blending
 */

export type IrtQaFlag = 'ok' | 'low_discrim' | 'too_easy' | 'too_hard' | 'distractor_dead';

export type OptionLetter = 'A' | 'B' | 'C' | 'D';

export interface IrtLiteCalibrationInput {
  /** Total number of learner responses for this item (n). */
  sampleN: number;
  /** Number of correct responses (0..sampleN). */
  correctCount: number;
  /** Target TOEIC band (e.g. '450-550', '600-700', '750-850', '850-990', or numeric midpoint 450..990). */
  band?: string | number;
  /** Optional pre-computed point-biserial correlation r_pbis in [-1, 1]. */
  rPbis?: number;
  /** Mean total test score of learners who answered this item correctly. */
  meanTotalCorrect?: number;
  /** Mean total test score of learners who answered this item incorrectly. */
  meanTotalIncorrect?: number;
  /** Standard deviation of total test scores across all learners (> 0). */
  sdTotal?: number;
  /** Optional response counts per option for dead-distractor detection. */
  optionCounts?: Partial<Record<OptionLetter, number>>;
  /** Correct answer letter so only distractors are checked for dead-distractor QA flag. */
  correctOption?: OptionLetter;
}

export interface IrtLiteCalibrationResult {
  /** Calibrated 2PL difficulty parameter b (Empirical Bayes shrunk toward band prior). */
  irt_b: number;
  /** Calibrated 2PL discrimination parameter a (Lord 1980 from r_pbis). */
  irt_a: number;
  /** Empirical proportion correct p in [0, 1]. */
  pValue: number;
  /** Point-biserial correlation used for Lord (1980) conversion, or null if unavailable. */
  rPbis: number | null;
  /** Band-based prior difficulty b_prior before empirical shrinkage. */
  bPrior: number;
  /** Automated psychometric QA flag. */
  qaFlag: IrtQaFlag;
  /** True when sampleN >= 30 and empirical shrinkage was applied. */
  calibrated: boolean;
  /** Sanitized sample size n. */
  sampleN: number;
  /** Distractor letters selected by < 1% of learners when sampleN >= 100. */
  deadDistractors: OptionLetter[];
}

export interface ThetaResponseItem {
  /** Item discrimination parameter a (defaults to 1.0 for 1PL/Rasch). */
  a?: number;
  /** Item difficulty parameter b in [-4, 4]. */
  b: number;
  /** Whether the learner answered correctly. */
  correct: boolean | 0 | 1;
}

export interface ThetaMapResult {
  /** Posterior mode ability estimate θ in [-4, 4]. */
  theta: number;
  /** Standard error of θ (1 / sqrt(I(θ) + 1/σ0^2)). */
  seTheta: number;
  /** Number of Newton-Raphson iterations executed (0..5). */
  iterations: number;
}

export interface PredictToeicScoreInput {
  /** Estimated Listening ability θ_LC (typically [-3, +3]). */
  thetaLc: number;
  /** Estimated Reading ability θ_RC (typically [-3, +3]). */
  thetaRc: number;
  /** Standard error of θ_LC (defaults to 0.5). */
  seLc?: number;
  /** Standard error of θ_RC (defaults to 0.5). */
  seRc?: number;
  /** Time-pressure factor in [0, 1] (0 = comfortable pace, 1 = severe time shortage). */
  timePressureFactor?: number;
  /** Active TOEIC vocabulary coverage ratio in [0, 1] (baseline 0.5). */
  vocabCoverage?: number;
}

export interface PredictToeicScoreResult {
  /** Predicted Listening score, multiple of 5 in [5, 495]. */
  lcScore: number;
  /** Predicted Reading score, multiple of 5 in [5, 495]. */
  rcScore: number;
  /** Predicted Total TOEIC score (lcScore + rcScore), multiple of 5 in [10, 990]. */
  totalScore: number;
  /** 95% confidence interval half-width (multiple of 5 in [10, 200]). */
  ciHalf: number;
}

export type FsrsRatingLike = 'again' | 'hard' | 'good' | 'easy' | 1 | 2 | 3 | 4;

export interface FsrsVnPriorInput {
  /** Number of Vietnamese learners who have reviewed this lexeme. */
  sampleN: number;
  /** Aggregate lapse (forget) rate in [0, 1]. */
  lapseRate: number;
  /** Rate of rating 'again' on first review in [0, 1]. */
  firstAgainRate: number;
  /** Normalized dictionary lookup intensity in [0, 1] (default 0). */
  lookupNorm?: number;
}

export interface FsrsVnInitialDifficultyInput extends FsrsVnPriorInput {
  /** Base FSRS v5 initial difficulty D0(rating) in [1, 10]. */
  baseD0: number;
  /** Initial rating given by the learner (for provenance/calibration). */
  rating?: FsrsRatingLike;
}

const LOGISTIC_SCALING_D = 1.702;
const IRT_MIN_CALIBRATION_N = 30;
const IRT_SHRINKAGE_K = 30;
const IRT_QA_MIN_N = 50;
const IRT_DISTRACTOR_MIN_N = 100;
const THETA_MAX_ITERS = 5;
const THETA_MAX_STEP = 0.8;
const THETA_TOLERANCE = 1e-4;
const OPTION_LETTERS: readonly OptionLetter[] = ['A', 'B', 'C', 'D'];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(4));
}

function roundToStep5(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  const rounded = Math.round(value / 5) * 5;
  return Math.max(min, Math.min(max, rounded));
}

/**
 * Resolves band-based prior difficulty b_prior for TOEIC 450/600/750/850 tiers.
 */
export function resolveBandPriorB(band?: string | number): number {
  if (typeof band === 'number' && Number.isFinite(band)) {
    if (band <= 550) return -1.0;
    if (band <= 700) return -0.25;
    if (band <= 850) return 0.5;
    return 1.25;
  }
  if (typeof band === 'string') {
    const clean = band.trim();
    if (/450|500|550/.test(clean)) return -1.0;
    if (/600|650|700/.test(clean)) return -0.25;
    if (/750|800/.test(clean)) return 0.5;
    if (/850|900|950|990/.test(clean)) return 1.25;
    const numeric = Number(clean);
    if (Number.isFinite(numeric) && numeric > 0) {
      return resolveBandPriorB(numeric);
    }
  }
  return 0.0;
}

/**
 * Calibrates a single item using Empirical Bayes 2PL IRT-lite and emits automated QA flags.
 *
 * - `irt_b`: Empirical Bayes shrinkage between empirical logit `ln((1-p)/p)` and band `b_prior`
 *   when `sampleN >= 30`; returns `b_prior` unchanged when `sampleN < 30`.
 * - `irt_a`: Lord (1980) conversion from point-biserial correlation `r_pbis` when `sampleN >= 30`.
 * - `qaFlag`: `'low_discrim'` (`a < 0.15 && n >= 50`), `'too_easy'` (`p > 0.95 && n >= 50`),
 *   `'too_hard'` (`p < 0.15 && n >= 50`), `'distractor_dead'` (distractor `< 1%` when `n >= 100`),
 *   or `'ok'`.
 */
export function calibrateItemIrtLite(input: IrtLiteCalibrationInput): IrtLiteCalibrationResult {
  const sampleN =
    typeof input.sampleN === 'number' && Number.isFinite(input.sampleN)
      ? Math.max(0, Math.round(input.sampleN))
      : 0;
  const correctCount =
    typeof input.correctCount === 'number' && Number.isFinite(input.correctCount)
      ? clamp(Math.round(input.correctCount), 0, sampleN)
      : 0;

  const bPrior = resolveBandPriorB(input.band);
  const pValue = sampleN > 0 ? clamp(correctCount / sampleN, 0, 1) : 0.5;
  const calibrated = sampleN >= IRT_MIN_CALIBRATION_N;

  // Empirical Bayes shrinkage for difficulty b
  let irtB = bPrior;
  if (calibrated) {
    const pSmooth = (correctCount + 0.5) / (sampleN + 1);
    const bEmpirical = clamp(Math.log((1 - pSmooth) / pSmooth), -4.0, 4.0);
    const weight = sampleN / (sampleN + IRT_SHRINKAGE_K);
    irtB = clamp(weight * bEmpirical + (1 - weight) * bPrior, -3.5, 3.5);
  }

  // Point-biserial r_pbis -> Lord (1980) discrimination a
  let rPbis: number | null = null;
  if (typeof input.rPbis === 'number' && Number.isFinite(input.rPbis)) {
    rPbis = clamp(input.rPbis, -0.95, 0.95);
  } else if (
    typeof input.meanTotalCorrect === 'number' &&
    Number.isFinite(input.meanTotalCorrect) &&
    typeof input.meanTotalIncorrect === 'number' &&
    Number.isFinite(input.meanTotalIncorrect) &&
    typeof input.sdTotal === 'number' &&
    Number.isFinite(input.sdTotal) &&
    input.sdTotal > 0 &&
    pValue > 0 &&
    pValue < 1
  ) {
    const rawR =
      ((input.meanTotalCorrect - input.meanTotalIncorrect) / input.sdTotal) *
      Math.sqrt(pValue * (1 - pValue));
    rPbis = clamp(rawR, -0.95, 0.95);
  }

  let irtA = 1.0;
  if (calibrated && rPbis !== null) {
    if (rPbis <= 0) {
      irtA = 0.01;
    } else {
      const lordA = (rPbis / Math.sqrt(Math.max(0.04, 1 - rPbis * rPbis))) * LOGISTIC_SCALING_D;
      irtA = clamp(lordA, 0.01, 3.0);
    }
  }

  // Dead distractor detection (< 1% selection rate when n >= 100)
  const deadDistractors: OptionLetter[] = [];
  if (sampleN >= IRT_DISTRACTOR_MIN_N && input.optionCounts) {
    const totalSelected = OPTION_LETTERS.reduce((acc, opt) => {
      const c = input.optionCounts?.[opt];
      return acc + (typeof c === 'number' && Number.isFinite(c) && c > 0 ? c : 0);
    }, 0);
    const denom = Math.max(sampleN, totalSelected);
    for (const opt of OPTION_LETTERS) {
      if (input.correctOption && opt === input.correctOption) continue;
      if (!(opt in input.optionCounts)) continue;
      const count = input.optionCounts[opt];
      const safeCount = typeof count === 'number' && Number.isFinite(count) ? Math.max(0, count) : 0;
      if (safeCount / denom < 0.01) {
        deadDistractors.push(opt);
      }
    }
  }

  // Automated psychometric QA flagging
  let qaFlag: IrtQaFlag = 'ok';
  if (sampleN >= IRT_QA_MIN_N && irtA < 0.15) {
    qaFlag = 'low_discrim';
  } else if (sampleN >= IRT_QA_MIN_N && pValue > 0.95) {
    qaFlag = 'too_easy';
  } else if (sampleN >= IRT_QA_MIN_N && pValue < 0.15) {
    qaFlag = 'too_hard';
  } else if (sampleN >= IRT_DISTRACTOR_MIN_N && deadDistractors.length > 0) {
    qaFlag = 'distractor_dead';
  }

  return {
    irt_b: round4(irtB),
    irt_a: round4(irtA),
    pValue: round4(pValue),
    rPbis: rPbis !== null ? round4(rPbis) : null,
    bPrior: round4(bPrior),
    qaFlag,
    calibrated,
    sampleN,
    deadDistractors,
  };
}

/**
 * Estimates learner ability θ via Newton-Raphson Maximum A Posteriori (MAP)
 * with a Gaussian prior N(prevTheta, sigma0^2).
 *
 * Strictly concave log-posterior guarantees convergence even for 0% or 100% correct patterns.
 * Bounded to at most 5 iterations with step clamping `|Δθ| <= 0.8`.
 */
export function estimateThetaMap(
  responses: ReadonlyArray<ThetaResponseItem>,
  prevTheta = 0,
  sigma0 = 1.0
): ThetaMapResult {
  const mu0 = clamp(Number.isFinite(prevTheta) ? prevTheta : 0, -4.0, 4.0);
  const safeSigma0 = clamp(Number.isFinite(sigma0) && sigma0 > 0 ? sigma0 : 1.0, 0.25, 3.0);
  const priorPrecision = 1 / (safeSigma0 * safeSigma0);

  if (!Array.isArray(responses) || responses.length === 0) {
    return {
      theta: round4(mu0),
      seTheta: round4(safeSigma0),
      iterations: 0,
    };
  }

  let theta = mu0;
  let iterations = 0;

  for (let iter = 0; iter < THETA_MAX_ITERS; iter++) {
    iterations = iter + 1;
    let firstDeriv = -(theta - mu0) * priorPrecision;
    let fisherInfo = priorPrecision;

    for (let i = 0; i < responses.length; i++) {
      const item = responses[i];
      const a =
        typeof item.a === 'number' && Number.isFinite(item.a)
          ? clamp(item.a, 0.05, 3.5)
          : 1.0;
      const b = typeof item.b === 'number' && Number.isFinite(item.b) ? clamp(item.b, -4.0, 4.0) : 0;
      const u = item.correct ? 1 : 0;

      const z = clamp(a * (theta - b), -20, 20);
      const p = 1 / (1 + Math.exp(-z));
      const q = 1 - p;

      firstDeriv += a * (u - p);
      fisherInfo += a * a * p * q;
    }

    const rawStep = firstDeriv / Math.max(1e-6, fisherInfo);
    const step = clamp(rawStep, -THETA_MAX_STEP, THETA_MAX_STEP);
    theta = clamp(theta + step, -4.0, 4.0);

    if (Math.abs(step) < THETA_TOLERANCE) {
      break;
    }
  }

  // Final posterior Fisher information at converged theta for SE(θ)
  let finalInfo = priorPrecision;
  for (let i = 0; i < responses.length; i++) {
    const item = responses[i];
    const a =
      typeof item.a === 'number' && Number.isFinite(item.a)
        ? clamp(item.a, 0.05, 3.5)
        : 1.0;
    const b = typeof item.b === 'number' && Number.isFinite(item.b) ? clamp(item.b, -4.0, 4.0) : 0;
    const z = clamp(a * (theta - b), -20, 20);
    const p = 1 / (1 + Math.exp(-z));
    finalInfo += a * a * p * (1 - p);
  }

  const seTheta = 1 / Math.sqrt(Math.max(1e-6, finalInfo));

  return {
    theta: round4(theta),
    seTheta: round4(seTheta),
    iterations,
  };
}

/**
 * Predicts TOEIC Listening, Reading, Total scores (multiples of 5) and 95% CI half-width
 * from latent abilities `thetaLc` and `thetaRc`.
 */
export function predictToeicScore(input: PredictToeicScoreInput): PredictToeicScoreResult {
  const thetaLc = clamp(Number.isFinite(input.thetaLc) ? input.thetaLc : 0, -3.5, 3.5);
  const thetaRc = clamp(Number.isFinite(input.thetaRc) ? input.thetaRc : 0, -3.5, 3.5);
  const seLc = clamp(
    typeof input.seLc === 'number' && Number.isFinite(input.seLc) && input.seLc > 0 ? input.seLc : 0.5,
    0.05,
    2.0
  );
  const seRc = clamp(
    typeof input.seRc === 'number' && Number.isFinite(input.seRc) && input.seRc > 0 ? input.seRc : 0.5,
    0.05,
    2.0
  );
  const timePressure = clamp(
    typeof input.timePressureFactor === 'number' && Number.isFinite(input.timePressureFactor)
      ? input.timePressureFactor
      : 0,
    0,
    1
  );
  const vocabCoverage = clamp(
    typeof input.vocabCoverage === 'number' && Number.isFinite(input.vocabCoverage)
      ? input.vocabCoverage
      : 0.5,
    0,
    1
  );

  // Slope 95 pts / theta unit maps [-2.5, +2.5] -> [12.5, 487.5] centered at 250
  const SLOPE_PER_THETA = 95;
  const vocabBonus = (vocabCoverage - 0.5) * 30;
  const lcTimePenalty = timePressure * 10;
  const rcTimePenalty = timePressure * 55;

  const rawLc = 250 + SLOPE_PER_THETA * thetaLc + vocabBonus - lcTimePenalty;
  const rawRc = 250 + SLOPE_PER_THETA * thetaRc + vocabBonus - rcTimePenalty;

  const lcScore = roundToStep5(rawLc, 5, 495);
  const rcScore = roundToStep5(rawRc, 5, 495);
  const totalScore = roundToStep5(lcScore + rcScore, 10, 990);

  const seTotalTheta = Math.sqrt(seLc * seLc + seRc * seRc);
  const ciHalf = roundToStep5(1.96 * SLOPE_PER_THETA * seTotalTheta, 10, 200);

  return {
    lcScore,
    rcScore,
    totalScore,
    ciHalf,
  };
}

/**
 * Empirical Bayes FSRS-VN initial difficulty blending.
 *
 * - Returns `baseD0` unchanged (clamped to `[1.0, 10.0]`) when `sampleN < 30`.
 * - When `sampleN >= 30`, blends `baseD0` with Vietnamese learner difficulty `D_vn`
 *   using shrinkage weight `w = 0.65 * sampleN / (sampleN + 50)`, clamped to `[1.0, 10.0]`.
 */
export function computeFsrsVnInitialDifficulty(input: FsrsVnInitialDifficultyInput): number {
  const safeBaseD0 = clamp(input.baseD0, 1.0, 10.0);
  const sampleN =
    typeof input.sampleN === 'number' && Number.isFinite(input.sampleN)
      ? Math.max(0, input.sampleN)
      : 0;

  if (sampleN < 30) {
    return safeBaseD0;
  }

  const lapseRate = clamp(input.lapseRate, 0, 1);
  const firstAgainRate = clamp(input.firstAgainRate, 0, 1);
  const lookupNorm = clamp(input.lookupNorm ?? 0, 0, 1);

  const dVn = clamp(
    2.5 + 7.5 * (0.55 * lapseRate + 0.30 * firstAgainRate + 0.15 * lookupNorm),
    1.0,
    10.0
  );

  const weight = 0.65 * (sampleN / (sampleN + 50));
  const blended = (1 - weight) * safeBaseD0 + weight * dVn;
  return round4(clamp(blended, 1.0, 10.0));
}
