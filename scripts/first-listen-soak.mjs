import {chromium, expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

const [url, output] = process.argv.slice(2);
if (!url || !output) throw new Error('Usage: node scripts/first-listen-soak.mjs <url> <output.json>');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const samples=[];
try {
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  await page.addInitScript(() => localStorage.setItem('em:scene-mode','light'));
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button',{name:'Phát phiên thư giãn',exact:true}).click();
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-playing','true');
  await expect(page.locator('.world')).toHaveClass(/world-ready/,{timeout:60000});
  const takeSample=async started=>{
    const sample=await page.evaluate(()=>{
      const main=document.querySelector('main');
      const host=document.querySelector('.canvas-host');
      return {playing:main.dataset.playing,remaining:Number(main.dataset.remaining),mode:main.dataset.sceneMode,quality:host?.dataset.quality??null,frames:Number(host?.dataset.renderedFrames??0)};
    });
    sample.elapsedMs=Date.now()-started;
    expect(sample.playing).toBe('true');
    expect(sample.quality).toBe('low');
    if(samples.length) {
      expect(sample.frames).toBeGreaterThan(samples.at(-1).frames);
      expect(sample.remaining).toBeLessThan(samples.at(-1).remaining);
    }
    samples.push(sample);
    console.log(JSON.stringify(sample));
  };
  const started=Date.now();
  await takeSample(started);
  for(let minute=1;minute<=10;minute++){
    await page.waitForTimeout(Math.max(0,minute*60000-(Date.now()-started)));
    await takeSample(started);
  }
  await page.keyboard.press('Tab');
  const pause=page.getByRole('button',{name:'Tạm dừng phiên thư giãn',exact:true});
  await pause.focus(); await pause.press('Enter');
  await expect(main).toHaveAttribute('data-playing','false');
  expect(errors).toEqual([]);
  await writeFile(output,JSON.stringify({clock:'real wall time, Chromium software-rendered with SwiftShader',elapsedMs:Date.now()-started,samples,errors},null,2)+'\n');
} finally {await browser.close();}
