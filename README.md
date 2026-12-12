# 👁️ Eye Explorer — a 3D adventure inside your eye!

A colourful, interactive 3D game for curious kids (made with a 7-year-old in mind) that shows **how the eye works** and **what too much sun does to it** over time.

### ▶️ Play it: open the GitHub Pages link for this repo (Settings → Pages)

Works on phones, tablets and computers — just tap and play. Ollie and Ivy read everything out loud (🗣️ button), so you don't need to be a strong reader.

## Made for Yusef 💜
Ollie the Owl 🦉 greets Yusef by name, gives a quick tour, cheers every win and tells silly eye jokes. Stars, levels, mystery prize boxes, stickers and outfits for Ivy keep the rewards coming. Phones and computers are detected automatically and each gets its own layout.

## The 9 adventures

| | Game | What you learn |
|---|---|---|
| 🔬 | **Explore** | Spin a 3D eye, peek inside and find 9 parts. |
| 💡 | **Light Trip** | Follow light from the cornea to the brain, then beat the speed challenge. |
| ☀️ | **Sun Blaster** | Zap UV rays before they make "stuck" spots on Ivy's DNA. Blink, 🕶️ shades, 🧢 cap, 🛠️ repair crew. |
| ⏳ | **Time Machine** | Slide from 7 to 80 years old. See how sun makes the lens cloudy and DNA damage pile up. Tap 🕶️ when it gets sunny! |
| 🩺 | **Eye Clinic** | Toggle common eye problems and injuries on a cartoon face (not graphic), see what they see, learn home care. Then **Be the Doctor**. |
| 🚑 | **First Aid Hero** | Pick the safe thing to do: rinse with clean water, never rub, tell a grown-up. |
| 🧩 | **Build an Eye** | Drag parts into place. |
| ❓ | **Quiz** | Quick picture questions. |
| 🎁 | **Prizes** | Stickers, eye colours and hats for Ivy. |

Home care tips are simple first steps only. Always tell a grown-up, and see a doctor for injuries, chemicals, pain or vision changes.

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
