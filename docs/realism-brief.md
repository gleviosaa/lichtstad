# LICHTSTAD — Comprehensive Photorealism and Living World Overhaul

I want you to perform a comprehensive visual, environmental, animation, and world simulation overhaul of our existing game, **Lichtstad**, the open-world puzzle adventure set in a geographically accurate, 1:1 recreation of Eindhoven, Netherlands.

My ultimate goal is for the player to feel as if they are genuinely walking, cycling, exploring, and living inside real-life Eindhoven.

I want the game to move as far toward photorealism as technically possible within our existing architecture. Every aspect of the world should contribute to this feeling, including buildings, streets, people, vehicles, bicycles, vegetation, water, lighting, weather, atmospheric conditions, physics, animations, sounds, and the behavior of the city itself.

The world should feel alive even when the player stands completely still and does nothing.

This is a full implementation request. Investigate, develop, integrate, test, visually inspect, and continuously improve everything described below.

---

# 1. Overall artistic direction

Use the following games as visual quality and environmental realism references.

- **Red Dead Redemption 2** — Natural environments, atmospheric depth, weather, lighting, environmental storytelling, and believable character behavior.
- **Cyberpunk 2077** — Urban density, material quality, nighttime illumination, reflections, pedestrians, and environmental detail.
- **Microsoft Flight Simulator** — Geographic accuracy, atmospheric rendering, cloud formations, and real-world scale.
- **Forza Horizon 5** — Vehicle materials, environmental reflections, vegetation, road surfaces, and natural lighting.
- **The Last of Us Part II** — Environmental craftsmanship, surface imperfections, character animation, and believable physical interactions.
- **Watch Dogs 2** — Contemporary city life, pedestrian activities, traffic, and urban simulation.
- **Kingdom Come: Deliverance II** — Natural vegetation, environmental immersion, and convincing human movement.

Use these as quality references while creating original assets and maintaining Lichtstad's own identity.

The target aesthetic is **contemporary, realistic European urban life with a subtle layer of mystery and magical realism connected to Eindhoven's relationship with light**.

Avoid the following visual characteristics throughout the entire game.

- Low-poly appearances
- Minecraft-like geometry
- Cartoon proportions
- Plastic-looking materials
- Oversaturated colors
- Perfectly clean surfaces
- Identical repeating buildings
- Visibly procedural environments
- Mannequin-like characters
- Empty streets
- Unnaturally symmetrical environments
- Flat lighting
- Excessive bloom
- Artificial cinematic filters
- Floating objects
- Generic American-style urban environments
- Unnecessary futuristic architecture
- Obvious placeholder assets
- Excessive visual effects used to hide low-quality geometry

Every screenshot should look like a believable moment in a real Dutch city.

---

# 2. First investigate the existing project

Before implementing changes, thoroughly inspect the existing project, particularly the following systems.

- Three.js and WebGL rendering architecture
- TypeScript and Vite project structure
- Existing custom GLSL shaders
- HDR rendering pipeline
- Atmospheric scattering
- Volumetric clouds
- Ambient occlusion
- Shadow rendering
- Reflections
- Exposure adaptation
- Procedural building generation
- Terrain and geographic data
- Character generation and animation
- Vehicle generation
- Pedestrian and traffic simulation
- Water rendering
- Existing performance optimization
- World streaming
- Camera and player physics

Pay particular attention to these directories and files.

- `src/render/`
- `src/world/`
- `src/game/`
- `src/core/audio.ts`
- `src/render/pipeline.ts`
- `src/render/material.ts`
- `src/render/atmosphere.ts`
- `src/render/shadows.ts`
- `src/world/facade.ts`
- `src/world/cars.ts`
- `src/world/water.ts`
- `src/game/people.ts`
- `src/game/traffic.ts`
- `src/game/hero.ts`
- `src/game/camera.ts`
- `src/game/tuner.ts`

Understand what is already implemented, identify the visual limitations, and determine whether each system should be improved, extended, or replaced.

Preserve working systems whenever appropriate. Avoid rebuilding existing functionality unnecessarily.

Take baseline screenshots before making major changes. Use them later for genuine before-and-after comparisons.

Do not assume that a feature looks realistic simply because its implementation exists. Evaluate the actual rendered result.

---

# 3. Real-world Eindhoven accuracy

The city must retain its geographical identity.

Research real-world photographs, architectural references, street layouts, aerial imagery, and publicly available geographic information about Eindhoven.

Use appropriately licensed assets and data.

Preserve and improve the existing geographic systems based on 3DBAG, AHN, BGT, OpenStreetMap, municipal tree data, and existing aerial imagery.

Maintain the following.

- Accurate building footprints
- Correct building heights
- Realistic roof geometry
- Authentic road widths
- Real intersection layouts
- Actual bicycle infrastructure
- Correct water boundaries
- Accurate terrain elevation
- Authentic urban density
- Real landmark proportions
- Correct relationships between neighborhoods

Each neighborhood should have a distinct visual identity.

### Eindhoven Centrum

- Busy pedestrian streets
- Shopping windows
- Restaurants and cafés
- Outdoor terraces
- Dense bicycle parking
- Commercial signage
- Contemporary architecture
- Older brick façades
- Public squares
- Street performers where appropriate
- Busy intersections
- Realistic retail interiors visible through windows

### Strijp-S

- Industrial architecture
- Former Philips factory buildings
- Exposed structural elements
- Industrial pipes
- Contemporary loft developments
- Creative workspaces
- Concrete and brick materials
- Industrial windows
- Modern restaurants
- Urban vegetation
- Authentic industrial infrastructure

### Residential neighborhoods

- Dutch terraced houses
- Different construction periods
- Small front gardens
- Individual front doors
- Hedges and fences
- Parked family cars
- Bicycle storage
- Waste containers
- Children’s outdoor toys
- Residential street furniture
- Curtains, plants, and furniture visible through windows

### TU/e campus

- Contemporary academic architecture
- Students walking and cycling
- Bicycle parking areas
- Campus paths
- Glass and concrete structures
- Green spaces
- Outdoor seating
- Academic signage

### Parks and natural environments

- Dense vegetation
- Irregular walking paths
- Natural water edges
- Wildlife
- Joggers
- Dog walkers
- Families
- Realistic soil and grass
- Changes in vegetation density
- Quiet areas away from traffic

Avoid making Eindhoven look like Amsterdam, Rotterdam, an American suburb, or a generic procedurally generated European city.

---

# 4. Buildings, houses, and architecture

Buildings are one of the most important parts of this overhaul.

Replace any remaining simplistic, box-like appearance with convincing architectural geometry.

## 4.1 Building geometry

Implement or improve the following.

- Correct architectural proportions
- Recessed windows
- Window frames with physical thickness
- Window sills
- Individual glass panels
- Recessed entrances
- Door frames
- Door handles
- Mail slots
- House numbers
- Entrance lights
- Rain gutters
- Downpipes
- Roof tiles
- Roof ridges
- Chimneys
- Roof windows
- Dormers
- Solar panels
- TV antennas
- Satellite dishes where appropriate
- Balcony railings
- Exterior staircases
- Ventilation systems
- Air-conditioning units
- Structural beams
- Foundation details
- Expansion joints
- Architectural trim
- Drainage systems

