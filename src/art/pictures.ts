/**
 * Drawn picture cards for words that have no unmistakable emoji.
 * viewBox "0 0 100 100", no background card, no lettering.
 *
 * The test for every picture: would a small child shown only this picture say
 * exactly this word? So each one is a single plain object, drawn from its most
 * familiar side, with at most one helper (the ball beside the bat, the bucket
 * behind the mop).
 *
 * Soft-toy look: one chunky piece, a highlight patch, a shade patch, a darker
 * lower lip. No outlines; strokes are only ever shapes.
 */

const INK = '#4a4466';

const shadow = (cx: number, cy: number, rx: number, ry: number, opacity = 0.13): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${INK}" opacity="${opacity}"/>`;
/** A round-capped bar or curve used as a shape. */
const bar = (d: string, colour: string, w: number, extra = ''): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
/** A filled shape whose corners are softened with a stroke of its own colour. */
const soft = (d: string, colour: string, w: number): string =>
  `<path d="${d}" fill="${colour}" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round"/>`;
const f = (v: number): string => String(Math.round(v * 100) / 100);

/* ---------- igloo ---------- */
function igloo(): string {
  const seam = '#a9cbe6';
  return (
    // snowy ground
    '<ellipse cx="50" cy="80" rx="47" ry="8.500" fill="#dbe9f6"/>' +
    '<ellipse cx="44" cy="78.500" rx="34" ry="4" fill="#edf5fc"/>' +
    // dome: lip, face, highlight
    '<path d="M11 79A39 43 0 0 1 89 79Z" fill="#a9cbe6"/>' +
    '<path d="M11 75A39 41 0 0 1 89 75Z" fill="#cfe4f6"/>' +
    '<path d="M19.500 60A32 33 0 0 1 40 38.500Q28 46 25 61Z" fill="#e8f3fc"/>' +
    // ice blocks
    bar('M14.500 61Q50 65.500 85.500 61', seam, 2) +
    bar('M22.500 47.500Q50 51.500 77.500 47.500', seam, 2) +
    bar('M50 34.500V48.500M36.500 49.500V62.500M63.500 49.500V62.500M25 63.500V74M75 63.500V74', seam, 2) +
    // entrance tunnel: lip, arch, doorway
    '<path d="M33 80V64A17 17 0 0 1 67 64V80Z" fill="#a9cbe6"/>' +
    '<path d="M34.500 80V64A15.500 15.500 0 0 1 65.500 64V80Z" fill="#e3f0fa"/>' +
    '<path d="M41 80V66A9 9 0 0 1 59 66V80Z" fill="#6c84b8"/>' +
    '<path d="M41 80V66A9 9 0 0 1 50 57V80Z" fill="#7f97c8"/>'
  );
}

/* ---------- ink ---------- */
function ink(): string {
  const blue = '#3f4f9e';
  const deep = '#2f3c80';
  return (
    // the blot
    `<ellipse cx="73" cy="86.500" rx="17" ry="7.500" fill="${blue}"/>` +
    `<circle cx="58" cy="85" r="4.400" fill="${blue}"/><circle cx="88.500" cy="89" r="4" fill="${blue}"/>` +
    `<circle cx="84" cy="80.500" r="3.600" fill="${blue}"/><circle cx="66" cy="92.500" r="3.200" fill="${blue}"/><circle cx="79" cy="93" r="2.600" fill="${blue}"/>` +
    `<circle cx="95.500" cy="81.500" r="2.300" fill="${blue}"/><circle cx="93" cy="95" r="1.700" fill="${blue}"/><circle cx="90.500" cy="73.500" r="1.600" fill="${blue}"/>` +
    '<ellipse cx="80.500" cy="85" rx="4.500" ry="1.700" fill="#6d7dc8"/>' +
    // the bottle
    shadow(36, 90.500, 26, 3.400) +
    '<rect x="25" y="30" width="24" height="20" rx="4" fill="#bcd3ef"/>' +
    '<rect x="21.500" y="25" width="31" height="9.500" rx="4.700" fill="#8fa9d6"/>' +
    '<rect x="21.500" y="25" width="31" height="6.500" rx="3.250" fill="#a9c0e6"/>' +
    '<rect x="11" y="44" width="52" height="46" rx="12" fill="#a9c0e6"/>' +
    '<rect x="11" y="44" width="52" height="43" rx="12" fill="#d5e4f6"/>' +
    `<rect x="15" y="56" width="44" height="28" rx="8.500" fill="${deep}"/>` +
    `<rect x="15" y="56" width="44" height="25" rx="8.500" fill="${blue}"/>` +
    '<ellipse cx="37" cy="57.500" rx="19" ry="2.600" fill="#5868b6"/>' +
    '<rect x="15.500" y="49" width="5" height="30" rx="2.500" fill="#ffffff" opacity="0.6"/>' +
    // a plain paper label with one ink drop
    '<rect x="27" y="62" width="22" height="17" rx="4" fill="#fffaf0"/>' +
    `<path d="M38 65.500C41 69.500 41.800 71.500 41.800 72.800A3.800 3.800 0 0 1 34.200 72.800C34.200 71.500 35 69.500 38 65.500Z" fill="${blue}"/>` +
    // the dip pen: holder, metal collar, a big nib with ink on its tip
    bar('M96 14.500L82.200 54.500', '#d98566', 6.500) +
    bar('M95 12.500L81.200 52.500', '#f0a184', 6.500) +
    bar('M93.300 14L86 35.500', '#f9c3ad', 2) +
    bar('M81 53.500L78.800 60', '#b9b3d0', 8) +
    soft('M82.300 61.500L73.700 58.500L71 80Z', '#d6d1e6', 2.400) +
    soft('M76.300 72.300L71.700 70.700L71 80Z', blue, 2) +
    bar('M77.300 63.500L74.600 71', '#9892b6', 1.400)
  );
}

