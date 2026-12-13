# 生成式背景处理记录

[来源与构图索引](REFERENCES.md)记录了 50 条原始视频、原图的校验值和选图理由。这里记录用于重建 38 张空场景的图像编辑指令。拍摄位置、被遮挡区域、照明和细节可能与原图有出入。模板 F056、SH006、SH030 与 T016 使用 P001 的模糊底图和可编辑分屏光效。J004 与 J005 共用 J005 底图。J010 与 T012 共用暗色舞台。

完整尺寸的补画文件按编号保存在本地构建目录 `dist/reference-plates/<编号>.png`，编辑器只打包 WebP。其他 6 张纯图形底图由 `tools/pack-plates.cjs` 绘制。原始封面未包含在本仓库中。对比功能优先使用用户导入且通过校验的 JPG。

编辑使用内置的 OpenAI 图像生成工具，每张图单独输入、保持不透明。

## F001 · 洞窟之门

[原视频](https://www.youtube.com/watch?v=XbNyc7Azh7A)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove the single blue player in the left foreground AND all the purple formations covering the entire floor, every shield, right down to the distant door. Preserve and complete the large, flat, EMPTY gray stone block ledge in the bottom left, its top edge slanting down toward its sharp front corner at 40% across and 84% down the frame. Preserve the dead flat, expansive gray stone arena floor beyond it from side to side. No purple dots or grid shapes. Keep the enormous irregular vaulted block cave, hanging green vines, two massive black stone architectural pillars decorated with turquoise circular inlays at the sides of the brilliant white arched gateway near 70% across, mist near the ground and diagonal light shafts. The far gateway MUST remain off center to the RIGHT. Keep the space between the camera ledge and the door completely unoccupied.
```

## F020 · 林间对峙

[原视频](https://www.youtube.com/watch?v=Wcgk8gEV334)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove both players entirely, the gold and magenta items, purple shield, and the black oval player shadow. Exact same lush jungle clearing. Maintain both clearly separate horizontal flat grass-block shelves: a wide, unobstructed sunlit lower platform covering the bottom of the frame from y=83% down, and the upper platform with a flat lip at y=61% which is exactly one dirt block higher, plenty of room to stand at center right. Complete the patterned brown dirt face aligned to the original grid. Keep the steps at right, vines, rich green pixel leaves, shadowed left side and diagonal golden sunlight from the top right. Keep grass tufts away from the two standing spots.
```

## P006 · 云端白城

[原视频](https://www.youtube.com/watch?v=1EgS0othQe4)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Erase only the green character on the left and held purple pickaxe, including the player's shadow. Reconstruct sky, hazy forest horizon, smaller distant skyscrapers and lush upper surface of the flat grass-block ledge under the character. The ledge must remain confined to bottom left with the same sharp corner at 40% across and 89% down, the entire top clear for standing. Preserve the incredible exact dense white and gray Minecraft skyscrapers, sweeping skybridges, tree canopy, mist, the off-center tallest white spire aligned with the sun shafts at 59% across. Keep it full-bleed and faithful with clean pixel edges.
```

## T024 · 樱林小队

[原视频](https://www.youtube.com/watch?v=NFbr6KXdY64)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove the entire line of five players, all the luminous gear, shields, oval shadows and the black rectangle with yellow and white [#1] at the top. Reconstruct the same vanilla Minecraft cherry grove seen behind them with its recognizable pink block cherry leaf canopies, dark cherry log trees and pale cyan sky seen through gaps. Trees are behind the playing area. Preserve the flat uninterrupted pixel grass-block standing area across the ENTIRE bottom quarter, backed by stepped grass-topped dirt blocks with scattered tiny pink petal clusters at the distant edge. At the front where five actors can stand there must be short flat empty grass terrain. Rebuild as a Minecraft screenshot, the same eye-height camera with large pixel size, unfiltered sharp-textured foliage, no smooth brushstrokes, no signs or text.
```

## S001 · 炽焰要塞

[原视频](https://www.youtube.com/watch?v=FZcTjE_PdBU)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove the black rainbow player, held item and every single cyan formation with their shadows and all the small white shields on the ground all the way back to the castle. Restore the vast EMPTY, flat dark red netherrack-textured plain, seamlessly meeting the fortress at 28% down from top. Keep the exact empty netherrack-block observation ledge in the lower-left foreground, large crisp square red pixels on its top with its rightmost corner at x=40% y=84%. Keep the enormous detailed red-roofed black block castle, bright golden entry at 66% across, atmospheric fire haze along both edges, red mountain silhouettes and deep warm orange-red palette identical. No glowing spots on the floor, no units of any kind.
```

## J005 · 山谷之巅

[原视频](https://www.youtube.com/watch?v=dj_t8waqV1E)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove every armored person and all held items, including the cropped arms at both edges. Preserve and complete the one central gray vanilla stone-block column, seen very close from BELOW, angled top silhouette with highest corner at x42% y46%, top edge going to x58% y52% on the right. It is the elevated surface for the absent central person to stand on. The entire unadorned stone block pedestal should extend DOWN out of frame with straight vertical sides and planar faces, simple clean large stone pixels in perspective. Keep the original low-angle shot of the warm golden sky, low bright sunset halo directly behind this top edge, hazy golden jungle hills and trees built from intricate Minecraft blocks climbing the sides of the valley. No other columns, no foreground subjects and no floating blocks.
```

## W025 · 巨浪海岸

[原视频](https://www.youtube.com/watch?v=QlW3qCTCfK4)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Erase both players and their held gear and the dark oval shadow on the sand. Preserve the exact almost side-on view with two empty standing places, the broad flat pixelated sand in the bottom left and the grass-topped long line of dirt cubes at 57% height spanning the frame. Continue the angular water edge at the very bottom right, grass block texture, trunk and crown of the original tree to the left, sugarcane to the right, blocky white clouds. Keep the existing giant blue ocean breaker matched to the original, including the foamy crest BEHIND the grass platform and the horizon on the left. Do not put the wave over the grass.
```

## F015 · 灰堡前庭

[原视频](https://www.youtube.com/watch?v=F1awawd96H8)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove all five figures including the one in the middle and all their equipment, all purple and cyan artifacts and all oval character shadows. Preserve the exact frontal, symmetrical view and scale of the massive dark ornate Minecraft block palace facade, blue sky slivers at the top corners, the pair of gigantic dark stone guardian sculptures integrated into the building and its small turquoise lights. Complete the lower dark stone brick terrace wall behind the five people and the empty gray, daylight-lit, fine pixel-textured flat stone plaza across the full bottom third, with plenty of room for five different characters to stand side-by-side. Scene should stay cool gray, authentic Minecraft building made of finely detailed stepped Minecraft blocks, full frame and straight level perspective. No new freestanding figures, posts or objects on plaza.
```

## W034 · 极冰双峰

[原视频](https://www.youtube.com/watch?v=8bvsM_u1Lh0)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Remove the entire single purple figure from the left including arm, shield, all gear, dark ellipse and all cast shadows. Complete that space with the same pale blue sky near the horizon and a flat pristine snowy walkable platform across the lower-left foreground, particularly at 22% across and 94% down. Preserve the intricate giant twin-peaked stepped blue-ice Minecraft block mountain exactly in the right two thirds, the white snow patches and the sparse snow particles in the sky. Maintain the scale of its densely stepped tiny cubes, high-key blue winter sunlight and generous open left sky. No extra structures.
```

## W011 · 落日校场

[原视频](https://www.youtube.com/watch?v=aRA-KcTQs)

```text
Use case: precise-object-edit
Asset type: a clean full-bleed opaque 16:9 landscape background plate for a Minecraft thumbnail compositing editor.
Image 1 is the edit target. Precisely REMOVE ALL characters, mobs, equipment, held items, shadows cast by the characters, crowds including the tiniest distant ones, floating names, HUD, words, arrows, and stickers. Fill their footprints with a seamless continuation of the existing ground and scenery. All architecture, camera location, perspective, framing, color grading, pixel-block texture scale and natural light of this exact shot are invariant. Keep sharply stepped Minecraft geometry with familiar crisp nearest-neighbor vanilla 16x16 block textures. No new subject or decor. Do not turn this into painterly fantasy art or smooth real-world scenery. The result should look like the exact camera shot before any characters were put in. Leave walkable surfaces empty and intact for new people to be composited later. No extra frames, no inset, no side-by-side.
Specific instructions for this shot: Delete all four players, held items and their circular shadows on the foreground stone balcony, every tiny turquoise soldier in the entire courtyard and every tiny silhouette at the gate. Reveal a broad EMPTY plaza of pale warm sandy Minecraft blocks beneath them. Keep exact crop, symmetrical monumental gray block fortress walls with twin dark pyramidal roof towers, central arched gateway and central square sun glowing in the vivid orange sunset sky. Preserve the beautiful pattern of square chiseled concentric motifs and gray stone brick paving on the wide, raised foreground viewing platform, straight back edge at 74% frame height across the entire width, easy to place a whole team of people along that flat foreground. No fence, rails, banners, loose items, leftover cyan pixels or human shapes.
```

## F003 · 赤光监牢

[原视频](https://www.youtube.com/watch?v=8t8YBu7bdT0)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the giant armored player at left and the blue object in his hand, including their lower body extending off the bottom. Reconstruct the dark sky, the black block spires, castle wing and stone approach behind him. Keep the main illuminated arched red window at 63% from the left edge, the tall grey facade, red spotlights, surrounding deep black-red night and cropped stone steps at the very bottom.
```

## W028 · 雾上金殿

[原视频](https://www.youtube.com/watch?v=QhxnImk2GFQ)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Precisely remove the purple person at left along with all the purple gear, gold crown and contact shadow. Retain the small grassy ledge at bottom left, its upper boundary at 94 percent of image height and end at exactly 34 percent of the image width. Preserve the cloud bank, white palace, gold domes, scale and pale blue sky in their exact positions.
```

## P010 · 树洞古堡

[原视频](https://www.youtube.com/watch?v=O-ipuD6qy1Q)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the single green character, the hanging lantern including its amber glow and all the character shadows on the left. Keep the dark mossy flat grass surface along the bottom from x0 to x650 in a 1280 frame with top edge y650..685. Preserve the existing huge arching voxel roots and teal roofed white cathedral high to the right. Inpaint the left side with blue fog and roots.
```

## S005 · 异界王宫

[原视频](https://www.youtube.com/watch?v=lA1ohDqw8XA)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase the black avatar with the rainbow headband and all of its gear and glow left. Retain the dark pink platform at lower left and all of the existing pearl-pink castle with its central spire on the right and the magenta sky and mist. The left quarter should remain deep shadow, empty of figures.
```

## J006 · 钻石金字塔

[原视频](https://www.youtube.com/watch?v=g3llOrMtAfM)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the large purple armored character, both cyan blocks in hands and all item glow at left. Keep the gigantic turquoise blue diamond-block pyramid to the right, the warm yellow pale sky, grass slopes and existing exact camera position. Empty space to the left on grass.
```

## P003 · 深渊监狱

[原视频](https://www.youtube.com/watch?v=9-j9GWjyWpY)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase the character and blue implement on the bottom left, fill in the dark stone rim of the well. Keep the original dramatic circular well, camera pointing vertically down, its vanishing point, dark crystalline pillars pointing into the bright purple core and bare ledge bottom left, exactly matching framing.
```

## W007 · 失踪的朋友

[原视频](https://www.youtube.com/watch?v=ZjO0dep5VjU)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the small black avatar and any bright outline in the middle distance entirely. Keep the massive backlit trunks at the edges, strong sun in the orange-yellow opening, haze in the center, and flat voxel forest floor in deep shade at bottom as in the original.
```

## W044 · 浮空之城

[原视频](https://www.youtube.com/watch?v=haxHwlvEN5g)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the purple avatar and all its gear at right. Preserve the floating green and gold fortress in its clouds, the blue sky, and the valley with water below. Keep the grassy ledge at lower right, available for a player.
```

## F014 · 三人迎战

[原视频](https://www.youtube.com/watch?v=41LpV4EqkoA)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove all three foreground armored players and every cyan soldier. Keep the stepped green grass terrace at bottom, open plain, golden amber sky and empty flanking conical hills.
```

## F017 · 冰原独战

[原视频](https://www.youtube.com/watch?v=YPWMMa4XxLs)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the central figure and shield and all rows of soldiers, continuing the blue stormy sky and the stepped teal flanking hills. Keep the ice ledge across the bottom with no shadows.
```

## F027 · 空地追兵

[原视频](https://www.youtube.com/watch?v=_cyb2yKhKt4)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove entirely all running and flying figures. Keep the grassy slopes and square cloud sky in same places.
```

## S003 · 两界冷战

[原视频](https://www.youtube.com/watch?v=y5IdSoHdkgg)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove both players and all troops completely. Preserve the split between the pale end stone to the left and the crimson nether to the right including both high balconies at the bottom corners; retain the central vanishing point and the two distinct skies, with an empty arena on each side.
```

## S012 · 千人洞厅

[原视频](https://www.youtube.com/watch?v=u21St-Q58GI)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove torch, ALL Steves, foreground people and every single distant cyan player on both sides. Empty dark stone bleacher tiers and a bright, golden cavern ceiling opening with mist in the middle. Preserve the empty stone stage at bottom.
```

## J007 · 王城之战

[原视频](https://www.youtube.com/watch?v=R63r_wEnnSk)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase all players on both sides as well as the central warrior. Keep the green grass ledge along the very bottom, the golden sky and the distant mirrored castles with empty grassy plains and stepped viewing terraces below.
```

## T046 · 三人守线

[原视频](https://www.youtube.com/watch?v=jI2PXgY2c5I)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase every person, giant, head, glider and effect. Keep the existing empty grass surface with dirt path pixels up close and empty tiers of grass blocks in the distance below a light blue square cloud sky.
```

## P001 · 两界交锋

[原视频](https://www.youtube.com/watch?v=-YEo4K3UcRk)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove both giant armored people, crossed pixel weapons AND both armies. Preserve cool blue-vs-red lava shores and the sandy dividing seam reaching a warm sunset in the very center, with no separator or inhabitants.
```

## T005 · 草地追击

[原视频](https://www.youtube.com/watch?v=7UAI3Q1Xkuw)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove both players, white hat and sword glow, shield, shadows from grass. The result must remain an unoccupied grassy plain with sparse vegetation and distant mountain haze, rectangular block clouds, high clear daylight.
```

## T028 · 凌空一击

[原视频](https://www.youtube.com/watch?v=oi-aXA6H6Eg)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase both cyan fighters, cape and held items, including shadows. Retain the same hazy mountain valley, grass and brilliant blue sky, and keep the horizontal ledge crossing the very bottom of the frame.
```

## T034 · 水晶攻防

[原视频](https://www.youtube.com/watch?v=gqw7hT-KQfg)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove both people, all shadows, the floating pink crystal and the black obsidian cube it floats above. Only a continuous, unoccupied, flat grass plane below the same very low horizon against the luminous soft cyan sky.
```

## T031 · 双人守擂

[原视频](https://www.youtube.com/watch?v=bTOlKAjAMVo)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase both characters, the entire cyan audience, their swords and shadows. Keep the flat gray stone brick balcony floor in the lower half exact, add empty green grass field sloping down from the horizon to its edge. Viewer looks down with no visible sky.
```

## MP011 · 双斧相争

[原视频](https://www.youtube.com/watch?v=GbzFzRid4Ik)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase both huge characters as well as the two crossed glowing tools. Keep the Minecraft grassy block hillside below, with blue sky, square clouds above. Preserve the current camera angle.
```

## T007 · 最后的反击

[原视频](https://www.youtube.com/watch?v=Saxbu34HaFA)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Completely remove ALL four runners, hearts, their gear, afterimages, shadows and trails. Preserve the grass field at the same tilt, mountains and orange square sunset clouds.
```

## T085 · 第四场到第三十九场

[原视频](https://www.youtube.com/watch?v=fN6Io4_XRVQ)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Keep the two colored backgrounds. Entirely erase all texts, both figures, swords and foot shadows AND white dividing line. LEFT pale cyan sky, grassy cube terrain, horizon at 62 percent. RIGHT luminous pink sun against dark edge sky, pinkish dirt path floor. Keep the clean diagonal boundary from x=54% at the top edge to x=46% at the bottom edge. No text.
```

## T094 · 两局对比

[原视频](https://www.youtube.com/watch?v=TqB7WHtbNGA)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Leave the split backgrounds in the same positions with a clean diagonal junction from x=56% at the top to x=44% at the bottom. Remove the white line, all three texts, both figures with full equipment. Left scene daylight grass mountainside with lake. Right scene pale yellow stepped End dimension land with dark night sky.
```

## S034 · 满仓财富

[原视频](https://www.youtube.com/watch?v=KyLqZkfv3BU)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove all of the inventory interface panel, every menu icon and item, letters, numbers, floating block, player. Preserve a clean background of a simple stone-gray Minecraft block wall mid frame extending to the right edge with blue sky above, green foliage only at the left and gray stone slab path at the bottom.
```

## P048 · 仅剩一颗心

[原视频](https://www.youtube.com/watch?v=S7jXoxla3Yw)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Remove the pickaxe, the hero, the creeper and foreground blocks, all overlays and the health bar. Keep the same naturally lit empty low ceiling stone cave interior with gray stone floor and shadowed recesses.
```

## J028 · 幸运生命值

[原视频](https://www.youtube.com/watch?v=l1ENOirZuVg)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Erase the red arrow, the yellow hearts and the entire hotbar. Keep only the close perspective of a green pixelated top grass texture filling the whole frame from corner to corner.
```

## AC003 · 孤岛生存

[原视频](https://www.youtube.com/watch?v=c5Ij6Dl5n84)

```text
Use case: precise-object-edit. Edit the input image, a public Minecraft video thumbnail used as a layout reference. Deliver exactly one opaque 16:9 wide clean background plate. The input is the edit target. Erase every player and any equipment, accessories, monsters, distant rows of troops, character shadows, captions, name labels, arrows, numbers, stickers and HUD. Inpaint the holes so the new view is an unoccupied Minecraft environment, not a new location. Preserve the actual camera angle, composition, horizon, walkable surfaces, scale, sky colors, block geometry, lighting and detailed 16x16 pixel texture aesthetic. Keep the location of visible landmarks. No extra objects, borders, text, insets or logos. Only an empty, unobstructed, full-frame landscape. Keep only this plain blue sky fading toward a bright center with those square pixel clouds near edges. Erase the entire center island, character, blocks, wireframe, four arrows and text.
```
