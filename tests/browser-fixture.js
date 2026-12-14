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

function runTable(t,exercise,{width=390,height=844,budget=6000,setup=()=>{}}={}) {
  const project = path.resolve(__dirname,"..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"card-wizard-test-"));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  const fixture = path.join(temp,"table.html");
  const base = pathToFileURL(project+path.sep).href;
  const page = fs.readFileSync(path.join(project,"index.html"),"utf8")
    .replace("<head>",'<head><base href="'+base+'">')
    .replace("</head>", '<script>('+setup.toString()+')()</script></head>')
    .replace("</body>",'<script>addEventListener("DOMContentLoaded",'+exercise.toString()+')</script></body>');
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
module.exports={runTable,skip};
