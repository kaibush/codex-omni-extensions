// Use WebGL 2 during authoring only. Both Omni runtimes render the resulting SVG as an image.
import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";

const bundle = await build({
  stdin: {
    contents: 'export { ShaderMount, getShaderColorFromString, meshGradientFragmentShader } from "@paper-design/shaders";',
    resolveDir: process.cwd()
  },
  bundle: true,
  write: false,
  format: "iife",
  globalName: "Paper"
});
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
async function render(page, colors) {
  return page.evaluate(async (colors) => {
    const { ShaderMount, meshGradientFragmentShader, getShaderColorFromString } = window.Paper;
    const mount = new ShaderMount(document.querySelector("main"), meshGradientFragmentShader, {
      u_colors: colors.map(color => getShaderColorFromString(color)),
      u_colorsCount: colors.length,
      u_distortion: 0.68, u_swirl: 0.36, u_grainMixer: 0.03, u_grainOverlay: 0,
      u_originX: 0.5, u_originY: 0.5, u_worldWidth: 0, u_worldHeight: 0,
      u_fit: 0, u_scale: 1, u_rotation: -12, u_offsetX: 0, u_offsetY: 0
    }, { preserveDrawingBuffer: true }, 0, 5100, 1);
    try {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const canvas = mount.canvasElement;
      const gl = canvas.getContext("webgl2");
      const sample = new Uint8Array(4);
      gl.readPixels(100, 100, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
      if (sample[3] < 250) throw new Error("MeshGradient failed to render");
      return canvas.toDataURL("image/webp", 0.95);
    } finally {
      mount.dispose();
    }
  }, colors);
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.setContent('<main style="position:fixed;inset:0"></main>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const day = await render(page, ["#9ed5d4", "#faf8e9", "#d4effc", "#8fcae1", "#f6d4c4", "#d7f7ee"]);
  const night = await render(page, ["#124451", "#091321", "#172443", "#194467", "#513246", "#10635d"]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <style>
    .night, #night:target ~ .day, #night-live:target ~ .day { display:none }
    #night:target ~ .night, #night-live:target ~ .night { display:block }
    @media (prefers-reduced-motion:no-preference) {
      #live:target ~ .day, #night-live:target ~ .night { transform-origin:center; animation:current 32s ease-in-out infinite alternate }
      #live:target ~ .tide, #night-live:target ~ .tide { animation:swell 18s ease-in-out infinite alternate }
    }
    @keyframes current { from {transform:scale(1.03)} to {transform:translate(-2%,1%) scale(1.13)} }
    @keyframes swell { to {transform:translate(0,34px)} }
  </style>
  <defs>
    <linearGradient id="foam" x1="0" y1="1" x2=".7" y2="0">
      <stop stop-color="#67c8cb" stop-opacity=".28"/><stop offset=".6" stop-color="#e2ffff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".24"/>
    </linearGradient>
  </defs>
  <g id="day"/><g id="live"/><g id="night"/><g id="night-live"/>
  <image class="day" width="1600" height="1000" href="${day}"/>
  <image class="night" width="1600" height="1000" href="${night}"/>
  <g class="tide" fill="url(#foam)" stroke="#d9ffff" stroke-opacity=".28">
    <path d="M-10 725 C425 365 790 1220 1610 235 V1100 H-10Z"/>
    <path d="M-10 894 C300 330 1140 1010 1610 310 V1100 H-10Z"/>
    <path d="M-10 800 C570 462 870 1130 1610 555 V1100 H-10Z"/>
  </g>
</svg>
`;
  const directory = new URL("../themes/tidal-glass/illustrations/", import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL("tidal-glass.svg", directory), svg);
} finally {
  await browser.close();
}
