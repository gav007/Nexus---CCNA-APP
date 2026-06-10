// techFormat.jsx
// Turns networking notation inside question / answer prose into styled
// monospace "code" chips: IPv4 + IPv6 addresses, CIDR prefixes, subnet masks,
// MAC addresses, hex literals, binary octets, and Cisco interface names.
//
// Trust model mirrors the rest of the app: code decides what is a token and
// how it is classified — the data is never annotated and nothing here changes
// meaning, only presentation. Pure function + a tiny render component.

import { Fragment } from 'react';

// NetAcad copy/paste drags in invisible bidi + zero-width control characters
// (e.g. inside binary octets like "11000000.10101000"). Strip them so the
// tokenizer sees clean text and the chips don't carry hidden glyphs.
const CONTROL_CHARS = /[​-‏‪-‮⁦-⁩﻿]/g;

// Ordered most-specific first. Each entry compiles to one alternation group;
// the first group that matches at a position wins, so MAC beats IPv4 beats
// binary, etc. Keep these anchored to real notation to avoid lighting up prose.
const TOKEN_SPECS = [
  // Full IPv6 (incl. :: compression), optional /prefix. Standard RFC-shaped matcher.
  ['ipv6', String.raw`(?:(?:[0-9A-Fa-f]{1,4}:){7}[0-9A-Fa-f]{1,4}|(?:[0-9A-Fa-f]{1,4}:){1,7}:|(?:[0-9A-Fa-f]{1,4}:){1,6}:[0-9A-Fa-f]{1,4}|(?:[0-9A-Fa-f]{1,4}:){1,5}(?::[0-9A-Fa-f]{1,4}){1,2}|(?:[0-9A-Fa-f]{1,4}:){1,4}(?::[0-9A-Fa-f]{1,4}){1,3}|(?:[0-9A-Fa-f]{1,4}:){1,3}(?::[0-9A-Fa-f]{1,4}){1,4}|(?:[0-9A-Fa-f]{1,4}:){1,2}(?::[0-9A-Fa-f]{1,4}){1,5}|[0-9A-Fa-f]{1,4}:(?::[0-9A-Fa-f]{1,4}){1,6}|::(?:[0-9A-Fa-f]{1,4}:){0,6}[0-9A-Fa-f]{1,4})(?:\/\d{1,3})?`],
  // MAC: colon, hyphen, or Cisco dotted-quad notation.
  ['mac', String.raw`(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}|(?:[0-9A-Fa-f]{4}\.){2}[0-9A-Fa-f]{4}`],
  // Binary octet(s): one or more 8-bit groups, dotted like an address.
  ['bin', String.raw`[01]{8}(?:\.[01]{8})+|\b[01]{8}\b`],
  // IPv4 (and subnet masks — same shape) with optional CIDR /prefix.
  ['ipv4', String.raw`\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b`],
  // Hex literal.
  ['hex', String.raw`\b0x[0-9A-Fa-f]+\b`],
  // Cisco interface names: long form or short form with a slot/port number.
  ['iface', String.raw`(?:GigabitEthernet|TenGigabitEthernet|FastEthernet|Ethernet|Loopback|Serial|Tunnel|Port-channel|Vlan)\s?\d+(?:\/\d+){0,2}(?:\.\d+)?|(?:Gi|Fa|Te|Se|Eth|Po)\d+\/\d+(?:\/\d+)?`],
  // Standalone CIDR prefix written on its own, e.g. "a /64 prefix".
  ['cidr', String.raw`(?<=\s)\/\d{1,3}\b`],
];

const TOKEN_TYPES = TOKEN_SPECS.map(([type]) => type);
const TOKEN_REGEX = new RegExp(
  TOKEN_SPECS.map(([, src]) => `(${src})`).join('|'),
  'g'
);

const tokenCache = new Map();

// Pure tokenizer. Returns an ordered list of { type, value } segments where
// type === 'text' is untouched prose. Cached because the same handful of
// strings re-tokenize on every quiz re-render.
export function tokenizeTech(rawText) {
  const text = (rawText || '').replace(CONTROL_CHARS, '');
  if (!text) return [];

  const cached = tokenCache.get(text);
  if (cached) return cached;

  const segments = [];
  let lastIndex = 0;
  TOKEN_REGEX.lastIndex = 0;

  let match;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    // A zero-length match would loop forever — guard against it.
    if (match.index === TOKEN_REGEX.lastIndex) {
      TOKEN_REGEX.lastIndex += 1;
      continue;
    }

    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    // Group N+1 (1-indexed capture) tells us which spec matched.
    const groupIndex = match.slice(1).findIndex(group => group !== undefined);
    segments.push({ type: TOKEN_TYPES[groupIndex] || 'text', value: match[0] });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  tokenCache.set(text, segments);
  return segments;
}

// True when a string contains at least one networking token — lets callers
// skip wrapper markup for plain prose.
export function hasTechTokens(text) {
  return tokenizeTech(text).some(segment => segment.type !== 'text');
}

// Renders prose with networking notation promoted to styled <code> chips.
export function TechText({ text }) {
  const segments = tokenizeTech(text);

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{segment.value}</Fragment>
        ) : (
          <code key={index} className={`tok tok-${segment.type}`}>
            {segment.value}
          </code>
        )
      )}
    </>
  );
}
