# 500 Transitions — Master Transition Library

**A = outgoing clip · B = incoming clip.** Handles: `0f` = no overlap needed · `4–8f` / `12–24f` = overlap frames required · `match` = action, eyeline, or composition must be planned.

## T1. Cut & Match — 15

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T001 | Hard Cut | Instant switch on a frame boundary. | A ends on its last frame. | B starts on its first frame. | 0f · any scene change. |
| T002 | Match Cut | Aligns shape, action, or composition across the cut. | A ends on a graphic match. | B starts on a matching graphic. | match · montage, time jump. |
| T003 | Jump Cut | Cuts forward within the same shot. | A ends mid-moment. | B starts later in the same angle. | 0f · urgency, interview trim. |
| T004 | L-Cut | B audio enters before B picture. | A picture continues under B sound. | B audio starts, then B picture. | 6–24f audio · dialogue. |
| T005 | J-Cut | A audio continues over B picture. | A audio tails into B. | B picture starts under A sound. | 6–24f audio · natural flow. |
| T006 | Smash Cut | Abrupt tonal or visual contrast. | A ends hard. | B starts hard on a new tone. | 0f · shock, comedy. |
| T007 | Whip Cut | Hides the cut inside a fast pan blur. | A whips out of frame. | B whips in with matching blur. | 4–8f · action, music. |
| T008 | Flash Cut | A brief flash covers the edit. | A ends into a flash frame. | B emerges from the flash. | 1–3f · impact, trailers. |
| T009 | Freeze Cut | A freezes, then B cuts in. | A holds its last frame. | B starts normally. | 0f + freeze · realization. |
| T010 | Frame Blast | A's last frame scales and blows out into B. | A is scaled, blurred, and brightened. | B is revealed behind the blast. | 4–8f · promo, impact. |
| T011 | Time Cut | Jumps forward or backward in story time. | A ends at one time. | B starts at another time. | 0f · ellipsis, memory. |
| T012 | Action Cut | Cuts on the completion of an action. | A ends mid-action. | B continues or answers it. | match · action, comedy. |
| T013 | Eyeline Cut | Cuts on a character's look. | A ends on the gaze. | B shows what they see. | match · drama, POV. |
| T014 | Sound Bridge Cut | Audio spans the picture cut. | A picture ends; its sound may continue. | B picture starts with shared sound. | 0f + audio · smooth scene change. |
| T015 | Invisible Cut | Hides the cut behind an occluder or darkness. | A passes behind an object or shadow. | B emerges from the same occluder. | match · long takes, prestige. |

## T2. Dissolve & Fade — 25

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T016 | Cross Dissolve | A and B overlap and blend opacity. | A fades out while still playing. | B fades in from its first frame. | 12–24f · time passage. |
| T017 | Additive Dissolve | A and B are added, brightening the overlap. | A brightens into B. | B brightens in over A. | 12–24f · dream, light. |
| T018 | Non-Additive Dissolve | Normalized blend avoids brightening. | A fades normally. | B fades normally. | 12–24f · clean scene change. |
| T019 | Film Dissolve | Blends density and grain like an optical dissolve. | A loses density with grain. | B gains density with grain. | 12–24f · classic film. |
| T020 | Dip to Black | A fades to black, then B rises. | A fades fully to black. | B starts from black. | 12–36f · ending, grief. |
| T021 | Dip to White | A fades to white, then B rises. | A blows out to white. | B emerges from white. | 12–36f · memory, heaven. |
| T022 | Dip to Color | A fades to a chosen color, then B. | A tints to the color. | B rises from the color. | 12–36f · stylized. |
| T023 | Fade In | B appears from black with no A. | A is absent or already gone. | B fades up from black. | 12–24f · opening. |
| T024 | Fade Out | A fades to black with no B. | A fades down to black. | B is absent or after black. | 12–24f · ending. |
| T025 | Fade Through Black | Slow fade out, hold, fade in. | A fades to black and holds. | B fades up after the hold. | 24–48f · chapter break. |
| T026 | Fade Through White | Slow fade to white, hold, then B. | A fades to white and holds. | B fades up from white. | 24–48f · dream, transition. |
| T027 | Soft Fade | Low-contrast eased dissolve. | A lowers contrast and fades. | B rises with low contrast. | 16–32f · gentle mood. |
| T028 | Slow Dissolve | Long opacity blend. | A remains visible for a long overlap. | B slowly replaces A. | 24–48f · reflection. |
| T029 | Fast Dissolve | Short opacity blend. | A exits quickly. | B enters quickly. | 4–8f · montage. |
| T030 | Grain Dissolve | Grain threshold reveals B through A. | A dissolves into grain. | B resolves out of grain. | 12–24f · film, memory. |
| T031 | Blur Dissolve | A blurs out while B sharpens in. | A defocuses and fades. | B starts blurred and sharpens. | 12–24f · dream, reveal. |
| T032 | Luma Dissolve | A's luminance drives B's reveal. | A breaks into luma bands. | B appears through those bands. | 12–24f · stylized. |
| T033 | Chroma Dissolve | Color channels blend at different rates. | A loses chroma unevenly. | B gains chroma unevenly. | 12–24f · music, glitch. |
| T034 | Exposure Dissolve | A overexposes into B's highlights. | A blooms to white. | B emerges from its highlights. | 8–16f · impact, memory. |
| T035 | Flash Dissolve | A brief flash covers a soft dissolve. | A fades into a flash. | B appears out of the flash. | 4–8f · trailers, music. |
| T036 | Texture Dissolve | A paper/canvas texture wipes the blend. | A is consumed by texture. | B is revealed through texture. | 12–24f · organic, print. |
| T037 | Ink Dissolve | Ink bleed carries the change. | A is absorbed by ink. | B bleeds in through ink. | 12–24f · titles, art. |
| T038 | Smoke Dissolve | Smoke covers A and clears to B. | A disappears behind smoke. | B appears as smoke clears. | 12–24f · mystery, war. |
| T039 | Light Dissolve | A bloom of light hides the blend. | A dissolves into glow. | B emerges from glow. | 8–16f · romance, magic. |
| T040 | Double Exposure | A and B coexist as ghosted layers. | A remains visible at low opacity. | B overlays A as a double image. | 12–24f · memory, dream. |

## T3. Slide & Push — 15

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T041 | Slide Left | A slides left, B follows from the right. | A moves fully out to the left. | B enters from the right edge. | 8–16f · UI, montage. |
| T042 | Slide Right | A slides right, B follows from the left. | A moves out to the right. | B enters from the left edge. | 8–16f · navigation. |
| T043 | Slide Up | A slides up, B rises from below. | A moves out through the top. | B enters from the bottom. | 8–16f · lists, credits. |
| T044 | Slide Down | A slides down, B drops from above. | A moves out through the bottom. | B enters from the top. | 8–16f · reveals. |
| T045 | Push Left | A is pushed left by B. | A is displaced left while still playing. | B pushes A out from the right. | 8–16f · momentum. |
| T046 | Push Right | A is pushed right by B. | A is displaced right. | B pushes in from the left. | 8–16f · momentum. |
| T047 | Push Up | A is pushed upward by B. | A is displaced upward. | B pushes up from below. | 8–16f · vertical scroll. |
| T048 | Push Down | A is pushed downward by B. | A is displaced downward. | B pushes down from above. | 8–16f · vertical scroll. |
| T049 | Cover | B slides over A without moving A. | A stays in place and is covered. | B enters over A. | 8–16f · panels, UI. |
| T050 | Reveal | A slides away to expose B underneath. | A moves off and reveals B. | B is already in place underneath. | 8–16f · reveals. |
| T051 | Squeeze | A compresses as B enters. | A is scaled down along one axis. | B takes the freed space. | 8–16f · elastic, comedy. |
| T052 | Stretch Push | A stretches and is pushed out by B. | A elongates under pressure. | B pushes into the frame. | 8–16f · cartoon, impact. |
| T053 | Parallax Slide | A and B move at different depths. | A slides at one speed. | B slides at another with depth blur. | 12–24f · premium, documentary. |
| T054 | Split Slide | The frame splits into panels that slide apart. | A is divided into moving panels. | B appears between the panels. | 12–20f · sports, music. |
| T055 | Stacked Slide | B arrives as stacked horizontal or vertical panels. | A is covered panel by panel. | B enters in staggered strips. | 12–20f · tech, UI. |