/* ---------- iguana ---------- */
function iguana(): string {
  const green = '#8fd49a';
  const light = '#bfe9bb';
  const deep = '#63b885';
  let crest = '';
  // soft spikes along the back, tallest at the shoulders
  const spikes: Array<[number, number, number]> = [
    [27, 53.500, 5],
    [34.500, 49.500, 6.500],
    [42.500, 47.200, 7.500],
    [50.500, 46.600, 8],
    [58.500, 47.200, 7.500],
    [66, 45, 6.500],
    [72.500, 39.500, 5.500],
  ];
  for (const [x, y, h] of spikes) crest += soft(`M${f(x - 3.6)} ${f(y + 3)}L${f(x - 1)} ${f(y - h)}L${f(x + 3.6)} ${f(y + 3)}Z`, deep, 2.4);
  return (
    shadow(48, 86.500, 38, 4) +
    // tail: long, curling, striped
    `<path d="M28 51C13 51 4.500 63 2.500 84C2.300 86.800 5 87.200 6.300 85C12 75.500 21 72 32 71Z" fill="${green}"/>` +
    bar('M19 55.500L22.500 60.500M11.500 62L16.500 66M6.800 71.500L12 73.800', deep, 2.600) +
    // far legs
    bar('M38 68L35 81', deep, 7) +
    bar('M62 68L66 81', deep, 7) +
    crest +
    // body: face, belly, shade
    `<ellipse cx="47" cy="60.500" rx="26" ry="13.500" fill="${green}"/>` +
    `<path d="M24 66Q47 80 70 66Q62 75.500 47 75Q32 75.500 24 66Z" fill="${light}"/>` +
    `<ellipse cx="38" cy="54" rx="9" ry="3.600" fill="${light}" opacity="0.8" transform="rotate(-8 38 54)"/>` +
    `<circle cx="44" cy="62" r="2.200" fill="${deep}" opacity="0.55"/><circle cx="52.500" cy="58" r="1.800" fill="${deep}" opacity="0.55"/><circle cx="34" cy="62.500" r="1.700" fill="${deep}" opacity="0.55"/>` +
    // throat flap
    '<path d="M68 55Q68.500 71.500 82 58Z" fill="#f6c177" stroke="#f6c177" stroke-width="3" stroke-linejoin="round"/>' +
    // head
    `<ellipse cx="77.500" cy="48" rx="14" ry="10.500" fill="${green}"/>` +
    `<ellipse cx="72.500" cy="43" rx="6" ry="2.600" fill="${light}" opacity="0.8" transform="rotate(-14 72.500 43)"/>` +
    bar('M82.500 53.500Q86.500 55 89.800 52', deep, 1.800) +
    `<circle cx="88.500" cy="46" r="1" fill="${deep}"/>` +
    '<circle cx="80" cy="45" r="4.400" fill="#ffffff"/><circle cx="80.600" cy="45.200" r="3.400" fill="#4a4466"/><circle cx="81.800" cy="44" r="1.200" fill="#ffffff"/>' +
    // near legs and feet
    bar('M33 68L28.500 80', green, 7.500) +
    `<ellipse cx="27" cy="82.500" rx="6.500" ry="3.200" fill="${green}"/>` +
    bar('M59 68L63.500 80', green, 7.500) +
    `<ellipse cx="66" cy="82.500" rx="6.500" ry="3.200" fill="${green}"/>`
  );
}

