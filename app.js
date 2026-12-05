(function (root) {
  'use strict';

  const MAX_INPUT_DIGITS = 15;
  const OPERATOR_SYMBOLS = {
    '+': '+',
    '-': '−',
    '*': '×',
    '/': '÷',
  };

  function roundPrecision(value) {
    if (!Number.isFinite(value)) {
      return value;
    }
    return Number(value.toPrecision(12));
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      return 'Error';
    }
    const clean = roundPrecision(value);
    if (Object.is(clean, -0)) {
      return '0';
    }
    const abs = Math.abs(clean);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
      return clean.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return String(clean);
  }

  function compute(left, right, operator) {
    switch (operator) {
      case '+':
        return roundPrecision(left + right);
      case '-':
        return roundPrecision(left - right);
      case '*':
        return roundPrecision(left * right);
      case '/':
        if (right === 0) {
          return NaN;
        }
        return roundPrecision(left / right);
      default:
        return right;
    }
  }

  function createCalculator() {
    const state = {
      current: '0',
      previous: null,
      operator: null,
      waitingForOperand: false,
      justEvaluated: false,
      lastOperator: null,
      lastOperand: null,
      expression: '',
    };

    function resetAll() {
      state.current = '0';
      state.previous = null;
      state.operator = null;
      state.waitingForOperand = false;
      state.justEvaluated = false;
      state.lastOperator = null;
      state.lastOperand = null;
      state.expression = '';
    }

    function setError() {
      state.current = 'Error';
      state.previous = null;
      state.operator = null;
      state.waitingForOperand = true;
      state.justEvaluated = false;
      state.lastOperator = null;
      state.lastOperand = null;
    }

    function inputDigit(digit) {
      if (state.current === 'Error') {
        resetAll();
      }
      if (state.justEvaluated) {
        resetAll();
      }
      if (state.waitingForOperand) {
        state.current = digit;
        state.waitingForOperand = false;
        return;
      }

      const digitCount = state.current.replace(/[^0-9]/g, '').length;
      if (digitCount >= MAX_INPUT_DIGITS) {
        return;
      }

      if (state.current === '0') {
        state.current = digit;
      } else if (state.current === '-0') {
        state.current = '-' + digit;
      } else {
        state.current += digit;
      }
    }

    function inputDecimal() {
      if (state.current === 'Error') {
        resetAll();
      }
      if (state.justEvaluated) {
        resetAll();
      }
      if (state.waitingForOperand) {
        state.current = '0.';
        state.waitingForOperand = false;
        return;
      }
      if (!state.current.includes('.')) {
        state.current += '.';
      }
    }

    function toggleSign() {
      if (state.current === 'Error') {
        return;
      }
      if (state.waitingForOperand && !state.justEvaluated) {
        state.current = '-0';
        state.waitingForOperand = false;
        return;
      }
      if (state.current === '0') {
        return;
      }
      if (state.current.startsWith('-')) {
        state.current = state.current.slice(1);
      } else {
        state.current = '-' + state.current;
      }
    }

    function percent() {
      if (state.current === 'Error') {
        return;
      }
      const value = Number(state.current);
      state.current = formatNumber(value / 100);
      state.waitingForOperand = false;
    }

    function backspace() {
      if (state.current === 'Error') {
        resetAll();
        return;
      }
      if (state.waitingForOperand) {
        return;
      }
      if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith('-'))) {
        state.current = '0';
      } else {
        state.current = state.current.slice(0, -1);
      }
    }

    function clear() {
      if (state.current !== '0' && !state.waitingForOperand && state.current !== 'Error') {
        state.current = '0';
      } else {
        resetAll();
      }
    }

    function chooseOperator(nextOp) {
      if (state.current === 'Error') {
        return;
      }
      const inputValue = Number(state.current);

      if (state.justEvaluated) {
        state.previous = inputValue;
        state.operator = nextOp;
        state.waitingForOperand = true;
        state.justEvaluated = false;
        state.expression = `${formatNumber(state.previous)} ${OPERATOR_SYMBOLS[nextOp]}`;
        return;
      }

      if (state.operator !== null && !state.waitingForOperand) {
        const result = compute(state.previous, inputValue, state.operator);
        if (!Number.isFinite(result)) {
          state.expression = `${formatNumber(state.previous)} ${OPERATOR_SYMBOLS[state.operator]} ${formatNumber(inputValue)} =`;
          setError();
          return;
        }
        state.previous = result;
        state.current = formatNumber(result);
      } else {
        state.previous = inputValue;
      }

      state.operator = nextOp;
      state.waitingForOperand = true;
      state.expression = `${formatNumber(state.previous)} ${OPERATOR_SYMBOLS[nextOp]}`;
    }

    function equals() {
      if (state.current === 'Error') {
        return;
      }

      if (state.operator !== null) {
        const operand = Number(state.current);
        const result = compute(state.previous, operand, state.operator);
        state.expression = `${formatNumber(state.previous)} ${OPERATOR_SYMBOLS[state.operator]} ${formatNumber(operand)} =`;
        state.lastOperator = state.operator;
        state.lastOperand = operand;
        state.operator = null;
        state.waitingForOperand = true;
        state.justEvaluated = true;

        if (!Number.isFinite(result)) {
          setError();
          return;
        }
        state.previous = result;
        state.current = formatNumber(result);
        return;
      }

      if (state.justEvaluated && state.lastOperator !== null && state.lastOperand !== null) {
        const base = Number(state.current);
        const result = compute(base, state.lastOperand, state.lastOperator);
        state.expression = `${formatNumber(base)} ${OPERATOR_SYMBOLS[state.lastOperator]} ${formatNumber(state.lastOperand)} =`;

        if (!Number.isFinite(result)) {
          setError();
          return;
        }
        state.previous = result;
        state.current = formatNumber(result);
      }
    }

    function getState() {
      const canClearEntry = state.current !== '0' && !state.waitingForOperand && state.current !== 'Error';
      return {
        current: state.current,
        expression: state.expression,
        activeOperator: state.waitingForOperand ? state.operator : null,
        clearLabel: canClearEntry ? 'C' : 'AC',
      };
    }

    return {
      inputDigit,
      inputDecimal,
      toggleSign,
      percent,
      backspace,
      clear,
      chooseOperator,
      equals,
      getState,
    };
  }

  function initBrowserUI() {
    const displayEl = document.getElementById('display');
    const expressionEl = document.getElementById('expression');
    const keypadEl = document.getElementById('keypad');
    if (!displayEl || !expressionEl || !keypadEl) {
      return;
    }

    const calc = createCalculator();
    const clearBtn = keypadEl.querySelector('[data-action="clear"]');
    const operatorBtns = Array.from(keypadEl.querySelectorAll('[data-operator]'));

    function render() {
      const { current, expression, activeOperator, clearLabel } = calc.getState();

      displayEl.textContent = current;
      displayEl.classList.toggle('compact', current.length > 9 && current.length <= 13);
      displayEl.classList.toggle('ultra-compact', current.length > 13);

      expressionEl.textContent = expression || '\u00A0';

      if (clearBtn) {
        clearBtn.textContent = clearLabel;
        clearBtn.setAttribute('aria-label', clearLabel === 'C' ? 'Clear entry' : 'All clear');
      }

      operatorBtns.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.operator === activeOperator);
      });
    }

    function flashKey(selector) {
      const btn = keypadEl.querySelector(selector);
      if (!btn) {
        return;
      }
      btn.classList.add('is-pressed');
      window.setTimeout(() => btn.classList.remove('is-pressed'), 100);
    }

    keypadEl.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) {
        return;
      }

      if (button.dataset.digit !== undefined) {
        calc.inputDigit(button.dataset.digit);
      } else if (button.dataset.operator !== undefined) {
        calc.chooseOperator(button.dataset.operator);
      } else if (button.dataset.action === 'decimal') {
        calc.inputDecimal();
      } else if (button.dataset.action === 'clear') {
        calc.clear();
      } else if (button.dataset.action === 'toggle-sign') {
        calc.toggleSign();
      } else if (button.dataset.action === 'percent') {
        calc.percent();
      } else if (button.dataset.action === 'backspace') {
        calc.backspace();
      } else if (button.dataset.action === 'equals') {
        calc.equals();
      }

      render();
    });

    document.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const key = event.key;

      if (key >= '0' && key <= '9') {
        calc.inputDigit(key);
        flashKey(`[data-digit="${key}"]`);
      } else if (key === '.') {
        calc.inputDecimal();
        flashKey('[data-action="decimal"]');
      } else if (key === '+' || key === '-' || key === '*' || key === '/') {
        event.preventDefault();
        calc.chooseOperator(key);
        flashKey(`[data-operator="${key}"]`);
      } else if (key === 'Enter' || key === '=') {
        event.preventDefault();
        calc.equals();
        flashKey('[data-action="equals"]');
      } else if (key === 'Backspace') {
        calc.backspace();
        flashKey('[data-action="backspace"]');
      } else if (key === 'Escape' || key === 'Delete') {
        calc.clear();
        flashKey('[data-action="clear"]');
      } else if (key === '%') {
        calc.percent();
        flashKey('[data-action="percent"]');
      } else {
        return;
      }

      render();
    });

    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBrowserUI);
    } else {
      initBrowserUI();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createCalculator, compute, formatNumber };
  } else {
    root.CalculatorApp = { createCalculator, compute, formatNumber };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