Avoid perfectly sharp edges. Add physically believable bevels and edge highlights where they matter.

Buildings should have thickness, depth, and construction logic.

## 4.2 Architectural variety

Generate buildings according to their actual geographic context, construction period, size, and purpose.

Include realistic variation among the following.

- Traditional Dutch brick houses
- Pre-war terraced houses
- Post-war residential buildings
- Modern townhouses
- Apartment complexes
- Detached houses
- Semi-detached houses
- Office buildings
- Retail buildings
- Industrial warehouses
- Converted factories
- Educational facilities
- Churches
- Parking garages
- Hotels
- Restaurants
- Contemporary residential towers

Neighboring houses belonging to the same development should share architectural characteristics while retaining individual details.

## 4.3 Window realism

Windows must stop looking like flat colored rectangles.

Implement convincing glass materials featuring the following.

- Fresnel reflections
- Environment reflections
- Sky reflections
- Roughness variation
- Subtle tint variation
- Interior depth
- Curtains
- Blinds
- Window plants
- Interior furniture silhouettes
- Interior lighting
- Occasional dirt
- Rain droplets during wet weather
- Different levels of transparency

Use interior mapping, parallax techniques, simplified interior geometry, or another efficient solution.

At night, buildings should have varied patterns of illuminated and dark windows based on building type, occupancy, and time.

Avoid illuminating every window identically.

## 4.4 Building aging

Introduce realistic imperfections based on material, age, exposure, and location.

- Brick discoloration
- Weathered mortar
- Water stains
- Moss near foundations
- Dirt accumulation
- Rust around metal fixtures
- Small cracks
- Faded paint
- Staining beneath windows
- Roof weathering
- Repairs and patches
- Drainage streaks
- Subtle graffiti where appropriate

Keep Eindhoven's generally maintained appearance. Avoid making every building look abandoned or damaged.

---

# 5. Landmark reconstruction

Give special attention to every important story location.

- 18 Septemberplein
- Lichttoren
- Klokgebouw
- De Witte Dame
- Eindhoven Centraal
- Sint-Catharinakerk
- TU/e
- Genneper Watermolen
- Hovenring
- Van Gogh-Roosegaarde bicycle path
- Van Abbemuseum
- Karpendonkse Plas
- Evoluon
- Philips Stadion
- Other existing landmarks

Research each landmark individually.

Improve its silhouette, dimensions, materials, windows, structural elements, surrounding infrastructure, vegetation, signage, and nighttime lighting.

For example, Evoluon should have convincing curved architecture, structural supports, glazing, surrounding grounds, and recognizable real-world proportions.

Sint-Catharinakerk should have detailed Gothic architectural features, towers, stonework, stained glass, arches, and appropriately complex geometry.

Eindhoven Centraal should feel like an active transportation hub with buses, passengers, bicycle parking, station signage, entrances, and surrounding infrastructure.

The Hovenring should have believable suspension cables, structural joints, realistic road infrastructure underneath, and convincing nighttime illumination.

Landmarks should remain recognizable from a distance and hold up when examined from a few meters away.

Preserve all existing puzzle interactions, climbing routes, collision geometry, progression requirements, and story mechanics.

---

# 6. Physically based materials and textures

Upgrade all materials throughout the entire game.

Develop a consistent physically based rendering workflow supporting the following where appropriate.

- Albedo
- Normal maps
- Roughness
- Metalness
- Ambient occlusion
- Height information
- Displacement
- Parallax mapping
- Clearcoat
- Transmission
- Subsurface scattering approximations
- Environment reflections
- Micro-surface imperfections

Use high-quality, legally usable scanned materials and realistic procedural materials.

Potential asset resources include Poly Haven, ambientCG, and other appropriately licensed libraries.

Verify the license of every external asset and maintain an attribution manifest.

Create convincing materials for the following.

| Material | Required visual characteristics |
|---|---|
| Dutch brick | Individual bricks, mortar depth, color variation, weathering |
| Asphalt | Aggregate, patches, cracks, tire wear, roughness |
| Concrete | Pores, seams, stains, subtle color differences |
| Glass | Thickness, reflection, transparency, dirt |
| Painted metal | Edge wear, roughness, subtle scratches |
| Steel | Metallic reflections, oxidation, brushed surfaces |
| Wood | Grain, aging, moisture response |
| Roof tiles | Individual tile structure, overlap, weathering |
| Rubber | Matte response, tread, wear |
| Fabric | Weave, folds, material-specific highlights |
| Skin | Natural color variation, soft light response |
| Soil | Organic irregularities, pebbles, moisture |
| Grass | Blade variation, translucency, density changes |
| Stone | Surface relief, natural variation, edge imperfections |
| Water | Depth, refraction, reflection, movement |

Eliminate visible texture repetition using texture blending, stochastic sampling, macro variation, decals, and appropriate world-space mapping.

Maintain consistent real-world texture scale.

A brick should appear brick-sized. A paving stone should appear paving-stone-sized.

---

# 7. Roads, pavements, and infrastructure

Roads should look like real surfaces constructed, repaired, and used over many years.

## 7.1 Road surfaces

Improve the following.

- Asphalt grain
- Road repairs
- Resurfaced sections
- Cracks
- Expansion seams
- Tire marks
- Subtle oil stains
- Drainage patterns
- Surface roughness
- Slight elevation differences
- Road camber
- Speed bumps
- Potholes where appropriate
- Utility covers
- Rainwater accumulation

## 7.2 Dutch bicycle infrastructure

Cycling is essential to Eindhoven's identity.

Include accurate and believable infrastructure.

- Red asphalt cycle lanes
- Separated cycle paths
- Bicycle crossings
- Bicycle-specific traffic lights
- Bicycle lane symbols
- Directional arrows
- Bicycle parking racks
- Bicycle tunnels
- Bicycle bridges
- Raised crossings
- Priority markings
- Physical separation from car traffic
- Bicycle waiting areas

## 7.3 Pavements

Create convincing pedestrian surfaces.

- Dutch paving bricks
- Rectangular concrete tiles
- Cobblestones
- Curbs
- Lowered curbs
- Drainage channels
- Tactile paving
- Different paving patterns
- Slightly displaced tiles
- Weeds between pavement gaps
- Repairs
- Dirt accumulation around edges
- Wheelchair-accessible transitions

## 7.4 Road markings and signage

Implement authentic Dutch and European infrastructure.

- Correct traffic signs
- Dutch road typography
- Realistic lane widths
- Stop lines
- Zebra crossings
- Yield triangles
- Bus lanes
- Parking markings
- Speed-limit signs
- Direction signs
- Street-name signs
- Traffic-light poles
- Bollards
- Guardrails
- Reflective road markings
- Road construction markings where appropriate

