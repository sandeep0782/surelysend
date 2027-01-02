import type { Values } from "@/lib/advanced-tool-types";
import { hexColor } from "@/lib/advanced-tool-engine";

export type FileOutput={blob?:Blob;name?:string;message:string;preview?:Blob;details?:[string,string][];text?:string;secondary?:{blob:Blob;name:string}};
const fail=(s:string):never=>{throw new Error(s)};
export const fileSize=(n:number)=>n>=1024*1024?(n/1024/1024).toFixed(2)+" MB":(n/1024).toFixed(1)+" KB";
const safeName=(name:string)=>name.replace(/\.[^.]+$/,"").replace(/[^a-zA-Z0-9_-]/g,"-").slice(0,80)||"file";
function bounded(v:Values,key:string,min:number,max:number,whole=false){const x=Number(v[key]);if(!v[key]?.trim()||!Number.isFinite(x)||x<min||x>max||(whole&&!Number.isInteger(x)))return fail(key+" must be "+(whole?"a whole number ":"")+"between "+min+" and "+max+".");return x}
export function parsePages(input:string,total:number,limit=500){
 if(!input.trim()){if(total>limit)return fail("Choose a smaller page range (maximum "+limit+").");return Array.from({length:total},(_,i)=>i)}
 const out:number[]=[];
 for(const token of input.split(",")){
  const m=token.trim().match(/^(\d+)(?:-(\d+))?$/);if(!m)return fail("Use page numbers or ascending ranges separated by commas.");
  const a=Number(m[1]),b=m[2]?Number(m[2]):a;if(a<1||b<a||b>total||!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return fail("Page range is outside document.");
  if(out.length+b-a+1>limit)return fail("Too many output pages (maximum "+limit+").");
  for(let x=a;x<=b;x++)out.push(x-1)
 }
 return out;
}
function canvas(w:number,h:number){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>20e6||w>10000||h>10000)return fail("Output exceeds the 20 megapixel or 10,000 pixel side limit.");
 const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
function ctx(c:HTMLCanvasElement){const x=c.getContext("2d",{willReadFrequently:true});if(!x)return fail("Canvas is not available.");return x}
function jpegOrPng(c:HTMLCanvasElement,type:string,quality?:number):Promise<Blob>{
 return new Promise((resolve,reject)=>c.toBlob(b=>b&&b.type===type?resolve(b):reject(new Error("The browser cannot encode this output format.")),type,quality));
}
function validateImage(file:File){
 if(!/\.(png|jpe?g|webp)$/i.test(file.name)&&!["image/png","image/jpeg","image/webp"].includes(file.type))return fail("Select a PNG, JPG or WebP image.");
 if(file.size>25*1024*1024)return fail("Maximum image size is 25 MB.");
}
async function verifyRaster(file:File) {
 validateImage(file);
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const png=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
 const jpg=b[0]===255&&b[1]===216&&b[2]===255;
 const webp=String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP";
 if(!png&&!jpg&&!webp)return fail("Unrecognised raster data. Only actual PNG, JPEG and WebP are supported.");
 return png?"image/png":jpg?"image/jpeg":"image/webp";
}
async function decode(file:File){
 await verifyRaster(file);const source=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=source;await img.decode();
  const c=canvas(img.naturalWidth,img.naturalHeight);ctx(c).drawImage(img,0,0);return c;
 } finally{URL.revokeObjectURL(source)}
}
export async function imagePreview(file:File){
 const src=await decode(file);
 const scale=Math.min(1,900/Math.max(src.width,src.height));const c=canvas(Math.max(1,Math.round(src.width*scale)),Math.max(1,Math.round(src.height*scale)));ctx(c).drawImage(src,0,0,c.width,c.height);
 return {blob:await jpegOrPng(c,"image/png"),width:src.width,height:src.height};
}
function readDataUrl(file:File):Promise<string>{return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(new Error("Unable to read image."));r.onload=()=>resolve(String(r.result));r.readAsDataURL(file)})}
async function jpegExif(file:File):Promise<[string,string][]>{
 // Selected EXIF fields only; bounds-check TIFF offsets and entry lengths.
 const a=new Uint8Array(await file.arrayBuffer());if(a[0]!==255||a[1]!==216)return [];
 const view=new DataView(a.buffer);let p=2;
 while(p+4<a.length&&a[p]===255){
  const marker=a[p+1];if(marker===0xda||marker===0xd9)break;const len=view.getUint16(p+2);if(len<2||p+2+len>a.length)break;
  if(marker===0xe1&&String.fromCharCode(...a.subarray(p+4,p+10))==="Exif\0\0"){
   const base=p+10,end=p+2+len;if(base+8>end)break;
   const endian=view.getUint16(base);if(endian!==0x4949&&endian!==0x4d4d)break;const le=endian===0x4949;
   const u16=(o:number)=>view.getUint16(o,le),u32=(o:number)=>view.getUint32(o,le);if(u16(base+2)!==42)break;
   const rows:[string,string][]=[];const seen=new Set<number>();
   const read=(off:number,depth:number)=>{const at=base+off;if(depth>1||seen.has(at)||at<base||at+2>end)return;seen.add(at);const cnt=Math.min(u16(at),256);
    for(let i=0;i<cnt;i++){const x=at+2+i*12;if(x+12>end)break;const tag=u16(x),type=u16(x+2),count=u32(x+4);
     if(tag===0x8769&&type===4&&count===1){read(u32(x+8),depth+1);continue}
     const names:Record<number,string>={0x010f:"Camera make",0x0110:"Camera model",0x0132:"Recorded date / time",0x9003:"Original date / time",0x0112:"EXIF orientation"};
     if(!names[tag])continue;
     if(type===2&&count>0&&count<=1024){const start=count<=4?x+8:base+u32(x+8);if(start>=base&&start+count<=end)rows.push([names[tag],new TextDecoder().decode(a.subarray(start,start+count)).replace(/\0/g,"").trim()]);}
     else if(tag===0x0112&&type===3&&count===1)rows.push([names[tag],String(u16(x+8))])
    }
   };read(u32(base+4),0);return rows;
  }p+=2+len;
 }
 return [];
}
const channels=(s:string)=>hexColor(s).slice(1).match(/../g)!.map(x=>parseInt(x,16));
export async function runImage(slug:string,files:File[],v:Values):Promise<FileOutput>{
 const file=files[0];if(!file)return fail("Choose an image first.");validateImage(file);
 const base=safeName(file.name);
 if(slug==="image-to-base64"){
  if(file.size>2*1024*1024)return fail("Maximum 2 MB for Base64 output.");
  const mime=await verifyRaster(file);
  const raw=await readDataUrl(file);
  const text="data:"+mime+";base64,"+raw.slice(raw.indexOf(",")+1);
  if(!/^data:image\/(jpeg|png|webp);base64,/.test(text))return fail("Choose a recognized raster image.");
  return {text,message:"Base64 data URL generated.",blob:new Blob([text],{type:"text/plain"}),name:base+"-base64.txt",details:[["Source",fileSize(file.size)],["Encoded characters",String(text.length)]]};
 }
 const src=await decode(file),w=src.width,h=src.height;
 if(slug==="image-metadata-viewer")return {message:"Selected image properties.",details:[["Filename",file.name],["File type",file.type||"Unknown"],["File size",fileSize(file.size)],["Decoded dimensions",w+" × "+h],["Decoded pixels",String(w*h)],...await jpegExif(file)]};
 if(slug==="image-color-picker"){
  const x=bounded(v,"x",0,w-1,true),y=bounded(v,"y",0,h-1,true),d=ctx(src).getImageData(x,y,1,1).data;
  const hex="#"+Array.from(d.slice(0,3),n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
  return {message:"Sampled pixel at "+x+", "+y,details:[["HEX",hex],["RGBA","rgba("+[d[0],d[1],d[2],(d[3]/255).toFixed(3)].join(", ")+")"]],text:hex};
 }
 let out=canvas(w,h);const c=ctx(out);let type="image/png",quality=.9,extension="png";
 switch(slug){
 case "png-to-jpg-converter":case "webp-converter":{
  const format=slug==="png-to-jpg-converter"?"JPG":v.format;
  type=format==="JPG"?"image/jpeg":format==="WebP"?"image/webp":"image/png";extension=format==="JPG"?"jpg":format.toLowerCase();quality=bounded(v,"quality",1,100)/100;
  if(type==="image/jpeg"){c.fillStyle=hexColor(v.background);c.fillRect(0,0,w,h)}c.drawImage(src,0,0);break}
 case "image-cropper":{const x=bounded(v,"x",0,w-1,true),y=bounded(v,"y",0,h-1,true),cw=bounded(v,"width",1,w-x,true),ch=bounded(v,"height",1,h-y,true);out=canvas(cw,ch);ctx(out).drawImage(src,x,y,cw,ch,0,0,cw,ch);break}
 case "image-watermark":{c.drawImage(src,0,0);const text=v.text.trim();if(!text||text.length>150)return fail("Enter 1–150 watermark characters.");const size=w*bounded(v,"size",1,30)/100;c.font="600 "+size+"px sans-serif";c.globalAlpha=bounded(v,"opacity",0,100)/100;c.fillStyle=hexColor(v.color);c.textBaseline="middle";const pad=Math.max(4,w*.04);if(v.position==="Centre"){c.textAlign="center";c.fillText(text,w/2,h/2,w-2*pad)}else if(v.position==="Top left"){c.textAlign="left";c.fillText(text,pad,Math.min(h/2,pad+size/2),w-2*pad)}else{c.textAlign="right";c.fillText(text,w-pad,Math.max(h/2,h-pad-size/2),w-2*pad)}break}
 case "image-background-color-changer":{const bg=channels(v.background);if(v.style==="Transparent pixels only"){c.fillStyle=hexColor(v.background);c.fillRect(0,0,w,h);c.drawImage(src,0,0)}else{c.drawImage(src,0,0);const old=channels(v.old),tol=bounded(v,"tolerance",0,442),im=c.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){if(Math.hypot(im.data[i]-old[0],im.data[i+1]-old[1],im.data[i+2]-old[2])<=tol){im.data[i]=bg[0];im.data[i+1]=bg[1];im.data[i+2]=bg[2]}}c.putImageData(im,0,0)}break}
 case "image-to-grayscale":{c.drawImage(src,0,0);const im=c.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){const y=Math.round(.2126*im.data[i]+.7152*im.data[i+1]+.0722*im.data[i+2]);im.data[i]=im.data[i+1]=im.data[i+2]=y}c.putImageData(im,0,0);break}
 case "image-flipper-rotator":{const angle=bounded(v,"angle",0,270,true);if(![0,90,180,270].includes(angle))return fail("Angle must be a quarter turn.");out=canvas(angle%180===0?w:h,angle%180===0?h:w);const a=ctx(out);a.translate(out.width/2,out.height/2);a.rotate(angle*Math.PI/180);a.scale(v.flip==="Horizontal"?-1:1,v.flip==="Vertical"?-1:1);a.drawImage(src,-w/2,-h/2);break}
 case "passport-photo-maker":{
  const mmw=bounded(v,"width",10,150),mmh=bounded(v,"height",10,150),dpi=bounded(v,"dpi",72,600,true);
  out=canvas(Math.round(mmw*dpi/25.4),Math.round(mmh*dpi/25.4));const a=ctx(out);a.fillStyle=hexColor(v.background);a.fillRect(0,0,out.width,out.height);
  const scale=v.fit==="Cover crop"?Math.max(out.width/w,out.height/h):Math.min(out.width/w,out.height/h);a.drawImage(src,(out.width-w*scale)/2,(out.height-h*scale)/2,w*scale,h*scale);
  const blob=await jpegOrPng(out,"image/jpeg",.94);const {PDFDocument}=await import("pdf-lib");const pdf=await PDFDocument.create();const page=pdf.addPage([mmw*72/25.4,mmh*72/25.4]);const img=await pdf.embedJpg(await blob.arrayBuffer());page.drawImage(img,{x:0,y:0,width:page.getWidth(),height:page.getHeight()});
  return {blob,preview:blob,name:base+"-photo.jpg",secondary:{blob:new Blob([new Uint8Array(await pdf.save())],{type:"application/pdf"}),name:base+"-print-size.pdf"},message:"Photo prepared; verify the official requirements independently.",details:[["Output pixels",out.width+" × "+out.height],["PDF physical page",mmw+" × "+mmh+" mm"]]};
 }
 default:return fail("Unknown image operation.");
 }
 const blob=await jpegOrPng(out,type,quality);
 return {blob,preview:blob,name:base+"-"+slug+"."+extension,message:"Output generated. Review before use.",details:[["Original dimensions",w+" × "+h],["Output dimensions",out.width+" × "+out.height],["Original size",fileSize(file.size)],["Output size",fileSize(blob.size)]]};
}

