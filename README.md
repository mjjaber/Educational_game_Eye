# 👁️ Eye Explorer — a 3D adventure inside your eye!

A colourful, interactive 3D game for curious kids (made with a 7-year-old in mind) that shows **how the eye works** and **what too much sun does to it** over time.

### ▶️ Play it: open the GitHub Pages link for this repo (Settings → Pages)

Works on phones, tablets and computers — just tap and play. Ivy the eyeball reads everything out loud (🗣️ button), so you don't need to be a strong reader.

## The 5 adventures

| | Game | What you learn |
|---|---|---|
| 🔬 | **Explore the Eye** | Spin a 3D eyeball, cut it open and find all 9 parts: cornea, iris, pupil, lens, vitreous jelly, retina, macula, optic nerve, sclera. Turn the lights off and watch the pupil grow! |
| 💡 | **Light Trip** | Follow light from a flower → cornea → pupil → lens (picture flips upside down!) → retina → optic nerve → brain. Then beat the speed challenge. |
| ☀️ | **Sun Blaster** | Fast arcade game: tap the purple UV zaps before they hit Ivy, blink to block, grab 🕶️ sunglasses, 🧢 hats and 💧 drops. Every hit snaps the eye cell's 🧬 DNA, while the body's repair crew tries to fix it. |
| ⏳ | **Time Machine** | The simulation: slide from age 7 to 80 and choose *always protect / sometimes / never*. Watch the lens **proteins (crystallins) clump** into a cloudy cataract, **DNA breaks** pile up, and see what the world looks like through that eye. Press "stare at the sun (pretend!)" to see the lens focus sunlight like a magnifying glass and burn the macula. |
| ❓ | **Eye Quiz** | Quick picture questions to win golden stars. |

Stars ⭐ and badges ✅ are saved on your device.

## The science (simplified for kids)
- UV light can damage **DNA** in eye cells; cells can repair a lot of it, but too much sun outpaces the repairs.
- UV exposure over many years helps the clear **crystallin proteins** in the lens clump together → a cloudy lens (**cataract**). Everyone's lens gets a bit cloudier in old age; sun makes it sooner and worse.
- Looking straight at the sun lets the lens focus sunlight onto the **macula**, which can burn it (**solar retinopathy**).
- Protection: UV-blocking sunglasses 🕶️ + a hat with a brim 🧢, and never stare at the sun.

The damage numbers in the Time Machine are a friendly illustration, not medical data.

## Tech
Plain HTML + JavaScript + [three.js](https://threejs.org) (bundled in `vendor/`, MIT license). No build step: any static host works.
To run it locally: `python3 -m http.server` then open http://localhost:8000
