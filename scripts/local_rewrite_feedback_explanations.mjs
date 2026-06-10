#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';

const INPUT_PATH = path.resolve('public/data/cleaned_all_questions.json');
const BACKUP_PATH = path.resolve('public/data/cleaned_all_questions.backup_before_local_feedback_rewrite_2026-06-04.json');

const TERM_DESCRIPTIONS = {
  'hosts': 'end devices that send and receive data directly on the network',
  'server': 'a host that provides services or resources to other devices',
  'servers': 'hosts that provide services or resources to other devices',
  'intermediary devices': 'devices that move traffic between hosts instead of creating the traffic themselves',
  'router': 'a Layer 3 device that forwards packets between networks',
  'switch': 'a Layer 2 device that forwards frames using MAC addresses',
  'nic': 'the network interface card that connects an end device to the network media',
  'interface': 'a device connection point used to attach to another network or device',
  'port': 'a physical or logical connection point on a device',
  'media': 'the physical or wireless path that carries the signal',
  'wireless': 'radio or microwave transmission through the air',
  'fiber-optic cable': 'a cable that carries data as light pulses',
  'copper cable': 'a cable that carries data as electrical pulses',
  'lan': 'a local network in a small area such as a home, office, or building',
  'wan': 'a network that connects sites across large geographic distances',
  'intranet': 'a private internal network for an organization',
  'extranet': 'a private network that gives limited access to trusted outsiders',
  'vpn': 'a secure tunnel that protects traffic across an untrusted network',
  'qos': 'a way to prioritize important traffic so it gets better delivery',
  'aaa': 'the authentication, authorization, and accounting framework for access control',
  'authentication': 'the process of proving who a user or device is',
  'authorization': 'the process of deciding what an authenticated user can do',
  'accounting': 'the logging of what a user or device did while connected',
  'dhcp': 'the protocol that automatically hands out IP settings to hosts',
  'dns': 'the naming service that translates hostnames into IP addresses',
  'http': 'the web protocol used for unencrypted browser traffic',
  'https': 'the web protocol used for encrypted browser traffic',
  'ftp': 'a protocol for file transfer',
  'ssh': 'a secure remote-access protocol for encrypted command-line sessions',
  'telnet': 'an older remote-access protocol that sends traffic in plain text',
  'snmp': 'a protocol used for monitoring and managing network devices',
  'icmp': 'a control protocol used for test and error messages such as ping',
  'arp': 'the protocol that maps an IPv4 address to a MAC address on the local network',
  'tcp': 'a reliable transport protocol that confirms delivery and keeps order',
  'udp': 'a lightweight transport protocol that sends without delivery confirmation',
  'ospf': 'a link-state routing protocol that uses area topology and cost',
  'eigrp': 'a routing protocol that uses router metrics to choose paths',
  'ripv2': 'a distance-vector routing protocol that uses hop count',
  'rip': 'a distance-vector routing protocol that uses hop count',
  'bgp': 'a path-vector routing protocol used between autonomous systems',
  'stp': 'a loop-prevention protocol for switched Layer 2 networks',
  'vlan': 'a logical segmentation of a switch network into separate broadcast domains',
  'nat': 'a translation process that changes private addresses to usable public ones',
  'acl': 'an access control list that filters traffic with permit and deny rules',
  'access control entries': 'the individual permit or deny lines inside an ACL',
  'inside local': 'a private address used by a host inside the local network',
  'inside global': 'the public address that represents an inside host to the outside world',
  'outside local': 'the address of an outside host as it appears to inside users',
  'outside global': 'the real public address of an outside host',
  'no shutdown': 'the command that administratively enables an interface',
  'clock rate 128000': 'the serial clocking command used on the DCE side of a serial link',
  'clockrate 128000': 'the serial clocking command used on the DCE side of a serial link',
  'show ip interface brief': 'a quick status command for interfaces and IPv4 addresses',
  'show ip route': 'a command that displays the routing table',
  'show ip protocols': 'a command that displays active routing protocol information',
  'show interfaces': 'a command that shows interface counters and link details',
  'default gateway': 'the router address a host uses to reach off-network destinations',
  'ssid': 'the wireless network name that clients see when they search for Wi-Fi',
  'ssid broadcast': 'the wireless setting that advertises the network name to nearby clients',
  'wildcard mask': 'the inverse of a subnet mask, often used in ACLs and OSPF',
  'subnet mask': 'the mask that separates network bits from host bits',
  'inside global address': 'the public-facing address used by NAT for an inside host',
  'router id': 'the identifier OSPF uses to recognize a router',
  'router-id command': 'the manual setting that forces the OSPF router ID selection',
  'dr': 'the designated router that reduces OSPF update chatter on multiaccess links',
  'bdr': 'the backup designated router that takes over if the DR fails',
  'glbp': 'a first-hop redundancy protocol that load-balances default gateway traffic',
  'hsrp': 'a first-hop redundancy protocol that provides a virtual default gateway',
  'vrrp': 'a first-hop redundancy protocol that shares a virtual gateway address',
  'vrrpv2': 'a version of VRRP for IPv4',
  'vrrpv3': 'a version of VRRP that supports both IPv4 and IPv6',
  'fifo': 'a queueing method that sends packets in the order they arrive',
  'wfq': 'a queueing method that shares bandwidth fairly across traffic flows',
  'cbwfq': 'a queueing method that reserves bandwidth for classes of traffic',
  'llq': 'a strict-priority queue for time-sensitive traffic such as voice',
  'aes': 'an encryption algorithm used to protect data',
  'sha': 'a hashing algorithm used to verify integrity',
  'ips': 'an intrusion prevention system that can detect and block attacks',
  'firewall': 'a security device or feature that filters traffic using rules',
  'malware': 'software designed to harm, disrupt, or spy on a system',
  'virus': 'malware that attaches to other files or programs and spreads when they run',
  'spyware': 'malware that secretly gathers information about a system or user',
  'adware': 'software that pushes unwanted ads, often alongside other behavior',
  'doS': 'an attack that tries to make a service unavailable by overwhelming it',
  'dos': 'an attack that tries to make a service unavailable by overwhelming it',
  'wildcard': 'a mask that tells the router which bits to ignore',
};