Road markings should have slight wear and react realistically to headlights and rain.

---

# 8. Street furniture and environmental details

Increase the density of meaningful environmental details substantially.

Add contextually appropriate objects such as the following.

- Benches
- Public waste bins
- Recycling containers
- Underground waste collection points
- Streetlights
- Bicycle racks
- Parked bicycles
- Electric vehicle chargers
- Parking meters
- Bus shelters
- Bus stop signs
- Timetable displays
- Public information boards
- Advertising panels
- Utility cabinets
- Electrical boxes
- Traffic-control cabinets
- Fire hydrant indicators
- Manhole covers
- Drainage grates
- Bollards
- Fences
- Flowerpots
- Planters
- Café tables
- Café chairs
- Parasols
- Restaurant menus
- Shopping displays
- Delivery crates
- Construction fences
- Scaffolding
- Traffic cones
- Outdoor heaters
- Public art
- Mailboxes
- Garden furniture
- Small sheds
- Flags
- Banners

Objects must be placed logically.

A bench should face something meaningful. A bin should be reachable. Bicycle racks should contain varied bicycles. A restaurant terrace should connect to a restaurant.

Avoid randomly scattering objects without considering their purpose.

Every object must make proper contact with the ground, have appropriate shadows, and respect pedestrian and vehicle paths.

---

# 9. Vegetation, trees, and natural environments

Completely eliminate artificial-looking vegetation.

## 9.1 Trees

Use the existing Eindhoven tree-location and species data wherever possible.

Improve trees with the following.

- Accurate species silhouettes
- Natural trunk tapering
- Irregular branching
- Bark displacement
- Branch intersections
- Realistic canopy volume
- Individual leaf clusters
- Multiple leaf orientations
- Translucent leaves
- Backlighting
- Internal canopy shadows
- Different growth stages
- Dead branches
- Natural asymmetry
- Exposed roots
- Moss and lichen where appropriate

Avoid spherical green canopies, cylindrical trunks, obvious cross-plane foliage, and identical tree silhouettes.

Nearby trees should have detailed three-dimensional structures. Distant trees should transition smoothly into optimized representations.

## 9.2 Grass and ground vegetation

Implement realistic ground cover.

- Individual grass blades
- Different grass heights
- Varying density
- Mixed green and dry patches
- Small flowers
- Dandelions
- Wild plants
- Weeds
- Fallen leaves
- Twigs
- Small stones
- Bare soil
- Trampled pathways
- Recently cut grass
- Taller grass near water

Grass should respond naturally to wind, rain, lighting, and nearby movement where practical.

## 9.3 Seasonal variation

Develop a coherent seasonal system, or prepare the vegetation and material systems to support it.

- Spring blossoms and fresh foliage
- Summer greenery
- Autumn leaf colors and fallen leaves
- Winter bare branches and muted vegetation
- Frost or snow when appropriate

Seasonal changes should affect the entire environment consistently.

---

# 10. Lighting and global illumination

Lighting is one of the highest priorities of this entire project.

The objective is physically believable light interacting with the world.

Improve the existing rendering pipeline rather than stacking unrelated post-processing effects on top of it.

## 10.1 Sunlight

Implement or refine the following.

- Physically plausible sunlight intensity
- Realistic solar positioning for Eindhoven
- Seasonal sun angles
- Morning and evening color temperatures
- Natural shadow lengths
- Soft atmospheric sunlight
- Cloud-dependent sunlight intensity
- Sunlight penetrating foliage
- Window shadows
- Natural highlights on wet surfaces

Sunlight should feel like it comes from an actual sun with an appropriate angular size and atmospheric response.

## 10.2 Indirect lighting

Develop an efficient approximation of global illumination suitable for the existing browser-based engine.

Investigate the most appropriate combination of the following.

- Image-based lighting
- Irradiance probes
- Light probes
- Screen-space global illumination
- Baked or precomputed lighting
- Local ambient lighting
- Directional ambient occlusion
- Approximate color bleeding
- Environment-dependent indirect light

A person standing beside a red brick wall should receive subtle warm reflected light.

A narrow street should feel darker and more enclosed than an open square.

Underpasses should have believable darkness and reflected illumination.

## 10.3 Shadows

Improve shadow quality across every scale.

- Cascaded shadow maps or suitable alternatives
- Contact shadows
- Soft shadow filtering
- Distance-dependent penumbra
- Accurate vegetation shadows
- Character shadows
- Vehicle shadows
- Shadows beneath small objects
- Dynamic cloud shadows
- Interior shadows
- Self-shadowing

Eliminate shadow acne, detached shadows, shimmering, sudden transitions, and visibly inconsistent shadow resolution.

Every object should feel physically grounded.

## 10.4 Night lighting

Nighttime Eindhoven should be visually compelling and believable.

Include the following.

- Warm residential windows
- Cooler office lighting
- Streetlight illumination
- Shop windows
- Restaurant lighting
- Vehicle headlights
- Brake lights
- Traffic signals
- Bicycle lights
- Illuminated advertisements
- Station lighting
- Architectural landmark lighting
- Subtle light pollution
- Reflections on wet pavement
- Localized darkness in parks

Light sources should illuminate nearby surfaces and objects where appropriate.

Avoid excessive bloom and uniformly bright nighttime scenes.

Integrate lighting with the existing story about Eindhoven losing its light. As the player restores filaments, the city should progressively regain illumination in a visually meaningful way.

---

# 11. Sky, clouds, air, and atmospheric realism

The air itself should contribute to the feeling of realism.

## 11.1 Sky rendering

Improve the existing atmospheric scattering system.

- Physically plausible Rayleigh scattering
- Mie scattering
- Atmospheric absorption
- Natural horizon gradients
- Accurate daylight colors
- Golden-hour transitions
- Blue-hour transitions
- Realistic twilight
- Moon illumination
- Stars with appropriate visibility
- Urban light pollution
- Different atmospheric visibility conditions

Avoid permanently bright blue skies.

Represent the frequently cloudy and changeable atmosphere of the Netherlands.

## 11.2 Volumetric clouds

Create convincing clouds with the following.

- Three-dimensional depth
- Multiple cloud layers
- Internal light scattering
- Soft edges
- Self-shadowing
- Varying density
- Wind-driven movement
- Slowly evolving formations
- Cloud shadows on the ground
- Natural openings in overcast skies

Support different cloud conditions.

- Clear
- Partly cloudy
- Broken clouds
- Overcast
- Heavy rain clouds
- Storm clouds
- Low clouds

Cloud formations must influence lighting throughout the entire world.

## 11.3 Atmospheric perspective

Objects should gradually lose contrast, saturation, and fine detail with distance according to actual atmospheric conditions.

Implement realistic variations of the following.

- Humidity
- Distance haze
- Morning mist
- Ground fog
- Fog near water
- Light fog between buildings
- Sun shafts through trees
- Light scattering around lamps
- Reduced visibility during rain

Avoid using dense fog simply to hide unfinished distant geometry.

## 11.4 Airborne particles