/* ---------- necklace ---------- */
function necklace(): string {
  // beads threaded along a deep U, spaced evenly by arc length
  const pt = (t: number): [number, number] => [50 + 35 * Math.cos(t), 10 + 58 * Math.sin(t)];
  const samples: Array<[number, number, number]> = [];
  let total = 0;
  let prev = pt(0);
  for (let i = 0; i <= 400; i += 1) {
    const p = pt((Math.PI * i) / 400);
    total += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    samples.push([p[0], p[1], total]);
    prev = p;
  }
  const count = 15;
  const colours = ['#f7a8cf', '#b99aee', '#8fd0f0'];
  const deeps = ['#e884b6', '#9a78dc', '#63b4e0'];
  let beads = '';
  for (let k = 0; k < count; k += 1) {
    if (k === (count - 1) / 2) continue; // the pendant hangs here
    const want = (total * (k + 0.5)) / count;
    const s = samples.find((q) => q[2] >= want) ?? samples[samples.length - 1]!;
    const c = k % 3;
    beads +=
      `<circle cx="${f(s[0])}" cy="${f(s[1] + 1.4)}" r="5.200" fill="${deeps[c]}"/>` +
      `<circle cx="${f(s[0])}" cy="${f(s[1])}" r="5.200" fill="${colours[c]}"/>` +
      `<circle cx="${f(s[0] - 1.7)}" cy="${f(s[1] - 1.8)}" r="1.500" fill="#ffffff" opacity="0.75"/>`;
  }
  return (
    bar('M15 10C15 52 34 68 50 68C66 68 85 52 85 10', '#e7c98f', 2) +
    beads +
    // pendant: gold loop and a heart
    '<circle cx="50" cy="69.500" r="4.200" fill="none" stroke="#f2b233" stroke-width="2.400"/>' +
    '<path d="M50 95.500C39.500 88.500 37 83 39 78.800C41 74.800 46.800 74.600 50 79.200C53.200 74.600 59 74.800 61 78.800C63 83 60.500 88.500 50 95.500Z" fill="#e2687a" stroke="#e2687a" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M50 93.500C39.500 86.500 37 81 39 76.800C41 72.800 46.800 72.600 50 77.200C53.200 72.600 59 72.800 61 76.800C63 81 60.500 86.500 50 93.500Z" fill="#f58a98" stroke="#f58a98" stroke-width="2" stroke-linejoin="round"/>' +
    '<ellipse cx="44.500" cy="78.500" rx="2.800" ry="1.800" fill="#fcc3c8" transform="rotate(-30 44.500 78.500)"/>'
  );
}

