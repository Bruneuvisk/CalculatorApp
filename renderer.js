// renderer.js — Calculadora estilo Windows 11 (Padrão + Científico), com memória, histórico e parser próprio.

(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const display = $('#calcDisplay');
  const smallDisplay = $('#smallDisplay');
  const historyList = $('#historyList');
  const clearHistoryBtn = $('#clearHistory');
  const appMeta = $('#appMeta');

  const tabs = $$('.tab');
  const keysStandard = $('#keys-standard');
  const keysScientific = '#keys-scientific' ? document.querySelector('#keys-scientific') : null;

  const memoryPanel = $('#memoryPanel');
  const memoryList = $('#memoryList');
  const clearMemoryBtn = $('#clearMemory');
  const showMemBtn = $('#showMem');

  if (window.appInfo) {
    appMeta.textContent = `${window.appInfo.name} v${window.appInfo.version}`;
  }

  // >>> tamanhos da janela (devem bater com os do main.js)
  const SIZE_STANDARD = { width: 360, height: 580 };
  const SIZE_SCIENTIFIC = { width: 580, height: 580 };

  // Estado principal
  let mode = 'standard';
  let current = '0';
  let previous = null;
  let operator = null; // 'plus' | 'minus' | 'multiply' | 'divide' | 'power'
  let lastEvaluated = false;

  // Histórico
  let history = [];
  try { history = JSON.parse(localStorage.getItem('calc_history') || '[]'); } catch { }
  renderHistory();

  // Memória
  let memory = [];
  try { memory = JSON.parse(localStorage.getItem('calc_memory') || '[]'); } catch { }
  renderMemory();

  function updateDisplay() { display.value = current; }
  function setSmall(text) { smallDisplay.textContent = text || '\xa0'; }

  function allClear() { // C
    current = '0'; previous = null; operator = null; lastEvaluated = false;
    setSmall(); updateDisplay();
  }
  function clearEntry() { // CE
    current = '0'; updateDisplay();
  }
  function backspace() {
    if (lastEvaluated) return;
    if (current.length <= 1) current = '0'; else current = current.slice(0, -1);
    updateDisplay();
  }
  function negate() {
    if (current === '0' || current === 'Erro (÷0)') return;
    if (current.startsWith('-')) current = current.slice(1); else current = '-' + current;
    updateDisplay();
  }
  function appendDigit(d) {
    if (lastEvaluated) { current = d; lastEvaluated = false; updateDisplay(); return; }
    if (current === '0') current = d; else current += d;
    updateDisplay();
  }
  function addDot() {
    if (lastEvaluated) { current = '0.'; lastEvaluated = false; updateDisplay(); return; }
    if (!current.includes('.')) current += '.';
    updateDisplay();
  }
  function percent() {
    const value = parseNumber(current);
    if (!isNaN(value)) {
      current = String(value / 100);
      updateDisplay();
    }
  }

  function parseNumber(s) {
    if (s === '' || s === '-' || s === '.') return NaN;
    return Number(s);
  }

  function chooseOperator(op) {
    // se já há operação pendente e usuário digitou um novo número, resolvemos a anterior
    if (operator && previous !== null && !lastEvaluated) {
      evaluate();
    }
    previous = parseNumber(current);
    operator = op;
    lastEvaluated = false;
    current = '0';
    setSmall(`${fmtNumber(previous)} ${symbolFor(op)}`);
    updateDisplay();
  }

  function symbolFor(op) {
    return { plus: '+', minus: '−', multiply: '×', divide: '÷', power: '^' }[op] || '?';
  }
  function fmtNumber(n) {
    const num = Number(n);
    if (!isFinite(num)) return String(n);
    const out = Math.abs(num) >= 1e10 || Math.abs(num) < 1e-6
      ? num.toExponential(8)
      : num.toLocaleString('pt-BR', { maximumFractionDigits: 12 });
    return out;
  }

  // Funções de 1 operando
  const unaryFns = {
    reciprocal: (x) => { if (x === 0) return Infinity; return 1 / x; },
    square: (x) => x * x,
    cube: (x) => x * x * x,
    sqrt: (x) => Math.sqrt(x),
    cbrt: (x) => Math.cbrt(x),
    sin: (x) => Math.sin(toRad(x)),
    cos: (x) => Math.cos(toRad(x)),
    tan: (x) => Math.tan(toRad(x)),
    ln: (x) => Math.log(x),
    log: (x) => Math.log10(x),
    exp: (x) => Math.exp(x),
    fact: (x) => factorial(x)
  };
  function toRad(deg) { return deg * Math.PI / 180; } // Windows por padrão usa graus
  function factorial(n) {
    n = Number(n);
    if (!Number.isFinite(n) || n < 0) return NaN;
    if (Math.floor(n) !== n) return NaN; // só inteiro
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  function applyUnary(fnKey) {
    const x = parseNumber(current);
    if (isNaN(x)) return;
    if (fnKey === 'reciprocal' && x === 0) {
      current = 'Erro (÷0)'; setSmall(`1 ÷ 0`); previous = null; operator = null; lastEvaluated = true; updateDisplay(); return;
    }
    const res = unaryFns[fnKey](x);
    const label = {
      reciprocal: `1/(${fmtNumber(x)})`,
      square: `sqr(${fmtNumber(x)})`,
      cube: `cube(${fmtNumber(x)})`,
      sqrt: `√(${fmtNumber(x)})`,
      cbrt: `∛(${fmtNumber(x)})`,
      sin: `sin(${fmtNumber(x)})`,
      cos: `cos(${fmtNumber(x)})`,
      tan: `tan(${fmtNumber(x)})`,
      ln: `ln(${fmtNumber(x)})`,
      log: `log(${fmtNumber(x)})`,
      exp: `exp(${fmtNumber(x)})`,
      fact: `fact(${fmtNumber(x)})`
    }[fnKey] || `${fnKey}(${fmtNumber(x)})`;

    current = String(res);
    setSmall(`${label} =`);
    updateDisplay();
    lastEvaluated = true;
    pushHistory(label, res);
    previous = null; operator = null;
  }

  function evaluate() {
    // Dois caminhos:
    // 1) Modo “sequencial” (Padrão) com operator/previous/current
    // 2) Modo expressão (Científico) usando parser
    if (mode === 'scientific' || hasParenInCurrent() || operator === 'power' || pendingCaret(current)) {
      return evaluateExpression();
    }
    const a = previous;
    const b = parseNumber(current);
    if (a === null || operator === null || isNaN(b)) return;

    let res;
    switch (operator) {
      case 'plus': res = a + b; break;
      case 'minus': res = a - b; break;
      case 'multiply': res = a * b; break;
      case 'divide':
        if (b === 0) { current = 'Erro (÷0)'; setSmall(`${fmtNumber(a)} ÷ 0`); previous = null; operator = null; lastEvaluated = true; updateDisplay(); return; }
        res = a / b; break;
      case 'power': res = Math.pow(a, b); break;
      default: return;
    }
    const expression = `${fmtNumber(a)} ${symbolFor(operator)} ${fmtNumber(b)}`;
    current = String(res);
    setSmall(`${expression} =`);
    updateDisplay();
    lastEvaluated = true;
    pushHistory(expression, res);
    previous = null; operator = null;
  }

  function hasParenInCurrent() { return current.includes('(') || current.includes(')'); }
  function pendingCaret(s) { return s.includes('^'); }

  // ===== Parser de Expressão (Shunting-yard + RPN) =====
  // Suporta: + - * / ^, () , %, funções sin cos tan ln log sqrt cbrt exp, fatorial !, constantes pi e e
  // e modo graus para trigonometria
  function evaluateExpression() {
    // Construímos a expressão completa: se há previous/operator, concatenar
    let expr = '';
    if (previous !== null && operator !== null) {
      expr = `${previous}${opToSymbol(operator)}${current}`;
    } else {
      expr = current;
    }

    try {
      const value = evalExpression(expr);
      pushHistory(expr, value);
      current = String(value);
      setSmall(`${expr} =`);
      updateDisplay();
      lastEvaluated = true;
      previous = null; operator = null;
    } catch (e) {
      current = 'Erro';
      setSmall(expr);
      updateDisplay();
      lastEvaluated = true;
      previous = null; operator = null;
    }
  }
  function opToSymbol(op) {
    return { plus: '+', minus: '-', multiply: '*', divide: '/', power: '^' }[op] || '';
  }

  function evalExpression(input) {
    // normaliza: troca símbolos visuais
    let s = String(input)
      .replace(/÷/g, '/')
      .replace(/×/g, '*')
      .replace(/−/g, '-')
      .replace(/π/g, 'pi');

    // tokens
    const tokens = tokenize(s);
    const rpn = toRPN(tokens);
    return evalRPN(rpn);
  }

  function tokenize(s) {
    const tokens = [];
    const re = /\s*([0-9]*\.?[0-9]+|\.\d+|pi|e|sin|cos|tan|ln|log|sqrt|cbrt|exp|[+\-*/^()%!])\s*/gy;
    let m, lastIndex = 0;
    while ((m = re.exec(s)) !== null) {
      if (m.index !== lastIndex) throw new Error('Token inválido');
      lastIndex = re.lastIndex;
      tokens.push(m[1]);
    }
    if (lastIndex !== s.length) throw new Error('Token inválido no fim');
    // tratar unário: transformar '-' unário em 0 -
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === '-' && (i === 0 || isOp(tokens[i - 1]) || tokens[i - 1] === '(')) {
        out.push('0'); out.push('-');
      } else {
        out.push(t);
      }
    }
    return out;
  }
  function isOp(t) { return ['+', '-', '*', '/', '^'].includes(t); }

  function toRPN(tokens) {
    const out = []; const stack = [];
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
    const rightAssoc = { '^': true };
    const isFunc = (t) => ['sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'cbrt', 'exp'].includes(t);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (isNumber(t) || t === 'pi' || t === 'e') {
        out.push(t);
      } else if (isFunc(t)) {
        stack.push(t);
      } else if (t === ',') {
        // (não usamos vírgula aqui, mas manteria para funções multi-args)
      } else if (isOp(t)) {
        while (stack.length) {
          const top = stack[stack.length - 1];
          if (isOp(top) && (
            (rightAssoc[t] && prec[t] < prec[top]) ||
            (!rightAssoc[t] && prec[t] <= prec[top])
          )) {
            out.push(stack.pop());
          } else if (isFunc(top)) {
            out.push(stack.pop());
          } else break;
        }
        stack.push(t);
      } else if (t === '(') {
        stack.push(t);
      } else if (t === ')') {
        while (stack.length && stack[stack.length - 1] !== '(') {
          out.push(stack.pop());
        }
        if (!stack.length) throw new Error('Parênteses desbalanceados');
        stack.pop(); // remove '('
        if (stack.length && ['sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'cbrt', 'exp'].includes(stack[stack.length - 1])) {
          out.push(stack.pop());
        }
      } else if (t === '!') {
        // fatorial como operador pós-fixo: empilha como operador de alta precedência
        out.push('!');
      } else if (t === '%') {
        // percentual pós-fixo: divide por 100
        out.push('%');
      } else {
        throw new Error('Token desconhecido ' + t);
      }
    }
    while (stack.length) {
      const x = stack.pop();
      if (x === '(' || x === ')') throw new Error('Parênteses desbalanceados');
      out.push(x);
    }
    return out;
  }

  function isNumber(t) { return /^(\d+(\.\d+)?|\.\d+)$/.test(t); }

  function evalRPN(rpn) {
    const st = [];
    for (const t of rpn) {
      if (isNumber(t)) {
        st.push(Number(t));
      } else if (t === 'pi') {
        st.push(Math.PI);
      } else if (t === 'e') {
        st.push(Math.E);
      } else if (['+', '-', '*', '/', '^'].includes(t)) {
        if (st.length < 2) throw new Error('Expressão inválida');
        const b = st.pop(); const a = st.pop();
        let r;
        if (t === '+') r = a + b;
        else if (t === '-') r = a - b;
        else if (t === '*') r = a * b;
        else if (t === '/') { if (b === 0) throw new Error('Divisão por zero'); r = a / b; }
        else r = Math.pow(a, b);
        st.push(r);
      } else if (t === '!') {
        if (!st.length) throw new Error('Falta operando para !');
        const a = st.pop();
        const f = factorial(a);
        if (!Number.isFinite(f)) throw new Error('Fatorial inválido');
        st.push(f);
      } else if (t === '%') {
        if (!st.length) throw new Error('Falta operando para %');
        const a = st.pop();
        st.push(a / 100);
      } else if (['sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'cbrt', 'exp'].includes(t)) {
        if (!st.length) throw new Error('Falta operando para função');
        const a = st.pop();
        let r;
        switch (t) {
          case 'sin': r = Math.sin(toRad(a)); break;
          case 'cos': r = Math.cos(toRad(a)); break;
          case 'tan': r = Math.tan(toRad(a)); break;
          case 'ln': r = Math.log(a); break;
          case 'log': r = Math.log10(a); break;
          case 'sqrt': r = Math.sqrt(a); break;
          case 'cbrt': r = Math.cbrt(a); break;
          case 'exp': r = Math.exp(a); break;
        }
        st.push(r);
      } else {
        throw new Error('Token RPN desconhecido ' + t);
      }
    }
    if (st.length !== 1) throw new Error('Expressão inválida');
    return st[0];
  }

  // ===== Histórico =====
  function pushHistory(expr, result) {
    history.unshift({ expr, result });
    if (history.length > 50) history.pop();
    localStorage.setItem('calc_history', JSON.stringify(history));
    renderHistory();
  }
  function renderHistory() {
    historyList.innerHTML = '';
    for (const item of history) {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = item.expr;
      const right = document.createElement('strong');
      right.textContent = fmtNumber(item.result);
      li.appendChild(left); li.appendChild(right);
      li.title = `${item.expr} = ${item.result}`;
      li.addEventListener('click', () => {
        current = String(item.result);
        lastEvaluated = true; previous = null; operator = null;
        setSmall(item.expr + ' =');
        updateDisplay();
      });
      historyList.appendChild(li);
    }
  }
  clearHistoryBtn.addEventListener('click', () => {
    history = []; localStorage.removeItem('calc_history'); renderHistory();
  });

  // ===== Memória =====
  function renderMemory() {
    memoryList.innerHTML = '';
    for (let i = 0; i < memory.length; i++) {
      const val = memory[i];
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = fmtNumber(val);
      const actions = document.createElement('div');
      actions.className = 'mem-item-actions';
      const btnMplus = document.createElement('button'); btnMplus.textContent = 'M+'; btnMplus.title = 'Somar a este item';
      const btnMminus = document.createElement('button'); btnMminus.textContent = 'M−'; btnMminus.title = 'Subtrair deste item';
      const btnMS = document.createElement('button'); btnMS.textContent = 'MS'; btnMS.title = 'Substituir por display';
      const btnDel = document.createElement('button'); btnDel.textContent = 'Excluir';

      btnMplus.addEventListener('click', () => { memory[i] = val + parseNumber(current); persistMemory(); renderMemory(); });
      btnMminus.addEventListener('click', () => { memory[i] = val - parseNumber(current); persistMemory(); renderMemory(); });
      btnMS.addEventListener('click', () => { memory[i] = parseNumber(current); persistMemory(); renderMemory(); });
      btnDel.addEventListener('click', () => { memory.splice(i, 1); persistMemory(); renderMemory(); });

      actions.appendChild(btnMplus); actions.appendChild(btnMminus); actions.appendChild(btnMS); actions.appendChild(btnDel);
      li.appendChild(span); li.appendChild(actions);
      li.addEventListener('click', () => {
        // Carrega este valor no display
        current = String(val);
        lastEvaluated = true;
        updateDisplay();
      });
      memoryList.appendChild(li);
    }
    memoryPanel.hidden = memory.length === 0;
  }
  function persistMemory() { localStorage.setItem('calc_memory', JSON.stringify(memory)); }
  function memAction(kind) {
    const x = parseNumber(current);
    switch (kind) {
      case 'MC': memory = []; persistMemory(); renderMemory(); break;
      case 'MR': if (memory.length) { current = String(memory[0]); lastEvaluated = true; updateDisplay(); } break;
      case 'Mplus': if (!isNaN(x)) { if (!memory.length) memory.unshift(0); memory[0] += x; persistMemory(); renderMemory(); } break;
      case 'Mminus': if (!isNaN(x)) { if (!memory.length) memory.unshift(0); memory[0] -= x; persistMemory(); renderMemory(); } break;
      case 'MS': if (!isNaN(x)) { memory.unshift(x); persistMemory(); renderMemory(); } break;
    }
  }

  // Botões de memória
  $$('.mem').forEach(b => {
    const k = b.getAttribute('data-mem');
    if (!k) return;
    b.addEventListener('click', () => memAction(k));
  });
  showMemBtn.addEventListener('click', () => {
    memoryPanel.hidden = !memoryPanel.hidden;
  });
  clearMemoryBtn.addEventListener('click', () => {
    memory = []; persistMemory(); renderMemory();
  });

  // ===== Eventos de clique das teclas =====
  function onButtonPress(btn) {
    const num = btn.getAttribute('data-num');
    const op = btn.getAttribute('data-op');
    const action = btn.getAttribute('data-action');
    const fn = btn.getAttribute('data-fn');
    const constant = btn.getAttribute('data-const');
    const paren = btn.getAttribute('data-paren');

    if (num !== null) return appendDigit(num);
    if (op) {
      if (op === 'power' || op === 'powerCaret') {
        // permite expressão com ^
        insertSymbol('^'); return;
      }
      return chooseOperator(op);
    }
    if (action) {
      switch (action) {
        case 'percent': return percent();
        case 'ce': return clearEntry();
        case 'clear': return allClear();
        case 'back': return backspace();
        case 'dot': return addDot();
        case 'equals': return evaluate();
        case 'negate': return negate();
      }
    }
    if (fn) return applyUnary(fn);
    if (constant) {
      if (lastEvaluated) { current = ''; lastEvaluated = false; }
      insertSymbol(constant === 'pi' ? 'π' : 'e');
      return;
    }
    if (paren) {
      if (lastEvaluated) { current = ''; lastEvaluated = false; }
      insertSymbol(paren);
      return;
    }
  }
  function insertSymbol(sym) {
    if (current === '0' && !/^[\^\)\%!]$/.test(sym)) current = sym;
    else current += sym;
    updateDisplay();
  }

  $$('#keys-standard button, #keys-scientific button').forEach(btn => {
    btn.addEventListener('click', () => onButtonPress(btn));
  });

  // ===== Abas =====
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      mode = tab.getAttribute('data-mode');

      if (mode === 'standard') {
        document.getElementById('keys-standard').hidden = false;
        document.getElementById('keys-scientific').hidden = true;

        // deixa a janela "alta" (padrão)
        try { window.controls?.resizeWindow(SIZE_STANDARD.width, SIZE_STANDARD.height); } catch { }
      } else {
        document.getElementById('keys-standard').hidden = true;
        document.getElementById('keys-scientific').hidden = false;

        // deixa a janela QUADRADA no modo científico
        try { window.controls?.resizeWindow(SIZE_SCIENTIFIC.width, SIZE_SCIENTIFIC.height); } catch { }
      }
    });
  });

  // ===== Teclado físico =====
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (/\d/.test(k)) return appendDigit(k);
    if (k === '.' || k === ',') return addDot();
    if (k === 'Backspace') return backspace();
    if (k === 'Delete') return clearEntry();
    if (k === 'Escape') return allClear();
    if (k === 'Enter' || k === '=') return evaluate();
    if (k === '%') return percent();
    if (k === '+') return chooseOrInsert('+', 'plus');
    if (k === '-') return chooseOrInsert('-', 'minus');
    if (k === '*') return chooseOrInsert('*', 'multiply');
    if (k === '/') return chooseOrInsert('/', 'divide');
    if (k === '^') { insertSymbol('^'); return; }
    if (k === '(' || k === ')') { insertSymbol(k); return; }
  });
  function chooseOrInsert(sym, opKey) {
    if (mode === 'scientific' || hasParenInCurrent()) { insertSymbol(sym); }
    else chooseOperator(opKey);
  }

  // Sanitização básica de input manual
  display.addEventListener('input', () => {
    current = display.value.replace(/[^\d\.\-+\/*^()%πe]/g, '');
  });
  display.addEventListener('blur', () => {
    if (current === '' || current === '-' || current === '.') current = '0';
    updateDisplay();
  });

  // Inicialização
  updateDisplay();
  setSmall();
})();