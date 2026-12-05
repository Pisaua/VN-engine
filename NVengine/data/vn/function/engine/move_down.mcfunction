scoreboard players add @s vn.sel 1
execute if score @s vn.sel >= @s vn.choice_cnt run scoreboard players set @s vn.sel 0
function vn:engine/update_choices
