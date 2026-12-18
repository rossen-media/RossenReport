// Illustrations: the Rossen Deals app's own 3D art (blue and yellow objects
// with % tags, /assets/art/app), plus matching Gemini-made pieces where the
// app has none. Still images; motion only on hover (rr-anim.css).
const ART = {
    box: 'app/room-other', watch: '3d/stopwatch', crash: 'app/head-saved', find: 'app/head-look',
    trophy: '3d/trophy', cart: 'app/room-pantry', mail: 'app/head-mail',
    tech: 'app/cat-tech', kitchen: 'app/head-kitchen', home: 'app/head-garage', beauty: 'app/head-beauty',
    toys: 'app/head-kids', household: 'app/head-household',
    clothing: 'app/cat-clothing', health: 'app/cat-health', pets: 'app/cat-pets', baby: 'app/cat-baby', grocery: 'app/cat-grocery',
};

const anim = name => ART[name]
    ? `<span class="anim anim-${name}" aria-hidden="true"><img class="obj" src="/assets/art/${ART[name]}.webp" alt="" loading="lazy" decoding="async"></span>`
    : '';

const CATEGORY_ANIM = { tech: 'tech', kitchen: 'kitchen', home: 'home', beauty: 'beauty', clothing: 'clothing', toys: 'toys', health: 'health', pets: 'pets', baby: 'baby', household: 'household', grocery: 'grocery' };

// Full-bleed scene pictures from the app, used behind promo tiles.
const SCENES = { gifts: 'scene-gifts', crashing: 'scene-crashing', under: 'scene-under', ending: 'scene-ending', spotlight: 'scene-spotlight', her: 'scene-her', him: 'scene-him', stocking: 'scene-stocking' };
const fs = require('fs');
const path = require('path');
const ARTDIR = path.join(__dirname, '..', 'public', 'assets', 'art', 'app');
// A scene's frames: the app's picture plus any product-swap versions (-2, -3, ...).
const frames = name => {
    const out = [SCENES[name]];
    for (let i = 2; fs.existsSync(path.join(ARTDIR, `${SCENES[name]}-${i}.webp`)); i++) out.push(`${SCENES[name]}-${i}`);
    return out;
};
const scene = (name, eager) => frames(name).map((f, i) =>
    `<img class="tile-bg${i ? '' : ' on'}" src="/assets/art/app/${f}.webp" alt="" ${eager && !i ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`).join('');

module.exports = { A: ART, CATEGORY_ANIM, anim, scene };
