"""Build FFmpeg expressions for the source-driven printing screens."""
from math import cos, radians, sin


def print_filter(spec, strength="1"):
    def component(color, channel):
        return int(color[1+channel*2:3+channel*2], 16) / 255

    def coverage(ink):
        a = radians(ink["angle"])
        cells = spec["cells"]
        x = f"((X/W)*{cos(a):.8f}-(Y/H)*{sin(a):.8f}*.5625)*{cells}"
        y = f"((X/W)*{sin(a):.8f}+(Y/H)*{cos(a):.8f}*.5625)*{cells}"
        jitter = lambda bin: f".4*(mod(sin((floor(ld(0))+{bin})*81.91+floor(ld(1))*127.1)*43758.5453,1)-.5)"
        dx, dy = (jitter(0), jitter(17)) if spec["marks"] == "stipple" else ("0", "0")
        rank = {
            "grooves": "2*abs(mod(ld(1)+.16*sin(ld(0)*.67),1)-.5)",
            "cross": ".24+1.48*min(abs(ld(2)),abs(ld(3)))",
            "brush": "clip(hypot(ld(2)*.65,ld(3)*2.4)*1.5+.08*sin(ld(0)*11+ld(1)*5),0,1)",
        }.get(spec["marks"], "clip(2*(ld(2)*ld(2)+ld(3)*ld(3)),0,1)")
        r, g, b = ink["source"]
        density = f"1-({r}*r(X,Y)+{g}*g(X,Y)+{b}*b(X,Y))/255"
        return f"st(0,{x});st(1,{y});st(2,mod(ld(0),1)-.5-({dx}));st(3,mod(ld(1),1)-.5-({dy}));clip(({density}-({rank}))*34,0,1)"

    inks = [(ink, coverage(ink)) for ink in spec["inks"]]

    def sample(plane, channel):
        original = f"{plane}(X,Y)"
        levels = spec.get("levels", 1) - 1
        pigment = f"round({original}*{levels}/255)/{levels}" if levels else f"{original}/255"
        mix = []
        for ink, mask in inks:
            tone = component(ink["color"], channel) if "color" in ink else pigment
            mix.append(f"*(1-({mask})*(1-({tone})))")
        edge = (f"*(1-.79*clip((4*{original}-{plane}(X-1,Y)-{plane}(X+1,Y)"
                f"-{plane}(X,Y-1)-{plane}(X,Y+1)-13)*.014,0,1))") if spec.get("outline") else ""
        return f"clip({original}*(1-({strength}))+255*{component(spec['paper'], channel)}{''.join(mix)}{edge}*({strength}),0,255)"

    channels = ":".join(f"{plane}='{sample(plane, channel)}'" for channel, plane in enumerate("rgb"))
    return f"geq={channels}:a='alpha(X,Y)'"