Use subtle, context-sensitive airborne effects.

- Dust illuminated by sunlight
- Pollen during spring
- Small insects near vegetation
- Falling leaves
- Windblown debris
- Fine rain mist
- Water spray
- Occasional visible breath during cold weather

These effects should be restrained, localized, and physically motivated.

---

# 12. Dynamic weather system

Develop a connected weather simulation that affects the appearance and behavior of everything in the world.

Weather transitions should happen gradually.

Support at least the following conditions.

- Clear weather
- Light clouds
- Heavy overcast
- Light drizzle
- Moderate rain
- Heavy rain
- Thunderstorms
- Morning fog
- Windy conditions
- Cold weather

## Rain

Rain should include the following.

- Wind-dependent rainfall direction
- Different droplet sizes
- Localized splashes
- Raindrops hitting water
- Wet road surfaces
- Gradual darkening of materials
- Water accumulation
- Puddles
- Roof runoff
- Drainage effects
- Tire spray
- Wet clothing
- Wet vegetation
- Reduced visibility
- Window droplets

Prevent rain from falling through roofs, bridges, shelters, and indoor spaces.

Wetness should accumulate and dry gradually according to weather, exposure, sunlight, and material properties.

After rainfall, parts of the city should remain wet while others dry.

## Wind

Create a shared wind system that influences the following consistently.

- Clouds
- Trees
- Grass
- Bushes
- Flags
- Clothing
- Hair
- Rain direction
- Water surfaces
- Falling leaves
- Airborne particles

Include gusts, turbulence, and partial shelter between buildings.

Different materials and objects should react according to their size, flexibility, and weight.

## Weather-dependent behavior

Weather must also affect city life.

- Pedestrians opening umbrellas
- People moving toward shelters
- Cyclists wearing rain jackets
- Cars using headlights and windshield wipers
- Vehicles slowing during heavy rain
- Fewer people sitting outdoors
- Reduced pedestrian density during severe weather
- People avoiding large puddles

---

# 13. Water, rivers, ponds, and reflections

Overhaul water rendering across the entire city.

Pay special attention to the Dommel, Genneper Watermolen, Karpendonkse Plas, canals, ponds, and smaller waterways.

## Water rendering

Implement or improve the following.

- Physically plausible Fresnel reflections
- Planar reflections where appropriate
- Screen-space reflections with robust fallbacks
- Depth-dependent absorption
- Refraction
- Underwater visibility
- Water turbidity
- Natural color variation
- Wind-driven waves
- Small overlapping ripples
- Flow direction
- Shoreline depth gradients
- Surface tension near edges
- Sun glitter
- Reflected clouds
- Reflected buildings
- Reflected vegetation
- Nighttime reflections

Different types of water should behave differently.

A river should flow. A sheltered pond should have calmer water. A lake should have wind-dependent waves. Water near a functioning mill should show turbulence.

## Water interaction

Add convincing reactions to the following.

- Player entering water
- Swimming
- Jumping into water
- Falling objects
- Rain droplets
- Ducks moving across the surface
- Wind gusts
- Water flowing around obstacles

Include appropriate splashes, wakes, expanding ripples, and foam where physically justified.

## Shorelines

Water boundaries should feature natural transitions.

- Reeds
- Mud
- Wet soil
- Rocks
- Aquatic plants
- Moss
- Algae
- Submerged vegetation
- Fallen branches
- Retaining walls
- Damp concrete

Eliminate sharp, artificial intersections between water and terrain.

Preserve the visibility and accuracy of all reflection-based puzzles, particularly the Karpendonkse Plas puzzle, on every graphics setting.

---

# 14. Human characters and NPC appearance

This is a major priority.

All characters should look and move like believable human beings.

Improve the existing MakeHuman-based character system and animation pipeline substantially. Use higher-quality compatible assets where necessary.

## 14.1 Human anatomy

Implement convincing human proportions.

- Natural head-to-body ratios
- Correct shoulder widths
- Anatomically believable arms and legs
- Realistic hands
- Individual fingers
- Defined facial structure
- Natural necks
- Different body types
- Realistic posture
- Natural joint deformation
- Appropriate muscle and fat distribution

Avoid mannequin bodies, rigid limbs, oversized heads, simplified facial features, and identical silhouettes.

## 14.2 Character diversity

Populate Eindhoven with a believable variety of residents and visitors.

Include variation in the following.

- Age
- Height
- Body shape
- Skin tone
- Facial structure
- Hairstyles
- Hair colors
- Facial hair
- Clothing
- Walking style
- Posture
- Accessories
- Occupation
- Mobility
- Personal behavior

Represent students, office workers, elderly residents, families, tourists, cyclists, construction workers, delivery workers, shop employees, joggers, and other everyday city residents.

Avoid visibly repeating the same handful of character models.

Use deterministic character variation so individuals retain their appearance while they remain relevant to the player.

## 14.3 Faces and skin

For nearby characters, improve the following.

- Skin shading
- Subtle subsurface scattering approximation
- Facial color variation
- Skin roughness
- Natural lips
- Eyebrows
- Eyelashes
- Eye reflections
- Eye moisture
- Blinking
- Eye movement
- Facial expressions
- Natural teeth
- Age-related details
- Facial asymmetry

Characters should look toward the person they are speaking with and react naturally to their surroundings.

Avoid blank expressions and permanently forward-facing eyes.

## 14.4 Hair

Create convincing hair using efficient geometry, hair cards, anisotropic shading, or other appropriate techniques.

Include varied hairstyles with natural volume, hairlines, highlights, and movement.

Avoid solid helmet-like hair.

## 14.5 Clothing

Clothing should have convincing material response, thickness, folds, seams, and movement.

Include contemporary Dutch and European clothing.

- Jeans
- Jackets
- Raincoats
- Hoodies
- Sweaters
- T-shirts
- Business clothing
- Dresses
- Winter coats
- Scarves
- Sneakers
- Boots
- Sportswear
- Cycling clothing
- Backpacks
- Handbags
- Shopping bags
- Umbrellas
- Glasses
- Hats

Clothing choices should respond to weather, season, location, and occupation.

Prevent clothing from visibly intersecting the body.

Give named story characters, particularly Nel, a higher level of facial and clothing detail.

---

# 15. Human animation and movement

Realistic human movement is as important as realistic character models.

Develop a convincing animation system with appropriate blending, inverse kinematics, and procedural adjustments.

## Locomotion

Include varied and realistic animations for the following.

- Standing
- Slow walking
- Normal walking
- Fast walking
- Jogging
- Running
- Sprinting
- Starting movement
- Stopping
- Turning
- Stepping backward
- Walking sideways
- Climbing stairs
- Descending stairs
- Stepping onto curbs
- Walking uphill
- Walking downhill
- Sitting
- Standing up
- Cycling
- Mounting bicycles
- Dismounting bicycles
- Swimming
- Jumping
- Landing
- Climbing

Characters should transfer weight naturally.

Feet should make convincing contact with the ground.

Synchronize walking and running animation speed with actual movement speed.

