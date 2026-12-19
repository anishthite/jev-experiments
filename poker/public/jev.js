// Jev's face and voice. The same file ships with each game, because each one deploys on its own.
const FACE = `<svg viewBox="0 0 46 58" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true">
<g class="m-idle"><path d="M15 22v6M31 22v6M16 40h14"/></g>
<g class="m-think"><path class="eyes" d="M15 17v6M31 17v6"/><path d="M20 40h8"/></g>
<g class="m-happy"><path d="M11 27q4-6 8 0M27 27q4-6 8 0M14 37q9 10 18 0"/></g>
<g class="m-sad"><path d="M15 25v5M31 25v5M11 18l7-2M35 18l-7-2M16 43q7-6 14 0"/></g></svg>`;
const face = document.querySelector("#face"), bubble = document.querySelector("#bubble");
face.innerHTML = FACE;
export function jev(mood, line) {
  face.dataset.mood = mood;
  if (line !== undefined) bubble.textContent = line;
}
