const test = require("node:test");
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

// Runs on the real table, using narrow-screen layout and the game's ordinary menu flow.
async function exerciseGestures() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const cards = () => Array.from(document.querySelectorAll("#hand > [data-card]"));
  const order = () => cards().map(card => card.dataset.card).join(",");
  const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
  const center = card => {
    const box = card.getBoundingClientRect();
    return {clientX:box.left + box.width/2, clientY:box.top + box.height/2};
  };
  const touch = (type, card, point = center(card)) => {
    card.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:"touch",isPrimary:true,
      button:0,buttons:type==="pointerup" ? 0 : 1,bubbles:true,cancelable:true,...point}));
  };
  const click = card => card.dispatchEvent(new MouseEvent("click",{detail:1,bubbles:true,cancelable:true}));
  const selected = () => cards().filter(card => card.getAttribute("aria-pressed")==="true");
  const popup = () => document.querySelector(".moon-preview[open]");
  let result;
  try {
    function checkPanelFit(name) {
      const body = document.querySelector(".cw-body");
      check(body.scrollHeight <= body.clientHeight + 2, name + " requires vertical scrolling at "+innerWidth+"x"+innerHeight+" ("+body.scrollHeight+" vs "+body.clientHeight+")");
    }
    document.querySelector(".parlor-play").click();
    checkPanelFit("New run");
    document.querySelector('[form="cw-new-run"]').click();
    checkPanelFit("Blind selection");
    document.querySelector('[data-cw="start-blind"]').click();
    document.querySelector('[data-action="deck-odds"]').click();
    checkPanelFit("Deck cards");
    const fans = document.querySelectorAll(".cw-deck-rows .cw-deck-cards");
    check(fans.length===4 && [...fans].every(row=>row.offsetHeight && row.scrollWidth<=row.clientWidth+1),
      "Opening the deck should show four complete suit fans");
    document.querySelector(".deck-section-switch").click();
    checkPanelFit("Draw odds");
    const matrix = document.querySelector(".dm-scroll");
    check(matrix.clientWidth>0 && matrix.scrollWidth <= matrix.clientWidth + 1,"All ranks should fit in the mobile matrix");
    document.querySelector(".deck-section-switch").click();
    checkPanelFit("Deck cards");
    check(document.querySelector(".cw-deck-rows").offsetHeight > 0,"Deck switch should reveal cards");
    document.querySelector(".cw-x").click();
    document.querySelector('[data-action="menu"]').click();
    checkPanelFit("Resume menu");
    const original = order();
    document.querySelector('[data-cw="start-daily"]').click();
    check(document.querySelector('[data-page="daily-confirm"]'),"A daily should warn before replacing a run");
    document.querySelector('.cw-footer [data-cw="close"]').click();
    document.querySelector('[data-cw="continue-run"]').click();
    check(order() === original,"Cancelling a daily should preserve the hand");
    const hand = cards();
    check(hand.length>=5,"Expected a dealt hand");
    touch("pointerdown",hand[1]);
    touch("pointerup",hand[1]);
    click(hand[1]);
    check(selected().length===1 && selected()[0]===hand[1],"Quick tap should select one card");

    const still = center(hand[0]);
    touch("pointerdown",hand[0],still);
    await sleep(320);
    touch("pointerup",hand[0],still);
    click(hand[0]);
    check(!popup() && selected().length===1,"Releasing just after pickup should leave selection alone");

    const mover = hand[1], destination = center(hand.at(-1));
    touch("pointerdown",mover);
    await sleep(320);
    check(document.querySelector(".touch-drag-ghost"),"A stationary hold should pick up the card");
    check(document.querySelector("#hand .touch-drop-slot"),"The hand should show a destination");
    await sleep(220);
    check(!popup(),"Holding a card must leave the drag available");
    touch("pointermove",mover,destination);
    touch("pointerup",mover,destination);
    click(cards().at(-1));
    const expected = [...hand.filter(card=>card!==mover),mover].map(card=>card.dataset.card).join(",");
    check(order()===expected,"Dropping should move the chosen card to the end");
    check(selected().length===1 && selected()[0].dataset.card===mover.dataset.card,"Dropping should preserve selection");
    const saved = CWProgress.createStore().getRun();
    check(saved.cardOrderMode==="manual" && saved.hand.map(c=>c.id).join(",")===expected,"Manual order should be saved");
    check(!document.querySelector(".touch-drag-ghost,.touch-drop-slot") && !popup(),"Drop should clean up the preview");

    const cancel = cards()[0];
    touch("pointerdown",cancel);
    await sleep(320);
    touch("pointermove",cancel,center(cards()[3]));
    touch("pointercancel",cancel);
    check(order()===expected && !document.querySelector(".touch-drag-ghost,.touch-drop-slot"),"Cancellation should restore the hand");

    const start = cards()[0];
    touch("pointerdown",start);
    touch("pointermove",start,center(cards()[2]));
    touch("pointerup",start,center(cards()[2]));
    click(start);
    await sleep(320);
    // The headless virtual clock can advance timers before painting the swipe frame.
    // Tapping the fourth card redraws selection synchronously, through the normal UI.
    const fourth=cards()[3];
    touch("pointerdown",fourth);
    touch("pointerup",fourth);
    click(fourth);
    check(order()===expected && selected().length===5,"Swipe and tap should select the full five-card hand");
    check(!document.querySelector(".touch-drag-ghost"),"A completed swipe must not trigger a delayed pickup");

    const holdPoint = center(start);
    touch("pointerdown",start,holdPoint);
    await sleep(550);
    touch("pointerup",start,holdPoint);
    check(popup(),"Releasing a stationary long hold should inspect the card");
    result = "passed";
  } catch (error) {
    result = error.message;
  }
  document.body.replaceChildren(Object.assign(document.createElement("output"),{id:"gesture-result",textContent:result}));
}

test("touch hand supports hold-and-drag, cancellation, selection and inspection",{
  skip:browser ? false : "Set CHROME_BIN to run the browser gesture test"
}, t => {
  const project = path.resolve(__dirname,"..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"card-wizard-touch-"));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  const fixture = path.join(temp,"table.html");
  const base = pathToFileURL(project+path.sep).href;
  const page = fs.readFileSync(path.join(project,"index.html"),"utf8")
    .replace("<head>",'<head><base href="'+base+'">')
    .replace("</body>",'<script>addEventListener("DOMContentLoaded",'+exerciseGestures.toString()+')</script></body>');
  fs.writeFileSync(fixture,page);
  const args = ["--headless","--no-first-run","--disable-extensions","--disable-background-networking","--mute-audio",
    "--user-agent=Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
    "--window-size=390,844","--virtual-time-budget=6000","--dump-dom","--user-data-dir="+path.join(temp,"profile")];
  if (process.getuid?.()===0) args.push("--no-sandbox");
  const html = execFileSync(browser,[...args,pathToFileURL(fixture).href],{
    encoding:"utf8",timeout:15000,maxBuffer:2*1024*1024,windowsHide:true,stdio:["ignore","pipe","pipe"]
  });
  const report = html.match(/<output id="gesture-result">([^<]*)<\/output>/);
  assert.ok(report,"The browser did not finish the gesture checks");
  assert.equal(report[1],"passed");
});