## T4. Wipe & Reveal — 35

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T056 | Linear Wipe L→R | A hard edge sweeps left to right. | A is clipped away from the left. | B is revealed behind the edge. | 8–16f · clean scene change. |
| T057 | Linear Wipe R→L | A hard edge sweeps right to left. | A is clipped away from the right. | B is revealed behind the edge. | 8–16f · reverse flow. |
| T058 | Linear Wipe T→B | A hard edge sweeps top to bottom. | A is clipped away from the top. | B is revealed behind the edge. | 8–16f · vertical flow. |
| T059 | Linear Wipe B→T | A hard edge sweeps bottom to top. | A is clipped away from the bottom. | B is revealed behind the edge. | 8–16f · vertical flow. |
| T060 | Diagonal Wipe | A angled edge travels across the frame. | A is clipped along a diagonal. | B appears behind the diagonal. | 8–16f · dynamic, sports. |
| T061 | Angle Wipe | A user-set angled edge rotates and sweeps. | A is removed along the angle. | B is exposed behind it. | 8–16f · graphic, promo. |
| T062 | Clock Wipe | A radial hand sweeps around a center. | A is erased clockwise or counter-clockwise. | B appears behind the hand. | 8–16f · time, comedy. |
| T063 | Radial Wipe | A circle expands or contracts from a center. | A is clipped inside or outside the circle. | B fills the remaining area. | 8–16f · focus, reveal. |
| T064 | Iris Wipe | A circular iris closes on A and opens on B. | A is masked down to a point. | B expands from that point. | 8–16f · classic, dream. |
| T065 | Box Wipe | A rectangular window grows or shrinks. | A is clipped to a box. | B fills the box or the outside. | 8–16f · UI, screens. |
| T066 | Barn Door | Two halves part from the center or close. | A is split and pushed aside. | B is revealed in the opening. | 8–16f · theater, reveal. |
| T067 | Venetian Blind | Slats rotate or open to reveal B. | A is sliced into rotating slats. | B appears between the slats. | 12–20f · blinds, stylish. |
| T068 | Blinds | Horizontal or vertical slats slide away. | A is divided into slats that move. | B is revealed between them. | 12–20f · retro, UI. |
| T069 | Checkerboard Wipe | Alternating cells flip from A to B. | A is removed cell by cell. | B fills the flipped cells. | 12–20f · playful, tech. |
| T070 | Grid Wipe | Grid cells reveal in a chosen order. | A is cut into a grid. | B fills cells sequentially. | 12–20f · data, UI. |
| T071 | Mosaic Wipe | Large square blocks switch to B. | A is broken into blocks. | B replaces blocks in a pattern. | 12–20f · digital, retro. |
| T072 | Pixel Wipe | Individual pixels dissolve to B. | A breaks into pixel noise. | B forms from pixel noise. | 8–16f · tech, glitch. |
| T073 | Luma Wipe | A's brightness map drives B's reveal. | A disappears in luma order. | B appears in matching luma bands. | 12–24f · organic, graphic. |
| T074 | Gradient Wipe | A gradient ramp controls the reveal. | A is removed along the ramp. | B follows the same ramp. | 12–24f · soft, title. |
| T075 | Shape Wipe | A custom shape edge travels across. | A is clipped by the shape. | B is exposed inside the shape. | 12–24f · branding, promo. |
| T076 | Star Wipe | A star-shaped iris opens or closes. | A is masked to a star. | B expands from the star. | 8–16f · comedy, retro. |
| T077 | Heart Wipe | A heart-shaped iris opens. | A is masked to a heart. | B expands inside the heart. | 8–16f · romance, social. |
| T078 | Custom Mask Wipe | An imported matte reveals B. | A is clipped by the matte. | B appears through the matte. | 12–24f · logos, idents. |
| T079 | Brush Wipe | Brush strokes erase A and paint B. | A is erased by bristle marks. | B is painted in behind them. | 12–20f · art, organic. |
| T080 | Ink Wipe | Ink spreads across A to reveal B. | A is consumed by spreading ink. | B bleeds in through the ink. | 12–20f · titles, art. |
| T081 | Paint Wipe | Wet paint rolls over A. | A is covered by paint strokes. | B appears in the painted area. | 12–20f · art, music. |
| T082 | Paper Wipe | A sheet of paper slides across A. | A is covered by paper. | B is revealed as paper passes. | 12–20f · print, memory. |
| T083 | Torn Paper Wipe | A ragged paper edge tears across. | A is torn away in fibers. | B shows through the tear. | 12–20f · scrapbook, horror. |
| T084 | Shredder Wipe | A is sliced into strips and pulled away. | A is shredded into vertical strips. | B appears between the strips. | 12–20f · tech, glitch. |
| T085 | Curtain Wipe | A curtain opens or closes over the frame. | A is covered or revealed by fabric. | B is revealed behind the curtain. | 12–24f · theater, promo. |
| T086 | Blind Reveal | A disappears slat by slat. | A is removed in horizontal bands. | B fills each band. | 12–20f · stylish, music. |
| T087 | Split Reveal | The frame splits at the center. | A halves slide apart. | B appears in the gap. | 8–16f · impact, sports. |
| T088 | Center Reveal | B grows from the center outward. | A is pushed to the edges. | B occupies the center and expands. | 8–16f · focus, logo. |
| T089 | Edge Reveal | B enters from all frame edges inward. | A is compressed to the center. | B closes in from the edges. | 12–20f · tension, horror. |
| T090 | Scanline Wipe | A bright scanline sweeps and reveals B. | A is revealed line by line. | B follows the scanline. | 8–16f · tech, CRT. |

## T5. Zoom & Scale — 25

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T091 | Zoom In | A scales up until it leaves frame. | A grows and passes the camera. | B is revealed behind A. | 8–16f · energy, promo. |
| T092 | Zoom Out | A shrinks away to reveal B. | A scales down and recedes. | B is already behind A. | 8–16f · reveal, context. |
| T093 | Punch In | A fast, hard scale with impact. | A snaps larger and exits. | B snaps in at full size. | 4–8f · impact, music. |
| T094 | Punch Out | A snaps smaller and disappears. | A snaps down and out. | B slams into frame. | 4–8f · comedy, impact. |
| T095 | Scale Up | B grows from a point over A. | A stays until covered. | B scales up over A. | 8–16f · logo, reveal. |
| T096 | Scale Down | A shrinks to a point over B. | A shrinks away. | B is revealed underneath. | 8–16f · reveal, UI. |
| T097 | Zoom Blur | A radial blur hides the scale change. | A blurs outward as it scales. | B sharpens in from blur. | 4–8f · speed, transitions. |
| T098 | Zoom Through | Camera flies through A into B. | A parts or passes around the lens. | B is revealed beyond A. | 12–24f · portal, sci-fi. |
| T099 | Snap Zoom | A hard, stepped zoom. | A jumps in scale in steps. | B appears on the final step. | 4–8f · comedy, impact. |
| T100 | Smooth Zoom | An eased continuous zoom. | A scales smoothly. | B scales in with the same ease. | 12–24f · elegant, doc. |
| T101 | Reverse Zoom | Zoom direction reverses mid-transition. | A starts in, then pulls out. | B is revealed by the reversal. | 12–20f · surprise. |
| T102 | Center Zoom | Zoom anchored to the frame center. | A expands from the center. | B is centered behind it. | 8–16f · focus, titles. |
| T103 | Corner Zoom | Zoom anchored to a corner. | A expands away from one corner. | B enters from that corner. | 8–16f · dynamic, UI. |
| T104 | Object Zoom | Zoom follows a tracked object. | A scales around the object. | B is revealed at the object's position. | 12–20f · product, sports. |
| T105 | Hyper Zoom | Extreme multi-scale zoom through detail. | A magnifies until detail breaks. | B appears from the detail. | 12–24f · tech, transitions. |
| T106 | Dolly Zoom | Perspective and scale move in opposite directions. | A's background stretches while subject holds. | B takes over the same perspective. | 12–24f · vertigo, thriller. |
| T107 | Vertigo Zoom | Stylized dolly zoom with warp. | A warps as perspective shifts. | B continues the warp. | 12–24f · psychological. |
| T108 | Scale Wipe | B scales open from a line or point. | A is covered by the growing B. | B expands from a seed point. | 8–16f · clean, corporate. |
| T109 | Grow Reveal | B grows from small to full frame. | A remains until covered. | B grows over A. | 8–16f · logo, product. |
| T110 | Shrink Reveal | A shrinks into a detail of B. | A shrinks and becomes a small element. | B is revealed as the larger frame. | 12–20f · match cut, story. |
| T111 | Pop Scale | B overshoots then settles. | A is covered by the pop. | B pops past full size and settles. | 6–10f · social, comedy. |
| T112 | Elastic Scale | B stretches and rebounds into place. | A is covered by the elastic move. | B springs into full frame. | 8–16f · playful, UI. |
| T113 | Overshoot Scale | B overshoots with a bounce. | A is pushed out by the overshoot. | B bounces back to full frame. | 8–16f · energetic. |
| T114 | Multi-Zoom | Several zoom centers trigger in sequence. | A is zoomed at multiple points. | B is revealed through the final zoom. | 12–20f · music, sports. |
| T115 | Infinite Zoom | A recurses into itself to reveal B. | A repeats into its own center. | B appears at the end of the recursion. | 12–24f · dream, sci-fi. |

## T6. Rotate & Spin — 15

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T116 | Spin CW | A rotates clockwise out of frame. | A spins away clockwise. | B spins in clockwise. | 8–16f · energy, music. |
| T117 | Spin CCW | A rotates counter-clockwise out. | A spins away counter-clockwise. | B spins in counter-clockwise. | 8–16f · reverse energy. |
| T118 | Rotate In | B rotates from an angle into level. | A holds until covered. | B rotates into place. | 8–16f · reveal, UI. |
| T119 | Rotate Out | A rotates off-axis and away. | A tilts and rotates out. | B is revealed level underneath. | 8–16f · exit, comedy. |
| T120 | Flip Horizontal | A flips horizontally into B. | A turns edge-on and disappears. | B appears as the flipped side. | 8–16f · cards, reveals. |
| T121 | Flip Vertical | A flips vertically into B. | A turns edge-on vertically. | B appears as the flipped side. | 8–16f · cards, UI. |
| T122 | Card Flip | A flips like a card to show B on its back. | A rotates around a vertical axis. | B is printed on the reverse face. | 8–16f · promos, UI. |
| T123 | Cube Spin | A and B are adjacent faces of a rotating cube. | A rotates away on the cube. | B rotates in on the next face. | 12–20f · tech, idents. |
| T124 | Barrel Roll | The camera rolls 360 degrees. | A rolls through the rotation. | B is revealed at the end of the roll. | 12–24f · action, aviation. |
| T125 | Dutch Roll | A canted roll settles into B. | A rolls with a Dutch tilt. | B settles level. | 8–16f · tension, music. |
| T126 | Whip Spin | A fast blurred spin hides the cut. | A spins into motion blur. | B spins out of motion blur. | 4–8f · impact, transitions. |
| T127 | Spiral | A spirals inward or outward. | A is pulled into a spiral. | B spirals out from the center. | 12–20f · dream, portal. |
| T128 | Vortex | A and B swirl around a center. | A is pulled into a vortex. | B emerges from the swirl. | 12–20f · sci-fi, music. |
| T129 | Orbit | B orbits around A and lands in frame. | A stays visible as B circles. | B orbits in from the side. | 12–20f · product, tech. |
| T130 | Tumble | A tumbles in 3D and is replaced by B. | A rotates on multiple axes. | B tumbles in and settles. | 12–20f · playful, sports. |

