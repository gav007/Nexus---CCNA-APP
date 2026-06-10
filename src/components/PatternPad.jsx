// PatternPad.jsx
// A compact visual scratchpad for binary, hex, subnet masks, and wildcard masks.
// It stays collapsed by default so it supports the quiz flow without taking over.

import { useEffect, useMemo, useState } from 'react';

const OCTET_BITS = [128, 64, 32, 16, 8, 4, 2, 1];

const PREFIX_ROWS = [
  { prefix: '/24', block: 256, mask: '255.255.255.0', wildcard: '0.0.0.255' },
  { prefix: '/25', block: 128, mask: '255.255.255.128', wildcard: '0.0.0.127' },
  { prefix: '/26', block: 64, mask: '255.255.255.192', wildcard: '0.0.0.63' },
  { prefix: '/27', block: 32, mask: '255.255.255.224', wildcard: '0.0.0.31' },
  { prefix: '/28', block: 16, mask: '255.255.255.240', wildcard: '0.0.0.15' },
  { prefix: '/29', block: 8, mask: '255.255.255.248', wildcard: '0.0.0.7' },
  { prefix: '/30', block: 4, mask: '255.255.255.252', wildcard: '0.0.0.3' },
  { prefix: '/31', block: 2, mask: '255.255.255.254', wildcard: '0.0.0.1' },
  { prefix: '/32', block: 1, mask: '255.255.255.255', wildcard: '0.0.0.0' },
];

const HEX_HINTS = ['10=A', '11=B', '12=C', '13=D', '14=E', '15=F'];

function PatternPad({ question }) {
  const shouldShow = useMemo(() => isNumberPatternQuestion(question), [question]);
  const questionKey = question?.id || question?.question || '';
  const [bits, setBits] = useState(() => numberToBits(0));
  const [targetText, setTargetText] = useState('');

  useEffect(() => {
    setBits(numberToBits(0));
    setTargetText('');
  }, [questionKey]);

  if (!shouldShow) return null;

  const decimal = bitsToNumber(bits);
  const binary = bits.join('');
  const hex = decimal.toString(16).toUpperCase().padStart(2, '0');

  function handleTargetChange(event) {
    const nextValue = event.target.value.replace(/[^\d]/g, '').slice(0, 3);

    if (nextValue === '') {
      setTargetText('');
      setBits(numberToBits(0));
      return;
    }

    const number = Math.min(255, Number(nextValue));
    setTargetText(String(number));
    setBits(numberToBits(number));
  }

  function toggleBit(index) {
    const nextBits = bits.map((bit, bitIndex) => bitIndex === index ? (bit ? 0 : 1) : bit);
    setBits(nextBits);
    setTargetText(String(bitsToNumber(nextBits)));
  }

  function resetPad() {
    setBits(numberToBits(0));
    setTargetText('');
  }

  return (
    <details className="pattern-pad">
      <summary className="pattern-pad__summary">
        <span>Pattern Pad</span>
        <small>Binary, hex, subnet and wildcard helper</small>
      </summary>

      <div className="pattern-pad__body">
        <section className="pattern-pad__tool" aria-label="Octet builder">
          <div className="pattern-pad__topline">
            <div>
              <h2>Octet builder</h2>
              <p>Tap powers of two, or enter 0-255.</p>
            </div>
            <label className="pattern-pad__input">
              <span>Target</span>
              <input
                inputMode="numeric"
                maxLength={3}
                placeholder="202"
                value={targetText}
                onChange={handleTargetChange}
              />
            </label>
          </div>

          <div className="pattern-pad__bits" aria-label="Binary bit toggles">
            {OCTET_BITS.map((value, index) => (
              <button
                key={value}
                type="button"
                className={`pattern-pad__bit ${bits[index] ? 'is-on' : ''}`}
                aria-pressed={Boolean(bits[index])}
                onClick={() => toggleBit(index)}
              >
                <span>{value}</span>
                <strong>{bits[index]}</strong>
              </button>
            ))}
          </div>

          <div className="pattern-pad__readout">
            <span><strong>{binary}</strong> binary</span>
            <span><strong>{decimal}</strong> decimal</span>
            <span><strong>{hex}</strong> hex</span>
          </div>

          <button className="btn btn-secondary btn-small" type="button" onClick={resetPad}>
            Clear pad
          </button>
        </section>

        <section className="pattern-pad__quick" aria-label="Hex quick reference">
          <h2>Hex pattern</h2>
          <p>One hex digit is one nibble: 8 4 2 1.</p>
          <div className="pattern-pad__hex-row">
            {HEX_HINTS.map(hint => <span key={hint}>{hint}</span>)}
          </div>
        </section>

        <section className="pattern-pad__quick" aria-label="Subnet quick reference">
          <h2>Subnet pattern</h2>
          <p>Block size = 256 - mask octet. Wildcard = 255 - mask octet.</p>
          <div className="pattern-pad__prefix-table">
            <div className="pattern-pad__prefix-row pattern-pad__prefix-row--header">
              <strong>Prefix</strong>
              <span>Block</span>
              <span>Mask</span>
              <span>Wildcard</span>
            </div>
            {PREFIX_ROWS.map(row => (
              <div key={row.prefix} className="pattern-pad__prefix-row">
                <strong>{row.prefix}</strong>
                <span>{row.block}</span>
                <span>{row.mask}</span>
                <span>{row.wildcard}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </details>
  );
}

function numberToBits(number) {
  let remaining = clampOctet(number);
  return OCTET_BITS.map(value => {
    if (remaining >= value) {
      remaining -= value;
      return 1;
    }
    return 0;
  });
}

function bitsToNumber(bits) {
  return bits.reduce((total, bit, index) => total + (bit ? OCTET_BITS[index] : 0), 0);
}

function clampOctet(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(255, Math.trunc(number)));
}

function isNumberPatternQuestion(question) {
  const moduleTitle = question?.module_title || '';
  const text = [
    moduleTitle,
    question?.question,
    ...(question?.correct_answers || []),
    ...(question?.choices || []).map(choice => choice.text),
  ].join(' ');

  return /number systems/i.test(moduleTitle)
    || /\b(binary|hexadecimal|dotted[- ]decimal|decimal equivalent|binary equivalent|hex equivalent)\b/i.test(text)
    || /\b(subnet mask|wildcard mask|cidr|prefix length|block size|network address|usable hosts?)\b/i.test(text)
    || /\/(?:2[4-9]|3[0-2])\b/.test(text);
}

export default PatternPad;
