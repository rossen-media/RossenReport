// Animated illustrations: realistic 3D objects (made in Gemini, /assets/art/3d)
// moved by CSS (rr-anim.css). Each loops only while on screen (rr.js adds .play)
// and holds still for people who ask for reduced motion.
const ART = '/assets/art/3d/';
const img = (file, cls = 'obj') => `<img class="${cls}" src="${ART}${file}.webp" alt="" width="480" height="480" loading="lazy" decoding="async">`;
const fx = (cls, n = 1) => Array.from({ length: n }, (_, i) => `<i class="fx ${cls} ${cls}${i + 1}"></i>`).join('');
const wrap = (name, body) => `<span class="anim anim-${name}" aria-hidden="true">${body}</span>`;

const A = {
    box: () => wrap('box', img('gift', 'obj closed') + img('gift-open', 'obj open') + fx('spark', 3)),
    watch: () => wrap('watch', img('stopwatch') + fx('tick', 2)),
    shoe: () => wrap('shoe', fx('speed', 3) + img('sneaker') + fx('dust', 2)),
    cart: () => wrap('cart', fx('speed', 3) + img('cart')),
    crash: () => wrap('crash', img('price-drop')),
    find: () => wrap('find', img('magnifier') + fx('spark', 2)),
    trophy: () => wrap('trophy', img('trophy') + fx('spark', 3)),
    tech: () => wrap('tech', fx('wave', 2) + img('headphones')),
    kitchen: () => wrap('kitchen', fx('steam', 3) + img('pot')),
    home: () => wrap('home', fx('glow') + img('lamp')),
    beauty: () => wrap('beauty', img('lipstick') + fx('spark', 2)),
    clothing: () => wrap('clothing', fx('speed', 3) + img('sneaker') + fx('dust', 2)),
    toys: () => wrap('toys', img('robot')),
    health: () => wrap('health', img('vitamins')),
    pets: () => wrap('pets', img('pet')),
    baby: () => wrap('baby', img('rattle')),
    household: () => wrap('household', img('spray') + fx('mist', 3)),
    grocery: () => wrap('grocery', img('grocery')),
};

const CATEGORY_ANIM = { tech: 'tech', kitchen: 'kitchen', home: 'home', beauty: 'beauty', clothing: 'clothing', toys: 'toys', health: 'health', pets: 'pets', baby: 'baby', household: 'household', grocery: 'grocery' };

module.exports = { A, CATEGORY_ANIM, anim: name => (A[name] ? A[name]() : '') };
