scoreboard players add @s vn.fx_t 1
scoreboard players set @s vn.tmp 0
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 1 run data modify storage vn:rt fx set value {dur:1,x:0.09f,y:0.06f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 3 run data modify storage vn:rt fx set value {dur:1,x:-0.09f,y:0.02f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 5 run data modify storage vn:rt fx set value {dur:1,x:0.06f,y:0.05f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 7 run data modify storage vn:rt fx set value {dur:1,x:-0.05f,y:0.03f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 9 run data modify storage vn:rt fx set value {dur:1,x:0.02f,y:0.04f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 11 run data modify storage vn:rt fx set value {dur:2,x:0.0f,y:0.036f}
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 1 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 3 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 5 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 7 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 9 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 11 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 1 if score @s vn.fx_t matches 11.. run scoreboard players set @s vn.fx_id 0
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 1 run data modify storage vn:rt fx set value {dur:2,x:0.0f,y:0.16f}
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 4 run data modify storage vn:rt fx set value {dur:2,x:0.0f,y:0.01f}
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 7 run data modify storage vn:rt fx set value {dur:2,x:0.0f,y:0.11f}
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 10 run data modify storage vn:rt fx set value {dur:2,x:0.0f,y:0.036f}
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 1 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 4 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 7 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 10 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 2 if score @s vn.fx_t matches 10.. run scoreboard players set @s vn.fx_id 0
execute if score @s vn.fx_id matches 4 if score @s vn.fx_t matches 2 run data modify storage vn:rt fx set value {dur:8,x:0.0f,y:0.036f}
execute if score @s vn.fx_id matches 4 if score @s vn.fx_t matches 2 run scoreboard players set @s vn.tmp 1
execute if score @s vn.fx_id matches 4 if score @s vn.fx_t matches 2.. run scoreboard players set @s vn.fx_id 0
execute if score @s vn.fx_id matches 5 run scoreboard players set #four vn.tmp 4
execute if score @s vn.fx_id matches 5 run scoreboard players operation @s vn.tmp = @s vn.fx_t
execute if score @s vn.fx_id matches 5 run scoreboard players operation @s vn.tmp %= #four vn.tmp
execute if score @s vn.fx_id matches 5 if score @s vn.tmp matches 0 run data modify storage vn:rt fx set value {dur:1,x:0.022f,y:0.042f}
execute if score @s vn.fx_id matches 5 if score @s vn.tmp matches 2 run data modify storage vn:rt fx set value {dur:1,x:-0.022f,y:0.030f}
execute if score @s vn.fx_id matches 5 if score @s vn.tmp matches 0 run return run function vn:engine/fx_sprite with storage vn:rt fx
execute if score @s vn.fx_id matches 5 if score @s vn.tmp matches 2 run return run function vn:engine/fx_sprite with storage vn:rt fx
execute if score @s vn.fx_id matches 5 run return 0
execute if score @s vn.tmp matches 1 run function vn:engine/fx_sprite with storage vn:rt fx
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 1 at @e[tag=vn.cam_origin,limit=1] rotated ~1.8 ~1.1 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 2 at @e[tag=vn.cam_origin,limit=1] rotated ~-1.8 ~-0.9 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 3 at @e[tag=vn.cam_origin,limit=1] rotated ~1.3 ~-0.8 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 4 at @e[tag=vn.cam_origin,limit=1] rotated ~-1.2 ~0.7 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 5 at @e[tag=vn.cam_origin,limit=1] rotated ~0.7 ~-0.4 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 6 at @e[tag=vn.cam_origin,limit=1] rotated ~-0.5 ~0.3 run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 7 at @e[tag=vn.cam_origin,limit=1] rotated as @e[tag=vn.cam_origin,limit=1] run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if score @s vn.fx_id matches 6 if score @s vn.fx_t matches 7.. run scoreboard players set @s vn.fx_id 0