Implement foot placement and terrain adaptation to eliminate sliding, hovering, and legs passing through surfaces.

## Idle animations

Characters should continue to behave naturally while stationary.

- Breathing
- Shifting weight
- Looking around
- Checking phones
- Adjusting clothing
- Scratching their head
- Folding arms
- Stretching
- Checking watches
- Adjusting backpacks
- Talking
- Laughing
- Yawning
- Looking at traffic
- Waiting for friends

Use varied animation timing so characters do not move in synchronization.

## Interaction animations

Implement appropriate physical interactions.

- Opening doors
- Sitting on benches
- Holding coffee cups
- Carrying bags
- Using phones
- Pushing strollers
- Walking dogs
- Unlocking bicycles
- Parking bicycles
- Boarding buses
- Talking in groups
- Pointing toward objects
- Picking up and placing objects

Hands should align with objects whenever visible.

---

# 16. NPC intelligence and living city simulation

NPCs must have believable purposes.

They should feel like individuals going about their daily lives independently of the player.

## Daily routines

Develop a lightweight simulation of daily activities.

Examples include the following.

- Residents leaving home in the morning
- Students cycling toward TU/e
- Office workers commuting
- People buying groceries
- Customers entering shops
- Workers taking lunch breaks
- Families visiting parks
- People sitting at cafés
- Commuters arriving at Eindhoven Centraal
- People walking dogs
- Evening restaurant visitors
- Residents returning home
- Reduced activity late at night

Use time of day, weather, neighborhood, and day type to influence population density and behavior.

## Navigation

NPCs should understand their environment.

- Follow sidewalks
- Use pedestrian crossings
- Respect traffic signals
- Avoid obstacles
- Navigate around parked bicycles
- Avoid other pedestrians
- Walk around the player
- Avoid walking through buildings
- Avoid standing inside objects
- Use appropriate paths
- Choose believable destinations

Groups should move together while maintaining natural spacing.

## Social behavior

Include believable interactions.

- Friends walking side by side
- Small groups talking
- Couples walking together
- People greeting each other
- Pedestrians waiting at crossings
- People sitting together
- Customers waiting in queues
- People watching street activities
- Cyclists communicating through gestures
- Occasional conversations

## Reactions to the player

NPCs should have subtle and appropriate reactions.

- Looking briefly at an approaching player
- Moving aside
- Reacting to a bicycle bell
- Avoiding collisions
- Reacting to unusual nearby activity
- Looking at restored landmarks
- Responding to nearby environmental events

Avoid making every NPC constantly stare at or follow the player.

## Population density

Population should vary logically across the city.

Eindhoven Centraal during commuting hours should feel busy. A residential street late at night should feel quiet. Parks should feel more populated during pleasant weather.

Prevent obvious NPC spawning, disappearing, teleportation, or constant recycling within the player's view.

---

# 17. Cars and vehicle visual realism

Perform a substantial overhaul of the existing procedural car system.

Vehicles must look like real contemporary vehicles found on Dutch roads.

## Vehicle variety

Include believable proportions and variety among the following.

- Compact hatchbacks
- Sedans
- Station wagons
- SUVs
- Crossovers
- Electric vehicles
- Small city cars
- Family cars
- Delivery vans
- Commercial vans
- Trucks
- Buses
- Taxis
- Motorcycles
- Scooters
- Emergency vehicles where appropriate

Use original or appropriately licensed vehicle designs.

## Exterior geometry

Improve vehicle details.

- Smooth body curvature
- Realistic panel geometry
- Panel gaps
- Door handles
- Side mirrors
- Headlight housings
- Taillight housings
- Grilles
- Bumpers
- Wheel arches
- Windshield wipers
- Window seals
- Roof rails
- Antennas
- Charging ports
- Exhaust systems where appropriate
- Brake discs
- Brake calipers
- Detailed wheels
- Tire sidewalls
- Tire tread
- Dutch-style fictional registration plates

Avoid vehicles that resemble rounded rectangular boxes.

## Vehicle materials

Implement convincing automotive materials.

- Multi-layer metallic paint
- Clearcoat reflections
- Fine metallic flakes
- Glass reflections
- Transparent windows
- Black rubber trim
- Chrome
- Painted plastic
- Matte plastic
- Realistic headlights
- Rubber tires
- Road dirt
- Subtle scratches
- Rain droplets
- Wet bodywork

Vehicle reflections should respond dynamically to buildings, trees, the sky, and surrounding lights.

## Vehicle interiors

Nearby vehicles should have visible interiors.

- Seats
- Headrests
- Steering wheels
- Dashboards
- Rear-view mirrors
- Interior door panels
- Drivers
- Occasional passengers

Moving vehicles should not appear to be driving themselves.

## Vehicle lighting

Implement functional lighting.

- Daytime running lights
- Low-beam headlights
- Brake lights
- Turn indicators
- Hazard lights
- Reverse lights
- Interior lighting
- License plate lighting

Headlights should produce believable illumination on roads and nearby objects, especially at night and during rain.

---

# 18. Traffic simulation and vehicle physics

Traffic must behave like real traffic.

Improve the existing road and traffic simulation.

## Driving behavior

- Smooth acceleration
- Progressive braking
- Realistic stopping distances
- Following distances
- Speed variation
- Lane discipline
- Appropriate turning radius
- Smooth intersection navigation
- Correct right-hand driving
- Yielding behavior
- Roundabout behavior
- Traffic-light compliance
- Pedestrian priority
- Bicycle-lane awareness
- Bus stop behavior
- Queuing
- Parking maneuvers
- Appropriate speed limits

Replace visibly synchronized citywide traffic-light behavior with coordinated, intersection-specific signal phases where appropriate.

Traffic should have natural variation without creating constant accidents or gridlock.

## Physical vehicle movement

- Wheels rotating according to speed and tire radius
- Front wheels steering correctly
- Suspension compression
- Subtle body roll
- Braking weight transfer
- Acceleration weight transfer
- Road surface response
- Realistic movement over speed bumps
- Correct ground contact
- Smooth movement over elevation changes

Vehicles should never visibly slide sideways through turns, float above roads, intersect buildings, or pass through other vehicles.

## Traffic density

Vary traffic based on location and time.

- Morning rush hour
- Afternoon school traffic
- Evening rush hour
- Weekend shopping traffic
- Quiet residential periods
- Reduced nighttime traffic

Ensure traffic remains compatible with puzzle routes and player movement.

---

# 19. Bicycles and cycling culture

Bicycles should be one of the most distinctive features of this game.

Eindhoven should feel like a Dutch city where cycling is part of everyday life.

## Bicycle variety

Include the following.

- Traditional Dutch city bicycles
- Omafiets bicycles
- Electric bicycles
- Cargo bicycles
- Bakfiets
- Racing bicycles
- Mountain bikes
- Folding bicycles
- Delivery bicycles
- Bicycles with child seats
- Bicycles with baskets
- Bicycles with panniers

## Bicycle geometry

Improve visible details.