## T7. Whip & Motion — 20

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T131 | Whip Pan Left | A fast pan left hides the cut. | A blurs and exits left. | B enters left with matching blur. | 4–8f · action, music. |
| T132 | Whip Pan Right | A fast pan right hides the cut. | A blurs and exits right. | B enters right with matching blur. | 4–8f · action, music. |
| T133 | Whip Pan Up | A fast tilt up hides the cut. | A blurs upward and exits. | B drops in from above. | 4–8f · vertical motion. |
| T134 | Whip Pan Down | A fast tilt down hides the cut. | A blurs downward and exits. | B rises from below. | 4–8f · vertical motion. |
| T135 | Whip Blur | Motion blur alone covers the switch. | A smears into directional blur. | B resolves out of the blur. | 4–8f · speed, impact. |
| T136 | Directional Blur | A strong linear blur pushes A into B. | A is blurred along one axis. | B sharpens from the same blur. | 6–12f · motion, sports. |
| T137 | Speed Ramp | A accelerates until it blurs into B. | A ramps up and smears. | B decelerates into sharpness. | 8–16f · action, music. |
| T138 | Motion Blur Push | A is pushed out by a blurred B. | A is displaced by the push. | B rushes in with motion blur. | 6–12f · impact, promo. |
| T139 | Smear | A stretches into a smear and becomes B. | A's pixels stretch along motion. | B forms from the stretched pixels. | 6–12f · stylized, glitch. |
| T140 | Streak | A streaks off-frame as B streaks in. | A becomes long light streaks. | B arrives on matching streaks. | 6–12f · sports, music. |
| T141 | Shake | A violent shake hides the cut. | A shakes and blurs. | B settles from the shake. | 4–8f · impact, horror. |
| T142 | Camera Shake | A 3D camera jolt covers the switch. | A is displaced by a camera jolt. | B lands as the camera settles. | 4–8f · explosion, action. |
| T143 | Handheld | Organic drift carries A into B. | A drifts with handheld noise. | B continues the same drift. | 12–24f · documentary. |
| T144 | Swoosh | A graphic swoosh sweeps the cut. | A is covered by the swoosh. | B is revealed behind it. | 6–12f · social, sports. |
| T145 | Swipe | A UI-style swipe moves A aside. | A slides with a swipe gesture. | B is revealed behind the swipe. | 6–12f · apps, social. |
| T146 | Swipe Blur | A blurred swipe with motion trails. | A smears out with the swipe. | B arrives with trailing blur. | 6–12f · UI, music. |
| T147 | Pan Blur | A pan blur transitions across the scene. | A blurs in the pan direction. | B enters with the same pan blur. | 6–12f · travel, action. |
| T148 | Roll Blur | A rotational blur hides the switch. | A rolls into circular blur. | B unrolls from the blur. | 6–12f · music, sports. |
| T149 | Rush | A rushes toward the camera and becomes B. | A scales and blurs forward. | B bursts in from the lens. | 4–8f · impact, trailers. |
| T150 | Velocity | Speed lines and motion vectors carry the cut. | A stretches into velocity lines. | B resolves from the lines. | 6–12f · action, anime. |

## T8. 3D Camera & Space — 35

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T151 | 3D Cube Rotate | A and B sit on adjacent cube faces. | A rotates away as a face. | B rotates in on the next face. | 12–20f · tech, idents. |
| T152 | 3D Cube Flip | The cube flips to swap A for B. | A turns over with the cube. | B lands face-up. | 12–20f · promo, games. |
| T153 | 3D Card Flip | A card holding A flips to B. | A is on the front face. | B is on the back face. | 8–16f · UI, cards. |
| T154 | 3D Page Turn | A page holding A turns to reveal B. | A curls and turns away. | B is printed on the next page. | 12–24f · books, story. |
| T155 | 3D Page Curl | A corner curls and rolls to B. | A is peeled from the corner. | B is revealed beneath. | 12–24f · editorial, memory. |
| T156 | 3D Door Open | A door holding A opens to B. | A swings away on a hinge. | B is revealed in the doorway. | 12–20f · reveals, horror. |
| T157 | 3D Door Close | A door closes on A and lands on B. | A is hidden behind the door. | B is printed on the closing door. | 12–20f · endings, mystery. |
| T158 | 3D Room Fly | Camera flies through a room from A to B. | A is a surface in the room. | B is on the far wall or exit. | 16–32f · explainers, games. |
| T159 | 3D Corridor | Camera travels down a corridor from A to B. | A is the near wall or doorway. | B is at the end of the corridor. | 16–32f · sci-fi, titles. |
| T160 | 3D Tunnel | Camera flies through a tunnel lined with A into B. | A is mapped to the tunnel walls. | B appears at the tunnel exit. | 16–32f · titles, transitions. |
| T161 | 3D Orbit | Camera orbits an object from A to B. | A is seen from one side. | B is revealed on the opposite side. | 16–32f · product, tech. |
| T162 | 3D Parallax | Depth layers of A shift to reveal B. | A splits into layers that move. | B is revealed between layers. | 12–24f · documentary, photo. |
| T163 | 3D Dolly | Camera dollies forward through A to B. | A scales up and passes the lens. | B is revealed beyond A. | 12–24f · push-in, drama. |
| T164 | 3D Truck | Camera slides sideways from A to B. | A shifts out of frame with parallax. | B enters with matching parallax. | 12–24f · scenes, dialogue. |
| T165 | 3D Crane | Camera rises or falls from A to B. | A moves down out of frame. | B is revealed above or below. | 12–24f · establishing. |
| T166 | 3D Push | Camera pushes into A until B appears. | A grows and passes the camera. | B is revealed behind A. | 12–20f · intensity. |
| T167 | 3D Pull | Camera pulls back from A to reveal B. | A recedes into the scene. | B is revealed around A. | 12–20f · context, reveal. |
| T168 | 3D Roll | Camera rolls around its axis from A to B. | A rotates with the camera. | B settles at the new angle. | 12–20f · action, space. |
| T169 | 3D Tilt | Camera tilts up or down from A to B. | A moves out vertically. | B enters from the opposite edge. | 12–20f · scale, reveals. |
| T170 | 3D Pan | Camera pans across a 3D scene from A to B. | A slides out with parallax. | B slides in with parallax. | 12–24f · environments. |
| T171 | 3D Zoom | Virtual lens zooms through A into B. | A expands and softens. | B resolves at the new focal length. | 12–24f · tech, titles. |
| T172 | 3D Perspective | Vanishing point shifts from A to B. | A's perspective changes. | B settles on a new vanishing point. | 12–20f · architecture. |
| T173 | 3D Layer Slide | A's layers slide apart to reveal B. | A separates into depth layers. | B appears between the layers. | 12–20f · UI, promo. |
| T174 | 3D Layer Flip | A's layers flip to become B. | A's planes rotate and swap. | B's planes land in place. | 12–24f · tech, titles. |
| T175 | 3D Plane Rotate | A flat plane holding A rotates to B. | A is on the front of the plane. | B is on the back or next plane. | 8–16f · cards, reveals. |
| T176 | 3D Sphere | A wraps onto a sphere that becomes B. | A is mapped to the sphere surface. | B is revealed as the sphere turns. | 12–24f · globes, sci-fi. |
| T177 | 3D Cylinder | A wraps around a cylinder rotating to B. | A curves around the tube. | B appears as the tube turns. | 12–24f · product, titles. |
| T178 | 3D Pyramid | A and B are faces of a rotating pyramid. | A rotates away on one face. | B arrives on another face. | 12–20f · idents, promo. |
| T179 | 3D Origami | A folds into a shape that opens as B. | A is creased and folded away. | B unfolds from the shape. | 12–24f · art, idents. |
| T180 | 3D Accordion | A folds like an accordion to reveal B. | A compresses into pleats. | B expands from the pleats. | 12–20f · playful, UI. |
| T181 | 3D Book | A page in a book turns into B's page. | A is the current page. | B is the next page. | 16–28f · story, education. |
| T182 | 3D Gallery | Camera moves through a gallery from A to B. | A hangs on one wall. | B hangs on the next. | 16–32f · showreel, art. |
| T183 | 3D Stage | A is a backdrop that flies out for B. | A lifts or flies away. | B descends as the new set. | 16–28f · events, promos. |
| T184 | 3D Diorama | A is a layered diorama that opens into B. | A's layers separate. | B is revealed inside the scene. | 16–28f · documentary. |
| T185 | 3D Portal | A portal opens from A into B. | A is the world outside the portal. | B is visible through the opening. | 16–28f · sci-fi, fantasy. |

