# EvoFrame

A little pixel art world that lives in a photo frame on the wall.

The frame shows a tiny civilisation that keeps going on its own, all day, every day. A small band of wanderers turns up with nothing, works out how to make fire, names their town and slowly grows from the Stone Age all the way to the Future. Or they don't, and they freeze, get eaten by wolves or burn the place down. Then a new band arrives and it starts again.

You don't play it, you just watch it. Walk past in the morning and they're having breakfast round the fire, come home and there's a new house, a wedding, a bushfire or a raid going on. You can tap on people to see who they are and what they're up to, but that's about it.

It's built to run on a Raspberry Pi in a photo frame (a 1080p touch screen), but it runs fine in any browser on a PC too.

![A town going about its day](screenshots/village.png)

## What it does

- **Runs in real time.** A day in the game is a real day. The sun comes up and goes down when it does where you live, the moon has the right phase, and weekends are days off (no school).
- **Every world is different.** 5 environments: temperate woodland, boreal forest, coast, steppe and desert. Each has its own land, trees, house style, clothes and names.
- **Nine ages.** Stone, Bronze, Iron, Classical, Medieval, Industrial, Electric, Information and Future. Houses upgrade from lean-tos to huts, cottages, terraces, apartments and garden towers. Later on you get factories, power stations, trains, robots and rockets.
- **The people are people.** Everyone has a name, a family, traits and quirks, friends and people they can't stand. They fall in love, get married, have kids, get sick, get old and die. The town favourite gets a star. Some of them go a bit mad.
- **They learn things.** Each person has their own know-how (making fire, which plants are safe, tracking, fishing, building, healing, fire safety and more). They get better by doing things and pass it on when they talk to each other, tell stories or go to school. The first band has to work out how to make fire before anything else.
- **Jobs and work.** Gathering, hunting with thrown spears and bows, fishing, farming, building, mining, smelting, cooking, teaching and so on. On weekdays they go to work, kids go to school.
- **Things go wrong.** Wolves at night, bears, raiders, floods, bushfires, earthquakes, tornadoes, cyclones, tsunamis, sandstorms, sinkholes, meteors, droughts, plague, locusts, long winters. The longer a town lasts, the more trouble finds it, so most towns end somewhere around 60 to 120 days.
- **The camera follows the drama.** It wanders around on its own, following whoever's doing something interesting. If something kicks off near town, like a raid, wolves going after someone, a fire, a fight, a rescue in a flood or a sinkhole opening up, it swings straight over so you see the story as it happens.
- **Chronicle.** Everything that happens gets written down. Press H (or the scroll button) to search it, with tabs for achievements, deaths, family, building and danger.
- **Graphs.** Press G for graphs of the town over time and how everyone died. When a town dies out you get a summary of the whole run.
- **Saves itself.** It saves every 30 seconds. If the frame gets turned off or loses power, it plays through the time it missed in fast forward when it comes back on (up to 2 weeks, anything longer is skipped), then carries on.

## Screenshots

| | |
|---|---|
| ![Day one](screenshots/camp.png) The first morning, they've just got a fire going | ![Night](screenshots/night.png) Night time, everyone in bed |
| ![Winter](screenshots/winter.png) Winter in the boreal forest | ![Desert](screenshots/desert.png) A desert town under the mesas |
| ![Coast](screenshots/coast.png) The coast | ![Industrial](screenshots/industrial.png) Industrial age |
| ![Future](screenshots/future.png) A future town at dusk | ![Inspect](screenshots/inspect.png) Tap someone to see who they are and what they know |
| ![Tornado](screenshots/tornado.png) A tornado tearing through | ![Meteor](screenshots/meteor.png) A meteor strike |
| ![Chronicle](screenshots/chronicle.png) The chronicle | ![Graphs](screenshots/graphs.png) Graphs and stats |

### Out past the edge of town

Not everything is in the middle of town. Mines, quarries, factories, power stations, wind farms and the spaceport get built out on the edges, so it's worth having a look around.

| | |
|---|---|
| ![Mine](screenshots/mine.png) A mine shaft, with the tunnels the miners dig underneath | ![Industry](screenshots/outskirts_industry.png) A power station, clock tower and hospital on the edge of an electric age town |
| ![Wind farm](screenshots/outskirts_power.png) Wind turbines and an old windmill out on the steppe | ![Spaceport](screenshots/spaceport.png) The spaceport, with a rocket waiting on the pad |

`catalog.html` shows every building, animal and person on one page:

![Catalog](screenshots/catalog.png)

## Try it on your PC

No install needed. Download it and open `index.html` in Chrome (Edge and Firefox work too).

A few handy links (add them to the end of the address):

| Add this | What it does |
|---|---|
| `?fresh` | Starts a brand new random world |
| `?seed=1234&biome=boreal` | Starts a particular world. Biomes are temperate, boreal, coastal, steppe and arid |
| `?debug` | Opens with the debug panel showing |

## The camera

