execute if entity @s[tag=vn.active] run spectate
execute if entity @s[tag=vn.gm_creative] run gamemode creative @s
execute if entity @s[tag=vn.gm_survival] run gamemode survival @s
execute if entity @s[tag=vn.gm_adventure] run gamemode adventure @s
tag @s remove vn.gm_creative
tag @s remove vn.gm_survival
tag @s remove vn.gm_adventure
tag @s remove vn.active
scoreboard players set @s vn.state 0
title @s clear
kill @e[tag=vn.entity]
