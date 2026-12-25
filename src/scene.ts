export function scene(c: { is_day: number; weather_code: number }) {
  const night = !c.is_day,
    grey = c.weather_code >= 3;
  const colors = night
    ? ["#11183d", "#524889", "#a693d6"]
    : grey
      ? ["#36476d", "#7487b2", "#c4bfda"]
      : ["#4944a2", "#ad89e1", "#ffc68d"];
  const stars = Array.from(
    { length: 48 },
    (_, i) =>
      '<circle cx="' +
      ((i * 137) % 800) +
      '" cy="' +
      ((i * 71) % 169) +
      '" r="' +
      (0.6 + (i % 3) * 0.45) +
      '" fill="white" opacity=".6"/>',
  ).join("");
  const trees = Array.from({ length: 54 }, (_, i) => {
    const x = 535 + i * 5,
      y = 353 - (x - 535) * 0.28 + Math.sin(i * 0.32) * 5,
      f = 0.18 + ((i * 17) % 11) * 0.043 + (i > 41 ? 0.32 : 0);
    return (
      '<use href="#pine" transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      f +
      ')"/>'
    );
  }).join("");
  const rain = Array.from(
    { length: 65 },
    (_, i) =>
      '<path d="M' +
      ((i * 117) % 800) +
      " " +
      ((i * 63) % 290) +
      'l-5 14" stroke="#d5e8ff" opacity=".34"/>',
  ).join("");
  return `<svg class="scene" viewBox="0 0 800 350" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset=".55" stop-color="${colors[1]}"/><stop offset=".76" stop-color="${colors[2]}"/><stop offset="1" stop-color="#4e5695"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#fff0bd" stop-opacity=".65"/><stop offset="1" stop-color="#ffd5b5" stop-opacity="0"/></radialGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="${colors[2]}"/><stop offset="1" stop-color="#343779"/></linearGradient>
 <path id="pine" d="M0 0v-90L-12-58l6-3-13 28 9-4-16 29H26L10-37l9 4L6-61l6 3L0-90Z" fill="#101936"/></defs>
 <path fill="url(#sky)" d="M0 0h800v350H0z"/>${night ? stars : ""}
 <g id="celestial">
 <circle cx="615" cy="126" r="148" fill="url(#halo)"/>
 ${night ? '<path d="M618 74a45 45 0 1 0 43 63 48 48 0 0 1-43-63" fill="#f6f2ff"/>' : '<circle cx="615" cy="132" r="52" fill="#fff0c6" opacity="' + (grey ? 0.44 : 1) + '"/>'}
 </g><g fill="#ffeaff" opacity="${grey ? 0.42 : 0.19}"><path d="M315 118q83-12 126-5 41-16 77 1l77 5Z"/><path d="M548 156q46-13 84-6 40-17 95-6l73-13v27Z"/><path d="M684 64l116-19v21Z"/></g>
 <path fill="#695c9e" d="M110 250L407 145 489 186 520 169 634 217 712 161 800 129V280H0Z"/>
 <path fill="#454881" d="M0 215L295 167 449 212 495 199 578 233 652 222 776 166 800 167V274H0Z"/>
 <path fill="#303664" d="M0 240L246 194 387 223 426 218 537 249 663 235 800 185V283H0Z"/>
 <path fill="url(#water)" d="M0 251H800V350H0Z"/>
 <path d="M590 255h63m-85 6h78m-49 6h61m-85 7h58m-43 8h64m-105 8h73m-38 8h48" stroke="#fff0c7" opacity=".55" stroke-width="2"/>
 <path fill="#202953" d="M0 200L360 251 490 277 324 290 0 331ZM800 219l-52 8-105 40 157 14Z"/>
 <path fill="#101936" d="M800 271Q722 278 520 350H800Z"/>${trees}${c.weather_code >= 51 ? rain : ""}</svg>`;
}
