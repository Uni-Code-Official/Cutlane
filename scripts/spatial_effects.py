"""Compile the preset coordinate fields used by the preview renderer."""

import re


def spatial_filter(field, time="T", strength="1"):
    def normalize(source, fraction=1):
        variables = {"u":"(X/W)", "v":"(Y/H)", "t":f"({time})", "q":f"({fraction})"}
        return re.sub(r"[A-Za-z][A-Za-z0-9_]*", lambda word: variables.get(word[0],word[0]), source)
    taps = field.get("samples", [[1, 1]])
    positions = []
    for fraction, weight in taps:
        x, y = normalize(field["x"], fraction), normalize(field["y"], fraction)
        coordinates = f"st(0,X+(({x})*W-X)*({strength}));st(1,Y+(({y})*H-Y)*({strength}))"
        positions.append((coordinates, weight))
    def sample(channel):
        read = f"{channel}(ld(0),ld(1))"
        if channel == "alpha":
            read = f"if(between(ld(0),0,W-1)*between(ld(1),0,H-1),{read},0)"
        return "+".join(f"({coordinates};{read})*{weight}" for coordinates, weight in positions)
    lighting = f"*(1+(({normalize(field['shade'])})-1)*({strength}))" if "shade" in field else ""
    paint = field.get("paint")
    def color(index, channel):
        image = f"clip(({sample(channel)}){lighting},0,255)"
        if paint:
            opacity, color = normalize(paint["alpha"]), normalize(paint["rgb"][index])
            return f"{channel}='st(2,clip(({opacity})*({strength}),0,1));({image})*(1-ld(2))+255*clip({color},0,1)*ld(2)'"
        return f"{channel}='{image}'"
    rgb = ":".join(color(index, channel) for index, channel in enumerate("rgb"))
    return f"geq={rgb}:a='{sample('alpha')}'"
