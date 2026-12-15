"""The RecipeWrangler help clips: the choreography of each clip.

Registered into clips.CLIPS, so `clips.py recipe-improve en`, vo.py and
manifest.py treat them like the FoodScholar clips. Texts are in
texts_recipes.py; button labels come from the UI's locale files.

The Improve clip opens a recipe from the Living Lab collection of the clip's
language (English: the Irish RCSI collection, Hungarian: ESSRG's, Slovenian:
OPKP's). Each language lists a few such recipes in `candidates`; a take whose
recipe gets no swap (the dialog says it could not be assessed, or found
nothing to change) moves on to the next one.

Every recipe request, adaptations included, counts against the guest's search
budget (60 a day), so a language's three clips share one guest comfortably,
but a long hunt for a usable recipe does not.
"""
import json, os, time

from lib import Director
from clips import CLIPS, Retake, scroll_to

HERE = os.path.dirname(os.path.abspath(__file__))
LOCALES = os.path.join(HERE, '..', '..', 'app', 'i18n', 'locales')
_LOCALE: dict = {}


def L(lang: str, key: str) -> str:
    """A label from the UI's locale file, e.g. L('hu', 'recipeWrangler.detail.adaptation.improve')."""
    if lang not in _LOCALE:
        _LOCALE[lang] = json.load(open(os.path.join(LOCALES, f'{lang}.json'), encoding='utf-8'))
    v = _LOCALE[lang]
    for part in key.split('.'):
        v = v[part]
    return v


A = 'recipeWrangler.detail.adaptation.'


async def wait_gone(page, locator, timeout=120):
    t0 = time.time()
    while await locator.count() and await locator.first.is_visible():
        if time.time() - t0 > timeout:
            raise TimeoutError('still loading')
        await page.wait_for_timeout(400)


# ---------------------------------------------------------------- clips

async def clip_search(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    box = page.locator('[data-flows="recipes-search-input"] input').first
    await d.caption(1, t['c1'], hold=600)
    await d.type(box, t['q'], delay=45)
    await d.caption(2, t['c2'], hold=500)
    async with page.expect_response(lambda r: r.request.method == 'POST' and '/search' in r.url, timeout=120000):
        await page.keyboard.press('Enter')
        await d.hide_caption()
        await d.fast(True, t['fast'])
    first = page.locator('[data-flows="recipes-first-card"]').first
    await first.wait_for(timeout=60000)
    await d.fast(False)
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    await scroll_to(d, first, offset=220)
    d.rec.mark('poster')
    await d.wait(1600)
    await d.caption(4, t['c4'], hold=300)
    await d.click(first.locator('a').first)
    await page.wait_for_selector('[data-flows="recipes-detail-nutriscore"]', timeout=60000)
    await d.wait(2600)


async def clip_analyze(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="recipes-analyzer-tab"]').first)
    box = page.locator('[data-flows="recipes-analyzer-input"]').first
    await box.wait_for(timeout=20000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    # The title line is typed for the eye; the rest arrives as a paste would.
    head, _, rest = t['recipe'].partition('\n')
    await d.type(box, head, delay=40)
    await box.evaluate('(e, v) => { e.value = v; e.dispatchEvent(new Event("input", {bubbles: true})) }', t['recipe'])
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    region = page.locator('[data-flows="recipes-analyzer-region"] button').filter(has_text=t['region']).first
    await d.click(region)
    await d.wait(700)
    await d.caption(4, t['c4'], hold=300)
    await d.click(page.locator('[data-flows="recipes-analyzer-analyze"]').first)
    await d.hide_caption()
    await d.fast(True, t['fast'])
    results = page.locator('[data-flows="recipes-analyzer-results"]').first
    await results.wait_for(timeout=180000)
    await d.fast(False)
    await d.wait(800)
    await d.caption(5, t['c5'], hold=300)
    await scroll_to(d, results, offset=160)
    d.rec.mark('poster')
    await d.wait(3200)


async def clip_improve(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=2200)
    improve = page.locator('[data-flows="recipes-detail-improve"]').first
    await scroll_to(d, improve, offset=260)
    await d.caption(2, t['c2'], hold=300)
    await d.click(improve)
    await page.get_by_text(L(lang, A + 'panelTitle')).first.wait_for(timeout=20000)
    await d.wait(800)
    await d.caption(3, t['c3'], hold=300)
    goal = page.get_by_role('radio', name=L(lang, A + t.get('goal', 'goalNutrition')), exact=True).first
    await d.click(goal)
    results = page.locator('[data-flows="recipes-adapt-results"]').first
    busy = results.locator('[aria-busy="true"]')
    await d.fast(True, t['fast'])
    await d.wait(600)
    await wait_gone(page, busy, timeout=270)
    await d.fast(False)
    # No usable swap (not assessed, nothing to change, similar recipes only,
    # a clash with the profile, or an error): the next candidate gets a take.
    changes = results.get_by_text(L(lang, A + 'swapsTitle'), exact=True).first
    if not await changes.count():
        shown = (await results.inner_text())[:160].replace('\n', ' / ')
        raise Retake(f'no swap for this recipe: {shown}')
    await d.wait(900)
    await d.caption(4, t['c4'], hold=300)
    await scroll_to_in_dialog(d, results.locator('table').first)
    d.rec.mark('poster')
    await d.wait(2600)
    await d.caption(5, t['c5'], hold=300)
    await scroll_to_in_dialog(d, changes)
    await d.wait(2400)
    full = results.get_by_text(L(lang, A + 'showFull')).first
    if await full.count():
        await d.caption(6, t['c6'], hold=300)
        await d.click(full)
        await d.wait(2400)
    save = page.locator('[data-flows="recipes-adapt-save"]').first
    if await save.count():
        await d.caption(7, t['c7'], hold=300)
        await d.click(save)
        await page.wait_for_timeout(1500)
        await d.wait(1800)


async def scroll_to_in_dialog(d: Director, locator):
    """Bring an element of the Improve dialog (which scrolls by itself) into view, smoothly."""
    await locator.evaluate("""e => {
        const box = e.closest('.overflow-y-auto');
        if (!box) return e.scrollIntoView({behavior: 'smooth', block: 'center'});
        const top = e.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 90;
        box.scrollTo({top, behavior: 'smooth'});
    }""")
    await d.wait(1100)


LIST = {'path': '/recipe-wrangler', 'ready': '[data-flows="recipes-search-input"]'}

CLIPS.update({
    'recipes-search': dict(LIST, run=clip_search),
    'recipes-analyze': dict(LIST, run=clip_analyze),
    'recipe-improve': {'path': '/recipe-wrangler/{rid}', 'ready': '[data-flows="recipes-detail-improve"]',
                       'run': clip_improve},
})
