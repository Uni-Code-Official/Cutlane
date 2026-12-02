"""Compile alpha silhouettes for each preset preview."""
def silhouette_filter(spec):
    if spec.get("bevel"):
        base = "alpha(X,Y)/255"
        light = f"(.79*max(0,{base}-alpha(X-.013*W,Y-.021*H)/255))"
        dark = f"(.76*max(0,{base}-alpha(X+.013*W,Y+.021*H)/255))"
        planes = [f"{ch}='clip({ch}(X,Y)*(1-{light})*(1-{dark})+{hi}*{light}+{lo}*{dark},0,255)'"
                  for ch, hi, lo in zip("rgb",(255,241,207),(20,23,42))]
        return "geq=" + ":".join(planes) + ":a='alpha(X,Y)'"
    swing = f"(1+{spec.get('drift',0)}*sin(T*5))"
    def layer_alpha(layer):
        x,y = f"(X-W*{layer['x']}*{swing})",f"(Y-H*{layer['y']}*{swing})"
        def at(a,b):
            return f"if(between({a},0,W-1)*between({b},0,H-1),alpha({a},{b})/255,0)"
        middle = at(x,y)
        if layer["spread"]:
            xs, ys = f"W*{layer['spread']}",f"H*{layer['spread']}"
            wings = "+".join(at(a,b) for a,b in ((f"{x}-{xs}",y),(f"{x}+{xs}",y),(x,f"{y}-{ys}"),(x,f"{y}+{ys}")))
            middle = f"(.38*({middle})+.155*({wings}))"
        return f"*(1-{layer['opacity']}*({middle}))"
    layers="".join(layer_alpha(layer) for layer in spec["layers"])
    init=f"st(0,alpha(X,Y)/255);st(1,1-1{layers});st(2,ld(0)+(1-ld(0))*ld(1))"
    planes=[]
    for i,ch in enumerate("rgb"):
        pigment=int(spec["color"][i*2+1:i*2+3],16)
        planes.append(f"{ch}='{init};({ch}(X,Y)*ld(0)+{pigment}*(1-ld(0))*ld(1))/max(ld(2),.00001)'")
    return "geq=" + ":".join(planes) + f":a='{init};255*ld(2)'"
