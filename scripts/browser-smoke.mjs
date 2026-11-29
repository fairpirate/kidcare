import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = await mkdtemp(join(tmpdir(), 'kidscare-browser-'));
const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const port = 4175;
const debugPort = 9225;
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
  `--user-data-dir=${profile}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], { stdio: 'ignore' });
let launchError;
server.on('error', error => { launchError = error; });
browser.on('error', error => { launchError = error; });
let ws;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function endpoint(url) {
  for (let i = 0; i < 100; i++) {
    if (launchError) throw launchError;
    try { const response = await fetch(url); if (response.ok) return response; } catch {}
    await sleep(100);
  }
  throw new Error(`Could not reach ${url}. Check Chrome and available ports.`);
}
try {
  await endpoint(`http://127.0.0.1:${port}`);
  const tabs = await (await endpoint(`http://127.0.0.1:${debugPort}/json`)).json();
  ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject); });
  let id = 0;
  const pending = new Map();
  const exceptions = [];
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) { pending.get(message.id)?.(message); pending.delete(message.id); }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const key = ++id;
    pending.set(key, message => message.error ? reject(message.error) : resolve(message.result));
    ws.send(JSON.stringify({ id: key, method, params }));
  });
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
    return response.result.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 150; i++) { if (await evaluate(expression)) return; await sleep(100); }
    throw new Error(`Timed out waiting for ${expression}`);
  };
  const visiblePage = "[...document.querySelectorAll('ion-page,.ion-page')].filter(e=>!e.classList.contains('ion-page-hidden')&&!e.classList.contains('ion-page-invisible')).at(-1)";
  const textIncludes = text => `(${visiblePage})?.textContent.includes(${JSON.stringify(text)})`;
  const click = async label => {
    await evaluate(`(()=>{const page=${visiblePage};const button=[...page.querySelectorAll('ion-button')].find(e=>e.textContent.includes(${JSON.stringify(label)}));if(!button||button.disabled)throw Error('Button unavailable: '+${JSON.stringify(label)});button.click()})()`);
    await sleep(350);
  };
  const input = async (label, value) => {
    await evaluate(`(()=>{const el=[...(${visiblePage}).querySelectorAll('ion-input,ion-textarea')].find(e=>e.label===${JSON.stringify(label)});if(!el)throw Error('Input missing');el.value=${JSON.stringify(value)};el.dispatchEvent(new CustomEvent('ionInput',{detail:{value:${JSON.stringify(value)}},bubbles:true}))})()`);
  };
  const navigate = async path => {
    await send('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
    await wait('document.readyState === "complete"');
  };
  await send('Runtime.enable');
  await navigate('/');
  await wait(textIncludes('Launch Hackathon Demo Mode'));
  await click('Launch Hackathon Demo Mode');
  await wait(textIncludes('Care Hub'));
  console.log('PASS demo launch');
  await navigate('/tabs/speak');
  await wait(textIncludes('Choose how AI helps'));
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('kidscare_ai_v1_consent_state')||'{}').cloudAiFallback===true"), false);
  await click('Load Demo Sentence');
  await click('Extract Structured Events');
  await wait(textIncludes('Review & Confirm Extracted Records'));
  await wait(textIncludes('Local rules (not generative AI)'));
  await click('Confirm & Save');
  await wait(textIncludes('Saved 4 care records'));
  console.log('PASS private-by-default extraction, honest local fallback, and save');
  await navigate('/tabs/insights');
  await wait(textIncludes('Timeline'));
  await wait(textIncludes('Meal / Food'));
  console.log('PASS saved records persist into timeline');
  await evaluate(`(()=>{const segment=[...(${visiblePage}).querySelectorAll('ion-segment')][0];segment.value='assistant';segment.dispatchEvent(new CustomEvent('ionChange',{detail:{value:'assistant'},bubbles:true}))})()`);
  await wait(textIncludes('Ask KidsCare AI'));
  await input('Your Question', 'Suggest a 15-minute calming evening activity before bedtime.');
  // Delay the service so the progress and duplicate-submit behavior are observable.
  await evaluate(`(async()=>{
    const {hybridAIService}=await import('/src/services/HybridAIService.ts');
    globalThis.__originalGenerate=hybridAIService.generateText;
    globalThis.__assistantCalls=0;
    hybridAIService.generateText=request=>{globalThis.__assistantCalls++;return new Promise(resolve=>{globalThis.__finishAssistant=resolve;request.signal?.addEventListener('abort',()=>resolve({text:'',source:'unavailable',error:'AI request cancelled.',latencyMs:20}),{once:true})})};
  })()`);
  await click('Ask KidsCare AI');
  await wait(textIncludes('Thinking about your question'));
  assert.equal(await evaluate(`([...(${visiblePage}).querySelectorAll('ion-button')].find(e=>e.textContent.includes('Thinking…'))).disabled`), true);
  assert.equal(await evaluate(`Boolean((${visiblePage}).querySelector('[role="status"] ion-spinner'))`), true);
  await evaluate(`globalThis.__finishAssistant({text:'',source:'unavailable',latencyMs:20,error:'On-device AI is unavailable. Allow cloud AI to continue.'})`);
  await wait(textIncludes('On-device AI is unavailable. Allow cloud AI to continue.'));
  assert.equal(await evaluate(`(${visiblePage}).textContent.includes('connect Firebase AI for full generative replies')`), false);
  assert.equal(await evaluate(`(${visiblePage}).textContent.includes('Thinking about your question')`), false);
  await click('Ask KidsCare AI');
  await wait(textIncludes('Thinking about your question'));
  await evaluate(`globalThis.__finishAssistant(${JSON.stringify({"text": "## Calm bedtime\n\n1. **Picture books:** Try five minutes of picture books.\n2. *Quiet songs* for five minutes.\n3. Five minutes of cuddles.", "source": "cloud", "latencyMs": 20})})`);
  await wait(textIncludes('five minutes of picture books'));
  await wait(textIncludes('Source: Cloud AI'));
  assert.equal(await evaluate(`Boolean((${visiblePage}).querySelector('.kc-ai-response h2'))`), true);
  assert.equal(await evaluate(`(${visiblePage}).querySelectorAll('.kc-ai-response ol > li').length`), 3);
  assert.equal(await evaluate(`(${visiblePage}).querySelector('.kc-ai-response strong')?.textContent`), 'Picture books:');

  assert.equal(await evaluate('globalThis.__assistantCalls'), 2);
  await click('Ask KidsCare AI');
  await wait(textIncludes('Still working on your answer'));
  await click('Cancel request');
  await wait(textIncludes('AI request cancelled.'));
  assert.equal(await evaluate(`(${visiblePage}).textContent.includes('Still working on your answer')`), false);

  await evaluate(`(()=>{const segment=[...(${visiblePage}).querySelectorAll('ion-segment')][0];segment.value='learn_stories';segment.dispatchEvent(new CustomEvent('ionChange',{detail:{value:'learn_stories'},bubbles:true}))})()`);
  await wait(textIncludes('Generate Weekly Learning Plan'));
  await click('Generate Weekly Learning Plan');
  await wait(textIncludes('Creating a weekly learning plan'));
  await click('Cancel request');
  await wait(textIncludes('AI request cancelled.'));
  assert.equal(await evaluate(`(${visiblePage}).textContent.includes('Offline Age-Adapted Plan')`), false);
  await click('Generate Positive Story');
  await wait(textIncludes('Writing your bedtime story'));
  await click('Cancel request');
  await wait(textIncludes('AI request cancelled.'));
  assert.equal(await evaluate(`(${visiblePage}).textContent.includes('Tale for')`), false);
  console.log('PASS learning plan and bedtime story cancellation without fallback results');
  await evaluate(`(async()=>{const {hybridAIService}=await import('/src/services/HybridAIService.ts');hybridAIService.generateText=globalThis.__originalGenerate})()`);
  console.log('PASS assistant progress, unavailable reason, retry, and readable source labels (stubbed AI)');

  await navigate('/settings');
  await wait(textIncludes('Verify cloud AI'));
  assert.equal(await evaluate(`([...(${visiblePage}).querySelectorAll('ion-button')].find(e=>e.textContent.includes('Verify cloud AI'))).disabled`), true);
  await input('Add Child Name', 'Browser Test Child');
  await click('Add Child Profile');
  await wait(textIncludes('Browser Test Child'));
  await input('Caregiver Email', 'browser@example.test');
  await input('Display Name', 'Browser Caregiver');
  await click('Invite Family Member');
  await wait(textIncludes('Browser Caregiver'));
  console.log('PASS add child and record caregiver invitation');
  await click('Manage Monitoring Devices');
  await wait(textIncludes('Demo mode — showing sessions on this device.'));
  console.log('PASS device navigation');
  await navigate('/tabs/routine');
  await wait(textIncludes('Flexible Daily Schedule'));
  await click('Done');
  console.log('PASS routine actions');
  await navigate('/tabs/guardian');
  await wait(textIncludes('Start Monitoring'));
  // This is a lifecycle test, not proof of a real vision model's accuracy.
  await evaluate(`(async()=>{
    const {objectDetectionService}=await import('/src/services/ObjectDetectionService.ts');
    objectDetectionService.initialize=async()=>({});
    objectDetectionService.detectVideoFrame=async()=>[];
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async options=>{
      const stream=await original(options);globalThis.__testCameraTracks=stream.getTracks();return stream;
    };
  })()`);
  await click('Start Monitoring');
  await wait(textIncludes('Local vision active'));
  await click('Stop Monitoring');
  await wait('globalThis.__testCameraTracks?.every(track=>track.readyState==="ended")');
  console.log('PASS camera lifecycle with synthetic media and stubbed vision');
  await navigate('/settings');
  await wait(textIncludes('Sign Out'));
  await click('Verify on-device AI');
  await wait(textIncludes('AI unavailable'));
  console.log('PASS unsupported device reports failure without fabricated AI proof');
  await click('Sign Out');
  await wait(textIncludes('Launch Hackathon Demo Mode'));
  await navigate('/tabs/guardian');
  await wait(textIncludes('Launch Hackathon Demo Mode'));
  console.log('PASS sign-out and protected deep links');
  assert.deepEqual(exceptions, [], `Browser runtime exceptions: ${exceptions.join(', ')}`);
  console.log('All browser smoke checks passed. These checks do not prove live model inference.');
} finally {
  ws?.close();
  browser.kill('SIGTERM'); server.kill('SIGTERM');
  await sleep(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 3 });
}
