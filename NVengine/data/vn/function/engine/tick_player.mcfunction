spectate @e[tag=vn.cam,limit=1] @s
execute if score @s vn.fx_id matches 1.. run function vn:engine/tick_fx
execute if score @s vn.fade_t matches 1.. run function vn:engine/tick_fade
execute if score @s vn.state matches 1..3 if score @s vn.hold_next matches 0 if predicate vn:input_next run function vn:engine/on_next
execute if predicate vn:input_next run scoreboard players set @s vn.hold_next 1
execute unless predicate vn:input_next run scoreboard players set @s vn.hold_next 0
execute if score @s vn.state matches 3 if score @s vn.hold_up matches 0 if predicate vn:input_up run function vn:engine/move_up
execute if predicate vn:input_up run scoreboard players set @s vn.hold_up 1
execute unless predicate vn:input_up run scoreboard players set @s vn.hold_up 0
execute if score @s vn.state matches 3 if score @s vn.hold_down matches 0 if predicate vn:input_down run function vn:engine/move_down
execute if predicate vn:input_down run scoreboard players set @s vn.hold_down 1
execute unless predicate vn:input_down run scoreboard players set @s vn.hold_down 0
execute if score @s vn.state matches 1..2 if predicate vn:input_skip if score @s vn.skip_cd matches 0 run function vn:engine/on_next
execute if score @s vn.state matches 1..2 if predicate vn:input_skip run scoreboard players add @s vn.skip_cd 1
execute if score @s vn.state matches 1..2 if predicate vn:input_skip if score @s vn.skip_cd matches 4.. run scoreboard players set @s vn.skip_cd 0
execute unless predicate vn:input_skip run scoreboard players set @s vn.skip_cd 0
execute unless score @s vn.state matches 1 run return 0
scoreboard players add @s vn.timer 1
execute if score @s vn.speed matches 1.. if score @s vn.timer < @s vn.speed run return 0
scoreboard players set @s vn.timer 0
execute if score @s vn.speed matches 0 run scoreboard players add @s vn.char 2
execute if score @s vn.speed matches 1.. run scoreboard players add @s vn.char 1
execute if score @s vn.char >= @s vn.len run return run function vn:engine/finish_line
execute store result storage vn:rt slice_len int 1 run scoreboard players get @s vn.char
function vn:engine/slice_text with storage vn:rt
function vn:engine/render_body
execute at @e[tag=vn.cam,limit=1] positioned ^ ^ ^1 if data storage vn:rt cur{voice:"female"} run playsound minecraft:block.note_block.hat ambient @s ~ ~ ~ 0.25 2.0
execute at @e[tag=vn.cam,limit=1] positioned ^ ^ ^1 if data storage vn:rt cur{voice:"male"} run playsound minecraft:block.note_block.hat ambient @s ~ ~ ~ 0.25 1.6
execute at @e[tag=vn.cam,limit=1] positioned ^ ^ ^1 if data storage vn:rt cur{voice:"narrator"} run playsound minecraft:block.note_block.hat ambient @s ~ ~ ~ 0.20 1.25