## T9. Glitch & Digital — 40

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T186 | RGB Split | A breaks into separated color channels that resolve into B. | A's channels drift apart. | B snaps into alignment. | 6–12f · EDM, tech. |
| T187 | Channel Shift | One color channel slides across the cut. | A loses channel alignment. | B gains alignment. | 6–12f · subtle glitch. |
| T188 | Datamosh | Motion vectors smear A into B. | A's pixels drag along motion. | B forms from the smear. | 8–16f · music, fashion. |
| T189 | Pixel Sort | Brightness sorting stretches A into B. | A sorts into vertical or horizontal streaks. | B resolves from the streaks. | 8–16f · abstract, music. |
| T190 | Block Glitch | A breaks into displaced macroblocks. | A's blocks shift and repeat. | B assembles from the blocks. | 6–12f · digital, horror. |
| T191 | Scanline | Scanlines sweep A into B. | A is torn line by line. | B fills the scanlines. | 6–12f · CRT, tech. |
| T192 | VHS Tracking | A tape-tracking band rolls across A. | A warps and bleeds at the band. | B appears through the tracking. | 8–16f · retro, horror. |
| T193 | Tape Dropout | Bands of A drop to noise and B. | A loses horizontal bands. | B fills the dropped bands. | 6–12f · analog, found footage. |
| T194 | Signal Loss | A loses sync and cuts to B. | A tears, rolls, and drops out. | B locks in as signal returns. | 6–12f · broadcast, horror. |
| T195 | Static | A dissolves into TV static. | A is replaced by noise. | B emerges from the noise. | 6–12f · TV, horror. |
| T196 | Digital Noise | A is consumed by blocky noise. | A is obscured by digital grain. | B forms from the grain. | 6–12f · tech, glitch. |
| T197 | Bit Crush | A degrades to coarse levels and becomes B. | A loses bit depth. | B resolves at full depth. | 6–12f · retro, game. |
| T198 | Macroblock | A breaks into compression blocks. | A is rebuilt from large blocks. | B replaces the blocks. | 6–12f · stream, horror. |
| T199 | Corrupt | A corrupts in patches and B appears. | A's regions become garbage. | B fills the corrupted areas. | 8–16f · cyber, glitch. |
| T200 | Frame Stutter | A repeats frames, then B snaps in. | A freezes and stutters. | B cuts in on a stutter. | 4–8f · impact, dance. |
| T201 | Frame Echo | Delayed copies of A carry into B. | A echoes backward in time. | B lands on the final echo. | 8–16f · memory, music. |
| T202 | Ghost Frame | A ghost of A remains over B. | A fades into a ghost image. | B plays under the ghost. | 8–16f · dream, glitch. |
| T203 | Slice | A is cut into slices that slide into B. | A's strips offset and scatter. | B's strips slide into place. | 8–16f · tech, transitions. |
| T204 | Screen Tear | A tears into rectangles that reveal B. | A's regions slide apart. | B shows through the tears. | 6–12f · glitch, UI. |
| T205 | Horizontal Tear | A horizontal band rips A into B. | A's band shifts out of alignment. | B's band slides into place. | 6–12f · VHS, glitch. |
| T206 | Vertical Roll | A rolls vertically like a broken monitor. | A scrolls and wraps. | B locks after the roll. | 8–16f · CRT, horror. |
| T207 | Interlace | A's fields separate and recombine as B. | A splits into odd/even lines. | B interlocks from the fields. | 6–12f · CRT, retro. |
| T208 | Line Offset | A's lines shift progressively into B. | A's scanlines offset. | B's lines align. | 6–12f · glitch, titles. |
| T209 | Grid Warp | A warps on a grid and becomes B. | A is displaced per cell. | B settles cell by cell. | 8–16f · cyber, tech. |
| T210 | Hex Glitch | A breaks into hexagons that become B. | A samples into hex cells. | B fills the cells. | 8–16f · sci-fi, UI. |
| T211 | Waveform | A displaces along a waveform into B. | A's pixels follow a wave. | B settles as the wave flattens. | 8–16f · music, tech. |
| T212 | Chroma Delay | A's color lags behind its luma into B. | A's chroma trails. | B's chroma catches up. | 6–12f · VHS, dream. |
| T213 | Luma Delay | A's brightness trails its color into B. | A's luma smears. | B's luma locks. | 6–12f · analog, glitch. |
| T214 | Pixel Drag | A's pixels drag into B along a stroke. | A smears from a path. | B forms from the dragged pixels. | 8–16f · abstract, titles. |
| T215 | Pixel Scatter | A's pixels scatter and reform as B. | A breaks into displaced pixels. | B reassembles from the cloud. | 8–16f · disintegration. |
| T216 | Glitch Strobe | A alternates with corrupted frames and B. | A flickers clean/corrupt. | B flashes in on a corrupt frame. | 4–8f · impact, EDM. |
| T217 | Data Bend | A bends like corrupted data into B. | A's rows curve and break. | B straightens from the bend. | 8–16f · cyber, abstract. |
| T218 | Circuit Bend | Circuit traces crawl over A and become B. | A is overlaid with broken traces. | B is revealed along the traces. | 8–16f · tech, idents. |
| T219 | Test Pattern | A cuts to a test card, then B. | A is replaced by a test pattern. | B emerges from the pattern. | 4–8f · broadcast, comedy. |
| T220 | Color Bars | A cuts to color bars, then B. | A is replaced by bars. | B appears from the bars. | 4–8f · broadcast, glitch. |
| T221 | Sync Loss | A loses horizontal sync and becomes B. | A's lines tear and wrap. | B gains sync. | 6–12f · VHS, horror. |
| T222 | Compression | A compresses into artifacts and B. | A gains blocking and ringing. | B resolves cleanly. | 8–16f · stream, tech. |
| T223 | Artifact | A fills with codec-like artifacts. | A is degraded by artifacts. | B clears the artifacts. | 8–16f · digital, horror. |
| T224 | Black Frame | A cuts through one or more black frames. | A ends into black. | B starts after black. | 1–3f · impact, chapter. |
| T225 | White Frame | A cuts through a white flash frame. | A ends into white. | B starts after white. | 1–3f · impact, memory. |

## T10. Light & Flash — 30

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T226 | Flash | A single bright frame covers the cut. | A ends into the flash. | B emerges from the flash. | 1–3f · impact, trailers. |
| T227 | White Flash | A blows out to pure white, then B. | A overexposes to white. | B fades up from white. | 2–6f · memory, impact. |
| T228 | Black Flash | A cuts through black, then B. | A drops to black. | B rises from black. | 2–6f · shock, chapter. |
| T229 | Color Flash | A flashes a chosen color, then B. | A tints to the color. | B emerges from the color. | 2–6f · stylized, music. |
| T230 | Strobe | A strobes several times before B. | A flashes between frames. | B lands on the final flash. | 4–8f · EDM, horror. |
| T231 | Light Leak | A leak washes over A and reveals B. | A is washed out by the leak. | B appears as the leak passes. | 8–16f · nostalgia, music. |
| T232 | Lens Flare | A flare sweeps across and reveals B. | A is covered by flare elements. | B appears behind the flare. | 8–16f · sci-fi, night. |
| T233 | Anamorphic Streak | A blue streak sweeps A into B. | A is crossed by the streak. | B appears in the streak's wake. | 8–16f · cinematic. |
| T234 | Bloom | A blooms out and B blooms in. | A's highlights expand. | B's highlights settle. | 8–16f · dream, beauty. |
| T235 | Glow | A soft glow dissolves A into B. | A is veiled in glow. | B emerges from the glow. | 8–16f · romance, magic. |
| T236 | Halation | A red halation ring expands into B. | A's highlights bleed red-orange. | B's highlights settle. | 8–16f · film, night. |
| T237 | Sun Flare | A sun flare rises over A and becomes B. | A is washed by warm flare. | B is revealed in the flare. | 8–16f · sunrise, hope. |
| T238 | Prism | A spectral prism splits A into B. | A splits into color fringes. | B resolves from the spectrum. | 8–16f · music, fantasy. |
| T239 | Rainbow | A rainbow sweep carries A into B. | A is crossed by spectral light. | B appears in the rainbow. | 8–16f · joy, social. |
| T240 | Light Wipe | A bar of light wipes A into B. | A is erased by the bar. | B is revealed by the bar. | 6–12f · clean, tech. |
| T241 | Light Sweep | A moving highlight sweeps A into B. | A is brightened along the sweep. | B is revealed behind it. | 8–16f · product, titles. |
| T242 | Beam | A light beam passes and reveals B. | A is crossed by the beam. | B appears in the beam. | 8–16f · sci-fi, concert. |
| T243 | God Rays | Volumetric shafts cover A and reveal B. | A is washed by shafts. | B appears between them. | 12–24f · forest, drama. |
| T244 | Neon Pulse | A neon pulse strobes A into B. | A is traced by neon light. | B appears on the pulse. | 6–12f · cyber, music. |
| T245 | Firework Flash | A firework flash covers A and becomes B. | A is washed by the burst. | B appears in the afterglow. | 4–8f · celebration. |
| T246 | Spark Flash | A burst of sparks covers A and reveals B. | A is obscured by sparks. | B appears through them. | 6–12f · action, music. |
| T247 | Exposure Blast | A's exposure ramps up until B. | A blows out to white. | B fades in from white. | 4–8f · impact, transitions. |
| T248 | Overexpose | A gradually overexposes into B. | A's highlights clip. | B emerges from clipping. | 8–16f · memory, dream. |
| T249 | Underexpose | A gradually darkens into B. | A crushes to black. | B rises from black. | 8–16f · dread, ending. |
| T250 | Flicker | A flickers in exposure before B. | A pulses brighter/darker. | B settles at normal exposure. | 8–16f · projector, horror. |
| T251 | Pulse | A rhythmic light pulse carries A into B. | A brightens on the pulse. | B lands on a pulse. | 6–12f · music, heartbeat. |
| T252 | Shimmer | A fine shimmer dissolves A into B. | A sparkles and softens. | B resolves from the shimmer. | 8–16f · magic, beauty. |
| T253 | Glint | A single glint hides the cut. | A catches a bright glint. | B appears in the glint. | 2–6f · luxury, product. |
| T254 | Star Burst | A star-shaped burst covers A and becomes B. | A is covered by the burst. | B appears in the star. | 4–8f · promo, comedy. |
| T255 | Aurora | Aurora bands flow over A and reveal B. | A is veiled by aurora light. | B appears in the bands. | 12–24f · fantasy, night. |