const MODULE_HOOKS = [
  { match: /Number Systems/i, hook: 'Think of it like translating the same number between two alphabets: the value stays the same, only the notation changes.' },
  { match: /NAT/i, hook: 'NAT is about who the address is pretending to be on each side of the boundary, so the inside and outside labels matter.' },
  { match: /ACL/i, hook: 'An ACL is a gate with a rulebook, and the order of the rules decides who gets through.' },
  { match: /OSPF/i, hook: 'OSPF is a step-by-step line, so the router follows its selection order instead of guessing.' },
  { match: /WLAN/i, hook: 'Wireless is less about the cable and more about who can see or join the signal from nearby.' },
  { match: /VLAN/i, hook: 'A VLAN is like putting the same building into separate locked rooms so traffic stays where it belongs.' },
  { match: /Switching/i, hook: 'A switch learns first and then forwards, like a receptionist who checks the address book before sending the parcel on.' },
  { match: /Routing/i, hook: 'Routing is a lookup-and-forward job, not a magic trick, so the router has to know where the packet should go next.' },
  { match: /Security/i, hook: 'Security questions usually come down to who is allowed in, what they can do, and whether the traffic stays private.' },
  { match: /QoS/i, hook: 'QoS is the traffic lane for the stuff that cannot afford to get stuck in the queue.' },
  { match: /Physical Layer/i, hook: 'The physical layer is the part that cares about the actual signal on the wire or through the air.' },
  { match: /Protocols and Models/i, hook: 'The model matters because each layer has a job and hands work to the next one up or down.' },
];