You don't need to touch it. The camera picks someone who's out and about in town and follows them for a minute or two. When they go inside, go to bed or head off out of town, it picks someone else. If everyone's asleep it sits on the middle of town.

When something big happens in or near town it cuts straight to it. Raiders, wolves going after people, a building on fire, someone on a rampage, a flood rescue, a meteor or a sinkhole. It only does this when it's close to town, not for every wolf wandering around out on the edges, so it doesn't keep jumping about for nothing. At high speeds it pulls back to show the whole town instead.

If you drag it somewhere yourself it leaves you alone for a minute and then goes back to following the action. Tap someone and it follows them. Press `C` to turn the auto camera off.

For a clean picture on the wall, the debug panel has **Hide menu buttons and HUD** and **Hide text pop-ups**. They're remembered when the frame restarts. The gear is still there in the top right corner (just invisible), so tap there to get the debug panel back.

## Controls

It's meant to be left alone, but:

- Tap or click a person, animal or building to see more about it. Drag or scroll to look around.
- `H` chronicle, `G` graphs
- `Space` pause, `1` to `8` speed (real time up to 24 game hours a second)
- `` ` `` or the gear button opens the debug panel
- `L` task labels, `B` need bars, `N` resource info, `C` auto camera, arrow keys to pan
- `R` goes back to the real clock, `S` saves

The debug panel is for testing. It has speed buttons, a button for every disaster and event, difficulty (easy, normal or hard), a terrain tool, a list of everyone in town and save/load/export.

### Set your location

It uses Cairns by default for sunrise and sunset. To change it, open the debug panel and put your latitude and longitude in the Lat and Lon boxes, then hit Apply.

## Putting it on a Raspberry Pi photo frame

I'm still getting mine set up, but this is the plan and how to get it running.

**What you need**

- A Raspberry Pi 4 or 5 (a 3 might be a bit slow)
- A 1080p screen, ideally a touch screen, in a frame
- Raspberry Pi OS with the desktop

**Steps**

1. Copy the `evoframe` folder into your home folder on the Pi, so you have `~/evoframe/index.html`.
2. Make the start script runnable:
   ```
   chmod +x ~/evoframe/pi/start-evoframe.sh
   ```
3. Turn off screen blanking: run `sudo raspi-config`, go to Display Options, Screen Blanking, and turn it off.
4. Make it start when the Pi turns on. On the current Raspberry Pi OS (Bookworm with the labwc desktop) add this line to `~/.config/labwc/autostart`:
   ```
   /home/pi/evoframe/pi/start-evoframe.sh &
   ```
   Change `pi` to your username if it's different. On older versions of Raspberry Pi OS the file is `~/.config/lxsession/LXDE-pi/autostart` and the line starts with `@` instead.
5. Reboot. It should open full screen and carry on from where it left off.

Make sure hardware acceleration is on in Chromium. The lighting is a few full screen layers each frame, which is easy on the graphics chip but slow without it.

Don't run Chromium in incognito mode, or the town gets wiped every time the Pi restarts.

## How it works

It's plain JavaScript with no build step and no libraries. Open `index.html` and it runs, even straight from the file.

- The game draws at 640x360 and scales up with sharp pixels, so 1080p is exactly 3x.
- All the art is drawn by code, there are no image files. `catalog.html` shows it all on one sheet.
- Everything in the world lives in one save object in the browser's local storage.

| File | What's in it |
|---|---|
| `js/core.js` | Random numbers, noise and colour helpers |
| `js/names.js` | Names for each culture |
| `js/data.js` | Stone and Bronze Age tech, buildings, items, gear, know-how and animals |
| `js/data_ages.js` | Iron Age to the Future: ages, tech, buildings, items |
| `js/world.js` | Biomes, house styles and world generation |
| `js/clock.js` | Sun and moon maths, calendar, temperature |
| `js/gfx_*.js` | All the sprites (buildings, people, animals, vehicles) |
| `js/sim.js` | The simulation, everything the people and the world do |
| `js/render.js` | Drawing the scene: land, sky, water, lighting, weather |
| `js/ui.js` | Camera, tapping, the info panel and the debug panel |
| `js/stats.js` | Graphs and the end of run summary |
| `js/chronicle.js` | The chronicle |
| `js/main.js` | Start up, main loop, saving |

### Tweaking it

Some easy things to change in `js/sim.js` if you want a different feel:

- `KNOW_PACE` how fast towns move through the ages
- `strain()` how quickly trouble builds up the longer a town lasts
- `GATHER_AGE` and `HUNT_AGE` how old kids have to be to gather and hunt
- `DIFF` what easy, normal and hard change

`tools/batch.js` runs lots of games without a browser and tells you how far each one got and what killed everyone. You need Node for it:

```
node tools/batch.js 8 100
```

That's 8 games of 100 days each.

## Ideas for later

- Two frames talking to each other, so towns can trade or go to war
- Swapping the drawn art for image files so it's easy to change how things look

## Licence

Free for anyone to use however they like. See `LICENSE`.