- Thin metal frames
- Spokes
- Tires
- Chains
- Chain guards
- Pedals
- Cranks
- Brakes
- Brake cables
- Saddles
- Handlebars
- Bells
- Lights
- Reflectors
- Mudguards
- Locks
- Kickstands

## Cycling animations

- Correct pedal rotation
- Feet attached to pedals
- Hands attached to handlebars
- Natural seated posture
- Leaning into turns
- Steering adjustments
- Subtle body balance
- Coasting
- Braking
- Starting
- Stopping
- Placing a foot on the ground
- Mounting
- Dismounting

Cyclists should follow bicycle infrastructure, respect traffic rules, overtake naturally, and react to pedestrians and other cyclists.

Parked bicycles should look realistically arranged, including small variations in angle, handlebar position, leaning, accessories, and condition.

---

# 20. Public transportation

Improve public transportation as an important part of the living city.

## Buses

- Realistic Dutch bus proportions
- Detailed windows
- Visible passengers
- Drivers
- Seats
- Route displays
- Destination displays
- Opening and closing doors
- Interior lights
- Turn signals
- Bus stop interactions
- Boarding and departing passengers
- Realistic suspension
- Appropriate acceleration and braking

## Trains

Where the existing railway network permits, implement convincing train activity.

- Passenger trains
- Appropriate railway infrastructure
- Overhead electrical lines
- Railway signals
- Realistic tracks
- Station platforms
- Passenger activity
- Train lighting
- Arrival and departure behavior
- Train sounds
- Motion appropriate to railway speed

Use real-world transportation patterns as references without requiring live transportation APIs.

---

# 21. Wildlife and ambient life

Introduce believable wildlife that fits Eindhoven's environment.

- Ducks
- Geese
- Swans
- Pigeons
- Crows
- Small birds
- Butterflies
- Bees
- Dragonflies
- Dogs
- Cats
- Rabbits in appropriate areas
- Fish where visible

Give animals simple but believable behaviors.

- Birds landing on roofs
- Pigeons walking across squares
- Birds flying away when approached
- Ducks swimming in groups
- Waterfowl creating wakes
- Dogs following owners
- Cats resting in gardens
- Insects moving around plants
- Birds moving between trees

Avoid excessive animal density and repetitive animation loops.

Wildlife should add subtle life to the world.

---

# 22. Player character realism

The playable character should receive at least as much attention as NPCs.

Improve the existing hero model, materials, clothing, rigging, and animations.

Focus on the following.

- Anatomical accuracy
- Realistic skin
- Detailed clothing
- Natural facial appearance
- Hair
- Hands
- Shoes
- Accessories
- Equipment
- Clothing deformation
- Weight distribution
- Foot placement
- Interaction animations
- Environmental reactions

Walking, running, climbing, rolling, swimming, cycling, and gliding should demonstrate believable momentum and weight.

Preserve the existing movement abilities and puzzle functionality.

When the player carries or uses a story item, make the physical relationship between the hand and object convincing.

The player should visibly respond to environmental conditions such as rain, wind, water, and physical exertion.

---

# 23. Camera, vision, and visual perception

The camera should provide natural, immersive vision.

Improve the existing third-person camera, first-person puzzle views, close-up interactions, and cinematic camera transitions.

## Camera movement

- Smooth acceleration and deceleration
- Natural camera inertia
- Responsive mouse movement
- Appropriate collision detection
- Intelligent obstacle avoidance
- Smooth camera distance adjustment
- Natural shoulder positioning
- Stable horizon
- Subtle movement during walking
- Appropriate cycling camera behavior
- Smooth transitions between gameplay states

Avoid excessive camera shaking, sudden snapping, aggressive automatic rotation, and exaggerated head bobbing.

## Field of view

Provide an adjustable field of view with a realistic default suitable for the existing third-person perspective.

Maintain believable scale and perspective.

Avoid wide-angle distortion that makes streets, cars, and buildings look unnaturally stretched.

## Human eye adaptation

Improve exposure adaptation when moving between the following environments.

- Bright sunlight and shadow
- Indoor and outdoor spaces
- Tunnels and streets
- Darkness and illuminated areas
- Looking toward and away from the sun
- Nighttime streets and bright shop windows

Exposure changes should feel natural and stable.

Avoid abrupt brightness fluctuations.

## Depth of field

Use subtle depth of field during appropriate moments.

- Character conversations
- Close-up object inspection
- Puzzle interactions
- Cinematic sequences

Keep normal exploration sufficiently sharp for navigation and puzzle discovery.

## Additional optical effects

Implement restrained and configurable versions of the following where they improve realism.

- Motion blur
- Bloom
- Lens glare
- Sun glare
- Light diffraction
- Vignette
- Depth of field
- Color adaptation

Avoid heavy chromatic aberration, excessive film grain, permanent blur, artificial lens dirt, and aggressive cinematic color grading.

The game should feel like experiencing the world naturally through human vision.

---

# 24. Environmental physics and interactions

Make the environment feel physically connected.

Implement appropriate interactions such as the following.

- Grass bending under movement
- Bushes reacting to contact
- Water reacting to footsteps
- Leaves moving in the wind
- Footprints on suitable surfaces
- Wet footprints after leaving water
- Bicycle tires moving through puddles
- Small splashes
- Doors opening and closing
- Gates moving
- Flags responding to wind
- Loose objects reacting to contact
- Objects responding to gravity
- Appropriate collision responses
- Different surface friction
- Player movement adapting to terrain

Maintain consistent physical behavior across the world.

Avoid object clipping, floating props, impossible rotations, and movement that ignores momentum.

Ensure environmental interactions do not make puzzles impossible or introduce unnecessary obstacles.

---

# 25. Sound design and acoustic realism

Visual realism will be incomplete without believable sound.

Overhaul environmental audio and spatial sound using the existing audio architecture.

## City ambience

- Distant traffic
- Nearby passing cars
- Electric vehicle sounds
- Bicycle chains
- Bicycle bells
- Bus engines
- Train sounds
- Footsteps
- Conversations
- Café ambience
- Shopping streets
- Construction sounds
- Church bells
- Doors opening
- Traffic signals
- Distant city activity

## Natural ambience

- Wind through trees
- Rustling leaves
- Birds
- Water movement
- Rain
- Thunder
- Reeds moving
- Insects
- Ducks
- Flowing rivers

## Surface-dependent sounds

Footsteps and bicycle sounds should vary according to the surface.

- Asphalt
- Brick
- Concrete
- Metal
- Wood
- Grass
- Gravel
- Soil
- Shallow water
- Wet pavement

## Spatial acoustics

Implement or improve the following.

- Directional audio
- Distance attenuation
- Doppler effects
- Acoustic occlusion
- Tunnel reverberation
- Indoor acoustics
- Reflections between buildings
- Weather-dependent sound
- Smooth transitions between sound environments

A bus passing behind the player should sound like a bus physically passing behind them.

A park should become quieter as the player moves away from busy roads.

Preserve the clarity of sound-based puzzles, radio communication, and important story cues.

