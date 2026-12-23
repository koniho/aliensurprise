import { FLOOR } from './motion.js'
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const palm = `<g id="palm"><path d="M0 370Q95 180 0 0" fill="none" stroke="#865035" stroke-width="31"/>
${repeat(6, (i) => `<path transform="rotate(${i * 55 - 68})" fill="${i % 2 ? '#219369' : '#43bb65'}" d="M0 0 Q105 -110 220 12 L150 -5 157 -18 139 -6 93 -11 103 -24 79 -10 Q41 -14 0 0"/>`)}
<circle r="18" fill="#804332"/></g>`
const beach = `<rect width="3000" x="-1500" height="800" fill="url(#sky)"/>
<g fill="#fffde8" opacity=".9">${repeat(7, (i) => `<path transform="translate(${i * 335 - 1100} ${100 + (i % 3) * 82})" d="M0 0q5 -32 44 -23a46 46 0 0 1 87 -10q36 -15 46 15q40 -2 48 18Z"/>`)}</g>
<path fill="#459e95" d="M-900 420L-535 249 -420 310 -255 235Q-235 222 -210 259L-45 420 280 316 360 340 515 200 900 420Z"/>
<path fill="#54bc75" d="M-870 425Q-540 170 -190 357T420 310L850 425Z"/>
<rect y="410" x="-1500" width="3000" height="200" fill="#12bcce"/>
<path d="M-1500 563Q-310 493 0 540T1500 505V800H-1500Z" stroke="#ebffef" stroke-width="13" fill="#ffdf94"/>
<g stroke="#afffff" stroke-linecap="round" stroke-width="5">${repeat(40, (i) => `<path d="M${((i * 191) % 1600) - 800} ${425 + ((i * 37) % 94)}h${12 + (i % 4) * 20}"/>`)}</g>
<use href="#palm" transform="translate(-290 170) scale(-1 1)"/><use href="#palm" transform="translate(330 230) scale(.85)"/>`
const resort = (width) =>
  beach +
  [-1, 1]
    .map(
      (s) =>
        `<g transform="translate(${s * Math.min(246, width * 0.39)} 436) scale(${Math.min(1, width / 612)}) rotate(${s * 14})"><path stroke="#95552e" stroke-width="12" d="M0 0v171"/><path fill="#ff6257" d="M-153 0Q-20 -163 153 0Z"/><path fill="#fff9d1" d="M-64 0Q-20 -163 64 0Z"/><rect x="-108" y="145" width="218" height="28" rx="14" fill="#fff6cc"/></g>`,
    )
    .join('')
const ship = (
  width,
) => `<rect x="-1500" width="3000" height="800" fill="#445783"/>
<rect x="${-Math.min(520, width * 0.45)}" y="45" width="${Math.min(1040, width * 0.9)}" height="518" rx="94" fill="#201650" stroke="#99ddff" stroke-width="30"/>
${repeat(104, (i) => `<circle cx="${(((i * 97) % 860) - 430) * Math.min(1, width / 1320)}" cy="${((i * 151) % 430) + 92}" r="${(i % 4) + 1}" fill="white"/>`)}
<g fill="#8491ec" opacity=".64" transform="translate(${-Math.min(196, width * 0.22)} 211) rotate(-24)">
<path d="M16 -61A63 63 0 1 0 52 44A60 60 0 0 1 16 -61Z"/>
<path fill="#ffe996" d="M42 -46L47 -29 60 -24 47 -20 42 -2 37 -20 24 -24 37 -29Z"/></g>
${repeat(25, (i) => `<rect x="${i * 70 - 840}" y="606" width="46" height="19" rx="9" fill="${i % 2 ? '#34ffdd' : '#f597fc'}"/>`)}`
export function room(level) {
  const width = (800 * innerWidth) / innerHeight
  const floorY = 800 - FLOOR
  document.querySelector('#room').innerHTML =
    `<svg width="100%" height="100%" viewBox="${(-400 * innerWidth) / innerHeight} 0 ${(800 * innerWidth) / innerHeight} 800" preserveAspectRatio="none">
<defs>${palm}

${[
  ['sky', '#45cafa', '#fffbd4'],
  ['table', '#ffcc80', '#dc7240'],
]
  .map(
    ([id, a, b]) =>
      `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`,
  )
  .join('')}</defs>
${(level === 1 ? resort : ship)(width)}
<rect x="-1500" width="3000" y="648" height="300" fill="${level === 2 ? '#637db3' : 'url(#table)'}"/>
<path d="M-1500 648h3000" stroke="${level === 2 ? '#5bfaff' : '#ffe197'}" stroke-width="11"/>
<g fill="none" stroke="#482b57" stroke-width="3" opacity=".2">
${repeat(23, (i) => `<path d="M${(i - 11) * 135} 654L${(i - 11) * 176} 800"/>`)}
<path d="M-1500 688h3000M-1500 ${floorY}h3000"/></g>
<path d="M-1500 ${floorY + 3}h3000" stroke="${level === 2 ? '#b9e5ff' : '#ffdc8a'}" stroke-width="3" opacity=".65"/>
<ellipse cy="${floorY}" rx="${Math.min(156, width * 0.37)}" ry="24" fill="#481643" opacity=".18"/></svg>`
}
