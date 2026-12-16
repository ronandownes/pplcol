'use strict';
const byId=id=>document.getElementById(id);
const status=byId('status'), download=byId('download'), view=byId('view'), preview=byId('preview');
const query=new URLSearchParams(location.search);
const key=query.get('paper');
let record,url;
async function get(path,kind,options){const r=await fetch(path,options);if(!r.ok)throw Error('Could not load '+kind+'. Please try again.');return r;}
async function load(){try{
 if(!/^\d{4}-p[12]$/.test(key||''))throw Error('Select a worked paper from the catalogue.');
 const catalogue='./overlay-catalogue.json?v=5561470';
 const fresh={cache:'no-cache'};
 const marked=query.get('marks')==='1'&&!query.has('blue');
 let data=await get(catalogue,'the paper catalogue',fresh).then(r=>r.json());record=data[key];
 // The listing and renderer manifest can be cached independently immediately after publication.
 if(!record||(marked&&!record.marksOverlay)){
  data=await get(catalogue+'&refresh='+Date.now(),'the refreshed paper catalogue',fresh).then(r=>r.json());record=data[key];
 }
 if(!record)throw Error('A complete worked version is not available yet.');
 const name=record.year+' · Paper '+record.paper+' · Ordinary Level';
 byId('title').textContent=name; document.title=name+' | Worked solutions'; const original=byId('original');original.href=record.original;original.hidden=false;await openPaper();
}catch(e){status.textContent=e.message;if(window.parent!==window&&new URLSearchParams(location.search).has('handoff'))window.parent.postMessage({type:'well-connected-worked-pdf',error:true},location.origin);}}
async function openPaper(){status.textContent='Adding the worked solutions…';
 try{
  if(!window.PDFLib)throw Error('The PDF engine did not load. Reload the page and try again.');
  const [original,layer]=await Promise.all([get(record.original,'the original paper').then(r=>r.arrayBuffer()),get(record.overlay,'the worked solutions').then(r=>r.arrayBuffer())]);
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',original))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==record.sha256)throw Error('The archive paper did not match the verified original.');
  const pdf=await PDFLib.PDFDocument.load(original);const overlay=await PDFLib.PDFDocument.load(layer);
  if(pdf.getPageCount()!==record.pageCount||overlay.getPageCount()!==record.pageCount)throw Error('The worked pages do not match the original.');
  const indices=record.workedPages.map(n=>n-1);const embedded=await pdf.embedPdf(layer,indices);
  for(let i=0;i<indices.length;i++){const page=pdf.getPage(indices[i]), a=page.getSize(), b=overlay.getPage(indices[i]).getSize();if(Math.abs(a.width-b.width)>.5||Math.abs(a.height-b.height)>.5)throw Error('The worked page sizes do not match.');page.drawPage(embedded[i],{x:0,y:0,width:a.width,height:a.height});}
  const marked=query.get('marks')==='1'&&!query.has('blue');
  if(marked){
   if(!record.marksOverlay||!record.markedPages?.length)throw Error('Verified marking scales are not available for this paper.');
   const bytes=await get(record.marksOverlay,'the verified marking scales').then(r=>r.arrayBuffer());
   const scalePdf=await PDFLib.PDFDocument.load(bytes);
   if(scalePdf.getPageCount()!==record.pageCount)throw Error('The marking scale pages do not match.');
   const markedIndices=record.markedPages.map(n=>n-1);
   const layers=await pdf.embedPdf(bytes,markedIndices);
   for(let i=0;i<markedIndices.length;i++){const page=pdf.getPage(markedIndices[i]), a=page.getSize(), b=scalePdf.getPage(markedIndices[i]).getSize();if(Math.abs(a.width-b.width)>.5||Math.abs(a.height-b.height)>.5)throw Error('The marking scale page sizes do not match.');page.drawPage(layers[i],{x:0,y:0,width:a.width,height:a.height});}
  }
  pdf.setTitle('Leaving Cert Mathematics · Ordinary Level · '+record.year+' Paper '+record.paper+(marked?' · Solutions + marks':' · Worked solutions'));
  const bytes=await pdf.save();if(window.parent!==window&&new URLSearchParams(location.search).has('handoff')){window.parent.postMessage({type:'well-connected-worked-pdf',pdf:new Blob([bytes],{type:'application/pdf'}),page:record.workedPages[0]},location.origin);return;}if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));download.href=url;download.download='LC-'+record.year+'-Ordinary-Paper-'+record.paper+(marked?'-Solutions-and-Marks.pdf':'-Worked-Solutions.pdf');download.hidden=false;view.href=url+'#page='+record.workedPages[0];view.hidden=false;
  if(new URLSearchParams(location.search).has('direct')||matchMedia('(pointer:coarse)').matches){location.replace(view.href);}else{preview.src=view.href;preview.hidden=false;}
  status.textContent='Ready. All '+record.pageCount+' original pages are retained.';
 }catch(e){status.textContent=e.message;if(window.parent!==window&&new URLSearchParams(location.search).has('handoff'))window.parent.postMessage({type:'well-connected-worked-pdf',error:true},location.origin);}}
load();