/* ---------- ostrich ---------- */
function ostrich(): string {
  const skin = '#f7bfa8';
  const skinDeep = '#e9a087';
  const plume = '#7f7a9c';
  const fluff = '#f1edf9';
  const fluffDeep = '#cdc5e4';
  return (
    shadow(46, 94, 25, 3.200) +
    // far leg, then near leg: very long, with a knee
    bar('M50 58L55.500 77L52 92.500H60', skinDeep, 4.800) +
    bar('M40 58L36.500 77L40.500 92.500H48.500', skin, 4.800) +
    // tail plumes
    `<circle cx="16" cy="44.500" r="8.500" fill="${fluffDeep}"/><circle cx="13.500" cy="52.500" r="6.500" fill="${fluffDeep}"/><circle cx="22" cy="37.500" r="6.500" fill="${fluffDeep}"/>` +
    `<circle cx="16" cy="42.500" r="8.500" fill="${fluff}"/><circle cx="13.500" cy="50.500" r="6.500" fill="${fluff}"/><circle cx="22" cy="35.500" r="6.500" fill="${fluff}"/>` +
    // neck: long and curved
    bar('M57 44C71 41 62.500 26 69.500 14', skinDeep, 7.800) +
    bar('M56.500 43C70 40 62 26 69 14', skin, 6.600) +
    // body: lip, face, wing with pale feather tips, highlight
    '<ellipse cx="39" cy="48.500" rx="24" ry="17" fill="#625d80"/>' +
    `<ellipse cx="39" cy="46" rx="24" ry="16.500" fill="${plume}"/>` +
    `<circle cx="25.500" cy="50.500" r="4.400" fill="${fluff}"/><circle cx="32.500" cy="54" r="4.200" fill="${fluff}"/><circle cx="40" cy="54.500" r="3.800" fill="${fluff}"/>` +
    '<path d="M21.500 46C25 35.500 45 33.500 53 43C49 54 31 57 21.500 46Z" fill="#9892b6"/>' +
    '<ellipse cx="35" cy="37" rx="8.500" ry="2.600" fill="#b3adcc" transform="rotate(-10 35 37)"/>' +
    // pale ruff where the neck meets the body
    `<circle cx="56" cy="41" r="4.600" fill="${fluff}"/><circle cx="59" cy="45.500" r="4" fill="${fluff}"/><circle cx="52.500" cy="38" r="3.600" fill="${fluff}"/>` +
    // head, beak, eye, a little tuft
    bar('M67 6L65.500 2.500M70 5V1.500M73 6L74.500 2.800', skinDeep, 1.800) +
    soft('M76 10L91 14.500L76 17.500Z', '#ffb35c', 2.600) +
    bar('M78.500 14.200L88.500 14.500', '#ea9440', 1.200) +
    `<circle cx="71" cy="12.500" r="8.200" fill="${skin}"/>` +
    '<circle cx="73.400" cy="10.800" r="3.700" fill="#ffffff"/><circle cx="74" cy="11" r="2.800" fill="#4a4466"/><circle cx="74.900" cy="10" r="1" fill="#ffffff"/>' +
    '<circle cx="68.500" cy="16" r="1.900" fill="#f59ab0" opacity="0.7"/>'
  );
}

/* ---------- pan ---------- */
function pan(): string {
  return (
    shadow(42, 79, 36, 5) +
    // handle: metal neck and a long wooden grip
    bar('M68 54L80 45.500', '#7e789f', 8) +
    bar('M79.500 48.400L95 37.800', '#d98566', 9) +
    bar('M79 46L94.500 35.400', '#f0a184', 9) +
    bar('M82 42.800L92 36', '#f9c3ad', 2) +
    // the pan: outside wall (lip), rim, inside, cooking surface, sheen
    '<ellipse cx="39" cy="63.500" rx="35" ry="19.500" fill="#625d80"/>' +
    '<ellipse cx="39" cy="57" rx="35" ry="19.500" fill="#aaa4c6"/>' +
    '<ellipse cx="39" cy="58" rx="31" ry="16.500" fill="#6f6a90"/>' +
    '<ellipse cx="39" cy="61" rx="27" ry="12.500" fill="#827da2"/>' +
    bar('M19 57Q23 50 33 47.500', '#a39dc0', 3)
  );
}

/* ---------- mat ---------- */
function mat(): string {
  return (
    // a hint of the door behind: pale, so the mat stays the subject
    '<rect x="27" y="3" width="46" height="48" rx="7" fill="#efe3cd"/>' +
    '<path d="M32 51V13.500Q32 8 37.500 8H62.500Q68 8 68 13.500V51Z" fill="#ffe4ad"/>' +
    '<path d="M37 45V18Q37 13 42 13H58Q63 13 63 18V45Z" fill="#ffedc8"/>' +
    '<circle cx="62.500" cy="32" r="2.400" fill="#f2b233"/>' +
    // the doorstep
    '<rect x="17" y="50" width="66" height="8" rx="4" fill="#d9cdb8"/>' +
    '<rect x="17" y="49" width="66" height="5.500" rx="2.750" fill="#ece2d0"/>' +
    // the mat lying in front: lip, face, border, bristle stripes, end fringes
    shadow(50, 94, 47, 3.400, 0.12) +
    soft('M20 64.500H80L93 91.500H7Z', '#d96a5e', 6) +
    soft('M20 61H80L93 87.500H7Z', '#f48f7e', 6) +
    bar('M24.500 64.500H75.500L86 84H14Z', '#fbc3b4', 2.400) +
    bar('M30 69H70M27.500 74.300H72.500M25 79.600H75', '#ffd972', 2.800) +
    bar('M8 68L4 74.500M12 62.500L9 67.500', '#f48f7e', 2.400) +
    bar('M92 68L96 74.500M88 62.500L91 67.500', '#f48f7e', 2.400)
  );
}