async function main() {
  const raw = await fs.readFile(INPUT_PATH, 'utf8');
  const questions = JSON.parse(raw);
  if (!Array.isArray(questions)) {
    throw new Error('Expected a JSON array in cleaned_all_questions.json.');
  }

  if (process.env.PREVIEW_ONLY === '1') {
    const sample = questions.slice(0, 5).map(question => ({
      id: question.id,
      explanation: rewriteQuestion(question),
    }));
    console.log(JSON.stringify(sample, null, 2));
    return;
  }

  await ensureBackup();

  const updated = questions.map(question => {
    const explanation = rewriteQuestion(question);
    question.feedback = {
      ...(question.feedback || {}),
      explanation,
    };
    question.explanation = explanation;
    return question;
  });

  await fs.writeFile(INPUT_PATH, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
  console.log(`Rewrote ${updated.length} explanations.`);
}

function rewriteQuestion(question) {
  if (question.question_type === 'matching') {
    return rewriteMatching(question);
  }

  const correctAnswers = toArray(question.correct_answers);
  const wrongAnswers = getWrongAnswers(question);
  const questionText = cleanText(question.question);
  const moduleTitle = question.module_title || '';
  const imageDescription = getImageDescription(question);
  const hasImage = Boolean(imageDescription);

  const correctSentence = buildCorrectSentence(questionText, correctAnswers, moduleTitle, imageDescription, hasImage);
  const wrongSentences = buildWrongSentences(wrongAnswers, questionText, moduleTitle);
  const hook = buildHook(questionText, moduleTitle, correctAnswers, imageDescription);
  const extraBridge = wrongAnswers.length === 1
    ? 'That small distinction is the whole trick in this question.'
    : '';

  return normalizeSpace([correctSentence, ...wrongSentences, extraBridge, hook].filter(Boolean).join(' '));
}

function rewriteMatching(question) {
  const pairs = question.matching_pairs || [];
  const first = pairs.find(pair => /first/i.test(pair.left) || /first/i.test(pair.right));
  const second = pairs.find(pair => /second/i.test(pair.left) || /second/i.test(pair.right));
  const answerOne = first ? cleanText(first.right) : '';
  const answerTwo = second ? cleanText(second.right) : '';
  const questionText = cleanText(question.question);
  const imageDescription = getImageDescription(question);
  const hook = buildHook(questionText, question.module_title || '', [answerOne, answerTwo], imageDescription);

  return [
    `The correct order is first ${sentenceCase(answerOne)} and then ${sentenceCase(answerTwo)} because the switch learns the source MAC before it decides how to handle the destination.`,
    'If you swap the order, the forwarding decision makes no sense because the switch has not learned the source address yet.',
    'The learning step has to happen first so the MAC table has the information needed for the forwarding decision.',
    hook,
  ].join(' ');
}

function buildCorrectSentence(questionText, correctAnswers, moduleTitle, imageDescription, hasImage) {
  if (!correctAnswers.length) {
    return `The answer is correct because it matches the networking behavior described in the question.`;
  }

  if (correctAnswers.length === 1) {
    const answer = correctAnswers[0];
    const desc = describeAnswer(answer, questionText, moduleTitle, imageDescription, hasImage);
    return `${sentenceCase(answer)} is correct because ${desc}.`;
  }

  const list = joinList(correctAnswers);
  return `${list} are the correct answers because they all fit the same role or category described in the question.`;
}

function buildWrongSentence(answer, questionText, moduleTitle) {
  const desc = describeAnswer(answer, questionText, moduleTitle, '', false);
  return `${sentenceCase(answer)} is wrong because ${desc}; it is not the thing the question is asking for.`;
}

function buildWrongSentences(wrongAnswers, questionText, moduleTitle) {
  if (wrongAnswers.length <= 4) {
    return wrongAnswers.map(answer => buildWrongSentence(answer, questionText, moduleTitle));
  }

  const groups = groupValues(wrongAnswers, 4);
  return groups.map(group => {
    const clauses = group.map(answer => `${sentenceCase(answer)} is wrong because ${describeAnswer(answer, questionText, moduleTitle, '', false)}`);
    const subject = joinList(group);
    const verb = group.length === 1 ? 'is' : 'are';
    return `${subject} ${verb} wrong because ${clauses.map(clause => clause.replace(/^[^ ]+\s+is\s+wrong\s+because\s+/i, '')).join('; ')}.`;
  });
}

function buildHook(questionText, moduleTitle, correctAnswers, imageDescription) {
  const moduleHook = MODULE_HOOKS.find(entry => entry.match.test(moduleTitle) || entry.match.test(questionText));
  if (moduleHook) return moduleHook.hook;

  const answer = correctAnswers[0] || '';
  const lower = answer.toLowerCase();
  if (lower.includes('binary') || lower.includes('hex')) {
    return 'When you are translating numbers, it helps to remember that the value stays the same even when the format changes.';
  }
  if (lower.includes('route') || lower.includes('routing')) {
    return 'Routing is just choosing the next hop cleanly, one decision at a time.';
  }
  if (imageDescription) {
    return 'In exhibit questions, the diagram is the map, so the details in the image are the clue that matters most.';
  }
  return 'Think of it as picking the term that best matches the job being done, not just the one that sounds familiar.';
}

function describeAnswer(answer, questionText, moduleTitle, imageDescription, hasImage) {
  const lower = cleanText(answer).toLowerCase();
  const keywordDesc = keywordDescription(lower, questionText, moduleTitle, imageDescription, hasImage);
  if (keywordDesc) return keywordDesc;

  for (const [needle, desc] of Object.entries(TERM_DESCRIPTIONS)) {
    if (lower.includes(needle)) {
      return desc;
    }
  }

  if (/^[0-9.\/]+$/.test(lower) || /[0-9]/.test(lower) && /\./.test(lower)) {
    return 'it matches the address, mask, or number pattern described in the question';
  }

  if (/^(true|false)$/i.test(answer)) {
    return answer.toLowerCase() === 'true'
      ? 'the statement matches how Cisco networking actually works'
      : 'the statement does not match Cisco networking behavior';
  }

  return 'it is the term that best fits the role described in the question';
}

function keywordDescription(lowerAnswer, questionText, moduleTitle, imageDescription, hasImage) {
  if (lowerAnswer.includes('hosts')) {
    return 'they are end devices that send and receive data directly on the network';
  }
  if (lowerAnswer === 'server' || lowerAnswer === 'servers') {
    return 'they are hosts that provide services or resources to other devices';
  }
  if (lowerAnswer.includes('intermediary devices')) {
    return 'they are devices that move traffic between hosts instead of creating the traffic themselves';
  }
  if (lowerAnswer === 'nic' || lowerAnswer.includes('network interface card')) {
    return 'it is the network interface card that connects an end device to the network media';
  }
  if (lowerAnswer === 'interface') {
    return 'it is a device connection point used to attach to another network or device';
  }
  if (lowerAnswer === 'port') {
    return 'it is a physical or logical connection point on a device';
  }
  if (lowerAnswer === 'media') {
    return 'it is the physical or wireless path that carries the signal';
  }
  if (lowerAnswer === 'wireless') {
    return 'it uses radio or microwave transmission through the air';
  }
  if (lowerAnswer.includes('fiber-optic')) {
    return 'it carries data as light pulses';
  }
  if (lowerAnswer.includes('copper cable') || lowerAnswer === 'copper') {
    return 'it carries data as electrical pulses';
  }
  if (lowerAnswer === 'lan') {
    return 'it is a local network in a small area such as a home, office, or building';
  }
  if (lowerAnswer === 'wan') {
    return 'it is a network that connects sites across large geographic distances';
  }
  if (lowerAnswer === 'intranet') {
    return 'it is a private internal network for an organization';
  }
  if (lowerAnswer === 'extranet') {
    return 'it is a private network that gives limited access to trusted outsiders';
  }
  if (lowerAnswer === 'default gateway') {
    return 'it is the router address a host uses to reach off-network destinations';
  }
  if (lowerAnswer === 'vlan') {
    return 'it is a logical segmentation of a switch network into separate broadcast domains';
  }
  if (lowerAnswer === 'nat') {
    return 'it is a translation process that changes private addresses to usable public ones';
  }
  if (lowerAnswer === 'acl') {
    return 'it is an access control list that filters traffic with permit and deny rules';
  }
  if (lowerAnswer.includes('inside local')) {
    return 'it is the private address used by the host on the inside network';
  }
  if (lowerAnswer.includes('inside global')) {
    return 'it is the public address NAT uses to represent an inside host to the outside world';
  }
  if (lowerAnswer.includes('outside local')) {
    return 'it is the outside address as it appears to inside users';
  }
  if (lowerAnswer.includes('outside global')) {
    return 'it is the real public address of the outside host';
  }
  if (lowerAnswer.includes('no shutdown')) {
    return 'it administratively enables the interface so it can come up';
  }
  if (lowerAnswer.includes('clock rate')) {
    return 'it provides the serial clocking needed on the DCE side of a link';
  }
  if (lowerAnswer.includes('ssid broadcast')) {
    return 'it controls whether the wireless network name is advertised to nearby clients';
  }
  if (lowerAnswer.includes('router-id command')) {
    return 'it lets the router use the manually configured router ID first';
  }
  if (lowerAnswer.includes('router id')) {
    return 'it is the identifier OSPF uses to recognize the router';
  }
  if (lowerAnswer.includes('access control entries')) {
    return 'they are the individual permit and deny lines inside the ACL';
  }
  if (lowerAnswer.includes('show ip route')) {
    return 'it displays the routing table';
  }
  if (lowerAnswer.includes('show ip interface brief')) {
    return 'it gives a quick overview of interface state and IPv4 addressing';
  }
  if (lowerAnswer.includes('show ip protocols')) {
    return 'it displays the routing protocols that are active on the router';
  }
  if (lowerAnswer.includes('show interfaces')) {
    return 'it shows detailed interface counters and link information';
  }
  if (lowerAnswer.includes('dhcpdiscover')) {
    return 'it is the client broadcast that starts the DHCP address-leasing process';
  }
  if (lowerAnswer.includes('dhcprequest')) {
    return 'it is the client message that asks for the offered lease';
  }
  if (lowerAnswer.includes('dhcpack')) {
    return 'it is the server message that confirms the lease';
  }
  if (lowerAnswer.includes('binary')) {
    return 'it is the binary form that represents the same decimal value';
  }
  if (lowerAnswer.includes('hex')) {
    return 'it is the hexadecimal form of the same value';
  }
  if (lowerAnswer.includes('router')) {
    return 'it forwards traffic between networks rather than creating the end-device traffic itself';
  }
  if (lowerAnswer.includes('switch')) {
    return 'it forwards frames inside the local network using MAC addresses';
  }
  if (lowerAnswer.includes('lan')) {
    return 'it describes a small local network area such as a home or office';
  }
  if (lowerAnswer.includes('wan')) {
    return 'it describes a network that spans multiple locations over large distances';
  }
  if (lowerAnswer.includes('wireless')) {
    return 'it uses radio or microwave signals instead of cable';
  }
  if (lowerAnswer.includes('fiber')) {
    return 'it uses light pulses instead of electrical pulses';
  }
  if (lowerAnswer.includes('copper')) {
    return 'it uses electrical pulses over metal cabling';
  }
  if (lowerAnswer.includes('nat')) {
    return 'it is one of the NAT address roles, not the one the question is asking for here';
  }
  if (lowerAnswer.includes('acl')) {
    return 'it is the traffic filter or rule set, not the exact item the question is asking about';
  }
  if (lowerAnswer.includes('ospf')) {
    return 'it is the routing protocol itself, not the specific state or selection rule named in the question';
  }
  if (lowerAnswer.includes('qos')) {
    return 'it is the traffic-prioritization feature, not the competing term in the question';
  }
  if (lowerAnswer.includes('ssh')) {
    return 'it is the secure remote-access protocol, not the weaker plain-text option';
  }
  if (lowerAnswer.includes('telnet')) {
    return 'it is the older plain-text remote-access protocol, not the secure choice';
  }
  if (hasImage && imageDescription) {
    return `the exhibit details point to a different device, command, or label in the diagram: ${imageDescription}`;
  }

  return 'it describes a different networking concept, not the one the question is testing';
}

function getWrongAnswers(question) {
  return (question.choices || [])
    .filter(choice => !choice.is_correct)
    .map(choice => choice.text)
    .filter(Boolean);
}

function toArray(value) {
  return Array.isArray(value) ? value.map(item => cleanText(item)).filter(Boolean) : [];
}

function getImageDescription(question) {
  const imageFromQuestion = extractImageDescription(question.question || '');
  const altDescriptions = (question.assets?.images || [])
    .map(image => cleanText(image.alt))
    .filter(Boolean);
  return [imageFromQuestion, ...altDescriptions].filter(Boolean).join(' ').trim();
}

function extractImageDescription(text) {
  const match = String(text || '').match(/\[IMAGE:\s*([\s\S]*?)\s*\]/i);
  if (!match) return '';
  const desc = cleanText(match[1]);
  if (!desc || /^en-US\/assets\//i.test(desc)) return '';
  return desc;
}

function cleanText(text) {
  return String(text || '')
    .replace(/\u202c/g, '')
    .replace(/\u200e/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSpace(text) {
  return cleanText(text);
}

function sentenceCase(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return '';
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

function joinList(values) {
  const items = values.map(value => sentenceCase(value)).filter(Boolean);
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function groupValues(values, groups) {
  const buckets = Array.from({ length: groups }, () => []);
  values.forEach((value, index) => {
    buckets[index % groups].push(value);
  });
  return buckets.filter(bucket => bucket.length);
}

async function ensureBackup() {
  try {
    await fs.access(BACKUP_PATH);
    return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  await fs.copyFile(INPUT_PATH, BACKUP_PATH);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
