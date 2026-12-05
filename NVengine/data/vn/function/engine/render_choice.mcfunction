$data modify storage vn:rt ch_text[2].text set from storage vn:rt cur.choices[$(idx)].label
$data modify entity @e[tag=vn.choice.$(idx),limit=1] text set from storage vn:rt ch_text
$execute if score @s vn.sel matches $(idx) run data merge entity @e[tag=vn.choice.$(idx),limit=1] {start_interpolation:0,interpolation_duration:3,background:0,transformation:{scale:[0.175f,0.175f,0.175f],translation:[0.0f,0.0f,0.0f]}}
$execute unless score @s vn.sel matches $(idx) run data merge entity @e[tag=vn.choice.$(idx),limit=1] {start_interpolation:0,interpolation_duration:3,background:0,transformation:{scale:[0.155f,0.155f,0.155f],translation:[0.0f,0.0f,0.0f]}}
$execute if score @s vn.sel matches $(idx) run data merge entity @e[tag=vn.choice.bg.$(idx),limit=1] {start_interpolation:0,interpolation_duration:3,transformation:{scale:[0.31f,0.31f,0.31f],translation:[0.0f,0.0f,0.0f]}}
$execute unless score @s vn.sel matches $(idx) run data merge entity @e[tag=vn.choice.bg.$(idx),limit=1] {start_interpolation:0,interpolation_duration:3,transformation:{scale:[0.275f,0.275f,0.275f],translation:[0.0f,0.0f,0.0f]}}
