const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {execFileSync} = require("node:child_process");

const browser = [
  process.env.CHROME_BIN,
  "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  path.join(process.env.ProgramFiles || "", "Google/Chrome/Application/chrome.exe"),
  path.join(process.env["ProgramFiles(x86)"] || "", "Microsoft/Edge/Application/msedge.exe")
].find(file => file && fs.existsSync(file));

const skip = browser ? false : "Set CHROME_BIN to run the browser tests";

function runTable(t,exercise,{width=390,height=844,budget=6000,setup=()=>{},sizes}={}) {
  const project = path.resolve(__dirname,"..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"card-wizard-test-"));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  const fixture = path.join(temp,"table.html");
  const base = pathToFileURL(project+path.sep).href;
  const check = sizes ? `()=> (${phoneFrames})(${exercise},${JSON.stringify(sizes)})` : exercise.toString();
  const page = fs.readFileSync(path.join(project,"index.html"),"utf8")
    .replace("<head>",'<head><base href="'+base+'">')
    .replace("</head>", '<script>('+setup.toString()+')()</script></head>')
    .replace("</body>",'<script>addEventListener("DOMContentLoaded",'+check+')</script></body>');
  fs.writeFileSync(fixture,page);
  const args = ["--headless","--no-first-run","--disable-extensions","--disable-background-networking","--mute-audio",
    ...(width<=600 ? ["--user-agent=Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"] : []),
    "--window-size="+width+","+height,"--virtual-time-budget="+budget,"--dump-dom","--user-data-dir="+path.join(temp,"profile")];
  if (process.getuid?.()===0) args.push("--no-sandbox");
  const html = execFileSync(browser,[...args,pathToFileURL(fixture).href],{
    encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,windowsHide:true,stdio:["ignore","pipe","pipe"]
  });
  const report = html.match(/<output id="gesture-result">([^<]*)<\/output>/);
  assert.ok(report,"The browser did not finish the table checks");
  assert.equal(report[1],"passed");
}

// A headless window includes browser chrome and has a platform-dependent
// minimum width. Borderless frames give the game exact CSS viewport sizes.
// Exercises run once in each frame, and should throw on failure.
async function phoneFrames(exercise,sizes) {
  if (window!==window.top) {
    const result={phone:true,width:innerWidth,height:innerHeight};
    try { await exercise(); }
    catch(error) { result.failure=error.message || String(error); }
    parent.postMessage(result,'*');
    return;
  }
  const failures=[];
  const frame=document.createElement('iframe');
  frame.style.border='0';
  function advance() {
    if (!sizes.length) {
      document.body.replaceChildren(Object.assign(document.createElement('output'),{
        id:'gesture-result',textContent:failures.join(' / ') || 'passed'
      }));
      return;
    }
    [frame.width,frame.height]=sizes.shift();
    frame.src=location.pathname+'?phone='+sizes.length;
  }
  window.addEventListener('message',event=>{
    if (event.source!==frame.contentWindow || event.data?.phone!==true) return;
    const {width,height,failure}=event.data;
    if (width!==Number(frame.width) || height!==Number(frame.height)) {
      failures.push('Expected '+frame.width+'×'+frame.height+', got '+width+'×'+height);
    } else if (failure) failures.push(width+'×'+height+' '+failure);
    advance();
  });
  advance();
  document.body.append(frame);
}
function runPhoneTable(t,exercise,{sizes=[[320,568],[360,640],[390,844],[568,320],[844,390]],setup,budget=12000}={}) {
  runTable(t,exercise,{width:1024,height:1000,sizes,setup,budget});
}
module.exports={runTable,runPhoneTable,skip};