export async function runImagesToPdf(files:File[],v:Values):Promise<FileOutput>{
 if(!files.length||files.length>50)return fail("Choose 1–50 raster images.");
 const {PDFDocument}=await import("pdf-lib");const pdf=await PDFDocument.create();
 const size:[number,number]=v.size==="A4 landscape"?[841.89,595.28]:v.size==="Letter portrait"?[612,792]:[595.28,841.89];
 const margin=bounded(v,"margin",0,45)*72/25.4;
 for(const file of files){const src=await decode(file),out=canvas(src.width,src.height);const c=ctx(out);c.fillStyle="#FFFFFF";c.fillRect(0,0,src.width,src.height);c.drawImage(src,0,0);
  const img=await pdf.embedJpg(await(await jpegOrPng(out,"image/jpeg",.92)).arrayBuffer());const page=pdf.addPage(size);const scale=Math.min((size[0]-2*margin)/img.width,(size[1]-2*margin)/img.height);
  const w=img.width*scale,h=img.height*scale;page.drawImage(img,{x:(size[0]-w)/2,y:(size[1]-h)/2,width:w,height:h})}
 const blob=new Blob([new Uint8Array(await pdf.save())],{type:"application/pdf"});
 return {blob,name:"surelysend-images.pdf",message:"One photo per page.",details:[["Pages",String(files.length)],["Output size",fileSize(blob.size)]]};
}