## T11. Particles & Sparks — 30

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T256 | Spark Burst | A burst of sparks covers A and opens on B. | A is obscured by sparks. | B appears through the burst. | 6–12f · impact, music. |
| T257 | Ember Swipe | Glowing embers sweep A away. | A is carried off by embers. | B is revealed in their wake. | 8–16f · fire, war. |
| T258 | Firefly | Fireflies swarm over A and become B. | A is dotted with lights. | B resolves from the swarm. | 12–20f · romance, night. |
| T259 | Dust | A dust cloud covers A and settles on B. | A disappears into dust. | B emerges as dust clears. | 12–24f · desert, memory. |
| T260 | Snow | Snow builds over A and reveals B. | A is covered by snowflakes. | B appears through the snowfall. | 12–20f · winter, romance. |
| T261 | Rain | Rain streaks cover A and clear to B. | A is veiled by rain. | B appears through the rain. | 8–16f · drama, noir. |
| T262 | Ash | Ash falls over A and becomes B. | A is buried in ash. | B appears as ash lifts. | 12–20f · fire, apocalypse. |
| T263 | Confetti | Confetti bursts over A and clears to B. | A is covered by confetti. | B appears as it falls. | 6–12f · celebration. |
| T264 | Glitter | Glitter sweeps A into B. | A is covered in sparkling flecks. | B sparkles into view. | 8–16f · beauty, party. |
| T265 | Bokeh | Bokeh discs drift over A and become B. | A is veiled by soft light discs. | B appears between them. | 12–20f · romance, night. |
| T266 | Stardust | Luminous dust swirls A into B. | A dissolves into stardust. | B forms from the dust. | 8–16f · fantasy, titles. |
| T267 | Plasma | Plasma orbs pass over A and reveal B. | A is crossed by energy spheres. | B appears in their glow. | 8–16f · sci-fi, music. |
| T268 | Lightning | A bolt strikes A and B appears. | A flashes and tears. | B lands on the strike. | 4–8f · storm, impact. |
| T269 | Electric Arc | Arcs crawl over A and open B. | A is covered by electricity. | B appears through the arcs. | 8–16f · sci-fi, power. |
| T270 | Comet | A comet crosses A and becomes B. | A is crossed by a glowing comet. | B appears in its tail. | 8–16f · fantasy, titles. |
| T271 | Meteor | A meteor impact covers A and reveals B. | A is obscured by fire and debris. | B appears in the impact. | 6–12f · disaster, action. |
| T272 | Firework | A firework burst covers A and becomes B. | A is washed by the burst. | B appears in the sparks. | 6–12f · celebration. |
| T273 | Smoke | Smoke rolls over A and clears to B. | A disappears into smoke. | B appears as smoke lifts. | 12–24f · mystery, war. |
| T274 | Ink | Ink splashes over A and becomes B. | A is covered by ink. | B bleeds through. | 8–16f · art, titles. |
| T275 | Bubbles | Bubbles rise over A and become B. | A is distorted by bubbles. | B appears through them. | 8–16f · underwater, beauty. |
| T276 | Petals | Petals blow over A and reveal B. | A is veiled by petals. | B appears through them. | 8–16f · romance, spring. |
| T277 | Leaves | Leaves sweep A into B. | A is covered by falling leaves. | B appears in their wake. | 8–16f · autumn, nature. |
| T278 | Feathers | Feathers drift over A and become B. | A is softened by feathers. | B appears through them. | 8–16f · dream, romance. |
| T279 | Debris | Debris flies over A and reveals B. | A is obscured by fragments. | B appears as debris clears. | 6–12f · impact, action. |
| T280 | Shards | Glass shards burst from A and become B. | A shatters into shards. | B forms from the pieces. | 6–12f · thriller, impact. |
| T281 | Crystal | Crystals grow over A and become B. | A is encased in crystal. | B appears through the facets. | 12–20f · fantasy, sci-fi. |
| T282 | Sand | Sand blows over A and reveals B. | A is buried by sand. | B appears through the storm. | 8–16f · desert, action. |
| T283 | Water Splash | A splash covers A and clears to B. | A is distorted by water. | B appears through the splash. | 6–12f · pool, impact. |
| T284 | Magic Dust | Glowing dust swirls A into B. | A dissolves into magic dust. | B forms from the swirl. | 8–16f · fantasy, titles. |
| T285 | Energy Motes | Floating motes carry A into B. | A is speckled with energy. | B appears through the motes. | 8–16f · sci-fi, music. |

## T12. Liquid & Organic — 25

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T286 | Liquid Wipe | A melts into a liquid edge that reveals B. | A liquefies at the edge. | B flows in behind it. | 12–20f · organic, music. |
| T287 | Liquid Melt | A drips and melts away into B. | A sags and drips downward. | B is revealed underneath. | 12–20f · horror, art. |
| T288 | Liquid Morph | A's shapes flow into B's shapes. | A deforms into liquid forms. | B forms from the liquid. | 16–28f · dream, sci-fi. |
| T289 | Water Ripple | A ripple passes through A and becomes B. | A distorts in rings. | B appears as the ripple passes. | 8–16f · memory, dream. |
| T290 | Waterfall | A pours downward and reveals B. | A slides away like water. | B appears behind the fall. | 12–24f · nature, reveal. |
| T291 | Underwater | A submerges into B's underwater world. | A warps and tints blue. | B rises through the water. | 12–24f · dream, aquatic. |
| T292 | Ink Bleed | Ink spreads through A and becomes B. | A is absorbed by spreading ink. | B bleeds into view. | 12–20f · art, titles. |
| T293 | Ink Drop | An ink drop hits A and blooms into B. | A ripples and darkens. | B blooms from the drop. | 8–16f · titles, transitions. |
| T294 | Paint Spill | Paint spills over A and becomes B. | A is covered by flowing paint. | B is revealed in the spill. | 12–20f · art, music. |
| T295 | Paint Mix | A and B's colors mix like wet paint. | A's colors swirl and blend. | B's colors emerge from the mix. | 16–28f · abstract, music. |
| T296 | Oil Swirl | A swirls into oily color bands and B. | A breaks into iridescent swirls. | B forms from the swirl. | 12–20f · abstract, fashion. |
| T297 | Bubble Rise | Bubbles rise through A and become B. | A is distorted by rising bubbles. | B appears through them. | 8–16f · underwater, beauty. |
| T298 | Viscosity | A thick liquid pulls A into B. | A stretches and sags slowly. | B is revealed beneath. | 12–24f · horror, art. |
| T299 | Goo | A turns to slime that drips into B. | A becomes glossy goo. | B emerges from the goo. | 12–20f · comedy, horror. |
| T300 | Slime | Green slime covers A and reveals B. | A is coated in slime. | B appears through the coating. | 12–20f · kids, horror. |
| T301 | Sap | Golden sap oozes over A and becomes B. | A is trapped in sap. | B appears through the amber. | 12–20f · nature, fantasy. |
| T302 | Honey | Honey pours over A and reveals B. | A is coated in slow honey. | B appears through the flow. | 12–24f · luxury, food. |
| T303 | Milk | Milk floods over A and becomes B. | A is covered by white liquid. | B appears through the milk. | 8–16f · beauty, dream. |
| T304 | Blood | Blood spreads over A and reveals B. | A is covered by dark red liquid. | B appears through the blood. | 8–16f · horror, thriller. |
| T305 | Lava | Molten lava burns through A into B. | A burns away at the edges. | B is revealed behind the lava. | 8–16f · action, disaster. |
| T306 | Mercury | Liquid metal flows over A and becomes B. | A is coated in reflective metal. | B appears as the metal clears. | 12–20f · sci-fi, tech. |
| T307 | Smoke | Smoke flows over A and opens on B. | A disappears into smoke. | B appears as smoke clears. | 12–24f · mystery, war. |
| T308 | Fog | Fog rolls over A and reveals B. | A is obscured by fog. | B appears through it. | 12–24f · horror, landscape. |
| T309 | Cloud | Clouds pass over A and become B. | A is veiled by cloud. | B appears in the sky. | 12–24f · dream, nature. |
| T310 | Vapor | A evaporates into vapor and B. | A thins into mist. | B condenses into view. | 12–20f · sci-fi, dream. |