---

# 26. Story objects and magical realism

Preserve Lichtstad's unique identity as a puzzle adventure connected to Eindhoven's history of light.

The ordinary world should be grounded in realism, allowing supernatural elements to feel genuinely extraordinary.

Improve every important collectible and interactive object.

- Filaments
- Lanterns
- Radios
- Radio tubes
- Ceramic fuses
- Keys
- Tuning forks
- Mirrors
- Brass gears
- Bicycle dynamos
- Lenses
- Glass bulbs
- Puzzle mechanisms
- Treasure chests

Give these objects detailed geometry and physically believable materials.

A brass gear should look like machined brass. A glass bulb should have convincing thickness and reflections. A ceramic fuse should have believable ceramic and metal surfaces.

Magical lighting should interact with nearby objects.

When a filament activates, it should produce an appropriate combination of the following.

- Local illumination
- Reflected light
- Subtle particles
- Changes in nearby shadows
- Environmental reactions
- Atmospheric effects
- Sound
- Progressive restoration of city lighting

The restoration of Eindhoven's light should feel emotionally significant.

Avoid turning the entire city into a neon fantasy environment.

---

# 27. User interface and immersion

Improve the interface so it complements the realistic world.

Maintain a consistent visual language inspired by Eindhoven's industrial history, Philips-era technology, light, radio equipment, and contemporary Dutch design.

Improve the following.

- Main menu
- Pause menu
- Settings
- Inventory
- Journal
- Map
- Minimap
- Dialogue interface
- Interaction prompts
- Puzzle interfaces
- Notifications
- Loading screens
- Item inspection
- Objectives

Use high-quality typography, original icons, appropriate motion, and clear visual hierarchy.

Inventory items should have detailed visual representations of their actual in-game objects.

Maintain readability and accessibility.

Avoid excessive floating panels, generic template-like interfaces, oversized HUD elements, and unnecessary information covering the environment.

Provide an immersive HUD mode and preserve the existing ability to hide the interface.

---

# 28. Rendering quality and image stability

Investigate and improve the following rendering techniques where appropriate for the current engine.

- Physically based rendering
- HDR rendering
- Correct linear color workflow
- Filmic tone mapping
- Temporal anti-aliasing
- MSAA
- SMAA
- Temporal upscaling
- Anisotropic filtering
- Screen-space ambient occlusion
- Ground-truth ambient occlusion
- Contact shadows
- Cascaded shadow maps
- Environment mapping
- Reflection probes
- Screen-space reflections
- Planar reflections
- Volumetric lighting
- Volumetric clouds
- Atmospheric scattering
- Physically motivated fog
- Global illumination approximations
- Texture streaming
- Geometry streaming

Select techniques based on measured improvements and compatibility.

Do not enable expensive effects simply because they exist.

Eliminate or substantially reduce the following artifacts.

- Jagged edges
- Flickering
- Shimmering
- Texture crawling
- Z-fighting
- Shadow instability
- Reflection popping
- Temporal ghosting
- Visible LOD transitions
- Texture seams
- Repeated textures
- Color banding
- Transparent sorting problems
- Geometry disappearing
- Floating objects
- Sudden exposure changes
- Distant-object flickering

Pay particular attention to image stability while the player is moving, cycling, climbing, and rotating the camera.

The game must look good in motion as well as in screenshots.

---

# 29. Performance and scalability

This is an enormous 1:1 open-world city running in a browser. Manage performance intelligently.

Do not achieve realism by making the game unplayable.

Retain the existing TypeScript, Vite, and Three.js architecture unless a significant architectural change is genuinely necessary and justified.

Use efficient techniques such as the following.

- Instanced rendering
- GPU instancing
- Batched geometry
- Mesh optimization
- Frustum culling
- Occlusion culling
- Spatial partitioning
- Hierarchical levels of detail
- Smooth LOD transitions
- Impostors for distant objects
- Texture atlases
- KTX2/Basis compressed textures
- Mesh compression
- Worker-based processing
- Asynchronous asset loading
- Background streaming
- Object pooling
- Cached geometry
- Shared materials
- Shader optimization
- Adaptive resolution
- Distance-based animation updates
- Simplified distant NPC simulation
- GPU resource disposal

Prioritize visual quality based on what the player can actually perceive.

A character two meters away should have a detailed face. A character two hundred meters away does not need the same geometry or animation update frequency.

## Graphics presets

Implement configurable presets.

| Setting | Objective |
|---|---|
| Low | Stable gameplay on less powerful hardware |
| Medium | Balanced performance and realism |
| High | High-quality everyday gameplay |
| Ultra | Maximum practical visual realism |
| Custom | Individual control over graphics features |

Provide controls for the following.

- Render resolution
- Dynamic resolution
- Texture quality
- Shadow quality
- Reflection quality
- Water quality
- Vegetation density
- Tree quality
- Building detail
- View distance
- NPC density
- Traffic density
- Cloud quality
- Weather quality
- Ambient occlusion
- Anti-aliasing
- Motion blur
- Depth of field
- Field of view
- Bloom
- Exposure
- Frame-rate limit

Preserve and improve the existing automatic performance tuner.

Target a stable 60 FPS where hardware permits and maintain a usable 30 FPS fallback on less powerful supported devices.

Measure actual performance and report the tested hardware, resolution, settings, average frame rate, frame-time stability, memory consumption, and major bottlenecks.

Do not claim performance targets have been achieved without testing.

---

# 30. Asset quality requirements

If procedural generation cannot produce sufficient realism, use high-quality, appropriately licensed external assets.

Investigate suitable resources such as the following.

- Poly Haven
- ambientCG
- MakeHuman
- OpenGameArt
- Quaternius
- Sketchfab assets with suitable licenses
- Other high-quality CC0 or compatible asset libraries
- Original custom-generated models
- Photogrammetry-based assets with appropriate usage rights

Do not restrict the entire game to simple procedural geometry when higher-quality alternatives are available.

Use external assets selectively and maintain a consistent artistic direction.

Prefer actual three-dimensional geometry for objects the player can approach.

Avoid using flat photographs as substitutes for nearby buildings, humans, vehicles, or interactive objects.

Optimize all imported assets for real-time use.

Maintain a record of asset sources, licenses, modifications, and attribution requirements.

Do not introduce paid dependencies, paid assets, or services requiring ongoing API fees without explicit approval.

---

# 31. Preserve existing gameplay

This overhaul must preserve the existing game.

Do not remove or break the following.

- The 1:1 Eindhoven map
- Existing geographic data
- The thirteen-stage main story
- The twelve filaments
- Nel and existing story characters
- All existing puzzles
- Five optional mastery courses
- Both endings
- Walking
- Running
- Jumping
- Climbing
- Rolling
- Swimming
- Gliding
- Cycling
- Bicycle bell
- Inventory
- Journal
- Map
- Minimap
- Time-of-day system
- Save and progression systems
- Existing accessibility features
- Existing development shortcuts
- Current localization

