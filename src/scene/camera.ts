export const MAIN_CAMERA = {
  position: [6, 5, 20.5],
  target: [0.5, 1.4, -0.4],
  fov: 43,
};
export const CAMERA_LIMITS = {
  minDistance: 16,
  maxDistance: 28,
  minPolarAngle: 1.05,
  maxPolarAngle: 1.48,
};

const PORTRAIT_CAMERA = {
  position: [9, 7.5, 24],
  target: [-1.6, 3.4, -1.3],
};
const NARROW_PORTRAIT_CAMERA = {
  position: PORTRAIT_CAMERA.position,
  target: [0.6, 3.4, -1.3],
};

export function sceneCameraFrame(width: number, height: number) {
  const aspect = width / height;
  if (width > 0 && width <= 380 && aspect < 1) {
    // Giữ góc nhìn ngang đủ rộng để hai nhà cừu cùng nằm trong khung dọc.
    const horizontalHalfAngle = 24 * Math.PI / 180;
    const fov = Math.atan(Math.tan(horizontalHalfAngle) / aspect) * 360 / Math.PI;
    return { ...NARROW_PORTRAIT_CAMERA, fov };
  }
  return aspect < 0.8 ? { ...PORTRAIT_CAMERA, fov: MAIN_CAMERA.fov } : MAIN_CAMERA;
}
