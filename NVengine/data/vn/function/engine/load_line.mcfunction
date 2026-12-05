execute store result storage vn:rt idx int 1 run scoreboard players get @s vn.line
function vn:engine/fetch_line with storage vn:rt
execute if data storage vn:rt cur{fade:1} unless score @s vn.fade_t matches 1.. run return run function vn:engine/start_fade
execute if data storage vn:rt cur{loc:"bedroom"} run function vn:loc/bedroom
execute if data storage vn:rt cur{loc:"bedroom_desk"} run function vn:loc/bedroom_desk
execute store result score @s vn.len run data get storage vn:rt cur.text
scoreboard players set @s vn.char 0
scoreboard players set @s vn.timer 0
scoreboard players set @s vn.state 1
scoreboard players set @s vn.sel 0
scoreboard players set @s vn.choice_cnt 0
scoreboard players set @s vn.speed 1
execute if data storage vn:rt cur{speed:"slow"} run scoreboard players set @s vn.speed 3
execute if data storage vn:rt cur{speed:"fast"} run scoreboard players set @s vn.speed 0
execute if data storage vn:rt cur{bg:"black"} run data merge entity @e[tag=vn.bg.black,limit=1] {background:-16777216,transformation:{scale:[40.0f,40.0f,1.0f],translation:[0.0f,0.0f,0.0f]}}
execute unless data storage vn:rt cur{bg:"black"} run data merge entity @e[tag=vn.bg.black,limit=1] {background:0,transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if data storage vn:rt cur{bg:"black"} run data merge entity @e[tag=vn.hud.bg,limit=1] {transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute unless data storage vn:rt cur{bg:"black"} run data merge entity @e[tag=vn.hud.bg,limit=1] {transformation:{scale:[0.40f,0.40f,0.40f],translation:[0.0f,0.0f,0.0f]}}
execute store result score @s vn.choice_cnt run data get storage vn:rt cur.choices
function vn:engine/render_speaker
function vn:engine/apply_sprites
function vn:engine/start_fx
function vn:engine/hide_choices
data modify entity @e[tag=vn.hud.body,limit=1] text set value {text:"",font:"vn:body",color:"#F2F4F8"}
data modify entity @e[tag=vn.hud.hint,limit=1] text set value {text:"[SPACE] Далее   [D] Скип",font:"vn:body",color:"#9AA4B2"}
