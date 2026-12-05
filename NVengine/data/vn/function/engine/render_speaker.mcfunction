execute unless data storage vn:rt cur.speaker run data modify entity @e[tag=vn.hud.speaker,limit=1] text set value {text:""}
execute unless data storage vn:rt cur.speaker run return run data merge entity @e[tag=vn.hud.speaker,limit=1] {background:0}
execute if data storage vn:rt cur{speaker:""} run data modify entity @e[tag=vn.hud.speaker,limit=1] text set value {text:""}
execute if data storage vn:rt cur{speaker:""} run return run data merge entity @e[tag=vn.hud.speaker,limit=1] {background:0}
data modify storage vn:rt spk_comp set value {text:"",font:"minecraft:nagi",color:"#FFD166",bold:false}
data modify storage vn:rt spk_comp.text set from storage vn:rt cur.speaker
execute if data storage vn:rt cur.speaker_color run data modify storage vn:rt spk_comp.color set from storage vn:rt cur.speaker_color
data modify entity @e[tag=vn.hud.speaker,limit=1] text set from storage vn:rt spk_comp
data merge entity @e[tag=vn.hud.speaker,limit=1] {background:0}