## T13. Paint & Ink — 20

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T311 | Brush Stroke | A brush stroke paints B over A. | A is covered by wet strokes. | B is painted in behind them. | 8–16f · art, titles. |
| T312 | Paint Splash | A paint splash covers A and becomes B. | A is splattered with paint. | B appears through the splash. | 8–16f · music, sports. |
| T313 | Ink Splash | An ink splash swallows A and reveals B. | A is covered by ink. | B appears through the ink. | 8–16f · art, horror. |
| T314 | Watercolor | A bleeds into a watercolor wash of B. | A's colors soften and spread. | B forms from the wash. | 12–20f · wedding, memory. |
| T315 | Gouache | Opaque gouache strokes replace A with B. | A is painted over in flat color. | B is painted in. | 12–20f · illustration. |
| T316 | Oil Paint | Thick oil strokes smear A into B. | A is dragged into paint strokes. | B is revealed in the impasto. | 12–20f · art, luxury. |
| T317 | Acrylic | Bold acrylic strokes cover A and become B. | A is overpainted. | B appears in the strokes. | 8–16f · art, promo. |
| T318 | Spray Paint | Spray paint clouds cover A and reveal B. | A is misted with color. | B appears through the spray. | 8–16f · street, music. |
| T319 | Graffiti | Graffiti tags spread over A into B. | A is tagged and covered. | B appears in the paint. | 8–16f · street, sports. |
| T320 | Marker | Marker scribbles fill A and become B. | A is scribbled over. | B appears through the lines. | 8–16f · education, comics. |
| T321 | Highlighter | Highlighter sweeps reveal B through A. | A is tinted and swept. | B glows through the highlight. | 6–12f · education, social. |
| T322 | Charcoal | Charcoal smudges cover A and become B. | A is darkened by charcoal. | B emerges from the smudge. | 12–20f · drama, art. |
| T323 | Pencil | Pencil hatching draws B over A. | A is overlaid with graphite lines. | B is drawn in. | 12–20f · storyboard, education. |
| T324 | Calligraphy | Calligraphic strokes sweep A into B. | A is crossed by ink strokes. | B appears in the strokes. | 12–20f · culture, titles. |
| T325 | Sumi-e | Minimal ink strokes absorb A into B. | A fades into paper and ink. | B appears in brush marks. | 12–20f · art, meditative. |
| T326 | Ink Wash | Diluted ink washes A into B. | A is washed in gray ink. | B forms from the wash. | 12–20f · art, history. |
| T327 | Paint Drip | Paint drips down A and reveals B. | A is covered by dripping paint. | B appears through the drips. | 12–20f · art, horror. |
| T328 | Paint Roller | A roller paints B over A. | A is rolled over with paint. | B is revealed in the strip. | 8–16f · DIY, promo. |
| T329 | Stencil | A stencil mask cuts A into B. | A is removed through stencil holes. | B appears in the cutouts. | 8–16f · street, titles. |
| T330 | Linocut | Carved linocut marks replace A with B. | A is carved into lines. | B appears in the print. | 12–20f · print, music. |

## T14. Texture & Material — 25

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T331 | Paper Tear | A sheet of paper tears open to B. | A is torn along a ragged edge. | B shows through the tear. | 8–16f · scrapbook, memory. |
| T332 | Paper Fold | A folds over and becomes B. | A bends along a crease. | B is printed on the other side. | 12–20f · invitations, story. |
| T333 | Paper Burn | A burns away from the edges to B. | A chars and disappears. | B is revealed behind the burn. | 8–16f · horror, archive. |
| T334 | Cardboard | A is covered by cardboard that opens on B. | A is hidden behind cardboard. | B appears as it opens. | 12–20f · packaging, DIY. |
| T335 | Fabric | A is pulled away like cloth to reveal B. | A stretches and slides as fabric. | B is revealed underneath. | 12–20f · fashion, soft. |
| T336 | Curtain | A curtain closes on A and opens on B. | A is covered by the curtain. | B is revealed as it opens. | 12–24f · theater, promo. |
| T337 | Cloth | A cloth sweeps A away and becomes B. | A is wiped by cloth folds. | B appears in the folds. | 12–20f · fashion, luxury. |
| T338 | Leather | A leather flap lifts from A to B. | A is covered by leather. | B is revealed beneath. | 12–20f · luxury, product. |
| T339 | Concrete | A concrete slab slides away to B. | A is covered by concrete. | B appears as it moves. | 8–16f · urban, construction. |
| T340 | Brick | A brick wall builds over A and opens on B. | A is hidden brick by brick. | B appears through the gaps. | 12–20f · urban, drama. |
| T341 | Wood | Wooden boards slide over A to B. | A is covered by boards. | B is revealed between them. | 12–20f · rustic, titles. |
| T342 | Metal | Metal panels close on A and open on B. | A is covered by metal. | B is revealed as panels part. | 8–16f · industrial, sci-fi. |
| T343 | Rust | Rust eats through A and reveals B. | A corrodes away. | B appears through the rust. | 12–20f · decay, horror. |
| T344 | Glass | Glass cracks and shatters from A to B. | A cracks and breaks apart. | B is revealed through the shards. | 8–16f · thriller, impact. |
| T345 | Frosted Glass | A blurs behind frosted glass and B clears. | A is diffused and obscured. | B sharpens behind the glass. | 12–20f · privacy, dream. |
| T346 | Ice | Ice forms over A and cracks to B. | A is encased in ice. | B appears through the cracks. | 12–20f · winter, sci-fi. |
| T347 | Holographic | Iridescent foil sweeps A into B. | A is covered by holographic light. | B appears in the spectrum. | 8–16f · fashion, music. |
| T348 | Foil | Crinkled foil slides over A to B. | A is covered by foil. | B is revealed in the folds. | 8–16f · party, product. |
| T349 | Sand | Sand pours over A and reveals B. | A is buried by sand. | B appears through the flow. | 12–20f · desert, time. |
| T350 | Water | A water surface passes over A and becomes B. | A refracts through water. | B appears as the surface clears. | 12–20f · dream, nature. |
| T351 | Smoke | Smoke covers A and opens on B. | A disappears into smoke. | B appears as it clears. | 12–24f · mystery, war. |
| T352 | Fire | Fire burns across A and reveals B. | A is consumed by flame. | B appears in the wake. | 8–16f · action, impact. |
| T353 | Grass | Grass grows over A and parts for B. | A is covered by grass. | B appears through the blades. | 12–20f · nature, spring. |
| T354 | Leaves | Leaves pile over A and scatter to B. | A is covered by leaves. | B appears as they blow away. | 8–16f · autumn, nature. |
| T355 | Stone | Stone slabs close on A and open on B. | A is covered by stone. | B is revealed as slabs move. | 12–20f · ancient, epic. |

## T15. Retro & Analog — 30

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T356 | VHS | A degrades into tape noise and becomes B. | A softens, bleeds, and tears. | B locks in with tape artifacts. | 8–16f · 80s, horror. |
| T357 | Betamax | A warms and rings into B. | A gains tape color and edge ringing. | B settles with the same look. | 8–16f · archive, retro. |
| T358 | CRT | A collapses into a CRT scan and becomes B. | A is curved and scanned. | B appears on the tube. | 8–16f · gaming, retro. |
| T359 | CRT Roll | A rolls vertically and becomes B. | A scrolls and wraps. | B locks after the roll. | 6–12f · TV, glitch. |
| T360 | CRT Power Off | A collapses to a bright line, then B. | A shrinks to a dot. | B expands from the dot. | 6–12f · retro, comedy. |
| T361 | CRT Power On | A dot expands into B. | A is a bright point. | B fills the tube. | 6–12f · retro, reveal. |
| T362 | VHS Tracking | A tracking band rolls and reveals B. | A warps under the band. | B appears through the tracking. | 8–16f · VHS, horror. |
| T363 | VHS Noise | A fills with tape noise and becomes B. | A is obscured by noise. | B emerges from the noise. | 8–16f · found footage. |
| T364 | Tape Dropout | Bands of A drop out to B. | A loses horizontal bands. | B fills the gaps. | 6–12f · analog. |
| T365 | Tracking Error | A tears and slips into B. | A's lines misalign. | B gains alignment. | 6–12f · VHS, glitch. |
| T366 | 8mm | A fades into grainy home-movie B. | A warms and grains. | B continues the film look. | 12–20f · nostalgia. |
| T367 | 16mm | A flickers into filmic B. | A gains grain and halation. | B settles into the same stock. | 12–20f · indie, doc. |
| T368 | Super 8 | A burns into warm, grainy B. | A warms, grains, and flickers. | B continues the Super 8 look. | 12–20f · memory, music. |
| T369 | Film Burn | A burns away from the frame edge. | A is consumed by orange burn. | B is revealed behind the burn. | 6–12f · transitions, music. |
| T370 | Film Scratch | A scratch tears open into B. | A is split by a scratch line. | B appears through the scratch. | 8–16f · archive, horror. |
| T371 | Film Dust | Dust and hair wipe A into B. | A is obscured by debris. | B appears as debris clears. | 8–16f · archive. |
| T372 | Projector Flicker | A flickers and cuts to B. | A pulses in exposure. | B lands on a stable frame. | 8–16f · film, horror. |
| T373 | Slide Projector | A slide advances to B. | A is pushed out by the slide tray. | B drops into the gate. | 8–16f · presentation. |
| T374 | Polaroid | A develops into B inside a white border. | A fades into a developing image. | B appears as the print. | 12–20f · memory, social. |
| T375 | Instant Film | A chemical blotch spreads into B. | A is consumed by developing chemicals. | B forms in the print. | 12–20f · retro, fashion. |
| T376 | Old Photo | A fades and creases into B. | A yellows and cracks. | B appears as the next photo. | 12–20f · documentary. |
| T377 | Newsprint | A converts to newsprint and becomes B. | A halftones into paper. | B prints in as the next page. | 8–16f · editorial, politics. |
| T378 | Halftone | A dissolves into halftone dots and B. | A breaks into dot screens. | B forms from the dots. | 8–16f · print, comics. |
| T379 | Comic Dots | A pops into comic dots and B. | A posterizes into Ben-Day dots. | B appears in the panels. | 8–16f · comics, pop. |
| T380 | Camcorder | A gains camcorder OSD and becomes B. | A is framed with REC/date UI. | B continues the home-video look. | 8–16f · found footage. |
| T381 | Timecode | A burns timecode and cuts to B. | A is overlaid with running TC. | B continues the TC. | 6–12f · review, BTS. |
| T382 | Analog Snow | A dissolves into TV snow and B. | A is replaced by noise. | B emerges from the snow. | 6–12f · horror, TV. |
| T383 | Channel Change | A cuts through a channel-change static to B. | A is replaced by static. | B tunes in. | 6–12f · TV, comedy. |
| T384 | Antenna | A distorts through antenna noise into B. | A tears and rolls. | B locks in. | 8–16f · retro, broadcast. |
| T385 | Test Card | A cuts to a test card and then B. | A is replaced by the card. | B appears from the card. | 4–8f · broadcast, comedy. |

