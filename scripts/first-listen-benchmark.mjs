import {chromium, expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

const [url, output] = process.argv.slice(2);
if (!url || !output) throw new Error('Usage: node scripts/first-listen-benchmark.mjs <url> <output.json>');
const modes=(process.env.EM_MODES||'auto').split(',');
const profiles=(process.env.EM_PROFILES||'desktop,touch-emulation').split(',');
const results=[];
  for(const profile of [
    {name:'desktop',width:1366,height:768,dpr:1,touch:false},
    {name:'touch-emulation',width:390,height:844,dpr:2,touch:true},
  ]) if(profiles.includes(profile.name)) for(const mode of modes) {
    const {name,width,height,dpr,touch}=profile;
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try {
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch});
    await context.addInitScript(mode=>{
      if(mode!=='auto') localStorage.setItem('em:scene-mode',mode);
      new MutationObserver(()=>{
        const main=document.querySelector('main');
        if(main?.dataset.playing==='true') window.emPlayAt??=performance.now();
        if(document.querySelector('.world-ready')) window.emReadyAt??=performance.now();
      }).observe(document,{subtree:true,attributes:true,childList:true});
      document.addEventListener('click',e=>{
        if(e.target.closest('[aria-label="Bắt đầu thư giãn"], .start-button, [aria-label="Phát phiên thư giãn"]')) window.emClickAt=performance.now();
      },true);
    },mode);
    const page=await context.newPage();
    page.setDefaultTimeout(120000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const legacyStart=page.getByRole('button',{name:'Bắt đầu thư giãn',exact:true});
    const play=page.getByRole('button',{name:'Phát phiên thư giãn',exact:true});
    await legacyStart.or(play).first().waitFor();
    const start=await legacyStart.isVisible()?legacyStart:play;
    await start.waitFor();
    const pointerHitsStart = await start.evaluate(button => {
      const rect = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    });
    // Use the very same activation for timing on both versions, even where
    // the old touch CTA is physically overlapped by the scene controls.
    await start.focus();
    await start.press('Enter');
    await expect(page.locator('main')).toHaveAttribute('data-playing','true',{timeout:90000});
    if(mode!=='audio') {
      await expect(page.locator('.world')).toHaveClass(/world-ready/,{timeout:90000});
      await page.waitForFunction(()=>document.querySelector('.canvas-host')?.emFrameSamples?.filter(row=>row.mode==='playing').length>=8,null,{timeout:90000});
    }
    if(mode!=='audio') {
      const x=width*.55,y=height*.45;
      await page.mouse.move(x,y);
      await page.mouse.down();
      for(let i=1;i<=8;i++){
        await page.mouse.move(x+i*3,y+i*.5);
        await page.waitForTimeout(60);
      }
      await page.mouse.up();
    }
    const sample=await page.evaluate(()=>{
      const host=document.querySelector('.canvas-host');
      const canvas=host?.querySelector('canvas');
      const frames=(host?.emFrameSamples||[]).filter(row=>row.mode==='playing').slice(1,8);
      const order=frames.map(row=>row.intervalMs).sort((a,b)=>a-b);
      const drag=(host?.emFrameSamples||[]).filter(row=>row.mode==='drag-playing').map(row=>row.intervalMs).sort((a,b)=>a-b);
      return {
        playClickMs:Math.round(window.emClickAt),
        clickToSessionPlayingMs:Math.round(window.emPlayAt-window.emClickAt),
        sceneReadyMs:window.emReadyAt==null?null:Math.round(window.emReadyAt),
        canvases:document.querySelectorAll('.canvas-host canvas').length,
        renderPixels:canvas?canvas.width*canvas.height:0,
        asset3dRequests:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length,
        frames:order.length,
        frameMedianMs:order.length?Math.round(order[Math.floor(order.length/2)]):null,
        dragFrames:drag.length,
        dragMedianMs:drag.length?Math.round(drag[Math.floor(drag.length/2)]):null,
        drawCalls:frames.at(-1)?.drawCalls??null,
        triangles:frames.at(-1)?.triangles??null,
        quality:host?.dataset.quality??null,
      };
    });
    const row={profile:name,mode,pointerHitsStart,...sample,errors};results.push(row);console.log(JSON.stringify(row));
    } finally {await browser.close();}
    await writeFile(output,JSON.stringify({clock:'performance.now; serial; Chromium software-rendered with SwiftShader',clickToSessionPlaying:'UI state after engine ready, not an audible hardware measurement',results},null,2)+'\n');
  }
