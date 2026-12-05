execute as @a[tag=vn.active] at @s run function vn:stop
kill @e[tag=vn.entity]
scoreboard objectives remove vn.state
scoreboard objectives remove vn.line
scoreboard objectives remove vn.char
scoreboard objectives remove vn.len
scoreboard objectives remove vn.timer
scoreboard objectives remove vn.sel
scoreboard objectives remove vn.choice_cnt
scoreboard objectives remove vn.hold_next
scoreboard objectives remove vn.hold_up
scoreboard objectives remove vn.hold_down
scoreboard objectives remove vn.skip_cd
scoreboard objectives remove vn.tmp
scoreboard objectives remove vn.fx_id
scoreboard objectives remove vn.fx_t
scoreboard objectives remove vn.fx_side
scoreboard objectives remove vn.speed
data remove storage vn:story lines
data remove storage vn:rt cur
data remove storage vn:rt body
data remove storage vn:rt body_comp
data remove storage vn:rt spk_comp
data remove storage vn:rt ch_text
data remove storage vn:rt spr_comp
data remove storage vn:rt fx
