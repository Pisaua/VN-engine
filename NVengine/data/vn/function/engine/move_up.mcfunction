scoreboard players remove @s vn.sel 1
execute if score @s vn.sel matches ..-1 run scoreboard players operation @s vn.sel = @s vn.choice_cnt
execute if score @s vn.sel >= @s vn.choice_cnt run scoreboard players remove @s vn.sel 1
function vn:engine/update_choices
