execute if score @s vn.choice_cnt matches ..1 run data merge entity @e[tag=vn.choice.1,limit=1] {interpolation_duration:0,background:0,text:{text:""},transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if score @s vn.choice_cnt matches ..1 run data merge entity @e[tag=vn.choice.bg.1,limit=1] {interpolation_duration:0,transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if score @s vn.choice_cnt matches ..2 run data merge entity @e[tag=vn.choice.2,limit=1] {interpolation_duration:0,background:0,text:{text:""},transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if score @s vn.choice_cnt matches ..2 run data merge entity @e[tag=vn.choice.bg.2,limit=1] {interpolation_duration:0,transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if score @s vn.choice_cnt matches 1.. if score @s vn.sel matches 0 run data modify storage vn:rt ch_text set value [{text:""},{text:"\uE001 ",font:"vn:icons",color:"#FFFFFF",shadow_color:0,bold:false},{text:"",font:"vn:choice",color:"#FFFFFF",bold:false}]
execute if score @s vn.choice_cnt matches 1.. unless score @s vn.sel matches 0 run data modify storage vn:rt ch_text set value [{text:""},{text:"",color:"#A8B2C2",bold:false},{text:"",font:"vn:choice",color:"#D8DCE6",bold:false}]
execute if score @s vn.choice_cnt matches 1.. run data modify storage vn:rt idx set value 0
execute if score @s vn.choice_cnt matches 1.. run function vn:engine/render_choice with storage vn:rt
execute if score @s vn.choice_cnt matches 2.. if score @s vn.sel matches 1 run data modify storage vn:rt ch_text set value [{text:""},{text:"\uE001 ",font:"vn:icons",color:"#FFFFFF",shadow_color:0,bold:false},{text:"",font:"vn:choice",color:"#FFFFFF",bold:false}]
execute if score @s vn.choice_cnt matches 2.. unless score @s vn.sel matches 1 run data modify storage vn:rt ch_text set value [{text:""},{text:"",color:"#A8B2C2",bold:false},{text:"",font:"vn:choice",color:"#D8DCE6",bold:false}]
execute if score @s vn.choice_cnt matches 2.. run data modify storage vn:rt idx set value 1
execute if score @s vn.choice_cnt matches 2.. run function vn:engine/render_choice with storage vn:rt
execute if score @s vn.choice_cnt matches 3.. if score @s vn.sel matches 2 run data modify storage vn:rt ch_text set value [{text:""},{text:"\uE001 ",font:"vn:icons",color:"#FFFFFF",shadow_color:0,bold:false},{text:"",font:"vn:choice",color:"#FFFFFF",bold:false}]
execute if score @s vn.choice_cnt matches 3.. unless score @s vn.sel matches 2 run data modify storage vn:rt ch_text set value [{text:""},{text:"",color:"#A8B2C2",bold:false},{text:"",font:"vn:choice",color:"#D8DCE6",bold:false}]
execute if score @s vn.choice_cnt matches 3.. run data modify storage vn:rt idx set value 2
execute if score @s vn.choice_cnt matches 3.. run function vn:engine/render_choice with storage vn:rt
