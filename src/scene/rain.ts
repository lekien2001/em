import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, LineBasicMaterial, LineSegments } from "three";

export function createRain(random: () => number) {
  const drops = Array.from({ length: 320 }, () => ({
    x: (random() - 0.5) * 54,
    z: random() * 54 - 30,
    height: random() * 16,
    speed: 5 + random() * 3,
    length: 0.22 + random() * 0.36,
  }));
  const position = new Float32BufferAttribute(new Float32Array(drops.length * 6), 3);
  position.setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  const material = new LineBasicMaterial({
    color: 0xb4d4ea,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
  });
  const lines = new LineSegments(geometry, material);
  lines.name = "Mưa nhẹ";
  lines.frustumCulled = false;

  function update(seconds: number) {
    for (const [index, drop] of drops.entries()) {
      const y = (drop.height + 16 - (seconds * drop.speed) % 16) % 16 - 1;
      const x = drop.x - y * 0.18;
      position.setXYZ(index * 2, x, y, drop.z);
      position.setXYZ(index * 2 + 1, x - drop.length * 0.18, y + drop.length, drop.z);
    }
    position.needsUpdate = true;
  }

  return { lines, update };
}
