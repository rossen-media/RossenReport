// Animated illustrations: inline SVG, moved by CSS (rr.css, "ILLUSTRATIONS").
// Each loops only while on screen (rr.js adds .play) and holds still for
// people who ask for reduced motion. Sticker style: navy outline, brand fills.
const N = '#0a2c6b', Y = '#ffd400', B = '#2458c6', R = '#e0303f', G = '#16834b', W = '#fff';
const S = `stroke="${N}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

const svg = (name, body, view = '0 0 120 120') =>
    `<svg class="anim anim-${name}" viewBox="${view}" aria-hidden="true" focusable="false">${body}</svg>`;

const A = {
    // A gift box: the lid pops open and deals fly out.
    box: () => svg('box', `
        <ellipse class="sh" cx="60" cy="108" rx="38" ry="5" fill="${N}" opacity=".18"/>
        <g class="pops">
            <g class="p1"><rect x="40" y="52" width="18" height="12" rx="3" fill="${Y}" ${S} stroke-width="3"/><text x="49" y="61.5" font-size="8" font-weight="900" text-anchor="middle" fill="${N}" font-family="Arial">$</text></g>
            <g class="p2"><path d="M62 50l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L53 57l6-1z" fill="${W}" ${S} stroke-width="3"/></g>
            <g class="p3"><circle cx="74" cy="56" r="7" fill="${R}" ${S} stroke-width="3"/><text x="74" y="59" font-size="8" font-weight="900" text-anchor="middle" fill="${W}" font-family="Arial">%</text></g>
        </g>
        <rect x="24" y="60" width="72" height="44" rx="4" fill="${B}" ${S}/>
        <rect x="54" y="60" width="12" height="44" fill="${Y}" ${S} stroke-width="3"/>
        <g class="lid">
            <rect x="18" y="46" width="84" height="16" rx="4" fill="${B}" ${S}/>
            <rect x="54" y="46" width="12" height="16" fill="${Y}" ${S} stroke-width="3"/>
            <path d="M60 46c-6-12-20-12-18-4 1 4 10 5 18 4zm0 0c6-12 20-12 18-4-1 4-10 5-18 4z" fill="${Y}" ${S} stroke-width="3"/>
        </g>`),

    // A stopwatch: the hand ticks round, the button clicks.
    watch: () => svg('watch', `
        <ellipse class="sh" cx="60" cy="110" rx="30" ry="4" fill="${N}" opacity=".18"/>
        <g class="body">
            <rect class="btn" x="53" y="10" width="14" height="10" rx="3" fill="${R}" ${S} stroke-width="3"/>
            <rect x="56" y="18" width="8" height="8" fill="${N}"/>
            <path d="M88 30l6-6" ${S} stroke-width="5"/>
            <circle cx="60" cy="66" r="40" fill="${Y}" ${S}/>
            <circle cx="60" cy="66" r="31" fill="${W}" ${S} stroke-width="3"/>
            <g stroke="${N}" stroke-width="3" stroke-linecap="round"><path d="M60 39v6M60 87v6M33 66h6M81 66h6"/></g>
            <path class="sweep" d="M60 66V40a26 26 0 0 1 22.5 13z" fill="${R}" opacity=".25"/>
            <g class="hand"><path d="M60 66V42" stroke="${R}" stroke-width="4" stroke-linecap="round"/></g>
            <circle cx="60" cy="66" r="4.5" fill="${N}"/>
        </g>
        <g class="tk" stroke="${N}" stroke-width="3" stroke-linecap="round"><path d="M14 40l-6-4M12 56H5M100 22l5-5"/></g>`),

    // A sneaker running: bobbing stride, speed lines, dust.
    shoe: () => svg('shoe', `
        <g class="lines" stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M6 56h16M2 68h14M8 80h12"/></g>
        <g class="dust" fill="${N}" opacity=".2"><circle cx="18" cy="98" r="6"/><circle cx="8" cy="94" r="4"/></g>
        <ellipse class="sh" cx="66" cy="106" rx="36" ry="4.5" fill="${N}" opacity=".18"/>
        <g class="shoe">
            <path d="M26 86c0-14 4-34 18-36l10 0c4 8 12 13 24 15l20 5c8 2 12 8 11 16z" fill="${B}" ${S}/>
            <path d="M24 86h86c0 7-3 10-10 10H32c-6 0-8-4-8-10z" fill="${W}" ${S}/>
            <path d="M42 72c14 2 30 2 44-6" fill="none" stroke="${Y}" stroke-width="6" stroke-linecap="round"/>
            <g stroke="${W}" stroke-width="3" stroke-linecap="round"><path d="M56 54l6 4M60 50l6 4M64 47l6 4"/></g>
            <path d="M44 50v-6c0-3 3-4 6-4h4" fill="none" ${S} stroke-width="3"/>
        </g>`),

    // A cart rolling: wheels spin, goods jiggle.
    cart: () => svg('cart', `
        <g class="lines" stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M4 60h12M2 74h10"/></g>
        <ellipse class="sh" cx="64" cy="110" rx="40" ry="4" fill="${N}" opacity=".18"/>
        <g class="cartb">
            <g class="goods"><rect x="40" y="34" width="20" height="22" rx="3" fill="${Y}" ${S} stroke-width="3"/><circle cx="74" cy="44" r="11" fill="${R}" ${S} stroke-width="3"/><rect x="58" y="26" width="10" height="30" rx="3" fill="${G}" ${S} stroke-width="3"/></g>
            <path d="M14 30h12l10 52h58l10-34H30" fill="${W}" ${S}/>
            <path d="M33 56h64M36 70h56" stroke="${N}" stroke-width="3"/>
        </g>
        <g class="wh w1"><circle cx="44" cy="96" r="9" fill="${N}"/><path d="M44 89v14M37 96h14" stroke="${W}" stroke-width="2.5"/></g>
        <g class="wh w2"><circle cx="86" cy="96" r="9" fill="${N}"/><path d="M86 89v14M79 96h14" stroke="${W}" stroke-width="2.5"/></g>`),

    // Prices crashing: the line drops, the tag swings.
    crash: () => svg('crash', `
        <path class="graph" d="M10 26l22 14 14-6 20 26 14-6 26 38" fill="none" stroke="${R}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/>
        <path class="head" d="M94 92l14 2-2-14" fill="none" stroke="${R}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="tag"><path d="M34 70h30l12 12-12 12H34z" fill="${Y}" ${S}/><circle cx="64" cy="82" r="3" fill="${N}"/><text x="48" y="87" font-size="13" font-weight="900" text-anchor="middle" fill="${N}" font-family="Arial">50%</text></g>`),

    // Lowest price: a magnifier sweeps across tags.
    find: () => svg('find', `
        <g class="tags"><rect x="12" y="66" width="28" height="18" rx="4" fill="${W}" ${S} stroke-width="3"/><rect x="46" y="66" width="28" height="18" rx="4" fill="${Y}" ${S} stroke-width="3"/><rect x="80" y="66" width="28" height="18" rx="4" fill="${W}" ${S} stroke-width="3"/>
            <text x="60" y="79" font-size="10" font-weight="900" text-anchor="middle" fill="${N}" font-family="Arial">$9</text></g>
        <g class="glass"><circle cx="40" cy="58" r="20" fill="${B}" fill-opacity=".18" ${S}/><path d="M54 72l16 16" stroke="${N}" stroke-width="9" stroke-linecap="round"/><path d="M30 50a12 12 0 0 1 10-6" fill="none" stroke="${W}" stroke-width="4" stroke-linecap="round"/></g>
        <g class="spark" fill="${Y}" ${S} stroke-width="2"><path d="M96 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g>`),

    // A trophy with a shine and twinkles.
    trophy: () => svg('trophy', `
        <ellipse class="sh" cx="60" cy="110" rx="28" ry="4" fill="${N}" opacity=".18"/>
        <g class="cup">
            <path d="M34 22h52v20c0 18-12 30-26 30S34 60 34 42z" fill="${Y}" ${S}/>
            <path d="M34 30H20c0 14 6 20 16 22M86 30h14c0 14-6 20-16 22" fill="none" ${S}/>
            <path d="M54 72h12v14H54z" fill="${Y}" ${S}/><rect x="38" y="86" width="44" height="16" rx="3" fill="${B}" ${S}/>
            <text x="60" y="54" font-size="20" font-weight="900" text-anchor="middle" fill="${N}" font-family="Arial">1</text>
            <clipPath id="tclip"><path d="M34 22h52v20c0 18-12 30-26 30S34 60 34 42z"/></clipPath>
            <rect class="shine" x="20" y="10" width="12" height="80" fill="${W}" opacity=".7" clip-path="url(#tclip)" transform="rotate(20 60 50)"/>
        </g>
        <g fill="${Y}" ${S} stroke-width="2"><path class="tw1" d="M16 14l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z"/><path class="tw2" d="M104 60l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`),

    // ── CATEGORIES ──
    tech: () => svg('tech', `
        <ellipse class="sh" cx="56" cy="110" rx="24" ry="4" fill="${N}" opacity=".18"/>
        <g class="buzz"><rect x="34" y="16" width="44" height="86" rx="9" fill="${N}" ${S}/><rect x="39" y="24" width="34" height="62" rx="3" fill="${B}"/><circle cx="56" cy="94" r="3.5" fill="${W}"/>
            <g class="note"><rect x="43" y="34" width="26" height="12" rx="4" fill="${W}"/><circle cx="48" cy="40" r="2.5" fill="${R}"/></g></g>
        <g class="waves" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M88 46c4 5 4 13 0 18M96 40c7 9 7 21 0 30"/><path d="M24 46c-4 5-4 13 0 18M16 40c-7 9-7 21 0 30"/></g>
        <circle class="badge" cx="80" cy="20" r="9" fill="${R}" ${S} stroke-width="3"/>`),
    kitchen: () => svg('kitchen', `
        <g class="steam" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round" opacity=".5"><path class="s1" d="M44 30c-6-6 6-10 0-18"/><path class="s2" d="M62 28c-6-6 6-10 0-18"/><path class="s3" d="M80 30c-6-6 6-10 0-18"/></g>
        <ellipse class="sh" cx="60" cy="108" rx="42" ry="5" fill="${N}" opacity=".18"/>
        <path d="M20 58h80v30c0 10-8 16-18 16H38c-10 0-18-6-18-16z" fill="${R}" ${S}/>
        <path d="M20 66H8M100 66h12" ${S} stroke-width="6"/>
        <path d="M30 76h60" stroke="${W}" stroke-width="4" stroke-linecap="round" opacity=".6"/>
        <g class="lid"><path d="M16 56c4-12 84-12 88 0z" fill="${Y}" ${S}/><rect x="52" y="38" width="16" height="8" rx="4" fill="${N}"/></g>`),
    home: () => svg('home', `
        <g class="rays" stroke="${Y}" stroke-width="5" stroke-linecap="round"><path d="M60 64v14M36 58l-8 10M84 58l8 10M28 46H14M92 46h14"/></g>
        <path class="glow" d="M42 48h36l14 42H28z" fill="${Y}" opacity=".35"/>
        <ellipse class="sh" cx="60" cy="110" rx="26" ry="4" fill="${N}" opacity=".18"/>
        <path class="shade" d="M40 16h40l12 34H28z" fill="${B}" ${S}/>
        <path d="M60 50v44" ${S} stroke-width="6"/><rect x="40" y="94" width="40" height="10" rx="4" fill="${N}"/>
        <g class="pull"><path d="M74 50v14" ${S} stroke-width="3"/><circle cx="74" cy="67" r="4" fill="${Y}" ${S} stroke-width="3"/></g>`),
    beauty: () => svg('beauty', `
        <ellipse class="sh" cx="60" cy="110" rx="24" ry="4" fill="${N}" opacity=".18"/>
        <g class="bullet"><path d="M48 48V26c0-6 8-12 16-14v36z" fill="${R}" ${S}/></g>
        <rect x="44" y="46" width="32" height="16" rx="2" fill="${Y}" ${S}/>
        <rect x="40" y="60" width="40" height="46" rx="5" fill="${N}" ${S}/>
        <path d="M48 70v26" stroke="${W}" stroke-width="3" stroke-linecap="round" opacity=".4"/>
        <g class="spark" fill="${Y}" ${S} stroke-width="2"><path d="M94 30l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z"/><path d="M22 52l2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/></g>`),
    clothing: () => A.shoe(),
    toys: () => svg('toys', `
        <ellipse class="sh" cx="60" cy="108" rx="26" ry="5" fill="${N}" opacity=".2"/>
        <g class="ball"><g class="sq"><circle cx="60" cy="40" r="24" fill="${Y}" ${S}/><path d="M36 40h48M60 16c-12 12-12 36 0 48M60 16c12 12 12 36 0 48" fill="none" stroke="${R}" stroke-width="4"/><circle cx="60" cy="40" r="24" fill="none" ${S}/></g></g>`),
    health: () => svg('health', `
        <path class="ecg" d="M4 70h28l8-16 10 32 10-44 10 28h46" fill="none" stroke="${G}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/>
        <g class="heart"><path d="M60 96S30 78 30 56c0-10 8-16 16-16 6 0 11 3 14 8 3-5 8-8 14-8 8 0 16 6 16 16 0 22-30 40-30 40z" fill="${R}" ${S}/><path d="M42 54c0-4 3-7 7-7" fill="none" stroke="${W}" stroke-width="4" stroke-linecap="round" opacity=".7"/></g>`),
    pets: () => svg('pets', `
        <g fill="${N}">
            <g class="paw pw1"><ellipse cx="26" cy="94" rx="8" ry="7"/><circle cx="17" cy="84" r="3.5"/><circle cx="24" cy="80" r="3.5"/><circle cx="32" cy="81" r="3.5"/><circle cx="36" cy="88" r="3.5"/></g>
            <g class="paw pw2"><ellipse cx="50" cy="72" rx="8" ry="7"/><circle cx="41" cy="62" r="3.5"/><circle cx="48" cy="58" r="3.5"/><circle cx="56" cy="59" r="3.5"/><circle cx="60" cy="66" r="3.5"/></g>
            <g class="paw pw3"><ellipse cx="74" cy="92" rx="8" ry="7"/><circle cx="65" cy="82" r="3.5"/><circle cx="72" cy="78" r="3.5"/><circle cx="80" cy="79" r="3.5"/><circle cx="84" cy="86" r="3.5"/></g>
            <g class="paw pw4"><ellipse cx="98" cy="68" rx="8" ry="7"/><circle cx="89" cy="58" r="3.5"/><circle cx="96" cy="54" r="3.5"/><circle cx="104" cy="55" r="3.5"/><circle cx="108" cy="62" r="3.5"/></g>
        </g>
        <g class="bone"><path d="M34 26a6 6 0 1 1 8-8l30 0a6 6 0 1 1 8 8 6 6 0 1 1-8 8H42a6 6 0 1 1-8-8z" fill="${Y}" ${S} stroke-width="3"/></g>`),
    baby: () => svg('baby', `
        <ellipse class="sh" cx="60" cy="110" rx="22" ry="4" fill="${N}" opacity=".18"/>
        <g class="rattle"><circle cx="60" cy="38" r="24" fill="${Y}" ${S}/><circle cx="52" cy="32" r="4" fill="${R}"/><circle cx="68" cy="36" r="4" fill="${B}"/><circle cx="58" cy="48" r="4" fill="${G}"/>
            <path d="M60 62v30" ${S} stroke-width="8"/><circle cx="60" cy="98" r="8" fill="${R}" ${S}/></g>
        <g class="mo" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M22 30c-4 6-4 14 0 20M98 30c4 6 4 14 0 20"/></g>`),
    household: () => svg('household', `
        <g class="mist" fill="${B}" opacity=".45"><circle class="m1" cx="22" cy="30" r="5"/><circle class="m2" cx="14" cy="42" r="4"/><circle class="m3" cx="24" cy="52" r="3.5"/></g>
        <ellipse class="sh" cx="66" cy="110" rx="24" ry="4" fill="${N}" opacity=".18"/>
        <path d="M50 46h32l6 56c0 4-3 6-6 6H50c-4 0-6-2-6-6z" fill="${B}" ${S}/>
        <rect x="52" y="64" width="28" height="22" rx="3" fill="${W}" ${S} stroke-width="3"/>
        <path d="M54 46V32h24v14" fill="${W}" ${S}/>
        <g class="trig"><path d="M36 24h40v10H40z" fill="${N}"/><path d="M60 34l-6 12h10" fill="${Y}" ${S} stroke-width="3"/></g>`),
    grocery: () => svg('grocery', `
        <g class="apple"><path d="M60 46c-14-8-26 2-24 16s10 22 24 18c14 4 22-4 24-18s-10-24-24-16z" fill="${R}" ${S}/><path d="M60 46c0-6 2-10 6-12" ${S} stroke-width="3" fill="none"/><path d="M64 36c6-4 12-2 14 2-6 4-12 2-14-2z" fill="${G}" ${S} stroke-width="2.5"/></g>
        <ellipse class="sh" cx="60" cy="110" rx="34" ry="4" fill="${N}" opacity=".18"/>
        <g class="bag"><path d="M26 64h68l-6 42H32z" fill="${Y}" ${S}/><path d="M42 64c0-14 36-14 36 0" fill="none" ${S}/><path d="M26 64h68" ${S}/></g>`),
};

const CATEGORY_ANIM = { tech: 'tech', kitchen: 'kitchen', home: 'home', beauty: 'beauty', clothing: 'clothing', toys: 'toys', health: 'health', pets: 'pets', baby: 'baby', household: 'household', grocery: 'grocery' };

module.exports = { A, CATEGORY_ANIM, anim: name => (A[name] ? A[name]() : '') };
