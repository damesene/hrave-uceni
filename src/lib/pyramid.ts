export type PyrType = 'addition' | 'subtraction' | 'mixed';
export type Op = '+' | '-';

export interface PyramidResult {
  /** [T, M1, M2, S1, S2, S3, A, B, C, D] — index 0 = top, 6-9 = base */
  values: [number, number, number, number, number, number, number, number, number, number];
  ops: [Op, Op, Op]; // ops[0]=base→row2, ops[1]=row2→row1, ops[2]=row1→top
}

function rand(n: number): number {
  return Math.floor(Math.random() * (n + 1));
}

export function hasDuplicateLow(a: number, b: number, c: number, d: number): boolean {
  const base = [a, b, c, d];
  return [0, 1].some((v) => base.filter((x) => x === v).length > 1);
}

const MIX_OPS: Op[][] = [
  ['+', '+', '-'],
  ['+', '-', '+'],
  ['+', '-', '-'],
  ['-', '+', '+'],
  ['-', '+', '-'],
  ['-', '-', '+'],
];

export function generatePyramid(
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
): PyramidResult {
  let A: number, B: number, C: number, D: number;
  let S1: number, S2: number, S3: number, M1: number, M2: number, T: number;
  let ops: [Op, Op, Op];
  let tries = 0;

  if (kind === 'addition') {
    ops = ['+', '+', '+'];
    // Generate outer values (A, D) across the full [0, maxNum] range first,
    // then fit inner values (B, C) into the remaining budget so T ≤ maxNum always.
    // T = A+3B+3C+D; budget for 3(B+C) = maxNum-A-D.
    // 60% of pyramids are zero-free (all base values ≥ 1); 40% allow zeros for variety.
    // Zero-free only when maxNum ≥ 14 (min valid T with no zeros + noDuplicates = 13).
    const requireZeroFree = noDuplicates && maxNum >= 14 && Math.random() < 0.6;
    let valid: boolean;
    do {
      A = rand(maxNum);
      const halfN = Math.floor(maxNum / 2);
      // Force D ≥ 1 (≥ 2 when A is large to avoid double-zero with B,C near 0).
      const minD = A < maxNum ? (A > halfN && maxNum - A >= 2 ? 2 : 1) : 0;
      D = minD + rand(Math.max(0, maxNum - A - minD));
      const budget = maxNum - A - D;
      const maxBC = Math.floor(budget / 3);
      // maxBC ≥ 3: force B,C ≥ 1 (bc ≥ 2 so B=C=1 is one of several bc values).
      // maxBC = 2: bc=2 always → B=C=1 → duplicate 1 → noDuplicates always rejects.
      // So only use the forced path when maxBC ≥ 3.
      if (maxBC >= 3) {
        const bc = 2 + rand(maxBC - 2); // sum ∈ [2, maxBC]
        B = 1 + rand(bc - 2);
        C = bc - B; // both ≥ 1
      } else if (maxBC >= 1) {
        const bc = 1 + rand(maxBC - 1); // sum ∈ [1, maxBC]
        B = rand(bc);
        C = bc - B;
      } else {
        B = 0;
        C = 0;
      }
      S1 = A + B;
      S2 = B + C;
      S3 = C + D;
      M1 = S1 + S2;
      M2 = S2 + S3;
      T = M1 + M2;
      valid = T >= Math.max(4, Math.floor(maxNum * 0.25));
      if (valid && requireZeroFree) valid = A > 0 && B > 0 && C > 0;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
      tries++;
    } while (!valid && tries < 300);
  } else if (kind === 'subtraction') {
    ops = ['-', '-', '-'];
    // T=t, M2=m, S3=p, D=d. A=d+t+3m+3p. maxP=maxNum/3 → E[T]=maxNum/6, T up to maxNum/3.
    const maxP = Math.max(1, Math.floor(maxNum / 3));
    let valid: boolean;
    do {
      const t = rand(maxP),
        m = rand(maxP),
        p = rand(maxP),
        d = rand(maxP);
      T = t;
      M1 = t + m;
      M2 = m;
      S3 = p;
      S2 = m + p;
      S1 = t + 2 * m + p;
      D = d;
      C = d + p;
      B = d + m + 2 * p;
      A = d + t + 3 * m + 3 * p;
      valid = T >= 1 && A <= maxNum;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
      tries++;
    } while (!valid && tries < 300);
  } else {
    let mixOps: Op[];
    let valid: boolean;
    // For ops[0]='-': differences capped at maxNum/3; A may exceed maxNum but validity rejects it.
    const mxDiff = Math.max(1, Math.floor(maxNum / 3));
    // For ops[0]='+': outer A,D get a larger range (like addition mode)
    // so mixed pyramids also produce interesting large-outer/small-inner patterns.
    const mxOut = Math.max(1, Math.floor(maxNum / 2));
    const mxIn = Math.max(1, Math.floor(maxNum / 6));

    do {
      tries++;
      mixOps = MIX_OPS[Math.floor(Math.random() * MIX_OPS.length)] as Op[];

      if (mixOps[0] === '+') {
        A = rand(mxOut);
        B = rand(mxIn);
        C = rand(mxIn);
        D = rand(mxOut);
        S1 = A + B;
        S2 = B + C;
        S3 = C + D;
      } else {
        const q1 = rand(mxDiff),
          q2 = rand(mxDiff),
          q3 = rand(mxDiff),
          d = rand(mxDiff);
        D = d;
        C = d + q3;
        B = d + q2 + q3;
        A = d + q1 + q2 + q3;
        S1 = q1;
        S2 = q2;
        S3 = q3;
      }

      M1 = mixOps[1] === '+' ? S1 + S2 : S1 - S2;
      M2 = mixOps[1] === '+' ? S2 + S3 : S2 - S3;
      T = mixOps[2] === '+' ? M1 + M2 : M1 - M2;

      valid =
        M1 >= 0 &&
        M2 >= 0 &&
        T >= 1 &&
        A <= maxNum &&
        B <= maxNum &&
        C <= maxNum &&
        D <= maxNum &&
        M1 <= maxNum &&
        M2 <= maxNum &&
        T <= maxNum;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
    } while (!valid && tries < 500);

    ops = mixOps as [Op, Op, Op];
  }

  return {
    values: [T, M1, M2, S1, S2, S3, A, B, C, D],
    ops,
  };
}