/* ---------- pot ---------- */
function pot(): string {
  const red = '#f08a8a';
  const deep = '#d96a72';
  const light = '#f8b3ae';
  return (
    shadow(50, 89.500, 34, 4) +
    // steam
    bar('M36 21Q31.500 16.500 36 12Q40.500 7.500 36 3', '#d5cfe8', 3.400) +
    bar('M64 21Q59.500 16.500 64 12Q68.500 7.500 64 3', '#d5cfe8', 3.400) +
    // two side handles
    bar('M22 56H12.500Q8 56 8 60.500Q8 65 12.500 65H22', '#7e789f', 5) +
    bar('M78 56H87.500Q92 56 92 60.500Q92 65 87.500 65H78', '#7e789f', 5) +
    // body: lip, face, shade, highlight
    `<path d="M19 48H81V74A14 14 0 0 1 67 88H33A14 14 0 0 1 19 74Z" fill="${deep}"/>` +
    `<path d="M19 46H81V70A14 14 0 0 1 67 84H33A14 14 0 0 1 19 70Z" fill="${red}"/>` +
    `<path d="M70 50H81V70A14 14 0 0 1 67 84H58Q71 78 70 50Z" fill="${deep}" opacity="0.5"/>` +
    `<rect x="25" y="54" width="5.500" height="19" rx="2.750" fill="${light}"/>` +
    // lid: dome, rim, knob
    `<path d="M22 45Q50 19 78 45Z" fill="${light}"/>` +
    `<path d="M58 30.500Q70 36 78 45H66Q64 36 58 30.500Z" fill="${red}" opacity="0.6"/>` +
    '<rect x="15.500" y="42" width="69" height="9" rx="4.500" fill="#7e789f"/>' +
    '<rect x="15.500" y="42" width="69" height="6" rx="3" fill="#aaa4c6"/>' +
    '<rect x="46.500" y="25" width="7" height="8" rx="2" fill="#7e789f"/>' +
    '<ellipse cx="50" cy="24" rx="8" ry="5" fill="#7e789f"/><ellipse cx="50" cy="22.800" rx="8" ry="4.400" fill="#aaa4c6"/>'
  );
}

/* ---------- top ---------- */
function top(): string {
  const mark = '#aaa4c6';
  return (
    shadow(52, 91.500, 22, 3.800) +
    // motion marks: it is spinning
    bar('M27 86.500Q51 97.500 77 86', mark, 2.800) +
    bar('M10 43Q8 57 17 68', mark, 3) +
    bar('M90 37Q94 51 87 62', mark, 3) +
    bar('M19 26.500Q14.500 30 13 35', mark, 2.600) +
    bar('M80.500 22Q85.500 25 87.500 30', mark, 2.600) +
    '<g transform="rotate(7 50 86)">' +
    // handle
    '<rect x="45.500" y="7" width="9" height="26" rx="4.500" fill="#f2b233"/>' +
    '<rect x="45.500" y="7" width="5" height="26" rx="2.500" fill="#ffd166"/>' +
    '<circle cx="50" cy="8.500" r="6" fill="#f2b233"/><circle cx="50" cy="7.500" r="6" fill="#ffd166"/><circle cx="48" cy="5.600" r="1.800" fill="#fff1c9"/>' +
    // body: face, shade side, bands, highlight
    '<path d="M19 45C19 29 81 29 81 45C81 60 58 70 50 86C42 70 19 60 19 45Z" fill="#6fb4ee"/>' +
    '<path d="M70 33.500Q81 37.500 81 45C81 60 58 70 50 86C60 68 73 60 70 33.500Z" fill="#4792d6" opacity="0.55"/>' +
    '<path d="M19.300 43Q50 53 80.700 43V49.500Q50 60.500 19.800 49.500Z" fill="#ffd166"/>' +
    '<path d="M27 59.500Q50 68 73 59.500L68.500 64.500Q50 72 31.500 64.500Z" fill="#f7a8cf"/>' +
    '<ellipse cx="35" cy="38" rx="8" ry="3.200" fill="#b5dbf8" transform="rotate(-16 35 38)"/>' +
    '<circle cx="50" cy="86" r="2.800" fill="#7e789f"/>' +
    '</g>'
  );
}

