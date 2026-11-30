// Replayable one-line chunk repair. usage: node apply-gantt-fix.mjs <repo-root>
// GanttView chunk imported ./index-DAxkR1PA.js while the page entry is ./index-repair-candidate.js,
// which loaded a second module copy (second React) -> React error 321 / white screen on the Gantt tab.
// Rewrites only that import specifier. Anchor must match exactly once.
import fs from 'fs';import crypto from 'crypto';
const root=process.argv[2]||'.';const f=root+'/assets/GanttView-Bdkq0oNH.js';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
let s=fs.readFileSync(f,'utf8');const before=sha(s);
const a='from"./index-DAxkR1PA.js"';const n=s.split(a).length-1;if(n!==1)throw Error('anchor count '+n);
s=s.replace(a,'from"./index-repair-candidate.js"');fs.writeFileSync(f,s);
console.log('before',before,'after',sha(s));