## T16. Shape, Mask & Key — 30

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T386 | Alpha Matte Reveal | B is revealed through A's alpha channel. | A's alpha becomes the reveal map. | B fills the opaque areas. | 8–16f · logos, graphics. |
| T387 | Luma Matte Reveal | B is revealed through A's luminance. | A's bright areas reveal B first. | B follows A's luma. | 8–16f · organic, titles. |
| T388 | Track Matte Reveal | A tracked matte reveals B. | A is cut by the tracked shape. | B fills the tracked matte. | 12–24f · compositing. |
| T389 | Shape Morph | A shape morphs into B's shape. | A's shape deforms. | B's shape takes over. | 12–20f · idents, UI. |
| T390 | Shape Split | A shape splits open to reveal B. | A splits along a contour. | B appears inside the split. | 8–16f · impact, promo. |
| T391 | Shape Grow | B grows from a small shape over A. | A is covered by the growing shape. | B expands from the seed. | 8–16f · logo, reveal. |
| T392 | Shape Shrink | A shrinks into a shape on B. | A collapses into the shape. | B is revealed around it. | 8–16f · focus, reveal. |
| T393 | Polygon Mask | B is revealed through a polygon. | A is clipped by the polygon. | B fills the polygon. | 8–16f · tech, sports. |
| T394 | Grid Mask | B is revealed cell by cell. | A is removed in a grid. | B fills each cell. | 12–20f · data, UI. |
| T395 | Checker Mask | B appears through alternating cells. | A is removed in a checker pattern. | B fills the alternate cells. | 12–20f · playful, tech. |
| T396 | Stripes Mask | B is revealed through moving stripes. | A is cut into stripes. | B fills the stripes. | 8–16f · music, sports. |
| T397 | Dot Mask | B appears through a dot pattern. | A is removed in dots. | B fills the dots. | 8–16f · halftone, pop. |
| T398 | Halftone Mask | B is revealed through halftone dots. | A is screened into dots. | B forms from the dots. | 12–20f · print, comic. |
| T399 | Feather Mask | A soft-edged mask reveals B. | A fades at the mask edge. | B blends in softly. | 12–20f · dream, portrait. |
| T400 | Invert Mask | B is revealed outside the mask. | A remains inside the mask. | B fills the outside. | 8–16f · surprise, UI. |
| T401 | Rotating Mask | A rotating shape sweeps A into B. | A is cut by the rotating shape. | B follows the shape. | 12–20f · idents, sports. |
| T402 | Custom Path | B is revealed along a drawn path. | A is clipped by the path. | B follows the path. | 12–20f · custom, branding. |
| T403 | Text Mask | B is revealed inside text. | A is visible outside the letters. | B fills the text. | 8–16f · titles, promos. |
| T404 | Logo Mask | B is revealed inside a logo. | A is clipped by the logo shape. | B fills the logo. | 8–16f · branding, idents. |
| T405 | Image Mask | B is revealed through an image's luminance. | A is cut by the image map. | B fills the bright areas. | 12–20f · editorial, art. |
| T406 | Depth Mask | B is revealed by depth order. | A disappears near-to-far or far-to-near. | B fills the depth slices. | 12–24f · 3D, documentary. |
| T407 | Subject Mask | B is revealed through a tracked subject. | A is cut around the subject. | B fills the subject area. | 12–24f · compositing. |
| T408 | Sky Mask | B replaces the sky in A. | A's sky is removed. | B fills the sky region. | 12–24f · landscape. |
| T409 | Blob Mask | An organic blob grows from A to B. | A is consumed by the blob. | B fills the blob. | 8–16f · horror, organic. |
| T410 | Liquid Mask | A liquid edge flows from A to B. | A melts at the edge. | B flows in behind it. | 12–20f · dream, music. |
| T411 | Ink Mask | Ink spreads from A to reveal B. | A is absorbed by ink. | B bleeds in. | 12–20f · art, titles. |
| T412 | Brush Mask | Brush strokes erase A into B. | A is painted away. | B is painted in. | 12–20f · art, organic. |
| T413 | Pixel Mask | A pixelates away into B. | A breaks into pixels. | B forms from pixels. | 8–16f · tech, glitch. |
| T414 | Fracture Mask | Cracks spread through A and reveal B. | A fractures along cracks. | B appears in the gaps. | 8–16f · thriller, impact. |
| T415 | Shatter Mask | A shatters into pieces and becomes B. | A breaks into shards. | B is revealed behind them. | 8–16f · impact, titles. |

## T17. Luma & Exposure — 20

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T416 | Luma Fade | A and B cross-blend while a luminance ramp decides which pixels switch first. | A thins out in luma order. | B thickens in over the same order. | 12–24f · organic, memory. |
| T417 | Luma Wipe | A rising luma threshold deletes A from black to white. | A drops out in bands of increasing brightness. | B fills from its darkest areas outward. | 12–20f · graphic, titles. |
| T418 | Exposure Ramp | The exposure of A is keyframed until B takes over the same ramp. | A ramps up or down in exposure. | B continues the ramp back to normal. | 8–16f · dream, memory. |
| T419 | Overexposure | A clips to white and B descends out of the white. | A's highlights clip and swallow the frame. | B fades down from pure white. | 6–12f · impact, heaven. |
| T420 | Underexposure | A crushes to black and B lifts out of it. | A's shadows crush together. | B rises from pure black. | 8–16f · dread, ending. |
| T421 | Black Dip | A fast dip through black with no hold. | A falls to black in a few frames. | B snaps up from black. | 2–6f · impact, chapter. |
| T422 | White Dip | A fast dip through white with no hold. | A blows to white in a few frames. | B snaps out of white. | 2–6f · memory, flashback. |
| T423 | Flash Frame | One or two white frames sit on the cut. | A ends into a single white frame. | B starts on the next frame. | 1–2f · impact, trailers. |
| T424 | Negative Flash | The flash frame is a colour negative. | A ends into an inverted image. | B emerges as colour returns. | 1–3f · glitch, impact. |
| T425 | Solarize | A's highlights invert and glow before B resolves. | A is solarized above a moving threshold. | B resolves from the inverted values. | 8–16f · experimental, music. |
| T426 | Threshold | A collapses to pure black and white, then B regains tone. | A is reduced to a 1-bit silhouette. | B returns from silhouette to full tone. | 8–16f · graphic, punk. |
| T427 | Posterize | A steps down into flat colour bands and B steps back up. | A loses tonal levels in steps. | B gains levels back to full. | 8–16f · retro, pop. |
| T428 | Contrast Wipe | A's contrast is pushed until it clips, exposing B. | A crushes to hard black and white. | B relaxes from clipping to normal. | 8–16f · drama, graphic. |
| T429 | Gamma Wipe | A's midtones are pushed by a gamma ramp until B appears. | A's gamma sweeps high or low. | B's gamma normalises behind it. | 8–16f · subtle, dream. |
| T430 | Highlight Wipe | B is revealed first inside A's brightest areas. | A's highlights blow open into holes. | B spreads outward from bright regions. | 8–16f · light, memory. |
| T431 | Shadow Wipe | B is revealed first inside A's darkest areas. | A's shadows open into holes. | B spreads outward from dark regions. | 8–16f · horror, mystery. |
| T432 | Bloom Wipe | A's bloom grows until its glow covers the frame. | A's highlight bloom expands and softens. | B appears inside the glow. | 8–16f · dream, beauty. |
| T433 | Glow Wipe | A soft glow overtakes A and dissolves into B. | A is veiled by spreading glow. | B condenses out of the glow. | 8–16f · romance, magic. |
| T434 | Fade to Gray | A desaturates and fades into neutral gray, then B rises. | A loses colour and sinks to gray. | B gains colour as it rises from gray. | 12–24f · somber, documentary. |
| T435 | Fade to Sepia | A warms into sepia and fades, then B rises. | A is tinted brown and dimmed. | B emerges from the sepia field. | 12–24f · memory, archive. |