/* ---------- mop ---------- */
function mop(): string {
  const yarn = '#dfe7f7';
  const yarnDeep = '#b4c3e6';
  let strands = '';
  for (let i = 0; i < 8; i += 1) {
    const x0 = 27 + i * 2.7;
    const x1 = 9 + i * 7.2;
    const bend = (i - 3.5) * -1.6;
    strands += bar(`M${f(x0)} 64Q${f((x0 + x1) / 2 + bend)} 78 ${f(x1)} ${f(88 + (i % 2) * 2.5)}`, i % 2 === 0 ? yarn : yarnDeep, 6.4);
  }
  return (
    shadow(50, 93, 44, 3.600, 0.12) +
    // the bucket behind: handle, body, shade, rim
    bar('M61 57Q77 30 93 57', '#9892b6', 3.200) +
    '<path d="M59 58H95L91 88.500Q90.600 92 87 92H67Q63.400 92 63 88.500Z" fill="#6fb4ee"/>' +
    '<path d="M84 58H95L91 88.500Q90.600 92 87 92H80Q85 78 84 58Z" fill="#4792d6" opacity="0.55"/>' +
    '<rect x="56.500" y="53.500" width="41" height="8" rx="4" fill="#4d9ade"/>' +
    '<rect x="56.500" y="53.500" width="41" height="5.500" rx="2.750" fill="#a9d3f6"/>' +
    // the mop: pole, yarn head, collar
    bar('M17.500 6.500L36.500 61', '#c98f69', 6) +
    bar('M16.500 5.500L35.500 60', '#e3b189', 5) +
    bar('M17.500 9L28 39', '#f1cba8', 1.600) +
    strands +
    bar('M11 86L13.500 80M25.500 88L27 81.500M40 89L40 82.500M54.500 88L53 82', '#ffffff', 2, ' opacity="0.7"') +
    '<ellipse cx="37" cy="64.500" rx="13.500" ry="6" fill="#7e789f"/>' +
    '<ellipse cx="37" cy="62.800" rx="13.500" ry="5.400" fill="#9892b6"/>' +
    '<ellipse cx="33" cy="61.400" rx="6" ry="1.600" fill="#c9c4de"/>'
  );
}

/* ---------- cup ---------- */
function cup(): string {
  const teal = '#7fd3d6';
  const deep = '#55b4bd';
  const light = '#b9ebe9';
  return (
    shadow(46, 88.500, 27, 4) +
    // handle
    bar('M66 42Q89 40 87.500 55Q86 68.500 63 66', deep, 8) +
    bar('M66 40Q89 38 87.500 53Q86 66.500 63 64', teal, 8) +
    // body: lip, face, shade, band, highlight
    `<path d="M20 29H72L68 76Q67 87 56 87H36Q25 87 24 76Z" fill="${deep}"/>` +
    `<path d="M20 26H72L68 72Q67 83 56 83H36Q25 83 24 72Z" fill="${teal}"/>` +
    `<path d="M61 30H72L68 72Q67 83 56 83H49Q60 76 61 30Z" fill="${deep}" opacity="0.5"/>` +
    `<path d="M22.300 52H69.700L68.900 61H23.100Z" fill="#fff7ea"/>` +
    `<rect x="26.500" y="33" width="5.500" height="15" rx="2.750" fill="${light}"/>` +
    // rim and the dark inside
    `<ellipse cx="46" cy="27" rx="26" ry="7" fill="${light}"/>` +
    `<ellipse cx="46" cy="27.500" rx="22" ry="4.800" fill="${deep}"/>`
  );
}

