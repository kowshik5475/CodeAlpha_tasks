/* ═══════════════════════════════════════════
   Calculator — plain JS state machine
   5 core variables + history
═══════════════════════════════════════════ */

// ── DOM refs ──────────────────────────────
const mainDisplay   = document.getElementById('mainDisplay');
const exprLine      = document.getElementById('exprLine');
const historyList   = document.getElementById('historyList');
const historyEmpty  = document.getElementById('historyEmpty');
const historyClearBtn = document.getElementById('historyClearBtn');
const calcCard      = document.getElementById('calcCard');

// ── State machine — 5 core variables ─────
let display   = '0';      // number shown on display
let stored    = '';       // first operand (saved when operator pressed)
let pendingOp = '';       // queued operator: + - * /
let exprText  = '';       // expression shown in the top muted line
let justCalc  = false;    // true right after = — next digit starts fresh

// ── History ───────────────────────────────
const MAX_HISTORY = 20;
const history = [];

// ── Operator symbols for display ─────────
const OP_SYMBOLS = { '+': '+', '-': '−', '*': '×', '/': '÷' };

// ── Entrance animation ────────────────────
requestAnimationFrame(() => calcCard.classList.add('visible'));

/* ──────────────────────────────────────────
   Display helpers
────────────────────────────────────────── */
function updateDisplay() {
  mainDisplay.textContent = display;

  // Font size tier based on digit count
  const len = display.replace(/^-/, '').length;
  mainDisplay.className = 'main-number ' + (
    display === 'Error' ? 'size-err' :
    len <= 9  ? 'size-xl' :
    len <= 12 ? 'size-lg' :
    len <= 15 ? 'size-md' : 'size-sm'
  );

  // Expression line
  exprLine.textContent = exprText || '\u00A0';
}

function fmtExpr(s) {
  return s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-(?=[0-9])/g, '−');
}

/* ──────────────────────────────────────────
   Core operations
────────────────────────────────────────── */
function evaluate(a, op, b) {
  const na = parseFloat(a), nb = parseFloat(b);
  let r;
  if      (op === '+') r = na + nb;
  else if (op === '-') r = na - nb;
  else if (op === '*') r = na * nb;
  else if (op === '/') { if (nb === 0) return 'Error'; r = na / nb; }
  else return 'Error';
  if (!isFinite(r) || isNaN(r)) return 'Error';
  return parseFloat(r.toPrecision(12)).toString();
}

let replaceNext = false; // next digit press replaces display

function pressDigit(d) {
  if (replaceNext || justCalc) {
    display = (d === '0') ? '0' : d;
    replaceNext = false;
    if (justCalc) {
      justCalc = false;
      exprText = '';
      stored   = '';
      pendingOp = '';
    }
  } else {
    if (d === '.' && display.includes('.')) { updateDisplay(); return; }
    if (display === '0' && d !== '.')       display = d;
    else if (display.length < 15)          display += d;
  }
  updateDisplay();
}

function pressOperator(op) {
  replaceNext = false;
  if (pendingOp && !justCalc) {
    const res = evaluate(stored, pendingOp, display);
    if (res === 'Error') { display = 'Error'; stored = ''; pendingOp = ''; exprText = ''; justCalc = false; updateDisplay(); return; }
    display   = res;
    stored    = res;
    pendingOp = op;
    exprText  = fmtExpr(res + ' ' + OP_SYMBOLS[op]);
  } else {
    stored    = display;
    pendingOp = op;
    exprText  = fmtExpr(display + ' ' + OP_SYMBOLS[op]);
  }
  replaceNext = true;
  justCalc    = false;
  updateDisplay();
}

function pressEquals() {
  if (!pendingOp || !stored) return;
  const res      = evaluate(stored, pendingOp, display);
  const fullExpr = fmtExpr(stored + ' ' + OP_SYMBOLS[pendingOp] + ' ' + display + ' =');
  exprText  = fullExpr;
  display   = res === 'Error' ? 'Error' : res;
  if (res !== 'Error') addHistory(fullExpr, res);
  stored    = '';
  pendingOp = '';
  justCalc  = true;
  replaceNext = false;
  updateDisplay();
}

function pressClear() {
  display = '0'; stored = ''; pendingOp = ''; exprText = ''; justCalc = false; replaceNext = false;
  updateDisplay();
}

function pressBack() {
  if (justCalc || display === 'Error') { pressClear(); return; }
  display = (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) ? '0' : display.slice(0, -1);
  updateDisplay();
}

function pressPercent() {
  const num = parseFloat(display);
  if (isNaN(num)) return;
  let pct = (stored && (pendingOp === '+' || pendingOp === '-'))
    ? (parseFloat(stored) * num) / 100
    : num / 100;
  display     = parseFloat(pct.toPrecision(12)).toString();
  justCalc    = false;
  replaceNext = false;
  updateDisplay();
}

/* ──────────────────────────────────────────
   History
────────────────────────────────────────── */
function addHistory(expr, result) {
  history.unshift({ expr, result });
  if (history.length > MAX_HISTORY) history.pop();
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = '';
  if (history.length === 0) {
    historyEmpty.style.display = 'flex';
    historyClearBtn.style.display = 'none';
    return;
  }
  historyEmpty.style.display = 'none';
  historyClearBtn.style.display = '';
  history.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'history-item';
    li.title = 'Click to recall';
    li.innerHTML = `<span class="history-expr">${item.expr}</span><span class="history-result">${item.result}</span>`;
    li.addEventListener('click', () => recallHistory(i));
    historyList.appendChild(li);
  });
}

function recallHistory(index) {
  display   = history[index].result;
  stored    = ''; pendingOp = ''; exprText  = ''; justCalc  = false; replaceNext = false;
  updateDisplay();
}

function clearHistory() {
  history.length = 0;
  renderHistory();
}

/* ──────────────────────────────────────────
   Button clicks + ripple effect
────────────────────────────────────────── */
document.querySelector('.keypad').addEventListener('click', function(e) {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  // Ripple
  const rect  = btn.getBoundingClientRect();
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.left = (e.clientX - rect.left)  + 'px';
  ripple.style.top  = (e.clientY - rect.top)   + 'px';
  btn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());

  // Dispatch
  const val = btn.dataset.val;
  if      (val === 'AC')        pressClear();
  else if (val === 'backspace') pressBack();
  else if (val === '%')         pressPercent();
  else if (val === '=')         pressEquals();
  else if (['+','-','*','/'].includes(val)) pressOperator(val);
  else                          pressDigit(val);
});

/* ──────────────────────────────────────────
   Keyboard support
────────────────────────────────────────── */
document.addEventListener('keydown', function(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;

  if ('0123456789'.includes(k))         { e.preventDefault(); pressDigit(k); }
  else if (k === '.')                   { e.preventDefault(); pressDigit('.'); }
  else if (k === '+')                   { e.preventDefault(); pressOperator('+'); }
  else if (k === '-')                   { e.preventDefault(); pressOperator('-'); }
  else if (k === '*')                   { e.preventDefault(); pressOperator('*'); }
  else if (k === '/')                   { e.preventDefault(); pressOperator('/'); }  // prevents browser find-in-page
  else if (k === 'Enter' || k === '=')  { e.preventDefault(); pressEquals(); }
  else if (k === 'Backspace')           { e.preventDefault(); pressBack(); }
  else if (k === 'Escape')              { e.preventDefault(); pressClear(); }
  else if (k === '%')                   { e.preventDefault(); pressPercent(); }
});

/* ── Init ── */
updateDisplay();
