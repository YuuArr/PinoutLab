// Halaman untuk Browser HP virtual: HTML dari web server board ditampilkan di iframe ber-sandbox
// (tanpa allow-same-origin). Skrip kecil di depan halaman meneruskan klik link, kirim formulir,
// fetch() dan XMLHttpRequest ke panel lewat postMessage; panel yang meneruskannya ke board.
import { z } from 'zod';
import { parseHttpUrl, parseQuery } from '../sim/webServer';

/** Host tiruan agar alamat relatif di halaman bisa diuraikan. */
const BASE = 'http://esp.local';

/** Pesan dari halaman di iframe. */
export const FrameMessage = z.discriminatedUnion('k', [
  z.object({ k: z.literal('nav'), method: z.enum(['GET', 'POST']), url: z.string().max(2048), body: z.string().max(8192) }),
  z.object({ k: z.literal('fetch'), id: z.number().int(), method: z.string().max(10), url: z.string().max(2048), body: z.string().max(8192) }),
  z.object({ k: z.literal('external'), url: z.string().max(2048) }),
]);
export type FrameMessage = z.infer<typeof FrameMessage>;

/** Permintaan untuk board dari metode, alamat, dan isi kiriman (formulir atau teks biasa). */
export function toRequest(method: string, url: string, body: string): { method: 'GET' | 'POST'; path: string; args: [string, string][] } {
  const { path, args } = parseHttpUrl(url);
  const m = method.toUpperCase() === 'POST' ? 'POST' : 'GET';
  if (!body) return { method: m, path, args };
  // Seperti WebServer ESP32: isi formulir menjadi argumen, isi lain tersedia sebagai server.arg("plain").
  const form = /^[^=&{[\s]+=/.test(body);
  return { method: m, path, args: [...args, ...(form ? parseQuery(body) : [['plain', body] as [string, string]])] };
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function shim(path: string): string {
  const here = JSON.stringify(BASE + path).replace(/</g, '\\u003c');
  return `<script>(function(){
var BASE=${JSON.stringify(BASE)},HERE=${here},P=parent,n=0,wait={};
function local(u){var x=new URL(u,HERE);return x.origin===BASE?x.pathname+x.search:null;}
function go(m,u,b){var p=local(u);if(p===null){P.postMessage({k:'external',url:String(u)},'*');return;}P.postMessage({k:'nav',method:m,url:p,body:b||''},'*');}
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');if(h.charAt(0)==='#')return;e.preventDefault();go('GET',h);},true);
document.addEventListener('submit',function(e){var f=e.target;e.preventDefault();var d=new URLSearchParams(new FormData(f,e.submitter)).toString();var m=(f.getAttribute('method')||'GET').toUpperCase();var act=f.getAttribute('action')||new URL(HERE).pathname;if(m==='POST'){go('POST',act,d);}else{var u=new URL(act,HERE);u.search=d;go('GET',u.href);}},true);
function req(m,u,b){return new Promise(function(res,rej){var p=local(u);if(p===null){rej(new TypeError('Browser HP simulator hanya bisa menghubungi ESP32.'));return;}var id=++n;wait[id]={res:res,rej:rej};P.postMessage({k:'fetch',id:id,method:m,url:p,body:b||''},'*');});}
addEventListener('message',function(e){if(e.source!==P)return;var d=e.data,w=d&&wait[d.id];if(!w)return;delete wait[d.id];if(d.error)w.rej(new TypeError(d.error));else w.res(d);});
function body(b){if(b==null)return'';if(typeof b==='string')return b;if(b instanceof URLSearchParams)return b.toString();if(typeof FormData!=='undefined'&&b instanceof FormData)return new URLSearchParams(b).toString();return String(b);}
window.fetch=function(input,init){init=init||{};var url=typeof input==='string'?input:(input&&input.url)||String(input);return req((init.method||'GET').toUpperCase(),url,body(init.body)).then(function(r){var s=Math.min(599,Math.max(200,r.status));return new Response(s===204||s===304?null:r.body,{status:s,headers:{'Content-Type':r.type}});});};
function X(){this.readyState=0;this.status=0;this.responseText='';this.response='';this._h={};}
X.prototype.open=function(m,u){this._m=String(m).toUpperCase();this._u=u;this.readyState=1;};
X.prototype.setRequestHeader=function(){};
X.prototype.abort=function(){};
X.prototype.addEventListener=function(t,f){(this._h[t]=this._h[t]||[]).push(f);};
X.prototype._fire=function(t){var s=this,f=s['on'+t],ev={type:t,target:s};if(f)f.call(s,ev);(s._h[t]||[]).forEach(function(g){g.call(s,ev);});};
X.prototype.getResponseHeader=function(h){return /^content-type$/i.test(h)?this._t||null:null;};
X.prototype.send=function(b){var s=this;req(s._m,s._u,body(b)).then(function(r){s.status=r.status;s.responseText=s.response=r.body;s._t=r.type;s.readyState=4;s._fire('readystatechange');s._fire('load');s._fire('loadend');},function(){s.readyState=4;s._fire('readystatechange');s._fire('error');s._fire('loadend');});};
window.XMLHttpRequest=X;
})();</script>`;
}

/** Dokumen srcdoc: HTML dari board (atau teks biasa) dengan skrip penerus di dalam <head>. */
export function framePage(path: string, type: string, body: string): string {
  const s = shim(path);
  if (!/^text\/html/i.test(type)) {
    return `<!DOCTYPE html><html><head>${s}<meta name="viewport" content="width=device-width"></head><body><pre style="white-space:pre-wrap;word-break:break-word;font:13px/1.5 monospace;margin:12px">${escapeHtml(body)}</pre></body></html>`;
  }
  const head = /<head[^>]*>/i.exec(body);
  if (head) return body.slice(0, head.index + head[0].length) + s + body.slice(head.index + head[0].length);
  const doctype = /^\s*<!doctype[^>]*>/i.exec(body);
  if (doctype) return doctype[0] + s + body.slice(doctype[0].length);
  return s + body;
}
