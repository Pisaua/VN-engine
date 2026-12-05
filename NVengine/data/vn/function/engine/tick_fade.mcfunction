scoreboard players add @s vn.fade_t 1
execute if score @s vn.fade_t matches 2 run data merge entity @e[tag=vn.fade,limit=1] {background:1426063360}
execute if score @s vn.fade_t matches 3 run data merge entity @e[tag=vn.fade,limit=1] {background:-2147483648}
execute if score @s vn.fade_t matches 4 run data merge entity @e[tag=vn.fade,limit=1] {background:-1442840576}
execute if score @s vn.fade_t matches 5 run data merge entity @e[tag=vn.fade,limit=1] {background:-721420288}
execute if score @s vn.fade_t matches 6 run data merge entity @e[tag=vn.fade,limit=1] {background:-16777216}
execute if score @s vn.fade_t matches 6 run function vn:engine/load_line
execute if score @s vn.fade_t matches 8 run data merge entity @e[tag=vn.fade,limit=1] {background:-721420288}
execute if score @s vn.fade_t matches 9 run data merge entity @e[tag=vn.fade,limit=1] {background:-1442840576}
execute if score @s vn.fade_t matches 10 run data merge entity @e[tag=vn.fade,limit=1] {background:-2147483648}
execute if score @s vn.fade_t matches 11 run data merge entity @e[tag=vn.fade,limit=1] {background:1426063360}
execute if score @s vn.fade_t matches 12 run data merge entity @e[tag=vn.fade,limit=1] {background:704643072}
execute if score @s vn.fade_t matches 13 run data merge entity @e[tag=vn.fade,limit=1] {background:0,transformation:{scale:[0.0f,0.0f,0.0f],translation:[0.0f,0.0f,0.0f]}}
execute if score @s vn.fade_t matches 13 run scoreboard players set @s vn.fade_t 0