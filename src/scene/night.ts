import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { BARNS, barnPoint } from "./barnLayout";
import { APPROACH_PATH, RETURN_PATH, ENTRANCE_PATH } from "./sheep/timeline";

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c.getContext("2d")!;
}

// Vẽ ánh sáng và lối mòn một lần, dùng chung cho đất và ngọn cỏ.
export function meadowMask() {
  const ctx = canvas(512);
  ctx.setTransform(16, 0, 0, 16, 256, 256);
  ctx.fillStyle = "black";
  ctx.fillRect(-16,-16,32,32);
  ctx.beginPath();
  for (const [path, start, end] of [
    [APPROACH_PATH, .8, 6.4], [RETURN_PATH, 9.3, 13.7], [ENTRANCE_PATH, 13.7, 16.2],
  ] as const) {
    for (let i = 0; i <= 64; i++) {
      const p = path.sample(start + (end - start) * i / 64);
      ctx.lineTo(p.x, p.z);
    }
  }
  ctx.lineJoin = ctx.lineCap = "round";
  for (let i = 16; i > 0; i--) {
    ctx.lineWidth = .52 + i * .11;
    ctx.strokeStyle = "rgba(255,0,0,.095)";
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "lighter";
  for (const barn of BARNS) {
    for (const [x,z,r] of [[barn.id === "entry" ? -2.45 : 2.45, 0, 2.9],[0,2.6,2.5]]) {
      const p = barnPoint(barn, x, z);
      const glow = ctx.createRadialGradient(p.x,p.z,0,p.x,p.z,r);
      glow.addColorStop(0,"#00ff00");
      glow.addColorStop(.5,"#004800");
      glow.addColorStop(1,"black");
      ctx.fillStyle = glow;
      ctx.fillRect(p.x-r,p.z-r,2*r,2*r);
    }
  }
  for (const [x,z,r] of [[-6,-4,9],[6,-6,7],[1,2,5],[-9,6,6],[8,11,6]]) {
    const light = ctx.createRadialGradient(x,z,0,x,z,r);
    light.addColorStop(0,"#0000dc");
    light.addColorStop(1,"black");
    ctx.fillStyle = light;
    ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  const map = new CanvasTexture(ctx.canvas);
  map.flipY = false;
  return map;
}

export const meadowLight = `
  vec2 meadowUV = vCoverWorld.xz / 32. + .5;
  vec3 lightMask = texture2D(uMeadow, meadowUV).rgb;
  float grain = clamp(diffuseColor.g * 9., .35, 1.3);
  float wear = smoothstep(.04,.86,lightMask.r + (grain-.68)*.18);
  diffuseColor.rgb *= .84 + .36*lightMask.b;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.195,.131,.078)*(.55+.54*grain), wear*.81);
  diffuseColor.rgb += vec3(.44,.204,.045)*lightMask.g*(.48+.52*grain);
`;

export function windowMaterial() {
  const c = canvas(256);
  const glow = c.createRadialGradient(128,128,0,128,128,128);
  glow.addColorStop(0,"#ffd9a0");
  glow.addColorStop(.48,"#ffae4b66");
  glow.addColorStop(1,"#ff943000");
  c.fillStyle = glow;
  c.fillRect(0,0,256,256);
  c.fillStyle = "#39262a";
  c.fillRect(66,70,124,116);
  const glass = c.createLinearGradient(0,78,0,180);
  glass.addColorStop(0,"#ffb664");
  glass.addColorStop(1,"#fff1bc");
  c.fillStyle = glass;
  for (const x of [75,131]) for (const y of [78,131]) c.fillRect(x,y,50,47);
  c.fillStyle = "#80523b";
  c.fillRect(59,183,138,9);
  const map = new CanvasTexture(c.canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({map, transparent:true, depthWrite:false, toneMapped:false});
}

export function windowPlanes(side: number) {
  const pane = new PlaneGeometry(2.62,2.62);
  pane.rotateY(side*Math.PI/2).translate(side*2.18,1.48,0);
  const loft = new PlaneGeometry(1.25,1.25).translate(0,3.21,2.51);
  return [pane,loft];
}
