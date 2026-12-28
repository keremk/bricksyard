export const instructions=`Design with Bricks Yard. The owner describes a brick set or attaches reference images in this conversation. Understand the image yourself, feature by feature, and match it. Never request uploads to another site. First read_guide workflow. Use one open_project. Its result has a message with the preview link: write it to the owner in the chat before any other call, so that they can follow along. Repeat the link with your questions, the layout and the finished set. Never wait until they ask for it. Keep project private. If given a project, resume via get_status. Propose a rough 3D layout for one approval in chat. That is the only time to wait. Then the owner may leave: build, check, compare with the reference, repair and finish_set without asking anything. Only the owner's open preview can render and check. Never claim a guaranteed physical fit, a live quote or purchased parts.`
export const topics=['workflow','reference','layout','catalog','kit','assemblies','recipes','facades','example','people','review','revisions'] as const
export const guide:Record<Exclude<typeof topics[number],'catalog'>,string>={
  workflow:`Start from the owner's words and images. Identify scale, silhouette, colors, landscape, must-haves and character moments. If there is an image, read reference before planning. The agent makes the bricks. Write the whole preview link in the chat as soon as open_project returns it, before your next call. The owner cannot see tool results. Repeat it with your questions, with the layout, when the build starts and when it is finished. A #draft link is for viewing, the project credential is for tools only. Never put project in a public link.
If the owner supplies a project value, get_status instead of creating another. A one-time code from Modify with AI returns a private project value. Use that returned project for every later call. A seeded draft contains their existing design. Inspect it before changing it.
BEFORE APPROVAL the owner is with you. Do everything here that could need them: clarify choices that materially affect the design, using ask_owner when helpful, study and crop images, look things up. Do not repeat known answers. A small display can use 300 parts, an architectural diorama 1,500 to 3,500. Respect exact or at-most constraints. US catalog estimates exclude tax, shipping and market changes. Read layout and catalog. Send a composition with its features and section budgets. In one message show the link, the details you will match or substitute and the tradeoffs, and ask for approval. Ask the owner to keep the preview open and the computer awake, and to choose Always allow if their app asks about Bricks Yard.
AFTER THEIR YES the owner should come back to a finished set. Call start_build and do not end your turn before finish_set. Ask nothing. Decide small things yourself and report them at the end. Use only the Bricks Yard tools, since other tools, shell commands and web pages can stop for permission. Save facts you need later in the project, not in your memory of the chat.
1. Read kit, assemblies, example, review, and facades for buildings.
2. Save the reference camera in the first module and build the ground.
3. Build ONE typical section, such as one bay of one storey. Compare it with the reference, correct it, then repeat it with variation. Do not show it for approval.
4. Alternate building with check_build and look, including back and side views. Compare from the reference camera after each facade. Fix problems yourself.
5. Compare the whole model with every feature, then finish_set.
If the preview closes, go on writing sections and retry later. Tell the owner what the digital checks covered. No sign-in, purchase, or software installation is needed for the preview.`,
  reference:`A passing check only says that a model can be built, not that it looks like the picture. Do this before the first layout, while the owner is present.
STUDY each image at full size, one building or subject at a time. Enlarge parts of it if you can. If that needs a tool that asks for permission, ask now, never after approval. Write down what you see, not what such buildings usually have:
- proportions: height to width, storeys, the height of each, and how many openings across
- roof: shape, pitch, overhang, edge color, what stands on it
- each kind of opening: width to height, arched or square, frame color, panes, glazed or solid, and how many side by side
- balconies, bays, railings, columns, cornices, panels, and how far each steps out
- wall texture and direction, main and trim colors, and what is different between floors and between buildings
- ground, neighbors, and where the photographer stood
Add no ornament, lantern, door or color that the image doesn't show. A repeated wrong detail spoils a facade faster than a missing one.
CHOOSE the 6 to 20 features that make it recognizable. Send them as features in propose_layout, each with name, look (what the image shows) and build (the parts and colors, or the honest substitute when the catalog has none). get_status returns them at any time, also when this conversation has been shortened. Send a new list to change it.
COMPARE THE SCALE with any set the owner names as a model of quality. Set your footprint, storey height and density of detail beside it. Say the difference in the layout message, and correct it first if buildings are shallower or plainer. Open backs and thin facades need the owner's wish.
PLACE THE CAMERA where the photographer stood, in the first module: k.view('Like the photo',center,offset). Then look with shot:'Like the photo' shows the same angle every time. For several images save one view each.
JUDGE each feature from that camera with the image beside it. Would someone who knows the place recognize it? Look at the largest difference first: outline, then openings, then color, then trim. "Close" is not a verdict. finish_set asks for one per feature: matched, substituted with a note, or missing with a note. Be honest. A missing detail with a reason is fine and never needs the owner's permission.`,
  layout:`Use propose_layout with summary, width and depth in studs, blocks with name, x, z, y, w, d, h, color (#rrggbb) and shape (box, round, gable). X to the right, Z toward the viewer, Y upward. X and Z in studs from the back left. Y and h in plates. Each stud is 8 mm and a plate is 3.2 mm. One ordinary brick is three plates tall. A minifigure is about 15 plates high. Include ground, water or a plinth, distinct heights, paths, framing and the main silhouette. These volumes are a sketch. They do not appear in the final inventory. Owner sees a live 3D proposal. They can ask you to move things. Pass base with the current revision when you change it. After approval, start_build with that revision. Existing files are retained for adjustments. You can revise target or policy with a new proposal.
With a reference image, send features. See the topic reference.
Send sections too: the k.section names you plan, each with its share of the pieces. Leave about 10% unassigned for repairs. Structure and ground often take a third. Put the most into what the owner will look at. check_build then shows planned and used for each section, and onCourseFor, the total you are heading for. Act when it passes the target, before the later sections suffer.`,
  facades:`Facades look plain when every window is the same hole in a flat wall. Work from the reference. Choose among these, never use all of them.
DEPTH in three layers: the wall, trim one stud in front, and balconies or bays two or more in front. Lay a projecting plate so that at least one row of it sits on the wall below and the wall above holds it down. k.plate and k.tile may split a strip into parts, and a part that lies wholly outside the wall falls. Where the overhang is fixed, place one exact part with k.part.
FRENCH DOORS are pairs of tall windows (2×1, 9 plates, tan 19, brown 70 or medium azure 322). There is no white frame. Use tan beside white walls and say so. The entry door is a solid front door in brown, green or yellow, for the street and not for balconies.
SMALL WINDOWS are glazed (2×1, 6 plates, 0 70 272 288 320). Under an arch 3659 with one brick each side they become arched windows. The arch comes only in 0 4 70 71 272, so treat it as trim and repeat its color elsewhere on the front.
RAILINGS are fences 6 plates high: 15332 white spindles, 19121 black ornamental, 3185 black garden. 3633 is a lower lattice.
BOARDS: alternate brick courses with a plate course in a neighboring tone, or in the same color one stud forward every second course. Masonry bricks are for stone only.
CORNICES: a projecting plate, then tiles along its front row. Repeat on each floor in the trim color.
LOW GABLES step in several studs for each brick of height, with the edge in its own color. Check the catalog first: some wall colors such as bright pink 29 exist as bricks but not as plates. k.roof makes a steep 45 degree roof and cannot do this.
VARY floors as the reference does: taller first floor, arches at the top, a bay in the middle. Turn corners with the same trim and finish the sides and back.
This helper builds and passes the checks. Save as shared/facade.js and adapt it:
// One bay, 6 studs wide, facing the viewer. y is a level with studs, z the wall line. Returns the next level.
export function bay(k,{x,z,y,wall=29,trim=15,frame=19,transom=272,rail=15332}) {
  k.plate(trim,x,z,y,6,3)
  for(const dx of [0,5]) {
    for(let i=0;i<3;i++) k.part(3005,wall,x+dx,z,y+1+3*i)
    for(let i=0;i<2;i++) k.part('3062b',trim,x+dx,z+2,y+1+3*i)
  }
  for(const dx of [1,3]) k.part('tall',frame,x+dx,z,y+1)
  k.part(rail,rail===15332?15:0,x+1,z+2,y+1)
  k.part(3005,wall,x,z,y+10); k.part(3005,wall,x+5,z,y+10)
  k.brick(transom,x+1,z,y+10,4,1)
  k.plate(trim,x,z,y+13,6,2)
  k.tile(trim,x,z+1,y+14,6,1)
  k.plate(trim,x,z,y+14,6,1)
  return y+15
}
// An arched window 4 studs wide and 9 plates high
export function arched(k,{x,z,y,wall=29,frame=272,arch=71}) {
  for(const dx of [0,3]) for(let i=0;i<2;i++) k.part(3005,wall,x+dx,z,y+3*i)
  k.part('glazed',frame,x+1,z,y)
  k.part(3659,arch,x,z,y+6)
  return y+9
}
// A low gable, width a multiple of 6. Every brick of height takes 3 studs off each side, and the edge steps out one stud
export function gable(k,{x,z,y,width,wall=29,edge=70}) {
  for(;width>0;x+=3,width-=6,y+=3) {
    k.brick(wall,x,z,y,width,1)
    for(const at of [x,x+width-3]) k.part(3021,edge,at,z,y+3)
  }
  return y+1
}`,
  kit:`All coordinates are integers in order x,z,y, measured at the minimum corner after rotation. Height y in PLATES. r=0,1,2,3 clockwise. Width runs along x, depth along z. Camera vectors alone are [x,y,z] with vertical units of .4 per plate. Read catalog once for every shape with its size and stocked colors, instead of many searches or trial builds. Every shape-color pair must exist. search_bricks gives placement ids, prices and figures. Common colors 0 black, 1 blue, 2 green, 4 red, 14 yellow, 15 white, 19 tan, 70 reddish brown, 71 light gray, 72 dark gray, 84 medium nougat, 272 navy, 288 dark green, 320 dark red.
k.section(name) starts an instruction chapter. k.base(w,d,color=71,x=0,z=0,y=0) lays interlocking plates, returns top y (usually y+1 or y+2). Sizes 8,12,16,20,24,32,40,48,56,64. Colors 2,10,71,72,19,70,321,1,15,0. Read recipes for terraces, raised platforms, water, stairs, arches and round structures.
k.part(code,color,x,z,y?,r=0,lit?) or k.put(placementID,x,z,y?,r=0,lit?) places one real variant or composite. Omit y to drop to highest support. Returns a placement copy. k.id(code,color) gives its placementID. k.can(id,x,z,y?,r?) tests a fit. k.info(id) gives w,d,h,code,color,count,cents. k.top(x,z) is the highest reserved volume, not necessarily a stud.
k.plate(color,x,z,y,w,d), k.tile(...), k.brick(...) tile a rectangle using available rectangular parts with low counts. Same as k.fill('plate'|'tile'|'brick',color,x,z,y,w,d,reverse=false). Each returns next y. Tiles have no studs. k.wall(color,x,z,y,span,rows,axis='x' or 'z') staggers courses. k.shell(color,x,z,y,w,d,rows) makes a hollow box with bonded corners. k.roof(color,x,z,y,w,d) uses 45 degree slopes with a ridge along x, even d >=4, fully supported first two rows on each side. Put a plate deck under it. Check color availability. k.window(x,z,y,color=70,r=0,lit=true) is a 2×1 glazed six-plate unit. k.door(x,z,y,color=70,r=0) is 4×1 and 18 plates tall. k.tree(x,z,y,height=3,color=2) uses a round trunk and two branches. k.person(id,x,z,y?,r=0). k.view(name,center,offset) adds a camera. k.count() counts physical components. k.remaining() is target minus count. k.pieces() copies placements. k.recolor(id,color) changes one numeric placement. k.remove([ids]) removes placements. Leave no unsupported pieces.`,
  assemblies:`write_assembly takes name (01-base.js, 02-harbor.js, shared/details.js), text for a whole file or edits for small changes, about (a short progress sentence), project and optional base for concurrency. Every successful write reruns all non-shared files in lexicographic order in a clean, offline sandbox. No external imports or dependencies. Use plain JavaScript export default function build(k) { ... }. Imports like import {tree} from './shared/details.js' are fine. Create helpers first. edits is a list of {find,replace}. Each find must occur exactly once in the current file, and if one fails nothing is saved. Prefer edits to sending a long file again. Use deterministic loops and recipes. No DOM, fetch, random, clock, timers, code generation, or persistent state. 60 modules, 48,000 characters per file, 300,000 total. Each module should start a meaningful k.section. Do not generate thousands of literal calls. Plan footprints, support edges and heights. Build from bottom to top. Emit directly supported placements. Use interior ribs and interlocking layers instead of filling unseen mass. Invent custom assemblies from stock, never invent a part. Keep an appropriate portion of the budget for memorable details. A final small count gap can be handled by splitting an existing course into smaller useful parts or adding planned decoration. Never hide filler, adjust metadata, or fake the count.`,
  recipes:`All helpers emit actual catalog placements. The returned height is the next free plate level, not a promise of studs across every cell.
Use k.terrace(color,x,z,y,w,d,rows,surface=71) for a raised plinth, hillside, station platform or upper floor. It builds a hollow perimeter, cross walls and piers supporting an interlocked deck. Choose w,d and surface as for base, use 71 or 72 for the structural brick color. Place on a studded floor. Use the returned top level for the next assembly. You can also use k.base(w,d,color,x,z,y) as an elevated deck on your own supports.
k.stairs(color,x,z,y,width,steps,r=0,rise=1) rises away from the viewer at r=0, right at r=1, toward the viewer at r=2 or left at r=3. Each tread is one stud deep, rise can be 1,2 or 3 plates. The occupied rectangle is width × steps, swapped on odd turns. Use the minimum corner after rotation.
k.arcade(color,x,z,y,span,bays=1,rows=3,axis='x') builds a line of arches with piers, span × bays studs long and one stud deep. Try color 71 with spans 4,6,8. The bearing height is 3 × rows plates. The return value includes the arch. Cap long runs with bonded plates.
k.round(x,z,y,rows=1,capped=true) makes an 8 × 8 circular structure from four real light gray 2577 quarters per row. The optional dark gray 8 × 8 plate ties them together. Useful for turrets, observatories and tanks. Place on studs.
For water, choose blue plates and vary the surface with k.tile(41,x,z,y,w,d) for translucent light blue highlights in even runs. Reserve exposed studs for boats, rocks, reeds and landings. Never float pieces. Pieces built on a smooth tile cannot connect.
For vehicles and sculpture, place plates on the table at y=0 and cross the seams with a second layer. Try slopes, curved corners, wedge plates and translucent cockpit pieces. A model does not require a separate display base.`,
  example:`An independent small display. First 01-ground.js
export default function(k) {
  k.section('Stone terrace')
  k.base(16,16,71)
  k.plate(19,3,3,k.top(3,3),10,10)
}
Then 02-pavilion.js
export default function(k) {
  k.section('Garden pavilion')
  const y=k.top(4,4)
  for(const x of [4,10]) for(const z of [4,10])
    for(let i=0;i<4;i++) k.brick(15,x,z,y+3*i,2,2)
  k.plate(71,3,3,y+12,10,10)
  k.roof(320,3,3,y+13,10,10)
  k.view('Pavilion',[8,4,8],[12,10,24])
}
Check that the deck has a support under EACH plate. Use larger spanning pieces or beams if needed. A one-file starter that always fits: export default function(k){ k.section('Plinth'); const y=k.base(16,16,71); k.shell(15,4,4,y,8,8,3); k.plate(72,4,4,y+9,8,8); k.roof(320,4,4,y+10,8,8) }`,
  people:`Available people include merchant, maker, visitor, host, elder, guard, smith, ranger, sentry. Each includes four real parts. search_bricks with figures=true gives exact leg, torso, head and headwear options. Use k.person('person:legsID:torsoID:headID:hairID',x,z,y,r). Allow 2×1 stud feet, one stud around for hair, arms and toes, and 15 plates clear above. Facing is +z at r=0. Leave space to lift out. Other assemblies include glazed:70, tall:19, lattice:70, door:70, flag:4 and drawbridge. Use search_bricks to verify exact variants. Slopes descend toward +z at r=0. Some curved corners and leaves reserve clearance. Electronic lighting is simulated only.`,
  review:`Keep the owner's private link open. check_build runs the actual modules and reports the total physical components, connected groups, weak single-stud branches of eight or more parts, insertion sequence, dimensions, sections and US cents. It is normal to be below the target mid-build. When a build fails, the report lists every missing color and the first misplaced bricks in each file. Fix all of them in one round. Fix syntax, unsupported parts, collisions, disconnected groups and weak joints before finishing. Use look with front, back, home, top, a saved shot, or custom center and offset for details. To see inside, use below (a plate level) or sections. Never write a temporary module to cut the model open or to test colors, since the owner watches the live preview. The image is the model only. Inspect the silhouette, blind walls, impossible access, uneven water and every main scene. Correct them. With a reference, compare every feature from its camera, as the topic reference describes. Check day and dusk if lit. list_parts returns paginated component quantities, including parts inside people and kits. finish_set requires a passing check of the current revision and one connected assembly. If the layout has features, it also needs a look at the whole model in this revision and match, a verdict for each. These are yours to give. Do not ask the owner. Verify manually for balance, stressed connections, movement, grip and real inventory before ordering.`,
  revisions:`get_status gives the latest files, revision, owner's link, and the layout with its features and budgets. Call it first when the conversation has been shortened. Always pass the last known base when writing. read_assembly returns prior revisions, write_assembly with edits changes a few lines, with restore and about returns a previous version to service. remove:true deletes one file. Revision conflicts require re-reading. A failed build leaves the last good model on screen. Seeded projects include the owner's manual changes as the starting point. Use inspect_bricks with a small region, look, or k.pieces() and filter by coordinates. Preserve unrelated work. For a seeded project do not lay another foundation. Replace affected assemblies, recolor or add features. For a request to modify an already finished project, use another module or update an existing one, check again and finish again. A new layout approval is only for a change of the overall plan that the owner asked for. Never start one on your own during a build.`,
}
