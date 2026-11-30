import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import {api} from './support/scene-api';
import {BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,PerspectiveCamera,Texture,Vector3} from 'three';
import {disposeObject} from '../src/assets/dispose';
import {sceneCameraFrame} from '../src/scene/camera';

test('typed modules match the captured phase, terrain and camera baseline',()=>{
 const baseline=JSON.parse(fs.readFileSync('tests/fixtures/refactor-baseline.json','utf8'));
 expect(api.MAIN_CAMERA).toEqual(baseline.camera);expect(api.CAMERA_LIMITS).toEqual(baseline.limits);expect(api.BARNS).toEqual(baseline.barns);
 const close=(actual:unknown,expected:unknown)=>{if(typeof expected==='number'){expect(actual).toBeCloseTo(expected,9);return;}if(expected&&typeof expected==='object'){expect(Object.keys(actual as object)).toEqual(Object.keys(expected));for(const key of Object.keys(expected))close((actual as Record<string,unknown>)[key],(expected as Record<string,unknown>)[key]);}else expect(actual).toEqual(expected);};
 for(const row of baseline.phases){close([0,1,2].map(i=>api.sheepPose(row.phase,i)),row.poses);close(api.barnDoors(row.phase),row.doors);expect(api.crossingCount(row.phase)).toBe(row.count);}
 for(const p of baseline.terrain)expect(api.groundHeight(p.x,p.z)).toBeCloseTo(p.height,9);
});

test('production graph contains npm libraries once and no recovery runtime',()=>{
 const inputs=Object.keys(JSON.parse(fs.readFileSync('dist/metafile.json','utf8')).inputs);
 expect(inputs.filter(n=>/recovered\/|migration\/|recovered-runtime|reference-runtime/.test(n))).toEqual([]);
 expect(inputs.filter(n=>/node_modules\/react\/cjs\/react\.production\.js$/.test(n))).toHaveLength(1);
 expect(inputs.filter(n=>/node_modules\/react-dom\/cjs\/react-dom-client\.production\.js$/.test(n))).toHaveLength(1);
 expect(inputs.filter(n=>/node_modules\/three\/build\/three.core.js$/.test(n))).toHaveLength(1);
 expect(inputs.some(n=>n==='src/ui/Toolbar.tsx')).toBe(true);
 expect(inputs.some(n=>n==='src/scene/SceneRenderer.ts')).toBe(true);
 const config=JSON.parse(fs.readFileSync('tsconfig.json','utf8'));expect(config.compilerOptions.strict).toBe(true);expect(config.compilerOptions.allowJs).not.toBe(true);
});

test('disposing cloned/shared scene resources twice releases each only once',()=>{
 const texture=new Texture(),material=new MeshStandardMaterial({map:texture}),geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 const source=new Group(),scene=new Group();source.add(new Mesh(geometry,material));scene.add(source.clone(true));const counts={geometry:0,material:0,texture:0};
 geometry.addEventListener('dispose',()=>counts.geometry++);material.addEventListener('dispose',()=>counts.material++);texture.addEventListener('dispose',()=>counts.texture++);
 disposeObject(scene);disposeObject(source);disposeObject(scene);expect(counts).toEqual({geometry:1,material:1,texture:1});
});

test('the narrow portrait camera fits both barns and the full sheep route', () => {
  const { wood, roof, floor, leaves } = api.buildBarnGeometry();
  const structure = [wood, roof, floor];
  try {
    const barnVertices = structure.map(geometry => geometry.attributes.position);
    for (const height of [460, 568, 680, 800]) {
      const frame = sceneCameraFrame(320, height);
      const camera = new PerspectiveCamera(frame.fov, 320 / height, 0.1, 320);
      camera.position.fromArray(frame.position);
      camera.lookAt(new Vector3().fromArray(frame.target));
      camera.updateMatrixWorld();

      let maxX = 0, maxY = 0;
      const includePoint = (point: Vector3) => {
        point.project(camera);
        maxX = Math.max(maxX, Math.abs(point.x));
        maxY = Math.max(maxY, Math.abs(point.y));
      };
      for (const barn of api.BARNS) {
        const baseHeight = api.groundHeight(barn.x, barn.z);
        for (const vertices of barnVertices) {
          for (let index = 0; index < vertices.count; index += 1) {
            const point = api.barnPoint(barn, vertices.getX(index), vertices.getZ(index));
            includePoint(new Vector3(point.x, baseHeight + vertices.getY(index), point.z));
          }
        }
      }
      for (let step = 0; step <= 162; step += 1) {
        const pose = api.sheepPose(step / 10, 0);
        const ground = api.groundHeight(pose.x, pose.z);
        includePoint(new Vector3(pose.x, ground + pose.y, pose.z));
        includePoint(new Vector3(pose.x, ground + pose.y + 1.6, pose.z));
      }
      expect(maxX, `Giới hạn ngang ở 320 × ${height}`).toBeLessThan(0.95);
      expect(maxY, `Giới hạn dọc ở 320 × ${height}`).toBeLessThan(0.85);
    }
    expect(sceneCameraFrame(1366, 768)).toEqual(api.MAIN_CAMERA);
  } finally {
    for (const geometry of [...structure, ...leaves]) geometry.dispose();
  }
});
