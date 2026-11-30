export type DiffRow = { type: "same" | "del" | "ins" | "change"; left: string; right: string };

/** Line diff (LCS) used by the Revisions screen. */
export function diffLines(a: string, b: string): DiffRow[] {
  const A = a.split("\n");
  const B = b.split("\n");
  const n = A.length;
  const m = B.length;
  if (n * m > 4_000_000) return [{ type: "change", left: a, right: b }];
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) {
      rows.push({ type: "same", left: A[i++], right: B[j++] });
    } else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
      rows.push({ type: "ins", left: "", right: B[j++] });
    } else {
      rows.push({ type: "del", left: A[i++], right: "" });
    }
  }
  // Pair an adjacent deletion + insertion into a "change" row, like WordPress does.
  const out: DiffRow[] = [];
  for (let k = 0; k < rows.length; k++) {
    const r = rows[k];
    const next = rows[k + 1];
    if (r.type === "del" && next?.type === "ins") {
      out.push({ type: "change", left: r.left, right: next.right });
      k++;
    } else out.push(r);
  }
  return out;
}
