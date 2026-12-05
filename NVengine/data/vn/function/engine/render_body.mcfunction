data modify storage vn:rt body_comp set value {text:"",font:"vn:body",color:"#F2F4F8"}
data modify storage vn:rt body_comp.text set from storage vn:rt body
data modify entity @e[tag=vn.hud.body,limit=1] text set from storage vn:rt body_comp
