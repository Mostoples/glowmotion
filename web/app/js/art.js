// One icon family: 24 px grid, 1.6 px stroke, round caps, one solid "spark" detail where it helps.
const P = {
  home: '<path d="M4 11.2 12 4l8 7.2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M9 15.2c1.8 1.5 4.2 1.5 6 0"/>',
  biomarkers: '<path d="M3 12.5h3.6L9 6.2l4 12 2.6-7.6 1 1.9H21"/>',
  play: '<path d="M14.6 3.2 20.8 9.4M7.9 9.9l6.2 6.2M14.6 3.2 7.9 9.9l6.2 6.2 6.7-6.7M9.6 14.4 4 20"/>',
  glimo: '<path d="M4 11.5C4 7.4 7.6 4.5 12 4.5s8 2.9 8 7-3.6 7-8 7c-.9 0-1.8-.1-2.6-.4L5 20l.9-3.6A6.6 6.6 0 0 1 4 11.5z"/><path d="M9.3 10.6v1.6M14.7 10.6v1.6"/>',
  circle: '<circle cx="12" cy="12" r="2.6"/><path d="M12 3.6a8.4 8.4 0 0 1 7.6 4.8M20.3 13a8.4 8.4 0 0 1-5 6.7M9.4 20A8.4 8.4 0 0 1 4 9.4"/><circle class="dot" cx="7" cy="5.3" r="1.5"/><circle class="dot" cx="20.4" cy="10.6" r="1.1"/><circle class="dot" cx="12.4" cy="20.4" r="1.3"/>',
  full: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
  unfull: '<path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M20 9h-3.5A1.5 1.5 0 0 1 15 7.5V4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20"/>',
  gear: '<path d="M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7"/><circle cx="14" cy="7.5" r="2.6"/><circle cx="10" cy="16.5" r="2.6"/>',
  heart: '<path d="M12 19.5S4 14.9 4 9.4A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 8 1.8c0 5.5-8 10.1-8 10.1z"/>',
  wave: '<path d="M4 9v6M8 6v12M12 9.5v5M16 4.5v15M20 9v6"/>',
  moon: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.5 6.5 0 0 0 9.7 9.7z"/>',
  step: '<path d="M4 17.5h4l3-5h4l4.5-6"/><path d="M15.5 6h4v4"/>',
  drop: '<path d="M12 4s6 6.2 6 10.2a6 6 0 0 1-12 0C6 10.2 12 4 12 4z"/><path d="M9.3 14.5A2.8 2.8 0 0 0 12 17"/>',
  thermo: '<path d="M10 13.6V6a2 2 0 1 1 4 0v7.6a4 4 0 1 1-4 0z"/><path d="M12 10v6.5"/>',
  stick: '<path d="M9.5 3.5h5v10h-5zM8.8 13.5h6.4l-.6 7h-5.2z"/><circle class="dot" cx="12" cy="16.4" r=".9"/>',
  watch: '<rect x="6.5" y="6.5" width="11" height="11" rx="3.2"/><path d="M9 6.5 9.6 3h4.8l.6 3.5M9 17.5l.6 3.5h4.8l.6-3.5M19.5 11v2"/>',
  bolt: '<path d="M13 3.5 5.5 13.5H11l-1 7 8.5-11H13z"/>', calm: '<path d="M3.5 9c2.8-2.6 5.6-2.6 8.5 0s5.7 2.6 8.5 0M3.5 15c2.8-2.6 5.6-2.6 8.5 0s5.7 2.6 8.5 0"/>',
  sound: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6"/>', mute: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', chev: '<path d="m9 5 7 7-7 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>', pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>', phone: '<path d="M7.5 4H5a1.5 1.5 0 0 0-1.5 1.6C4 13.8 10.2 20 18.4 20.5A1.5 1.5 0 0 0 20 19v-2.5l-4-1.7-1.8 1.9a11 11 0 0 1-6.9-6.9l1.9-1.8z"/>',
  down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.3 11v5M13.7 11v5"/>', eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  up: '<path d="M12 5v14M6 11l6-6 6 6"/>', dn: '<path d="M12 5v14M6 13l6 6 6-6"/>', spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l1.8 1.8M15.2 15.2 17 17M17 7l-1.8 1.8M8.8 15.2 7 17"/>',
  family: '<path d="M4 19c0-3 2-5 4.5-5S13 16 13 19M13.5 14.5c.7-.6 1.5-1 2.5-1 2.3 0 4 1.9 4 4.5"/><circle cx="8.5" cy="8.5" r="2.8"/><circle cx="16" cy="9.5" r="2.1"/>',
  care: '<path d="M6 4v5a4 4 0 0 0 8 0V4M10 13v2.5a4 4 0 0 0 8 0V13"/><circle cx="18" cy="10.7" r="2.2"/>',
  friend: '<path d="M4.5 19.5c0-3.7 3.3-6 7.5-6s7.5 2.3 7.5 6"/><circle cx="12" cy="8" r="3.6"/>', bt: '<path d="m7 7.5 10 9L12 21V3l5 4.5-10 9"/>', table: '<path d="M4 6h16M4 12h16M4 18h16M10 6v12"/>',
};
export const icon = (n, s = 24) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[n]}</svg>`;

// Glimo: firefly spirit, ink-violet body, cyan-violet wings, amber tummy, light stick raised in the right hand.
let uid = 0;
export const glimo = (cls = '', u = ++uid) => `<svg class="glimo ${cls}" viewBox="-8 0 200 210" role="img" aria-label="Glimo, a friendly firefly">
<defs><radialGradient id="gm-b${u}" cx=".38" cy=".25" r=".95"><stop offset="0" stop-color="#8b74ea"/><stop offset=".45" stop-color="#4c3a9c"/><stop offset="1" stop-color="#261a58"/></radialGradient>
<radialGradient id="gm-t${u}" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#fff6d8"/><stop offset=".45" stop-color="#ffd06a"/><stop offset="1" stop-color="#f59a2e"/></radialGradient>
<linearGradient id="gm-w${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cf0ff" stop-opacity=".95"/><stop offset="1" stop-color="#7c5cff" stop-opacity=".55"/></linearGradient>
<linearGradient id="gm-s${u}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--la)"/><stop offset=".5" stop-color="var(--lb)"/><stop offset="1" stop-color="var(--lc)"/></linearGradient>
<radialGradient id="gm-f${u}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#e6e0fa"/><stop offset=".6" stop-color="#c3b9e8"/><stop offset="1" stop-color="#9688cc"/></radialGradient><linearGradient id="gm-e${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120b26"/><stop offset=".6" stop-color="#1c1240"/><stop offset="1" stop-color="#4a359c"/></linearGradient><radialGradient id="gm-h${u}"><stop offset="0" stop-color="#ffc24b" stop-opacity=".55"/><stop offset="1" stop-color="#ffc24b" stop-opacity="0"/></radialGradient></defs>
<g transform="matrix(-1 0 0 1 184 0)"><circle class="gm-halo" cx="92" cy="158" r="62" fill="url(#gm-h${u})"/>
<g class="gm-wl"><ellipse cx="42" cy="136" rx="30" ry="19" transform="rotate(28 42 136)" fill="url(#gm-w${u})"/></g><g class="gm-wr"><ellipse cx="139" cy="141" rx="26" ry="17" transform="rotate(-24 139 141)" fill="url(#gm-w${u})"/></g>
<g transform="rotate(16 163 120)"><rect x="154" y="38" width="18" height="64" rx="7" fill="url(#gm-s${u})"/><rect x="160" y="45" width="5" height="50" rx="2.5" fill="#fff" opacity=".85"/><rect x="152" y="101" width="22" height="5" rx="2.5" fill="#bff6ff"/><rect x="153" y="106" width="20" height="14" rx="3" fill="#dcdce8"/><rect x="154" y="120" width="18" height="20" rx="3" fill="#17141f"/><path d="M154 125h18M154 130h18M154 135h18" stroke="#3b3748" stroke-width="1.6"/><rect x="154" y="140" width="18" height="7" rx="3" fill="#dcdce8"/></g>
<rect x="58" y="112" width="68" height="78" rx="33" fill="url(#gm-b${u})"/><ellipse cx="92" cy="158" rx="22" ry="21" fill="url(#gm-t${u})"/>
<ellipse cx="74" cy="192" rx="14" ry="9" fill="#33246f"/><ellipse cx="110" cy="192" rx="14" ry="9" fill="#33246f"/>
<path d="M118 138c14 4 25 1 34-8" stroke="#4c3a9c" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M64 138c-9 4-13 11-13 20" stroke="#4c3a9c" stroke-width="14" stroke-linecap="round" fill="none"/>
<path d="M68 30C64 18 56 13 48 13M114 30c4-12 12-17 20-17" stroke="#6b55cc" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="46" cy="13" r="8" fill="#ffd06a"/><circle cx="136" cy="13" r="8" fill="#ffd06a"/>
<rect x="33" y="24" width="118" height="100" rx="48" fill="url(#gm-b${u})"/><path d="M52 50c8-11 20-16 32-17" stroke="#fff" stroke-opacity=".32" stroke-width="6" stroke-linecap="round" fill="none"/>
<path d="M92 48c6-6 17-8 27-6 14 3 23 15 23 32 0 24-20 38-50 38S42 98 42 74c0-17 9-29 23-32 10-2 21 0 27 6z" fill="url(#gm-f${u})" stroke="#261a58" stroke-width="2.5"/>
<g class="gm-eyes"><ellipse cx="70" cy="78" rx="9.5" ry="14" fill="url(#gm-e${u})"/><ellipse cx="72.5" cy="72" rx="3.6" ry="4.4" fill="#fff"/><circle cx="67.5" cy="85" r="2" fill="#fff"/><ellipse cx="114" cy="78" rx="9.5" ry="14" fill="url(#gm-e${u})"/><ellipse cx="116.5" cy="72" rx="3.6" ry="4.4" fill="#fff"/><circle cx="111.5" cy="85" r="2" fill="#fff"/></g><path d="M83 94c5 6 13 6 18 0" stroke="#2a1c5e" stroke-width="3.6" stroke-linecap="round" fill="none"/><ellipse cx="56" cy="95" rx="7" ry="5" fill="#e8649f" opacity=".7"/><ellipse cx="128" cy="95" rx="7" ry="5" fill="#e8649f" opacity=".7"/></g></svg>`;

// Glow ring: the light tube bent into a circle, one arc per weekly session.
export function ring(done, target) {
  const u = ++uid;
  const R = 104, C = 130, gap = 17, seg = 360 / target, pt = (a) => [C + R * Math.sin(a * Math.PI / 180), C - R * Math.cos(a * Math.PI / 180)].map((n) => n.toFixed(2)).join(' ');
  let t = '', g = '', c = '';
  for (let i = 0; i < target; i++) {
    const a = i * seg + gap / 2, b = (i + 1) * seg - gap / 2, d = `M${pt(a)}A${R} ${R} 0 0 1 ${pt(b)}`, on = i < done;
    t += `<path class="rt" d="${d}"/><path class="rte" d="${d}"/>`;
    if (on) { g += `<path pathLength="100" style="--i:${i}" class="rl" stroke="url(#rg${u})" d="${d}"/>`; c += `<path pathLength="100" style="--i:${i}" class="rc" d="${d}"/>`; }
  }
  return `<svg class="ring" viewBox="0 0 260 260" aria-hidden="true"><defs>
  <linearGradient id="rg${u}" x1="40" y1="220" x2="225" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--la)"/><stop offset=".5" stop-color="var(--lb)"/><stop offset="1" stop-color="var(--lc)"/></linearGradient>
  <filter id="rb${u}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="13"/></filter><filter id="rs${u}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
  ${t}<g filter="url(#rb${u})" opacity=".75">${g}</g>${g}<g filter="url(#rs${u})">${c}</g></svg>`;
}
