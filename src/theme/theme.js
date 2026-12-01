// Visual layer only. Loaded on every screen except the Songbook, which keeps
// its own look because its chart fitting depends on its current fonts.
// Rules are prefixed with #root so they win over each module's own <style>.
import lex4 from "./fonts/Lexend-400.woff2";
import lex6 from "./fonts/Lexend-600.woff2";

export const THEME_CSS = `
@font-face{font-family:'C5 Sans';src:url(${lex4}) format('woff2');font-weight:300 500;font-display:swap;}
@font-face{font-family:'C5 Sans';src:url(${lex6}) format('woff2');font-weight:600 800;font-display:swap;}
:root:root{
--bg:#0b0a09;--surface:#151311;--surface2:#1e1b17;--border:#2d2923;
--gold:#cfa84f;--sharp:#8fbad6;--flat:#dfa08f;--green:#9dc197;
--major:#cfa84f;--minor:#a3a9d6;--dim:#e07a6d;--teacher:#dcc79c;
--text:#f2ecdf;--muted:#a69d8e;--radius:14px;
--display:'C5 Sans','Source Sans 3',sans-serif;--body:'C5 Sans','Source Sans 3',sans-serif;
color-scheme:dark;
}
html,body{background:var(--bg);}
body{font-family:var(--body);color:var(--text);
background:radial-gradient(120% 70% at 50% -10%,#241d12 0%,rgba(36,29,18,0) 60%),var(--bg);background-attachment:fixed;}
#root button,#root input,#root select{font-family:var(--body);}
#root button:focus-visible{outline:2px solid var(--gold);outline-offset:3px;}
#root button:disabled{cursor:default;}
#root [style*="Oswald"]{font-family:var(--display)!important;font-weight:600!important;letter-spacing:-.01em!important;}

/* headings and figures */
#root :is(.screen-title,.big-q,.q-text,.key-hero,.chord-ref-key,.r-score,.locked-name,.cd-chord-name,.cf-title,.cf-score,.cg-answer-big,.tn-title){font-family:var(--display);font-weight:600;letter-spacing:-.02em;color:var(--text);text-wrap:balance;}
#root .screen-title{font-size:34px;line-height:1.15;}
#root .big-q{font-size:28px;}
#root .q-text{font-size:25px;line-height:1.3;}
#root .key-hero{font-size:72px;color:var(--gold);}
#root .key-hero.t{color:var(--teacher);}
#root .cd-chord-name{font-size:52px;color:var(--gold);}
#root :is(.r-score,.cf-score){font-size:112px;color:var(--gold);line-height:1;}
#root .locked-name{font-size:56px;color:var(--teacher);}

/* quiet sentence-case labels in place of spaced capitals */
#root :is(.sec-lbl,.key-sub,.q-lbl,.cd-sub,.cd-section-lbl,.reinforce-title,.cf-stage,.cg-grp-lbl,.name-divider-text,.pin-sub,.cri-q,.chord-ref-quality){text-transform:none;letter-spacing:.01em;font-size:14px;}
#root :is(.screen-sub,.multi-hint,.cf-hint){color:var(--muted);font-size:15px;line-height:1.6;}

/* buttons */
#root .primary-btn{background:var(--gold);color:#17130a;font-family:var(--body);font-weight:600;font-size:16px;letter-spacing:0;border:1px solid var(--gold);border-radius:12px;min-height:52px;transition:filter .15s,transform .12s;}
#root .ghost-btn,#root .teacher-btn{background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:12px;font-family:var(--body);font-weight:400;font-size:15px;letter-spacing:0;min-height:48px;transition:border-color .15s,background-color .15s,transform .12s;}
#root .teacher-btn{color:var(--teacher);}
#root :is(.primary-btn,.ghost-btn,.teacher-btn):active{transform:scale(.98);}
@media (hover:hover){
#root .primary-btn:hover:not(:disabled){filter:brightness(1.08);}
#root :is(.ghost-btn,.teacher-btn,.card-btn,.ans,.tile,.who,.song-hero,.key-pick-btn,.multi-btn):hover:not(:disabled){border-color:#6a5a37;background-color:var(--surface2);}
}
#root :is(.primary-btn,.teacher-btn):disabled{opacity:.55;}
#root .card-btn{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:18px;font-family:var(--body);font-weight:600;gap:6px;}
#root .card-btn.muted{border-style:dashed;}
#root .card-btn-sub{font-size:13px;line-height:1.5;}
#root :is(.ans,.multi-btn,.key-pick-btn,.cf-pbtn,.cf-slot,.cg-tile){border-width:1px;font-family:var(--body);}
#root .ans{padding:16px 18px;font-weight:400;font-size:16px;}
#root :is(.multi-btn,.key-pick-btn,.cf-pbtn,.cf-slot,.cg-tile){font-weight:600;}
#root :is(.q-card,.chord-ref-card,.cd-section,.reinforce){border-width:1px;}
#root .q-card{padding:22px 20px;}
#root .back-link{align-self:flex-start;background:none;border:none;color:var(--muted);font-size:15px;cursor:pointer;min-height:44px;padding:0 4px;}

/* ENTRY: one vivid photo moment, names beside it */
#root .entry{display:grid;grid-template-rows:52dvh auto;min-height:100dvh;background:#0b0a09;}
#root .stage{position:relative;overflow:hidden;background:#000;}
#root .shot{position:absolute;inset:0;opacity:0;animation:c5shot 18s cubic-bezier(.45,0,.2,1) infinite both;}
#root .shot img{width:100%;height:100%;object-fit:cover;display:block;filter:saturate(1.18) contrast(1.04);animation:c5drift 18s linear infinite both;}
#root .shot:nth-child(1),#root .shot:nth-child(1) img{animation-delay:-1.5s;}
#root .shot:nth-child(2),#root .shot:nth-child(2) img{animation-delay:4.5s;}
#root .shot:nth-child(3),#root .shot:nth-child(3) img{animation-delay:10.5s;}
@keyframes c5shot{0%{opacity:0;clip-path:inset(0 0 0 100%);}8%{opacity:1;clip-path:inset(0 0 0 0);}33.3%{opacity:1;}41.4%{opacity:1;}41.5%,100%{opacity:0;}}
@keyframes c5drift{0%{transform:scale(1.16) translateY(2%);}41.5%,100%{transform:scale(1.02) translateY(-1%);}}
#root .pause{position:absolute;right:14px;bottom:14px;z-index:5;display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 16px;border-radius:12px;background:rgba(8,7,6,.62);color:#fff;font-size:14px;cursor:pointer;}
#root .pause input{width:18px;height:18px;accent-color:var(--gold);}
#root .entry:has(.pause input:checked) :is(.shot,.shot img){animation-play-state:paused;}
#root .entry-side{display:flex;flex-direction:column;justify-content:center;gap:24px;padding:28px 22px 36px;position:relative;isolation:isolate;}
#root .entry-side::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(90% 70% at 100% 40%,var(--tint,#b4621f),transparent 70%);opacity:.34;animation:c5tint 18s linear infinite;animation-delay:-1.5s;}
@keyframes c5tint{0%,28%{filter:hue-rotate(0deg);}38%,61%{filter:hue-rotate(80deg);}71%,94%{filter:hue-rotate(185deg);}100%{filter:hue-rotate(360deg);}}
#root .entry-title{font-family:var(--display);font-weight:600;font-size:clamp(40px,6vw,64px);line-height:1.02;letter-spacing:-.035em;animation:c5rise .7s cubic-bezier(.23,1,.32,1) both;}
#root .entry-sub{color:#cfc6b6;font-size:16px;margin-top:12px;animation:c5rise .7s .08s cubic-bezier(.23,1,.32,1) both;}
@keyframes c5rise{from{opacity:0;transform:translateY(18px);}to{opacity:1;transform:none;}}
#root .entry-panel{display:flex;flex-direction:column;gap:10px;width:100%;max-width:440px;}
#root .who{display:flex;align-items:center;gap:16px;width:100%;min-height:72px;padding:12px 16px;background:rgba(255,248,236,.07);border:1px solid rgba(255,248,236,.14);border-radius:16px;color:var(--text);font-size:20px;font-weight:600;cursor:pointer;text-align:left;min-width:0;overflow-wrap:anywhere;animation:c5rise .6s cubic-bezier(.23,1,.32,1) backwards;transition:transform .18s cubic-bezier(.23,1,.32,1),background-color .18s,border-color .18s;}
#root .who-mark{width:46px;height:46px;flex:none;border-radius:13px;display:grid;place-items:center;font-size:20px;color:#14110c;}
#root .who:active{transform:scale(.98);}
@media (hover:hover){#root .who:hover{transform:translateX(6px);background:rgba(255,248,236,.13);border-color:var(--gold);}}
@media (min-width:700px){
#root .entry{grid-template-columns:minmax(320px,44%) 1fr;grid-template-rows:100dvh;}
#root .entry-side{order:-1;padding:32px clamp(24px,4vw,64px);overflow-y:auto;}
#root .stage{height:100dvh;}
}
@media (prefers-reduced-motion:reduce){#root .shot:first-child{opacity:1;}}

/* PIN / SIGN IN */
#root .pin-logo{font-family:var(--display);font-weight:600;letter-spacing:0;font-size:56px;color:var(--text);}
#root .pin-name{font-family:var(--display);font-weight:600;letter-spacing:0;font-size:30px;}

/* HOME */
#root .shell.wide{max-width:560px;}
#root .home-screen{padding:14px 18px 110px;gap:18px;}
#root .top-bar{min-height:48px;}
#root .top-name{font-family:var(--body);font-size:15px;text-transform:none;letter-spacing:0;color:var(--text);flex:1;}
#root .top-logo{font-family:var(--display);font-weight:600;font-size:22px;letter-spacing:0;color:var(--gold);}
#root .top-side{flex:1;display:flex;justify-content:flex-end;font-size:13px;color:var(--muted);}
#root .top-side .ghost-btn{width:auto;min-height:40px;padding:6px 16px;font-size:14px;}
#root .home-hero{display:flex;flex-direction:column;gap:14px;}
#root .home-tools{display:flex;flex-direction:column;gap:22px;}
#root .circle-wrap{max-width:min(400px,46dvh);}
#root .circle-wrap::before{content:"";position:absolute;inset:-12%;background:radial-gradient(closest-side,rgba(207,168,79,.2),transparent);pointer-events:none;}
#root .circle-wrap>svg{position:relative;}
#root .legend .leg{font-size:13px;}
#root .hint{text-align:center;font-size:14px;color:var(--muted);line-height:1.6;}
#root .teacher-badge{background:none;border:none;color:var(--teacher);font-size:13px;letter-spacing:0;text-transform:none;padding:0;}
#root .locked-display{background:var(--surface);border:1px solid var(--border);}
#root .song-hero{display:flex;align-items:center;gap:16px;width:100%;padding:16px 18px;min-height:84px;border-radius:18px;border:1px solid #5c4c27;background:linear-gradient(135deg,#2a2112,#17130d);color:var(--text);cursor:pointer;text-align:left;}
#root .song-hero .song-name{font-family:var(--display);font-weight:600;font-size:28px;flex:1;}
#root .song-hero:active{transform:scale(.99);}
#root .grp{display:flex;flex-direction:column;gap:10px;}
#root .grp h2{font-family:var(--display);font-weight:600;font-size:22px;color:var(--text);}
#root .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;}
#root .tile{display:flex;flex-direction:column;align-items:flex-start;gap:12px;min-height:112px;padding:14px;background:var(--surface);border:1px solid var(--border);border-radius:16px;color:var(--text);font-size:14px;line-height:1.35;text-align:left;cursor:pointer;transition:border-color .15s,background-color .15s,transform .12s;}
#root .tile:active{transform:scale(.97);}
#root .ico{width:44px;height:44px;flex:none;display:block;}
#root .foot-actions{display:flex;gap:10px;}
@media (min-width:960px){
#root .shell.wide{max-width:1120px;}
#root .home-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:start;}
#root .home-hero{position:sticky;top:20px;}
#root .circle-wrap{max-width:min(500px,62dvh);}
}

/* BOTTOM BAR */
#root .nav-bar{max-width:360px;bottom:12px;border:1px solid var(--border);border-radius:18px;background:rgba(21,19,17,.96);padding:6px;}
#root .nav-tab{font-size:12px;letter-spacing:0;text-transform:none;gap:4px;border-radius:12px;min-height:48px;}
#root .nav-tab.active,#root .nav-tab.t.active{color:var(--gold);background:var(--surface2);}

/* circle labels */
#root .circle-svg text{font-family:var(--body);}
@media (prefers-reduced-motion:reduce){#root *,#root *::before{animation:none!important;transition:none!important;}}
`;
