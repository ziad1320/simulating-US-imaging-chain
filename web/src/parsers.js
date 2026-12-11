// Turn the text that each script prints into structured data for the visualisations.
// Every parser takes the list of output lines (strings) and can be called while the
// step is still running (partial output gives partial results).

const num = (s) => (s === undefined || s === null ? null : parseFloat(s));

export function parseStep1(lines) {
  const r = {};
  for (const s of lines) {
    let m = s.match(/sigma = ([\d.]+) ns, -6 dB band = ([\d.]+)-([\d.]+) MHz/);
    if (m) Object.assign(r, { sigmaNs: num(m[1]), eqLo: num(m[2]), eqHi: num(m[3]) });
    m = s.match(/peak freq = ([\d.]+) MHz, -6 dB band = ([\d.]+)-([\d.]+) MHz \(fractional (\d+) %\)/);
    if (m) Object.assign(r, { simPeak: num(m[1]), simLo: num(m[2]), simHi: num(m[3]), simFrac: num(m[4]) });
  }
  return r;
}

export function parseStep2(lines) {
  const r = { counts: {} };
  for (const s of lines) {
    let m = s.match(/^\s*(point|wires|contrast)\s*:\s*(\d+) scatterers/);
    if (m) r.counts[m[1]] = parseInt(m[2], 10);
    m = s.match(/density (\d+)\/mm\^2 -> ~(\d+) scatterers per resolution cell/);
    if (m) Object.assign(r, { density: num(m[1]), perCell: num(m[2]) });
  }
  return r;
}

export function parseStep3(lines) {
  const phantoms = [];
  const files = [];
  let cur = null;
  for (const s of lines) {
    let m = s.match(/^== (\w+): (\d+) scatterers, (\d+) angle/);
    if (m) {
      cur = { name: m[1], scatterers: +m[2], nAngles: +m[3], angles: [] };
      phantoms.push(cur);
      continue;
    }
    m = s.match(/angle (\d+)\/(\d+) \(([+-][\d.]+) deg\) done in ([\d.]+) s, rf \((\d+), (\d+)\)/);
    if (m && cur) {
      cur.angles.push({ i: +m[1], deg: num(m[3]), sec: num(m[4]), nt: +m[5], nch: +m[6] });
      continue;
    }
    m = s.match(/saved data\/(\S+)\.npz\s+rf\((\d+), (\d+), (\d+)\)\s+\(([\d.]+) MB\)/);
    if (m) files.push({ name: m[1], shape: [+m[2], +m[3], +m[4]], mb: num(m[5]) });
  }
  return { phantoms, files };
}

// "POINT {" ... "}" blocks printed with json.dumps(indent=1)
export function parseJsonBlocks(lines) {
  const out = {};
  let label = null, buf = "", depth = 0;
  for (const s of lines) {
    if (label === null) {
      const m = s.match(/^([A-Z][A-Z ]*?) (\{.*)$/);
      if (!m) continue;
      label = m[1];
      buf = "";
      depth = 0;
      feed(m[2]);
    } else feed(s);
  }
  function feed(t) {
    buf += t + "\n";
    for (const ch of t) depth += ch === "{" ? 1 : ch === "}" ? -1 : 0;
    if (depth === 0) {
      try { out[label] = JSON.parse(buf); } catch { /* ignore broken block */ }
      label = null;
    }
  }
  return out;
}

export function parseStep6(lines) {
  const groups = [];
  let g = null, total = null;
  for (const s of lines) {
    let m = s.match(/^--- (T\d+) (.*)$/);
    if (m) { g = { id: m[1], title: m[2], checks: [] }; groups.push(g); continue; }
    m = s.match(/^(\d+)\/(\d+) checks passed/);
    if (m) { total = { passed: +m[1], of: +m[2] }; continue; }
    if (!g) continue;
    m = s.match(/^\[(PASS|FAIL)\]\s(.*?)\s+(-?\d+\.\d{3})\s+(\S*)\s*\(expected\s(\S+)\s\.\.\s(\S+)\)/);
    if (m) {
      g.checks.push({ status: m[1], name: m[2].trim(), value: num(m[3]), unit: m[4], lo: num(m[5]), hi: num(m[6]) });
      continue;
    }
    m = s.match(/^\[(PASS|FAIL)\] /);
    if (m) { g.checks.push({ status: m[1], name: s.slice(7, 62).trim(), info: s.slice(62).trim() }); continue; }
    m = s.match(/^\[SKIP\]\s(.*)$/);
    if (m) g.checks.push({ status: "SKIP", name: m[1] });
  }
  return { groups, total };
}
