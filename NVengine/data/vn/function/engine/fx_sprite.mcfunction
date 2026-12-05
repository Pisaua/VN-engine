$execute if score @s vn.fx_side matches 1 run data merge entity @e[tag=vn.sprite.left,limit=1] {start_interpolation:0,interpolation_duration:$(dur),transformation:{translation:[$(x),$(y),0.0f]}}
$execute if score @s vn.fx_side matches 2 run data merge entity @e[tag=vn.sprite.right,limit=1] {start_interpolation:0,interpolation_duration:$(dur),transformation:{translation:[$(x),$(y),0.0f]}}
