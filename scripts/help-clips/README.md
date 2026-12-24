# Help clips

Records the help panel's short clips against the demo, one task per clip, in
each interface language, and can add a spoken voice-over. When the interface
changes, re-run the clip instead of redoing it by hand.

```sh
pip install playwright imageio-ffmpeg     # ffmpeg with libx264 comes with imageio-ffmpeg
playwright install chromium-headless-shell

python clips.py foodscholar-ask en        # → $HELP_CLIPS_WORK/out/foodscholar-ask.en.{mp4,jpg,json}
python clips.py foodscholar-ask hu
python isolated.py clips.py foodchat-generate-plan en   # FoodChat: in a network namespace of its own (below)
python vo.py                              # voiced copies → $HELP_CLIPS_WORK/out-vo/ (see Voice-over)
python manifest.py $HELP_CLIPS_WORK/out-vo
mc cp --recursive $HELP_CLIPS_WORK/out-vo/ wisefood/help-media/   # the demo's clips (public read)
```

`HELP_CLIPS_WORK` defaults to `/dev/shm/wf-help-clips`: frames are large and
short-lived. Other settings: `CHROME` (a Chrome binary), `FFMPEG` (an ffmpeg
binary). On a server without Chrome's system libraries, point
`LD_LIBRARY_PATH` at a folder that has them.

## What a clip looks like

- 1920×1080 H.264 at 30 fps (a 1440×810 page at a 4/3 pixel ratio), a 1280×720
  JPG poster of the result, silent until `vo.py` adds a voice.
- The instructions are drawn into the page in the interface language: a caption
  bar at the top (the player's controls sit at the bottom), a cursor, a ripple
  on each click, and a title card naming the help feature.
- Waiting for the AI stays in the clip but plays 8× faster, with a badge saying so.
- Frames come from Chrome's screencast, which is sharper than Playwright's VP8
  recorder. Chrome starts with `--force-device-scale-factor`: without it the
  screencast begins at CSS size and the clip came out at 1440×810.
- Each clip's `.json` lists its `cues`: when the title and every caption
  appear, in seconds of the finished video. The voice-over is timed from them.

## Files

| File | What it holds |
|---|---|
| `clips.py` | The FoodScholar clips' choreography (what to click, when to caption) and the recorder loop. |
| `foodchat_clips.py` | The FoodChat clips' choreography, registered into the same recorder. |
| `recipe_clips.py` | The RecipeWrangler clips' choreography (search, analyse, improve), registered the same way. |
| `texts.py`, `texts_foodchat.py`, `texts_recipes.py` | Every word on screen, per language, and optional spoken versions (`vo_title`, `vo1`, …). |
| `isolated.py` | Runs a recording in a network namespace of its own (see FoodChat). |
| `lib.py` | Browser, guest login, the overlay, the screencast recorder, the encoder. |
| `vo.py` | The ElevenLabs voice-over: speaks each cue, mixes, writes voiced copies. |
| `manifest.py` | Builds `manifest.json`: English is the default, other languages go under `locales`; voiced clips get `audio: true`. |

## Voice-over

```sh
mkdir -p ~/.config/elevenlabs && read -rs -p 'ElevenLabs key: ' k \
  && printf '%s' "$k" > ~/.config/elevenlabs/api_key && chmod 600 ~/.config/elevenlabs/api_key
python vo.py --voices        # the account's voices; ELEVENLABS_VOICE_ID_EN / _HU / _SL overrides one
python vo.py --dry-run       # the timing plan from estimated lengths, no API calls
python vo.py                 # every clip, each line in sync with its caption
```

- The model is `eleven_v3`, the one ElevenLabs model that speaks Slovenian as
  well as Hungarian and English.
- Each language has a native voice (`VOICES` in `vo.py`): Alice (English),
  Noémi (Hungarian, from the voice library) and a Slovenian voice made with
  Voice Design, because the library has no Slovenian voice. Only Alice is on
  every account; the other two live on the WiseFood ElevenLabs account.
- Each clip's narration is one take: the whole script in one request, cut
  into lines at the character times ElevenLabs returns, so a language's
  narrator sounds the same in every line and every clip.
- Each line starts just after its caption appears. If a line is still
  speaking when the next caption is due, the picture holds its frame until it
  ends; if the voice outlasts the picture, the last frame is held.
- By default a line is the caption's own text. Add `vo1`, `vo2`, … (and
  `vo_title`) to a clip's language in `texts.py` for a fuller spoken version;
  an empty string keeps that cue silent.
- Audio is cached in `$HELP_CLIPS_WORK/tts-cache` by text, voice and settings,
  so a re-run only pays for the lines that changed.
- The help panel starts every clip muted, so it can start by itself. Voiced
  clips get a sound button (and the M key), and sound stays on for the next
  clips once turned on.

## Limits on the demo

