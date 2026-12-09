/* UI styles (injected into the panel's shadow DOM so YouTube's CSS cannot affect them). */
self.FB.styles = `
:host{all:initial}
*{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:host,.panel,.gate,.fab,.toast{
  --blue:#2563EB;--blue-d:#1D4ED8;--blue-l:#EAF0FD;--ink:#0F1B3D;--muted:#5B6B8C;--line:#D6E0F2;--line-s:#E1E9F7;--surf:#F3F6FC;--surf-2:#EEF3FC;--red:#B42318;--r:12px}
button{font:inherit;color:inherit}
.panel{position:fixed;top:72px;right:16px;width:340px;max-height:calc(100vh - 88px);display:flex;flex-direction:column;background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 30px rgba(30,64,175,.14);z-index:2147483000;font-size:13px;line-height:1.35;overflow:hidden}
.panel[hidden],.fab[hidden],.gate[hidden],.toast[hidden]{display:none}
header{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 14px;border-bottom:1px solid var(--line-s);background:var(--surf-2);flex:none}
.logo{width:28px;height:28px;border-radius:9px;background:var(--blue);color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
.logo svg{width:14px;height:14px}
.ttl{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
h2{margin:0;font-size:15px;font-weight:800;letter-spacing:-.01em;line-height:1.15}
.sub{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
h3{margin:0;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--blue-d)}
.body{overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:0;scrollbar-width:thin;scrollbar-color:#BCCBEA transparent}
section{background:var(--surf);border:1px solid var(--line-s);border-radius:var(--r);padding:10px 12px;flex:none}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;margin-bottom:6px}
.muted{color:var(--muted);font-size:12px}
svg{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
/* buttons */
button{cursor:pointer;border-radius:8px;border:1px solid #C9D6F0;background:#fff;color:var(--blue-d);height:30px;padding:0 12px;font-weight:600;font-size:12.5px;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;transition:background .12s,border-color .12s}
button:hover:not(:disabled){background:var(--blue-l);border-color:#B3C6EE}
button:disabled{opacity:.45;cursor:not-allowed}
button.primary{background:var(--blue);border-color:var(--blue);color:#fff}
button.primary:hover:not(:disabled){background:var(--blue-d);border-color:var(--blue-d)}
button:focus-visible,input:focus-visible,textarea:focus-visible,.sw input:focus-visible+.track{outline:2px solid var(--blue);outline-offset:2px}
button.ib{width:26px;height:26px;padding:0;border:none;background:transparent;color:var(--muted);flex:none;border-radius:7px}
button.ib svg{width:15px;height:15px}
button.ib:hover:not(:disabled){background:#E3EBFA;color:var(--blue-d)}
button.ib.del:hover:not(:disabled){background:#FDECEA;color:var(--red)}
/* focus toggles */
.toggles{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}
.sw{position:relative;display:flex;align-items:center;gap:8px;min-height:28px;cursor:pointer;font-weight:500}
.sw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;z-index:1}
.track{width:30px;height:18px;border-radius:999px;background:#C5D0E8;position:relative;flex:none;transition:background .15s}
.track::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(15,27,61,.3);transition:transform .15s}
.sw input:checked+.track{background:var(--blue)} .sw input:checked+.track::after{transform:translateX(12px)}
.sw .lbl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* session */
.purpose{font-weight:700;font-size:13.5px;word-break:break-word;margin-bottom:8px}
.sess{display:flex;align-items:center;justify-content:space-between;gap:8px}
#remain{color:var(--muted);font-size:12px} #remain b{font-size:22px;font-weight:800;color:var(--blue-d);font-variant-numeric:tabular-nums;letter-spacing:-.02em;margin-right:2px}
.bar{height:5px;border-radius:999px;background:#DCE5F6;margin-top:8px;overflow:hidden} .bar i{display:block;height:100%;width:100%;background:var(--blue);border-radius:inherit;transition:width 1s linear}
/* inputs */
textarea,input[type=text]{width:100%;border:1px solid #C9D6F0;border-radius:8px;padding:0 10px;height:32px;font-size:13px;background:#fff;color:var(--ink)}
textarea{padding:7px 10px;height:auto;resize:none;line-height:1.4;display:block}
textarea::placeholder,input::placeholder{color:#7C8BAA}
textarea:focus,input[type=text]:focus{border-color:var(--blue);outline:none;box-shadow:0 0 0 3px rgba(37,99,235,.18)}
.add{display:flex;gap:6px} .add input{flex:1;min-width:0}
.err{color:var(--red);font-size:12px;margin-top:4px;min-height:0} .err:empty{display:none}
/* lists */
ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:5px;overflow:auto;scrollbar-width:thin;scrollbar-color:#BCCBEA transparent;padding-right:2px}
ul#list{max-height:124px} ul#notes{max-height:150px} ul:empty{display:none}
li{display:flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--line-s);border-radius:9px;padding:4px 6px 4px 4px;min-height:34px;flex:none}
li.empty{justify-content:center;color:var(--muted);font-size:12px;padding:10px;border-style:dashed;background:transparent}
li.current{background:var(--blue-l);border-color:#B8CBF3} li.selected{box-shadow:inset 3px 0 0 var(--blue)}
li .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;justify-content:flex-start;background:none;border:none;padding:0 4px;height:26px;color:var(--ink);font-weight:600}
li .t:hover:not(:disabled){background:none;text-decoration:underline}
li.done .t{text-decoration:line-through;color:var(--muted);font-weight:500}
li .meta{font-size:11px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums} li .meta:empty{display:none}
.chk{width:22px;height:22px;padding:0;border-radius:50%;border:1.5px solid #9FB3DC;background:#fff;color:#fff;flex:none}
.chk svg{width:13px;height:13px;stroke-width:3;opacity:0} .chk:hover:not(:disabled){border-color:var(--blue);background:var(--blue-l)}
li.done .chk{background:var(--blue);border-color:var(--blue)} li.done .chk svg{opacity:1}
li.n{align-items:flex-start;padding:6px 6px 6px 6px} li.n .note{flex:1;min-width:0;white-space:pre-wrap;word-break:break-word;padding-top:3px}
li.n .acts{display:flex;flex:none}
button.ts{height:24px;padding:0 8px;margin-top:1px;border-radius:999px;background:var(--blue-l);border-color:#BFD0F5;font-variant-numeric:tabular-nums;font-size:11.5px;flex:none}
li.editing{flex-wrap:wrap} li.editing textarea{flex:1 1 100%} li.editing .row{flex:1 1 100%;display:flex;justify-content:flex-end;gap:6px}
.row{display:flex;gap:8px;align-items:center;justify-content:space-between}
.vtitle{font-size:12px;color:var(--muted);margin-bottom:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stamp{display:inline-flex;align-items:center;gap:5px;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums} .stamp svg{width:13px;height:13px}
/* study time */
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}
.tile{background:#fff;border:1px solid var(--line-s);border-radius:10px;padding:6px 10px} .tile span{display:block;font-size:11px;color:var(--muted)}
.tile b{display:block;font-size:18px;font-weight:800;color:var(--blue-d);letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
.foot{display:flex;justify-content:space-between;margin-top:8px;font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums}
/* collapsed button, toast */
.fab{position:fixed;top:72px;right:16px;z-index:2147483000;background:var(--blue);color:#fff;border-color:var(--blue);border-radius:999px;height:36px;padding:0 16px;box-shadow:0 6px 20px rgba(37,99,235,.35)}
.fab:hover:not(:disabled){background:var(--blue-d);border-color:var(--blue-d)} .fab svg{width:13px;height:13px}
.toast{position:fixed;bottom:16px;right:16px;max-width:320px;background:var(--ink);color:#fff;border-radius:10px;padding:10px 14px;font-size:13px;z-index:2147483700;box-shadow:0 6px 20px rgba(0,0,0,.25)}
/* purpose gate */
.gate{position:fixed;inset:0;z-index:2147483600;background:#EEF3FC;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
.gate .card{width:min(440px,100%);background:#fff;border:1px solid var(--line);border-radius:18px;padding:28px 26px 22px;box-shadow:0 12px 40px rgba(30,64,175,.18);color:var(--ink)}
.gate .logo{width:40px;height:40px;border-radius:12px;margin-bottom:14px} .gate .logo svg{width:19px;height:19px}
.gate h1{margin:0 0 6px;font-size:23px;font-weight:800;letter-spacing:-.015em}
.gate p{margin:0 0 16px;color:var(--muted);font-size:14px;line-height:1.45}
.gate input[type=text]{height:42px;font-size:15px;padding:0 12px;border-radius:10px}
.gate .err{font-size:12.5px;margin:6px 0 0}
.gate button.primary{width:100%;height:42px;margin-top:12px;font-size:14px;border-radius:10px}
.gate .fine{margin:12px 0 0;font-size:11.5px;color:var(--muted);text-align:center}
/* responsive: on windows where YouTube drops the side column, dock the panel to the bottom so it never covers the player */
@media (max-width:1015px){.panel{top:auto;bottom:12px;right:12px;width:min(360px,calc(100vw - 24px));max-height:60vh}.fab{top:auto;bottom:12px;right:12px}}
@media (max-width:480px){.panel{left:8px;right:8px;bottom:8px;width:auto}.fab{right:8px;bottom:8px}.toggles{grid-template-columns:1fr}.gate .card{padding:22px 18px 18px}}
@media (max-height:620px){ul#list,ul#notes{max-height:96px}}
`;
