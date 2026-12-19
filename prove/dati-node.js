// dati.js letto da Node (per i controlli sul PDF)
const vm=require('vm'),fs=require('fs');const w={};vm.runInNewContext(fs.readFileSync(__dirname+'/dati.js','utf8'),{window:w});module.exports=w.__DB;