/* ---------- fan ---------- */
function fan(): string {
  const blade = (deg: number): string =>
    `<g transform="rotate(${deg} 46 37)">` +
    '<path d="M46 37C36 30 34 14 44 11C56 9 58 26 46 37Z" fill="#6fb4ee"/>' +
    '<path d="M46 37C43 28 44 16 50 12C56 16 54 28 46 37Z" fill="#9dcdf4"/>' +
    '</g>';
  let wires = '';
  for (let i = 0; i < 12; i += 1) {
    const a = (i * 30 * Math.PI) / 180;
    wires += `M${f(46 + 8 * Math.cos(a))} ${f(37 + 8 * Math.sin(a))}L${f(46 + 28.5 * Math.cos(a))} ${f(37 + 28.5 * Math.sin(a))}`;
  }
  return (
    shadow(46, 93, 26, 3.400) +
    // base and pole
    '<ellipse cx="46" cy="90" rx="23" ry="5.500" fill="#7e789f"/>' +
    '<ellipse cx="46" cy="88" rx="23" ry="5" fill="#aaa4c6"/>' +
    '<rect x="42.500" y="62" width="7" height="27" rx="3.500" fill="#9892b6"/>' +
    '<rect x="42.500" y="62" width="3" height="27" rx="1.500" fill="#c9c4de"/>' +
    // round guard: lip ring, back disc, ring
    '<circle cx="46" cy="39" r="31" fill="#7e789f"/>' +
    '<circle cx="46" cy="37" r="31" fill="#aaa4c6"/>' +
    '<circle cx="46" cy="37" r="26.500" fill="#e4edf9"/>' +
    blade(0) +
    blade(120) +
    blade(240) +
    bar(wires, '#b9b3d0', 1.300, ' opacity="0.85"') +
    '<circle cx="46" cy="37" r="17" fill="none" stroke="#b9b3d0" stroke-width="1.300" opacity="0.85"/>' +
    '<circle cx="46" cy="38" r="7.500" fill="#f2b233"/><circle cx="46" cy="37" r="7.500" fill="#ffd166"/><circle cx="43.800" cy="34.800" r="2" fill="#fff1c9"/>' +
    // moving air
    bar('M83 24Q89 22 95 24.500M85 37Q91 35 97 37.500M83 50Q89 48 95 50.500', '#aaa4c6', 3)
  );
}

/* ---------- bat (and ball) ---------- */
function bat(): string {
  // one silhouette: knob, thin handle, taper, fat barrel
  const pieces = (wood: string): string =>
    `<circle cx="13" cy="85" r="6.200" fill="${wood}"/>` +
    bar('M15 83L44 54', wood, 7) +
    `<path d="M46.300 56.700L41.300 51.700L48.200 38.200L61.800 51.800Z" fill="${wood}"/>` +
    bar('M55 45L80 20', wood, 19);
  return (
    shadow(72, 90, 17, 3.200) +
    `<g transform="translate(1.600 2.600)">${pieces('#cf956c')}</g>` +
    pieces('#ebbd90') +
    bar('M51.500 39.500L75.500 15.500', '#f7dcbc', 3.400) +
    // grip tape
    bar('M17.500 80.500L31 67', '#6fb4ee', 7.600) +
    bar('M20.500 80L23 82.500M25 75.500L27.500 78M29.500 71L32 73.500', '#4d9ade', 1.600) +
    // the ball: lip, face, shade, soft red stitching
    '<circle cx="72" cy="74.500" r="15" fill="#cfcae2"/>' +
    '<circle cx="72" cy="72" r="15" fill="#ffffff"/>' +
    '<path d="M86.500 68A15 15 0 0 1 66 85.700A19 19 0 0 0 86.500 68Z" fill="#dedaec"/>' +
    bar('M61.500 62Q69 70 63 82.500', '#f08a8a', 1.800) +
    bar('M81.500 60.500Q75.500 70.500 83 81.500', '#f08a8a', 1.800) +
    bar('M62.500 66L66 65M63.500 71.500L67.500 71.500M62.800 77L66.500 78M81.500 65.500L78 64.500M80.500 71L76.800 71M82.500 76.500L79 77.500', '#f08a8a', 1.400)
  );
}

const DRAW: Record<string, () => string> = { igloo, ink, iguana, necklace, ostrich, pan, mat, pot, top, mop, cup, fan, bat };

/** Drawn picture cards for words with no unmistakable emoji, viewBox "0 0 100 100". Null when unknown. */
export function pictureSvg(artId: string): string | null {
  const draw = Object.prototype.hasOwnProperty.call(DRAW, artId) ? DRAW[artId] : undefined;
  if (!draw) return null;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${draw()}</svg>`;
}
