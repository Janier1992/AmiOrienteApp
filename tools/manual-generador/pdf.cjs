const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const p=await b.newPage();
 await p.goto('file://'+process.argv[2],{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.pdf({path:process.argv[3],preferCSSPageSize:true,printBackground:true});
 console.log('chromium',b.version());await b.close();})();
