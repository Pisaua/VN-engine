execute if score @s vn.state matches 1 run return run function vn:engine/finish_line
execute if score @s vn.state matches 2 run execute store result score @s vn.line run data get storage vn:rt cur.next
execute if score @s vn.state matches 2 if score @s vn.line matches ..-1 run return run function vn:stop
execute if score @s vn.state matches 2 run return run function vn:engine/load_line
execute if score @s vn.state matches 3 run execute store result storage vn:rt sel int 1 run scoreboard players get @s vn.sel
execute if score @s vn.state matches 3 run function vn:engine/pick_choice with storage vn:rt
execute if score @s vn.state matches 3 if score @s vn.line matches ..-1 run return run function vn:stop
execute if score @s vn.state matches 3 run return run function vn:engine/load_line
