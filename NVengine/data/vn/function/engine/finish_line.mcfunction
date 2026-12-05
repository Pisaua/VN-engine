scoreboard players operation @s vn.char = @s vn.len
data modify storage vn:rt body set from storage vn:rt cur.text
function vn:engine/render_body
execute if score @s vn.choice_cnt matches 1.. run scoreboard players set @s vn.state 3
execute if score @s vn.choice_cnt matches 1.. run data modify entity @e[tag=vn.hud.hint,limit=1] text set value {text:"[W/S] Выбор   [SPACE] Подтвердить",font:"vn:body",color:"#FFD166"}
execute if score @s vn.choice_cnt matches 1.. run return run function vn:engine/update_choices
scoreboard players set @s vn.state 2
