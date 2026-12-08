// Regression: the obsolete flow factor must not affect the replacement area model.
const a=require('node:assert/strict'),C=require('../dist/cda.js');
const room={length:25,width:100};for(const cmhPerHp of [null,0,25,50,-1]){const r=C.calculate({flow:1e7,cmhPerHp,pressure:-1,dewpoint:100},room);a(r.ready);a.equal(r.horsepower,100);a.equal(r.power,100*.7457);}
const migrated=C.sanitize({version:3,flow:300,cmhPerHp:25});a.equal(migrated.flow,undefined);a.equal(migrated.cmhPerHp,undefined);a.equal(migrated.version,4);console.log('Legacy CDA flow factors removed; 25 m²/HP is used independently.');
