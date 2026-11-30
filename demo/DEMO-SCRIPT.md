# GallaVani: YouTube Demo Script and Shot List (target 2:40, hard cap 3:00)

> **Rules this video must pass:** uploaded to YouTube as Public or **Unlisted** (Drive and Vimeo are rejected), **≤ 3:00** (aim for 2:40 so rounding never trips the cap), and it must show **live voice interaction** with the working prototype.
> **The video is short, so rehearse the whole flow twice before recording.** Reset the demo shop (phone → **Aur → Demo reset**) before each take so the seed balances match the script: Ramesh Sharma · Gali 2 = ₹0, Ramesh Sharma · Gali 5 = ₹420, Sunita Devi = ₹180.

---

## Shot list and exact lines

| # | Time | Screen | What you say / do (spoken lines are exact) | On-screen proof to hold for a beat |
|---|---|---|---|---|
| 1 | 0:00–0:14 | Title card or a counter still (your own photo) with the text "Haath mein aata. Counter pe 4 customer." | **VO (Hindi/English):** "Rush hour mein ek kirana dukaandaar ek udhaar entry type karne mein 45 second lagata hai, isliye woh parchi pe likhta hai, aur har mahine hazaaron rupaye bhool jaata hai. GallaVani usse bolke khata likhne deta hai." | Title text |
| 2 | 0:14–0:24 | Terminal: a fresh clone folder, `ls -a` (shows **no .env**), run `docker compose up`, then the browser opens `http://localhost:3000` | **VO:** "Zero API keys, zero .env file, ek command." | `ls -a` with no .env; the landing page with the live phone loads; the **Running right now** section reads "Off: no key set" |
| 3 | 0:24–1:04 | The phone's **Bolo** tab, big mic. **Hero flow A, live by voice.** | Tap the mic (or hold Space) and say clearly at normal speed: **"Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel, nahi, do litre tel, aur pachaas rupaye nagad jama."** · GallaVani asks: *"Do Ramesh Sharma hain, Gali do wale ya Gali paanch wale?"* · You: **"Gali do wale."** · GallaVani reads back: *"…naya baaki teen sau pachaas. Save karein?"* · You: **"Haan, bhej do."** | Red strike on "1 L tel ₹145" turning into green "2 L tel ₹290"; the two big Ramesh cards; the **Haan, save** button; CountUp to ₹350; diff chips `+₹350 udhaar` and `rules · N ms` |
| 4 | 1:04–1:22 | Phone → **Aur → Shor test → Bazaar**, then back to **Bolo** (it must be audible in the recording). | Say: **"Sunita Devi ne sau rupaye jama kiye."** If the digit flag appears, answer the question (for example **"sau"**). Then: **"Haan."** | Noise toggle on, waveform; the payment entry; Sunita's balance ₹180 → ₹80 |
| 5 | 1:22–1:36 | **Chupke mode** on. | Say: **"Ramesh Gali paanch ka baaki kitna hai?"** GallaVani speaks only *"Baaki screen pe hai."* (turn on with the **Chupke** button at the top of the phone) | The big ₹420 card on screen while the speaker stays silent about the amount |
| 6 | 1:36–1:54 | Unknown item, then undo. | Say: **"Sunita Devi ko ek packet Haldiram bhujia."** · GallaVani: *"Haldiram bhujia naya item hai, daam kitna?"* · You: **"Pachpan rupaye packet."** · You: **"Haan."** · Then: **"Pichli entry cancel karo."** · You: **"Haan."** | New catalog item, priced line; **Aaj** tab shows the reversal entry (nothing deleted) |
| 7 | 1:54–2:08 | Tap **Likho** and dictate with **Wispr Flow** (or Gboard voice typing / Windows `Win+H`). | Dictate: **"Mohd Arif ke khaate mein dedh kilo chini aur do Maggi."** It auto-submits when the dictation burst settles. Say **"Haan."** | Text arriving as a burst; auto-submit; 1.5 kg sugar ₹66 + 2 Maggi ₹28 |
| 8 | 2:08–2:22 | Open `/eval`. | **VO:** "Hamari accuracy claim nahi, measured hai: 202 Hinglish utterances plus a 30-utterance held-out set, noise ke saath bhi. Galat parse silently save nahi hota, woh sawaal poochta hai." | Corpus size, bill-exact %, safe-failure %, noise-robustness bars |
| 9 | 2:22–2:40 | **Khata** → Ramesh Sharma (Gali 2) → **Aakhiri parchi** → **WhatsApp** (the wa.me tab opens with the itemised parchi). End card. | **VO:** "Free WhatsApp parchi, offline ledger, base tier pe ₹0 cloud cost. GallaVani: bolke likho, khata pakka." | The wa.me prefilled message; end card with the repo URL and "docker compose up" |

**Total ≈ 2:40.** If a take runs long, cut shot 7 first, then shorten shot 1. Never cut shot 3 (hero flow) or the live-voice moments.

---

## Recording tips

- **Browser:** Chrome or Edge (Web Speech API). Allow microphone access for `localhost:3000` before the take. Set Windows display scaling so the landing page and the pinned phone fit at 1920×1080.
- **Capture:** OBS Studio, 1920×1080 @ 30 fps. Use a *Display Capture* (or Window Capture of Chrome) plus *Audio Input Capture* (your mic) **and** *Desktop Audio* (so GallaVani's spoken replies and the bazaar noise are recorded). Check that both meters move before recording.
- **Mic placement:** a headset or lavalier about 15–20 cm from the mouth works best. Laptop mics work but keep the room quiet, except for the deliberate noise shot. Don't hold the mic close to the speakers (avoids echo, and the app also pauses the mic while it is speaking).
- **Speaking:** normal counter pace, not slow and robotic. Pause about 0.5 s at the end so the clean result appears. If recognition fails, keep going: the slot question *is* the feature. Leave it in if it looks natural.
- **Zero-key shot (shot 2):** do it from a fresh `git clone` into an empty folder so viewers can see there is no `.env`. You can speed up the `docker compose up --build` part 4–8× in the editor, but keep the final "localhost:3000 loads" moment at real speed.
- **Privacy:** use only the seeded demo customers. Don't show real phone numbers. The wa.me message can open to the "choose chat" screen without sending.
- **Editing:** cut dead air between shots, add small captions translating the Hinglish lines into English (helps judges who don't speak Hindi), and keep text overlays short.

---

## YouTube upload steps

1. YouTube Studio → **Create → Upload video** → select the exported MP4 (H.264, 1080p).
2. Title: `GallaVani: Voice-first kirana khata (Scaler × Wispr Flow, India Runs on Voice, Track 04)`. Description: one-paragraph pitch, the GitHub repo link, and the line "Runs with `docker compose up`, no API keys".
3. Audience: "No, it's not made for kids".
4. Visibility: **Unlisted** (or Public). **Not Private**, because the automated check rejects private videos.
5. After processing, open the link in an incognito window to confirm it plays without signing in, and **check that the duration shown is ≤ 3:00** (target ~2:40).
6. Paste the `youtube.com/watch?v=…` or `youtu.be/…` link into the HackOS submission form.
