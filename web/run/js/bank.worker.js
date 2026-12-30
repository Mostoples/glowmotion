import { RECIPES, render } from './bank.js';
onmessage = ({ data }) => { const names = Object.keys(RECIPES).sort((a, b) => RECIPES[a][0] - RECIPES[b][0]); for (const n of names) { const b = render(n, data.bpm); postMessage({ n, b }, b.map((d) => d.buffer)); } postMessage({ done: true }); };