## T18. Audio-Reactive — 20

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T436 | Beat Cut | The edit lands exactly on a musical beat. | A ends on the beat frame. | B starts on the same beat. | 0f · music, social. |
| T437 | Bass Drop | A distorts and drops on a sub-bass hit. | A warps downward on the low end. | B lands on the drop. | 4–8f · EDM, trailers. |
| T438 | Kick Flash | Exposure flashes on each kick drum. | A flashes bright on the kick. | B appears inside the flash. | 1–3f · beat edits. |
| T439 | Snare Wipe | A snare transient drives a hard wipe. | A is wiped out on the snare. | B enters on the same hit. | 4–8f · music, sports. |
| T440 | Hi-Hat Sparkle | High-frequency hits emit sparkles that cover the cut. | A is dotted with sparkles. | B appears through the sparkle field. | 4–8f · music, beauty. |
| T441 | Vocal Ripple | Vocal amplitude ripples A's geometry into B. | A warps with the vocal envelope. | B settles as the vocal tail fades. | 8–16f · lyric videos. |
| T442 | Spectrum Wipe | Live frequency bars push A off and reveal B. | A is erased by the bar heights. | B is revealed behind the bars. | 4–8f · music, podcasts. |
| T443 | Waveform Wipe | A waveform line sweeps across and cuts to B. | A is crossed by the waveform. | B is revealed along its path. | 6–12f · podcasts, music. |
| T444 | Beat Zoom | The frame punches in on the beat. | A punches in and exits. | B lands full-frame on the beat. | 4–8f · music, sports. |
| T445 | Beat Shake | A beat-triggered shake hides the cut. | A jolts and blurs on the transient. | B settles as the shake decays. | 4–8f · music, action. |
| T446 | Beat Glitch | A glitch burst fires on the beat. | A corrupts for a few frames. | B resolves on the next beat. | 4–8f · EDM, cyber. |
| T447 | Frequency Ring | A radial spectrum ring grows from the centre. | A is consumed by the expanding ring. | B fills the ring as it passes. | 8–16f · music, UI. |
| T448 | Transient Flash | A white flash fires on a sharp attack. | A flashes on the attack. | B appears inside the flash. | 1–3f · impact, music. |
| T449 | Sub-Bass Warp | Sub-bass peaks bend the frame's geometry. | A's edges bow on each sub hit. | B settles as the bass decays. | 8–16f · bass music. |
| T450 | Audio Kaleidoscope | The spectrum drives kaleidoscope mirroring. | A multiplies into mirrored slices. | B resolves to full frame. | 8–16f · music, abstract. |
| T451 | Beat Slice | The frame is sliced and offset on beat triggers. | A splits into offset strips. | B reassembles strip by strip. | 4–8f · music, glitch. |
| T452 | Rhythm Grid | Grid cells flip on beat subdivisions. | A drops out cell by cell. | B fills the cells in rhythm. | 8–16f · music, UI. |
| T453 | Sound Wave | Expanding sound rings push A off the frame. | A is displaced by the rings. | B arrives on the wavefront. | 6–12f · music, titles. |
| T454 | Pulse Dissolve | A dissolves on a repeating amplitude pulse. | A's opacity pulses down. | B's opacity pulses up. | 12–20f · music, dream. |
| T455 | Drop Impact | A freezes, then a shockwave slams B in on the drop. | A freezes and blasts outward. | B slams in on the impact. | 2–6f · EDM, trailers. |

## T19. Environment & Weather — 25

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T456 | Rain Wipe | A sheet of rain sweeps across and carries the cut. | A is veiled by the rain sheet. | B is revealed through the rain. | 8–16f · drama, noir. |
| T457 | Snow Wipe | Snow builds over A and clears to B. | A is buried under falling snow. | B appears as the snow thins. | 12–20f · winter, romance. |
| T458 | Fog Wipe | Fog rolls over A and lifts on B. | A disappears into the fog bank. | B emerges as fog clears. | 12–24f · mystery, horror. |
| T459 | Mist Wipe | Thin mist softens A until B resolves. | A loses contrast and detail. | B sharpens out of the mist. | 12–20f · morning, dream. |
| T460 | Sandstorm | A wall of sand blasts A off and reveals B. | A is buried and abraded. | B appears through the storm. | 8–16f · desert, action. |
| T461 | Dust Storm | Dense dust covers A and settles on B. | A is obscured by dust. | B emerges as the dust drops. | 12–20f · war, disaster. |
| T462 | Wind | Wind streaks blow A out and B in. | A is pushed sideways. | B arrives on the same gust. | 6–12f · speed, storm. |
| T463 | Leaves | Falling leaves sweep across A into B. | A is covered by leaves. | B is revealed as they pass. | 8–16f · autumn, nature. |
| T464 | Petals | Drifting petals veil A and open on B. | A is softened by petals. | B appears through them. | 8–16f · romance, spring. |
| T465 | Fire | Flame burns across A and reveals B. | A is consumed by fire. | B appears in the burn's wake. | 6–12f · action, impact. |
| T466 | Smoke | Smoke rolls over A and clears to B. | A vanishes into smoke. | B appears as it lifts. | 12–24f · war, mystery. |
| T467 | Ash | Ash falls over A and buries the cut. | A is buried in falling ash. | B appears as the ash settles. | 12–20f · apocalypse, fire. |
| T468 | Lightning | A bolt strikes A and B lands on the flash. | A flashes and tears. | B appears on the strike. | 2–6f · storm, impact. |
| T469 | Storm | Dark storm layers cover A and break to B. | A is darkened and veiled. | B is revealed as the storm parts. | 12–24f · drama, disaster. |
| T470 | Tornado | A funnel crosses A and sweeps it away. | A is pulled into the funnel. | B is revealed behind it. | 8–16f · disaster, action. |
| T471 | Waves | A wave washes over A and clears to B. | A is submerged by the wave. | B appears as the water pulls back. | 8–16f · beach, flood. |
| T472 | Waterfall | Water pours down A and reveals B. | A is washed away by the fall. | B appears behind the water. | 12–20f · nature, reveal. |
| T473 | Bubbles | Bubbles rise through A and distort it into B. | A refracts through the bubbles. | B appears through them. | 8–16f · underwater, beauty. |
| T474 | Underwater | A submerges and tints into B's water world. | A warps and turns blue-green. | B rises through the water. | 12–24f · dream, aquatic. |
| T475 | Frost | Frost crystals grow over A and crack to B. | A is encased in frost. | B appears through the crystals. | 12–20f · winter, horror. |
| T476 | Ice | Ice forms over A and shatters into B. | A is frozen solid. | B breaks through the ice. | 12–20f · sci-fi, winter. |
| T477 | Condensation | Droplets fog A's glass and clear on B. | A blurs behind the droplets. | B sharpens as they run off. | 12–20f · intimate, winter. |
| T478 | Aurora | Aurora bands flow over A and open on B. | A is veiled by moving light. | B appears in the bands. | 12–24f · night, fantasy. |
| T479 | Sunbeams | Warm shafts sweep A and reveal B. | A is washed by the beams. | B appears between them. | 8–16f · morning, forest. |
| T480 | Clouds | Cloud layers pass over A and become B. | A is veiled by cloud. | B appears as the sky clears. | 12–24f · dream, nature. |

## T20. UI, Data & Abstract — 20

| ID | Transition | Mechanics | Outgoing A | Incoming B | Handles / best use |
|---|---|---|---|---|---|
| T481 | HUD Wipe | A HUD frame sweeps across and reboots as B. | A is overlaid with HUD elements. | B loads in behind the HUD. | 8–16f · sci-fi, games. |
| T482 | Scanline Wipe | A bright scanline sweeps A out and B in. | A is erased line by line. | B fills in behind the scanline. | 6–12f · tech, CRT. |
| T483 | Data Stream | Raining data glyphs consume A and form B. | A is covered by streaming glyphs. | B assembles from the stream. | 8–16f · cyber, titles. |
| T484 | Code Scroll | Scrolling code carries A into B. | A is overlaid and pushed by code. | B is revealed beneath it. | 8–16f · tech, education. |
| T485 | Terminal | A terminal window opens over A and becomes B. | A is hidden behind the terminal. | B appears inside the window. | 8–16f · hacker, tech. |
| T486 | Radar Sweep | A radar sweep erases A and paints B. | A fades in the sweep's arc. | B appears in the same arc. | 8–16f · military, sci-fi. |
| T487 | Targeting | A reticle locks on and the shot changes. | A is framed by the reticle. | B appears inside the lock. | 4–8f · action, sports. |
| T488 | Telemetry | Readouts and graphs overlay A and resolve into B. | A is covered by telemetry. | B appears as readouts clear. | 8–16f · sports, docs. |
| T489 | Glitch UI | Interface panels corrupt over A and reboot as B. | A is cut by broken panels. | B resolves as the UI stabilises. | 6–12f · cyber, horror. |
| T490 | Map Wipe | A tactical map unfolds over A and becomes B. | A is replaced by map graphics. | B appears on the map surface. | 12–20f · docs, military. |
| T491 | Grid Wipe | A perspective grid sweeps A into B. | A is erased cell by cell. | B fills the grid cells. | 8–16f · retro tech, titles. |
| T492 | Wireframe | A flattens to wireframe and solidifies as B. | A is reduced to glowing edges. | B gains surfaces from the wireframe. | 8–16f · sci-fi, tech. |
| T493 | Low Poly | A triangulates into flat polygons and becomes B. | A breaks into shaded triangles. | B forms from the polygon mesh. | 8–16f · tech, music. |
| T494 | Voxel | A rebuilds as stacked cubes that become B. | A is sampled into voxel columns. | B forms from the voxels. | 8–16f · games, sci-fi. |
| T495 | Pixel Wipe | A pixelates away and B pixelates in. | A breaks into square pixels. | B assembles from pixels. | 6–12f · retro, glitch. |
| T496 | ASCII Wipe | A converts to text characters and resolves as B. | A becomes a field of ASCII glyphs. | B resolves from the glyphs. | 8–16f · tech, titles. |
| T497 | Halftone Wipe | A screens into halftone dots and prints B. | A breaks into dot screens. | B prints in through the dots. | 8–16f · print, comics. |
| T498 | Kaleidoscope | A multiplies into mirrored symmetry and resolves as B. | A is sliced and mirrored. | B resolves from the symmetry. | 8–16f · music, abstract. |
| T499 | Fractal | A recurses into its own detail and opens on B. | A repeats into fractal copies. | B appears at the deepest level. | 12–20f · abstract, sci-fi. |
| T500 | Portal | A portal opens in A and B shows through it. | A becomes the world around the portal. | B is visible inside the opening. | 12–24f · sci-fi, fantasy. |
