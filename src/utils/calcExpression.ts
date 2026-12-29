/**
 * Safe mathematical expression parser & evaluator for AmountInputWithCalc.
 * Supports +, -, −, *, ×, /, ÷, decimals (. or ,), and parentheses.
 * Never uses eval() or Function().
 */

const OPERATOR_RE = /[+\-−*×/÷]/;

export function sanitizeExpressionInput(raw: string): string {
  return raw
    .replace(/,/g, '.')
    .replace(/−/g, '-')
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[^\d.+\-*/()\s]/g, '');
}

export function formatExpressionDisplay(raw: string): string {
  return raw.replace(/\*/g, '×').replace(/\//g, '÷');
}

export function hasCalcOperator(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  // Ignore leading unary minus if present
  const body = trimmed.startsWith('-') || trimmed.startsWith('−') ? trimmed.slice(1) : trimmed;
  return OPERATOR_RE.test(body);
}

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') {
      i += 1;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length) {
        const c = expr[i];
        if (c >= '0' && c <= '9') {
          numStr += c;
          i += 1;
        } else if (c === '.') {
          dotCount += 1;
          if (dotCount > 1) return null;
          numStr += c;
          i += 1;
        } else {
          break;
        }
      }
      if (numStr === '.') return null;
      const value = Number(numStr);
      if (!Number.isFinite(value)) return null;
      tokens.push({ kind: 'num', value });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

/**
 * Evaluates a math expression safely using recursive descent.
 * Returns rounded 2-decimal number, or null if expression is empty/invalid.
 */
export function evaluateAmountExpression(raw: string): number | null {
  const cleaned = sanitizeExpressionInput(raw).trim();
  if (!cleaned) return null;

  const tokens = tokenize(cleaned);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (pos < tokens!.length) {
      const tok = tokens![pos];
      if (tok.kind === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos += 1;
        const right = parseTerm();
        if (right === null) return null;
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;

    while (pos < tokens!.length) {
      const tok = tokens![pos];
      if (tok.kind === 'op' && (tok.value === '*' || tok.value === '/')) {
        pos += 1;
        const right = parseFactor();
        if (right === null) return null;
        if (tok.value === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    if (pos >= tokens!.length) return null;
    const tok = tokens![pos];

    if (tok.kind === 'op' && (tok.value === '+' || tok.value === '-')) {
      pos += 1;
      const inner = parseFactor();
      if (inner === null) return null;
      return tok.value === '-' ? -inner : inner;
    }

    if (tok.kind === 'lparen') {
      pos += 1;
      const inner = parseExpression();
      if (inner === null) return null;
      if (pos >= tokens!.length || tokens![pos].kind !== 'rparen') return null;
      pos += 1;
      return inner;
    }

    if (tok.kind === 'num') {
      pos += 1;
      return tok.value;
    }

    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return Math.round(result * 100) / 100;
}

/**
 * Evaluates expression for live preview; gracefully ignores trailing operator while user types.
 */
export function evaluateLivePreview(raw: string): number | null {
  const cleaned = sanitizeExpressionInput(raw).trim();
  if (!cleaned) return null;
  const direct = evaluateAmountExpression(cleaned);
  if (direct !== null) return direct;

  // Strip trailing operator(s) so "15 + 32 +" still shows "= 47"
  const stripped = cleaned.replace(/[+\-*/.\s]+$/, '');
  if (!stripped) return null;
  return evaluateAmountExpression(stripped);
}

export function formatCalcNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return isWhole ? String(Math.round(rounded)) : String(rounded);
}
