scoreboard players set @s vn.fx_id 0
scoreboard players set @s vn.fx_t 0
scoreboard players set @s vn.fx_side 0
execute at @e[tag=vn.cam_origin,limit=1] rotated as @e[tag=vn.cam_origin,limit=1] run tp @e[tag=vn.cam,limit=1] ~ ~ ~ ~ ~
execute if data storage vn:rt cur.left unless data storage vn:rt cur{left:""} run scoreboard players set @s vn.fx_side 1
execute if score @s vn.fx_side matches 0 if data storage vn:rt cur.right unless data storage vn:rt cur{right:""} run scoreboard players set @s vn.fx_side 2
execute if data storage vn:rt cur{focus:"left"} run scoreboard players set @s vn.fx_side 1
execute if data storage vn:rt cur{focus:"right"} run scoreboard players set @s vn.fx_side 2
execute if data storage vn:rt cur{fx:"shock"} run scoreboard players set @s vn.fx_id 1
execute if data storage vn:rt cur{fx:"jump"} run scoreboard players set @s vn.fx_id 2
execute if data storage vn:rt cur{fx:"slide"} run scoreboard players set @s vn.fx_id 4
execute if data storage vn:rt cur{fx:"tremble"} run scoreboard players set @s vn.fx_id 5
execute if data storage vn:rt cur{fx:"cam_shake"} run scoreboard players set @s vn.fx_id 6
execute if score @s vn.fx_id matches 4 if score @s vn.fx_side matches 1 run data merge entity @e[tag=vn.sprite.left,limit=1] {start_interpolation:0,interpolation_duration:0,transformation:{translation:[-0.85f,0.036f,0.0f]}}
execute if score @s vn.fx_id matches 4 if score @s vn.fx_side matches 2 run data merge entity @e[tag=vn.sprite.right,limit=1] {start_interpolation:0,interpolation_duration:0,transformation:{translation:[-0.85f,0.036f,0.0f]}}