async function openPdfRenderer(file:File){
 const pdfjs=await import("pdfjs-dist");
 pdfjs.GlobalWorkerOptions.workerSrc="/tools-assets/pdfjs/pdf.worker.min.mjs";
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:"/tools-assets/pdfjs/cmaps/",cMapPacked:true,standardFontDataUrl:"/tools-assets/pdfjs/standard_fonts/",wasmUrl:"/tools-assets/pdfjs/wasm/",iccUrl:"/tools-assets/pdfjs/iccs/"});
 try{return {pdf:await task.promise,task}}catch(e){await task.destroy();throw e}
}
export async function pdfPreview(file:File){
 const {pdf,task}=await openPdfRenderer(file);
 try{const page=await pdf.getPage(1),vw=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(1.2,850/Math.max(vw.width,vw.height))});const c=canvas(Math.ceil(viewport.width),Math.ceil(viewport.height));await page.render({canvas:c,viewport,background:"#fff"}).promise;return {blob:await jpegOrPng(c,"image/png"),width:Math.round(vw.width),height:Math.round(vw.height),pages:pdf.numPages}}finally{await task.destroy()}
}
export async function runPdf(slug:string,files:File[],v:Values):Promise<FileOutput>{
 if(files.length!==1)return fail("Select one PDF file.");const file=files[0];if(!/\.pdf$/i.test(file.name)&&file.type!=="application/pdf")return fail("Choose a PDF file.");if(file.size>50*1024*1024)return fail("Maximum 50 MB PDF.");
 const base=safeName(file.name);
 if(slug==="pdf-to-jpg"){
  const {pdf,task}=await openPdfRenderer(file);
  try{const pages=parsePages(v.pages,pdf.numPages,50),dpi=bounded(v,"dpi",72,300,true),q=bounded(v,"quality",1,100)/100;const JSZip=(await import("jszip")).default;const zip=new JSZip();let totalBytes=0;
   for(let i=0;i<pages.length;i++){const p=await pdf.getPage(pages[i]+1),viewport=p.getViewport({scale:dpi/72}),c=canvas(Math.ceil(viewport.width),Math.ceil(viewport.height));await p.render({canvas:c,viewport,background:"#fff"}).promise;const img=await jpegOrPng(c,"image/jpeg",q);totalBytes+=img.size;if(totalBytes>150*1024*1024)return fail("Export exceeds 150 MB. Reduce DPI or page count.");zip.file("page-"+(pages[i]+1)+"-"+(i+1)+".jpg",img);p.cleanup();c.width=c.height=1}
   const blob=await zip.generateAsync({type:"blob"});return {blob,name:base+"-jpg.zip",message:"PDF pages rendered to JPEG.",details:[["Pages",String(pages.length)],["Render DPI",String(dpi)],["ZIP size",fileSize(blob.size)]]}
  }finally{await task.destroy()}
 }
 const {PDFDocument,StandardFonts,degrees,rgb}=await import("pdf-lib");
 const doc=await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});const total=doc.getPageCount();if(total>500)return fail("Maximum 500 input pages.");
 if(slug==="pdf-metadata-viewer"){
  const date=(d:Date|undefined)=>d&&Number.isFinite(d.getTime())?d.toISOString():"Not recorded";
  return {message:"Selected PDF document properties.",details:[["File",file.name],["Size",fileSize(file.size)],["Pages",String(total)],["Title",doc.getTitle()||"Not recorded"],["Author",doc.getAuthor()||"Not recorded"],["Subject",doc.getSubject()||"Not recorded"],["Creator",doc.getCreator()||"Not recorded"],["Producer",doc.getProducer()||"Not recorded"],["Creation",date(doc.getCreationDate())],["Modified",date(doc.getModificationDate())]]}
 }
 let output=doc;
 switch(slug){
 case "pdf-compressor":{const saved=new Blob([new Uint8Array(await doc.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false}))],{type:"application/pdf"});const smaller=saved.size<file.size;const blob=smaller?saved:file;return {blob,name:base+(smaller?"-optimized":"-original")+".pdf",message:smaller?"Structural rewrite reduced file size. Review the output.":"No structural size reduction; original bytes retained.",details:[["Original",fileSize(file.size)],["Result",fileSize(blob.size)],["Size saved",((file.size-blob.size)/file.size*100).toFixed(2)+"%"]]}}
 case "pdf-page-organizer":{output=await PDFDocument.create();const order=parsePages(v.pages,total);for(const page of await output.copyPages(doc,order))output.addPage(page);break}
 case "pdf-rotate":{const angle=bounded(v,"angle",90,270,true);if(![90,180,270].includes(angle))return fail("Choose a quarter turn.");for(const i of new Set(parsePages(v.pages,total))) {const page=doc.getPage(i);page.setRotation(degrees((page.getRotation().angle+angle)%360))}break}
 case "pdf-watermark":case "pdf-page-numbers":{
  const font=await doc.embedFont(StandardFonts.HelveticaBold);let ordinal=0;
  for(const page of doc.getPages()){if(page.getRotation().angle%360!==0)return fail("Only unrotated pages are supported for this operation.");const box=page.getCropBox();
   if(box.width<40||box.height<40)return fail("Page too small to place text.");
   const size=bounded(v,"size",6,100);if(slug==="pdf-watermark"){const text=v.text.trim();if(!text||text.length>90||/[^\x20-\x7e]/.test(text))return fail("Use 1–90 printable ASCII characters.");const s=Math.min(size,(Math.min(box.width,box.height)*.75)/font.widthOfTextAtSize(text,1));const width=font.widthOfTextAtSize(text,s),a=35*Math.PI/180;page.drawText(text,{font,size:s,x:box.x+box.width/2-Math.cos(a)*width/2,y:box.y+box.height/2-Math.sin(a)*width/2,rotate:degrees(35),color:rgb(.25,.25,.25),opacity:bounded(v,"opacity",0,100)/100})}
   else{const text=String(bounded(v,"start",1,100000,true)+ordinal++),s=Math.min(size,box.height/5),tw=font.widthOfTextAtSize(text,s),pad=Math.min(24,box.width/8,box.height/8),x=v.position==="Bottom left"?box.x+pad:v.position==="Bottom right"?box.x+box.width-pad-tw:box.x+(box.width-tw)/2,y=v.position==="Top centre"?box.y+box.height-pad-s:box.y+pad;page.drawText(text,{font,size:s,x,y,color:rgb(0,0,0)})}
  }break}
 case "snapdeal-label-cropper":{
  const left=bounded(v,"left",0,99.9),top=bounded(v,"top",0,99.9),width=bounded(v,"width",.1,100),height=bounded(v,"height",.1,100);if(left+width>100||top+height>100)return fail("Crop must fit within the original page.");
  output=await PDFDocument.create();const selected=parsePages(v.pages,total);
  for(const i of selected){const p=doc.getPage(i),box=p.getCropBox();if(p.getRotation().angle%360!==0)return fail("Rotate pages upright before cropping.");
   const l=box.x+box.width*left/100,r=l+box.width*width/100,t=box.y+box.height*(1-top/100),b=t-box.height*height/100;
   const image=await output.embedPage(p,{left:l,right:r,top:t,bottom:b}),target=output.addPage([288,432]),scale=Math.min(280/image.width,424/image.height),w=image.width*scale,h=image.height*scale;
   target.drawPage(image,{x:(288-w)/2,y:(432-h)/2,width:w,height:h});
  }break}
 default:return fail("Unknown PDF operation.");
 }
 const blob=new Blob([new Uint8Array(await output.save())],{type:"application/pdf"});
 return {blob,name:base+"-"+slug+".pdf",message:"PDF generated. Inspect all output pages before sharing or printing.",details:[["Output pages",String(output.getPageCount())],["Output size",fileSize(blob.size)]]};
}