Be particularly careful with the following puzzle mechanics.

- Light reflection
- Mirror positioning
- Sound detection
- Water distribution
- Timed bicycle routes
- Night-only puzzles
- Viewpoint alignment
- Reflections in water
- Climbing routes

Weather, NPCs, vegetation, traffic, shadows, and newly added objects must never unintentionally block essential puzzle interactions.

Maintain compatibility with existing saved games wherever possible.

---

# 32. Implementation strategy

Organize the work into coordinated phases.

If multiple development agents are available, use specialized parallel agents for independent systems. Establish clear ownership of files and integration responsibilities to prevent conflicting changes.

### Phase 1 — Baseline and technical assessment

- Inspect the existing architecture.
- Play the current game.
- Capture representative screenshots.
- Measure performance.
- Identify the largest visual weaknesses.
- Establish a consistent rendering and material standard.

### Phase 2 — Fundamental rendering improvements

- Lighting
- Materials
- Shadows
- Reflections
- Color management
- Anti-aliasing
- Atmospheric rendering
- Exposure

### Phase 3 — Environment and architecture

- Buildings
- Houses
- Landmarks
- Roads
- Pavements
- Street furniture
- Urban details
- Vegetation
- Terrain

### Phase 4 — Humans and animation

- Character models
- Faces
- Hair
- Clothing
- Player character
- Animation blending
- Inverse kinematics
- NPC variation
- Social behaviors
- Daily routines

### Phase 5 — Vehicles and transportation

- Cars
- Bicycles
- Buses
- Trains
- Vehicle materials
- Vehicle physics
- Traffic simulation
- Transportation behavior

### Phase 6 — Dynamic natural systems

- Water
- Weather
- Rain
- Wind
- Clouds
- Fog
- Wildlife
- Seasonal variation
- Environmental interaction

### Phase 7 — Immersion and presentation

- Camera
- Human vision
- Spatial audio
- Story lighting
- Puzzle objects
- User interface
- Environmental storytelling

### Phase 8 — Optimization and quality assurance

- Performance
- Memory
- Streaming
- Graphics settings
- Visual artifact removal
- Gameplay regression testing
- Final comparisons
- Refinement

Do not stop after completing the first phase or producing a development plan.

Continue implementing the remaining phases and integrate them into the playable game.

---

# 33. Mandatory visual testing

Use the existing screenshot tools, including `tools/shot.mjs` and `tools/ui-shot.mjs`, as well as actual browser gameplay testing.

Inspect rendered screenshots yourself after every significant improvement.

Test at minimum the following scenarios.

| Location or scenario | What to evaluate |
|---|---|
| 18 Septemberplein at midday | Urban density, building quality, pedestrians |
| Eindhoven Centraal during rush hour | Crowds, buses, bicycles, transportation |
| Strijp-S at sunset | Industrial architecture and lighting |
| Residential street | Houses, gardens, parked cars, environmental details |
| TU/e campus | Students, vegetation, modern architecture |
| Sint-Catharinakerk | Architectural geometry and materials |
| Hovenring at night | Structural detail, traffic, lighting |
| Karpendonkse Plas at sunrise | Water, reflections, mist, vegetation |
| Genneper Watermolen | Flowing water, vegetation, natural materials |
| Evoluon at dusk | Landmark accuracy and illumination |
| Van Gogh bicycle path at night | Story lighting and puzzle readability |
| City center during heavy rain | Wet surfaces, reflections, pedestrian behavior |
| Park during windy weather | Vegetation movement and wildlife |
| NPC conversation | Faces, eyes, clothing, animation |
| Vehicle at close range | Geometry, paint, interior, reflections |
| Cycling at speed | Camera stability, streaming, traffic behavior |
| Elevated viewpoint | Distant buildings, atmosphere, skyline |
| Indoor-to-outdoor transition | Exposure and lighting adaptation |

Test each important system from multiple distances.

- Extremely close range
- Normal gameplay distance
- Across a street
- Across a square
- From an elevated location
- From a long-distance viewpoint

Also test during movement.

A screenshot taken from one carefully selected angle is insufficient evidence of overall visual quality.

Run the existing TypeScript checks and production build. Verify that the actual built game works.

---

# 34. Acceptance criteria

Consider this overhaul successful only when the following conditions are satisfied.

- Eindhoven is immediately recognizable.
- Buildings have convincing architectural depth.
- Houses look individually inhabited.
- Streets feel naturally populated.
- People resemble real human beings.
- Characters move with believable weight and balance.
- NPCs have visible purposes and daily activities.
- Cars look convincing from close range.
- Vehicles move according to believable physical behavior.
- Cyclists look naturally connected to their bicycles.
- Roads look like real Dutch roads.
- Vegetation looks organic and varied.
- Water reacts convincingly to its surroundings.
- Weather affects the entire city consistently.
- Lighting changes naturally throughout the day.
- Nighttime environments remain atmospheric and navigable.
- Materials respond correctly to illumination.
- The atmosphere creates natural depth and distance.
- Objects feel physically grounded.
- Close-up environments hold up under inspection.
- Distant environments retain a convincing skyline.
- Movement remains visually stable.
- Existing puzzles remain playable.
- The game runs at an acceptable frame rate.
- There is a significant, immediately visible difference compared with the current version.

---

# 35. Final instructions

I am giving you creative and technical freedom to achieve the highest possible level of realism within the project's constraints.

Make independent decisions about implementation techniques, asset selection, optimization, and architectural improvements.

Be ambitious. If you identify opportunities to improve realism that I have not explicitly mentioned, implement them as well.

Do not limit your work to changing colors, increasing texture resolution, adding fog, adjusting shadows, or applying post-processing filters. This project requires substantial improvements to geometry, materials, animation, physical behavior, environmental systems, and world simulation.

Do not satisfy the requirements with placeholders, disconnected demonstrations, static mockups, or features that exist in code but have no meaningful visible effect in the actual game.

Continuously evaluate the result from the player's perspective.

Whenever you inspect a scene, ask yourself the following questions.

- What immediately reveals that this is a computer-generated environment?
- Which objects look artificial?
- Which materials react incorrectly to light?
- Which movements feel robotic?
- Which surfaces look too clean, flat, or repetitive?
- Which areas feel empty?
- What would exist here in real-life Eindhoven?
- What would a real person be doing here?
- How would this environment change during rain, wind, sunset, or nighttime?
- Does the environment remain convincing when the player approaches it?
- Does the world feel alive when the player stops moving?

Identify these weaknesses and iteratively improve them.

When finished, provide a complete summary of implemented improvements, actual before-and-after screenshots, performance measurements, remaining technical limitations, and instructions for launching the improved game.

**My ultimate expectation is that I can stand on a street in Lichtstad, watch people cycling past, hear conversations and distant traffic, see clouds moving overhead, observe sunlight reflecting from windows, watch cars stop at intersections, see trees moving in the wind, notice rain collecting on the pavement, and genuinely feel like I am standing somewhere in Eindhoven.**

The entire game should work toward creating that experience.
