export type Field = { key:string; label:string; default:string; kind:"text"|"textarea"|"number"|"select"|"date"|"time"|"datetime-local"|"color"; options?:string[] };
export type Tool = {slug:string;name:string;category:string;description:string;mode:"calc"|"text"|"qr"|"preview"|"pdf"|"image"|"images-to-pdf";fields:Field[];benefit:string;method:string;example:string;limit:string;faq:string;answer:string;related:string[];reference?:[string,string]};
export type Values = Record<string,string>;
export type Result = { metrics?: [string,string][]; output?:string; table?:string[][]; notice?:string; css?:{background?:string;boxShadow?:string}; card?:{title:string;description:string;url:string;image?:string}; ext?:string; preview?:string; downloadName?:string };
