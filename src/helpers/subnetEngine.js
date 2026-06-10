// subnetEngine.js
// Generates tap-only subnetting drill problems. Pure + deterministic given an
// rng, so there's zero dependency on the question dataset and it's fully
// testable. Every problem is multiple-choice (or yes/no) — no typing.

// ---- IP math ----------------------------------------------------------------

export function ipToInt(ip) {
  const o = String(ip).split('.').map(Number);
  return ((o[0] * 256 + o[1]) * 256 + o[2]) * 256 + o[3];
}

export function intToIp(n) {
  const v = n >>> 0;
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
}

export function maskInt(prefix) {
  if (prefix <= 0) return 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

// Everything derivable from a host IP + prefix. The heart of the trainer.
export function computeSubnet(ip, prefix) {
  const ipI = ipToInt(ip);
  const maskI = maskInt(prefix);
  const networkI = (ipI & maskI) >>> 0;
  const broadcastI = (networkI | (~maskI >>> 0)) >>> 0;

  const totalAddresses = 2 ** (32 - prefix);
  const hostsUsable = prefix >= 31 ? (prefix === 31 ? 2 : 1) : totalAddresses - 2;

  const maskOctets = [(maskI >>> 24) & 255, (maskI >>> 16) & 255, (maskI >>> 8) & 255, maskI & 255];
  const octet = Math.min(3, Math.floor(prefix / 8));
  const blockSize = 256 - maskOctets[octet];

  return {
    prefix,
    mask: intToIp(maskI),
    networkI,
    broadcastI,
    network: intToIp(networkI),
    broadcast: intToIp(broadcastI),
    firstHost: intToIp((networkI + 1) >>> 0),
    lastHost: intToIp((broadcastI - 1) >>> 0),
    hostsUsable,
    totalAddresses,
    blockSize,
    octet, // 0-indexed octet where the subnet boundary falls
    maskOctet: maskOctets[octet],
  };
}

// ---- Problem generation -----------------------------------------------------

const DIFFICULTY_PREFIXES = {
  easy: [24, 25, 26, 27, 28],
  medium: [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28],
  hard: [9, 10, 11, 12, 13, 14, 15, 16, 19, 22, 25, 27, 29, 30],
};

const PRIVATE_BLOCKS = [
  { base: ipToInt('10.0.0.0'), bits: 8 },
  { base: ipToInt('172.16.0.0'), bits: 12 },
  { base: ipToInt('192.168.0.0'), bits: 16 },
];

const QUESTION_TYPES = ['network', 'broadcast', 'hosts', 'mask', 'firstHost', 'isHost'];

function randInt(rng, max) {
  return Math.floor(rng() * max);
}

function pick(rng, list) {
  return list[randInt(rng, list.length)];
}

function shuffle(rng, list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Build a 4-option (or 2-option) choice set from a correct value + candidate
// wrong answers, de-duplicated and topped up if needed.
function buildChoices(rng, correct, candidates, makeFiller) {
  const seen = new Set([String(correct)]);
  const wrong = [];
  for (const candidate of candidates) {
    const key = String(candidate);
    if (candidate == null || seen.has(key)) continue;
    seen.add(key);
    wrong.push(candidate);
    if (wrong.length >= 3) break;
  }
  let guard = 0;
  while (wrong.length < 3 && guard++ < 50) {
    const filler = makeFiller();
    const key = String(filler);
    if (filler == null || seen.has(key)) continue;
    seen.add(key);
    wrong.push(filler);
  }
  const all = shuffle(rng, [correct, ...wrong]);
  return all.map(value => ({ value, label: String(value), correct: value === correct }));
}

export function generateProblem(difficulty = 'easy', rng = Math.random) {
  const prefix = pick(rng, DIFFICULTY_PREFIXES[difficulty] || DIFFICULTY_PREFIXES.easy);
  const block = pick(rng, PRIVATE_BLOCKS.filter(b => b.bits <= prefix)) || PRIVATE_BLOCKS[0];
  const hostI = (block.base + randInt(rng, 2 ** (32 - block.bits))) >>> 0;
  const host = intToIp(hostI);
  const s = computeSubnet(host, prefix);

  const type = pick(rng, QUESTION_TYPES);
  const solution = buildSolution(s);

  switch (type) {
    case 'network':
      return problem(type, `${host} /${prefix}`, 'What is the network address?',
        buildChoices(rng, s.network, [
          s.broadcast,
          host,
          intToIp((s.networkI + s.totalAddresses) >>> 0), // next subnet's network
          intToIp((s.networkI - s.totalAddresses) >>> 0), // previous subnet's network
        ], () => intToIp((s.networkI + (randInt(rng, 3) + 1) * 256) >>> 0)), solution, s);

    case 'broadcast':
      return problem(type, `${host} /${prefix}`, 'What is the broadcast address?',
        buildChoices(rng, s.broadcast, [
          s.network, intToIp((s.broadcastI + 1) >>> 0), s.lastHost, intToIp((s.broadcastI - 1) >>> 0),
        ], () => intToIp((s.broadcastI + (randInt(rng, 5) + 1)) >>> 0)), solution, s);

    case 'hosts':
      return problem(type, `/${prefix}`, 'How many usable hosts per subnet?',
        buildChoices(rng, s.hostsUsable, [
          s.totalAddresses, s.totalAddresses - 1, 2 ** (32 - prefix - 1) - 2, 2 ** (32 - prefix + 1) - 2,
        ], () => s.hostsUsable + (randInt(rng, 4) - 2)), solution, s);

    case 'mask':
      return problem(type, `/${prefix}`, 'What is the subnet mask?',
        buildChoices(rng, s.mask, [
          intToIp(maskInt(prefix - 1)), intToIp(maskInt(prefix + 1)), intToIp(maskInt(prefix + 2)),
        ], () => intToIp(maskInt(clampPrefix(prefix + randInt(rng, 5) - 2)))), solution, s);

    case 'firstHost':
      return problem(type, `${host} /${prefix}`, 'What is the FIRST usable host?',
        buildChoices(rng, s.firstHost, [
          s.network, s.broadcast, s.lastHost, intToIp((s.networkI + 2) >>> 0),
        ], () => intToIp((s.networkI + randInt(rng, 4)) >>> 0)), solution, s);

    case 'isHost':
    default: {
      const probe = makeProbeAddress(rng, s);
      const correct = probe.usable ? 'Yes' : 'No';
      return {
        type: 'isHost',
        given: `${probe.ip} on ${s.network}/${prefix}`,
        prompt: 'Is this a usable host address?',
        choices: shuffle(rng, [
          { value: 'Yes', label: 'Yes', correct: correct === 'Yes' },
          { value: 'No', label: 'No', correct: correct === 'No' },
        ]),
        solution,
        meta: s,
        yesNo: true,
        probe,
      };
    }
  }
}

function problem(type, given, prompt, choices, solution, meta) {
  return { type, given, prompt, choices, solution, meta, yesNo: false };
}

function clampPrefix(p) {
  return Math.max(1, Math.min(30, p));
}

// Choose an address to test for "is this a usable host?" — sometimes the
// network/broadcast (No), sometimes a real host (Yes), sometimes another subnet.
function makeProbeAddress(rng, s) {
  const roll = randInt(rng, 4);
  if (roll === 0) return { ip: s.network, usable: false, reason: 'network address' };
  if (roll === 1) return { ip: s.broadcast, usable: false, reason: 'broadcast address' };
  if (roll === 2) {
    const hostI = (s.networkI + 1 + randInt(rng, Math.max(1, s.hostsUsable))) >>> 0;
    return { ip: intToIp(hostI), usable: true, reason: 'inside the usable range' };
  }
  const outsideI = (s.broadcastI + 1 + randInt(rng, 4)) >>> 0;
  return { ip: intToIp(outsideI), usable: false, reason: 'in the next subnet' };
}

function buildSolution(s) {
  return {
    prefix: s.prefix,
    mask: s.mask,
    network: s.network,
    broadcast: s.broadcast,
    firstHost: s.firstHost,
    lastHost: s.lastHost,
    hostsUsable: s.hostsUsable,
    blockSize: s.blockSize,
    octet: s.octet,
    maskOctet: s.maskOctet,
    magic: `256 − ${s.maskOctet} = ${s.blockSize} (block size in octet ${s.octet + 1})`,
  };
}

export { QUESTION_TYPES };
