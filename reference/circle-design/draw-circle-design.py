import math, pathlib, sys
out = pathlib.Path(sys.argv[1]); REPO = "file:///Users/nicolel/Music-Practice"
CX, CY, R, Q = 800, 328, 280, 176
SH_K = ["C","G","D","A","E","B","F#","C#"]; FL_K = ["F","Bb","Eb","Ab","Db","Gb","Cb"]
POS = {k:(i,R) for i,k in enumerate(SH_K)}
POS.update({"F":(11,R),"Bb":(10,R),"Eb":(9,R),"Ab":(8,R),"Db":(7.14,Q),"Gb":(6,Q),"Cb":(4.86,Q)})
def acc(kind, h, color):
    w = h*0.46
    if kind == "#":
        p = (f'<path d="M{w*.32} {h*.08}V{h}M{w*.70} 0V{h*.92}" stroke="{color}" stroke-width="{max(1.4,h*.030)}" fill="none"/>'
             f'<path d="M0 {h*.36}L{w} {h*.25}L{w} {h*.35}L0 {h*.46}ZM0 {h*.70}L{w} {h*.59}L{w} {h*.69}L0 {h*.80}Z" fill="{color}"/>')
    else:
        p = (f'<path d="M{w*.14} 0V{h}" stroke="{color}" stroke-width="{max(1.5,h*.034)}" fill="none"/>'
             f'<path d="M{w*.14} {h*.62}C{w*.52} {h*.40} {w*1.02} {h*.45} {w*.94} {h*.64}C{w*.88} {h*.80} {w*.50} {h*.88} {w*.14} {h}'
             f'C{w*.46} {h*.82} {w*.70} {h*.74} {w*.68} {h*.63}C{w*.66} {h*.52} {w*.40} {h*.56} {w*.14} {h*.70}Z" fill="{color}"/>')
    return f'<svg width="{w+2:.0f}" height="{h+2:.0f}" viewBox="-1 -1 {w+2:.1f} {h+2:.1f}">{p}</svg>'
def note(k, size, color):
    a = acc(k[1], size*0.60, color) if len(k) > 1 else ""
    return f'<span style="font-size:{size}px;line-height:1">{k[0]}</span>' + (f'<span class="a" style="margin-left:{size*.05:.0f}px;margin-top:-{size*.24:.0f}px">{a}</span>' if a else "")
def xy(h,r):
    a = math.radians(h*30-90); return CX+r*math.cos(a), CY+r*math.sin(a)
def segment(n, a, b):
    (h1,r1),(h2,r2) = a,b; pts=[]
    for i in range(81):
        t=i/80; deg=h1*30+(h2-h1)*30*t; r=r1+(r2-r1)*(t*t*(3-2*t)); an=math.radians(deg-90)
        pts.append((CX+r*math.cos(an), CY+r*math.sin(an)))
    g = lambda r: 50 if r==R else 42
    pts=[p for p in pts if math.dist(p,xy(h1,r1))>g(r1) and math.dist(p,xy(h2,r2))>g(r2)]
    if len(pts)<2: return ""
    d="M "+" L ".join(f"{x:.1f} {y:.1f}" for x,y in pts)
    return f'<path d="{d}" fill="none" stroke="rgba(244,237,226,.70)" stroke-width="2" stroke-linecap="round" style="filter:drop-shadow(0 0 3px rgba(5,5,12,.9))"/>'