- **5 new guests per IP per hour.** The recorder keeps one guest per language
  in `$HELP_CLIPS_WORK/guest-<lang>.json` (readable only by you: it holds a live
  token) and reuses it until its token runs out.
- **Per guest per day** (wisefood-api `src/budget.py`): 20 FoodScholar
  questions, 30 chat turns, 10 new FoodChat conversations, 60 searches. Over
  budget the API answers 429, which the page shows as a toast in the clip. A
  clip that gets no clickable citation, or no answer, tries again (3 times by
  default), which uses more; for a fresh budget, move `guest-<lang>.json` aside.
- **25 requests per second per IP.** Run one recording at a time.

Recording blocks analytics, Sentry and Flows requests, so test sessions don't
show up in the demo's insights.

## FoodChat

- Record with `isolated.py`. Chrome drops every open connection when the
  host's network interfaces change (`net::ERR_NETWORK_CHANGED`); where tests
  start and stop Docker containers every few seconds, a plan, which streams
  for a minute or two, rarely survives. In its own namespace Chrome sees only
  loopback and goes out through a proxy over a Unix socket. Needs unprivileged
  user namespaces (`unshare --user --net`).
- Plan clips (tools, save and share, change by chatting, adjust) open a plan
  the language's guest already has, made once off camera and kept in
  `fc-plan-<lang>.json`. Start-screen clips (get a plan, build a day, cook from
  your kitchen, plan for more people) and adapt open an empty conversation from
  the dashboard, reusing one a failed take left behind before starting a new
  one: a guest has 10 a day.
- One fresh guest per language, in this order: generate-plan first (its plan
  becomes the fixture), then tools, save-share, refine, settings, compose,
  adapt, pantry, diners (last: it adds a second profile to the household, after
  which the dashboard first asks "Who's eating?").
- Avoid the word "swap" in a request: FoodChat reads it as moving a meal and
  asks which one. FoodChat's Swap button suggests exactly such a message, so the
  refine clip edits it.
- Adapt needs a meal graded C or worse (A and B are "already in great shape"),
  and FoodChat will not put one in a plan when asked. So the clip composes its
  day off camera with BBQ Chicken Pizza (C) as dinner and lets FoodChat fill the
  rest.
- Cook from what you have: tick the ingredients, "Use these" (keeps them and
  closes the picker), "Cook from what's in my kitchen" (opens it again), then
  "Plan from these". On a re-take they are already kept and ticked.
- The cursor waits until a target stops moving before it goes there: dialogs
  animate in and buttons re-render, and a position read mid-way sends the click
  to whatever lies underneath.

## Hungarian and Slovenian

The captions, and so the voice-over, use the informal address of the help text
and need a native speaker's read, like the help text itself. Some pages still
have English text in every language (the textbook page, the guides map's
country panel, FoodScholar's follow-up box); those show in English in the clips
too. Article search finds nothing for Hungarian or Slovenian queries, so those
catalog clips type an English query and say why: the articles are in English.

FoodChat answers in the interface language (the page sends `X-Locale`, the
gateway forwards it, FoodChat's `reply_language` tells every reader-facing
prompt). Before that reached production (2026-11-17) its replies in these clips
were English, so clips recorded earlier show English replies. What is still
English is catalogue data: recipe titles, ingredient names (the shopping list,
the kitchen picker) and Adapt's suggestions, which come from RecipeWrangler.

## RecipeWrangler

- Three clips: `recipes-search`, `recipes-analyze` (the list page) and
  `recipe-improve` (a recipe page). They run without `isolated.py`: no request
  streams for long. One guest per language records all three.
- Every recipe request counts against the guest's **search** budget (60 a
  day), adaptations included, and so does each autocomplete request while
  the query is typed.
- `recipe-improve` shows a recipe from the Living Lab collection of the clip's
  language: Irish (RCSI) in English, ESSRG in Hungarian, OPKP in Slovenian.
  Only RCSI's collection page lists its recipes; the other two are in the index
  as the sources "Curated Hungarian Recipes" and "Curated Slovenian Recipes".
  Each language lists `candidates` in `texts_recipes.py`, one per take; a take
  whose recipe gets no ingredient swap (not assessed, nothing to change,
  similar recipes only) moves on to the next.
- Candidates are named by `recipe_id`, the id recipe cards link to. Living
  Lab recipes also have a catalog `id` (search-index documents carry both)
  that opens the same page, but adaptations are keyed by `recipe_id`: with
  the catalog id, Improve answers `not_scored` (`no_active_profile`). To check
  a candidate before recording:
  `GET <rest>/recipewrangler/recipes/<recipe_id>/adaptations?goals=nutrition&region=IE|HU|SI`
  should answer `status: adapted`.
- Clips that are new to the manifest: `manifest.py` builds a manifest from one
  folder only, so merge the new entries into the live `manifest.json` before
  `mc cp`, or the other clips disappear from the panel.