def page(filled, active, key, count, word, tiles_on, newest):
    svg=[]
    pts=[]
    def rad(h):
        t=max(0,min(1,(h-6.5)/2.7)); return Q+(R-Q)*t*t*(3-2*t)
    for i in range(401):
        h=4.86+(19-4.86)*i/400; an=math.radians(h*30-90); r=rad(h) if h<12 else R
        pts.append(f"{CX+r*math.cos(an):.1f} {CY+r*math.sin(an):.1f}")
    d="M "+" L ".join(pts)
    stroke=lambda w,c,extra="": f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
    mask=f"<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='900'>{stroke(86,'white')}</svg>"
    import urllib.parse
    band=urllib.parse.quote(mask)
    defs=(f'<defs><mask id="rim" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">{stroke(87,"white")}{stroke(83.6,"black")}</mask>'
          f'<mask id="out" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900"><rect width="1600" height="900" fill="white"/>{stroke(86,"black")}</mask>'
          '<linearGradient id="lit" gradientUnits="userSpaceOnUse" x1="560" y1="0" x2="1040" y2="660"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".45" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient></defs>')
    svg.append(defs)
    svg.append(f'<g mask="url(#out)" style="filter:blur(12px)" opacity=".40">{stroke(86,"#05050a",chr(32)+chr(116)+"ransform="+chr(34)+"translate(0 10)"+chr(34))}</g>')
    svg.append(stroke(86,"rgba(255,255,255,.07)"))
    svg.append('<rect width="1600" height="900" fill="url(#lit)" mask="url(#rim)"/>')
    glass=f'<div class="cut" style="-webkit-mask-image:url(&quot;data:image/svg+xml,{band}&quot;)"><img class="glass" src="{REPO}/public/immersive/seated-all-up.png"></div>'
    els=[]
    sym = {"#":chr(0x266f),"b":chr(0x266d)}
    for k,(h,r) in POS.items():
        if k in ("Db","Ab"):
            t=max(0,min(1,(h-6.5)/2.7)); r=Q+(R-Q)*t*t*(3-2*t)
        x,y=xy(h,r); acc_=sym.get(k[1:],"")
        pos=f"left:{x-55:.1f}px;top:{y-55:.1f}px;font-size:{60 if r>=240 else 52}px"
        if k in filled:
            els.append(f'<div class="al" style="{pos}">{k[0]}<i>{acc_}</i></div>')
        elif k==active:
            svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="37" fill="rgba(172,214,239,.95)" style="filter:drop-shadow(0 0 14px rgba(172,214,239,.75))"/><circle cx="{x:.1f}" cy="{y:.1f}" r="36" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.5"/>')
        else:
            svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="7" fill="#fff" fill-opacity=".55"/>')
    els.append(f'<div class="big" style="top:{CY-112}px">{key[0]}<i>{sym.get(key[1:],"")}</i></div>')
    els.append(f'<div class="c" style="top:{CY+44}px">{count} {word}</div>')
    for i,n in enumerate(tiles_on):
        x,y = (150, 44+i*142) if i < 4 else (1250, 115+(i-4)*142)
        cls = "t" + (" sh" if len(n) > 1 else "") + (" new" if n == newest else "")
        els.append(f'<div class="{cls}" style="left:{x}px;top:{y}px">{n[0]}{ {"#":chr(0x266f),"b":chr(0x266d)}.get(n[1:],"")}</div>')
    return f'''<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:L;font-weight:400;src:url({REPO}/src/theme/fonts/Lexend-400.woff2)}}
html,body{{margin:0;width:1600px;height:900px;overflow:hidden;background:#0b0a0d}}
img,svg.m,.v{{position:absolute;left:0;top:0;width:1600px;height:900px}}
.soft{{filter:blur(4px) brightness(.68);-webkit-mask-image:linear-gradient(#000 70%,transparent 75.5%)}}
.v{{background:linear-gradient(rgba(7,7,14,.20),rgba(7,7,14,.14) 70%,transparent 75.5%)}}
.n{{position:absolute;width:140px;height:90px;display:flex;align-items:center;justify-content:center;font-family:Didot,serif;color:#f8f1e4;text-shadow:0 1px 2px rgba(5,5,12,.95),0 0 10px rgba(5,5,12,.85),0 0 26px rgba(5,5,12,.70)}}
.a{{display:inline-flex;filter:drop-shadow(0 1px 2px rgba(5,5,12,.85))}}
.c{{position:absolute;left:600px;width:400px;text-align:center;font-family:L;font-size:32px;letter-spacing:.12em;color:#fffaf0;text-shadow:0 1px 2px rgba(5,5,12,1),0 0 8px rgba(5,5,12,.95),0 0 20px rgba(5,5,12,.85)}}
.t{{position:absolute;width:200px;height:104px;border-radius:52px;background:rgba(11,10,13,.80);border:1.5px solid rgba(244,237,226,.45);color:#f4ede2;font-size:52px;display:flex;align-items:center;justify-content:center}}
.sh{{border-color:#acd6ef;color:#acd6ef;font-weight:600}}
.new{{background:#acd6ef;color:#0b0a0d;box-shadow:0 0 0 5px rgba(172,214,239,.30)}}
@font-face{{font-family:L;font-weight:600;src:url({REPO}/src/theme/fonts/Lexend-600.woff2)}}
.t{{font-family:L,sans-serif}}
.k{{position:absolute;box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:L,sans-serif;font-weight:600;color:#f4ede2;background:rgba(11,10,13,.80);border:1.5px solid rgba(244,237,226,.45)}}
.k.sh{{color:#acd6ef;border-color:#acd6ef}}
.k.empty{{background:rgba(11,10,13,.38);border-color:rgba(244,237,226,.30)}}
.k.now{{background:rgba(11,10,13,.62);color:#acd6ef;border:3px solid #acd6ef;box-shadow:0 0 0 7px rgba(172,214,239,.30)}}
.big{{position:absolute;left:600px;width:400px;text-align:center;font-family:L,sans-serif;font-weight:600;font-size:112px;line-height:140px;color:#fffaf0;text-shadow:0 2px 4px rgba(5,5,12,.85),0 0 24px rgba(5,5,12,.80)}}
.k i,.big i{{font-style:normal;font-weight:400;margin-left:-.07em}}
@font-face{{font-family:SF;src:url(file:///System/Library/Fonts/SFNSRounded.ttf);font-weight:1 1000}}
.cut{{position:absolute;left:0;top:0;width:1600px;height:900px;-webkit-mask-size:1600px 900px}}
.glass{{filter:blur(14px) saturate(1.7) brightness(.64)}}
.al{{position:absolute;width:110px;height:110px;display:flex;align-items:center;justify-content:center;font-family:SF,sans-serif;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.45)}}
.al i{{font-style:normal;font-weight:400}}
.big{{font-family:SF,sans-serif;font-weight:700;font-size:128px}} .big i{{font-weight:400;margin-left:0}}
.c{{font-family:SF,sans-serif;font-weight:500;font-size:32px;letter-spacing:.01em;color:rgba(255,255,255,.88)}}
</style><img src="{REPO}/public/immersive/seated-all-up.png">{glass}<svg class="m" viewBox="0 0 1600 900">{"".join(svg)}</svg>{"".join(els)}'''
a=(SH_K+FL_K[:4],"Db","Ab",4,"flats",["C","Db","Eb","F","G","Ab","Bb"],"Db")
(out/"d.html").write_text(page(*a),encoding="utf-8")
