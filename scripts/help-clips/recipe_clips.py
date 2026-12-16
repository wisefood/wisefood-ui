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
import json, os, re, time

from lib import BASE, Director
from clips import CLIPS, LANG_HINT, Retake, scroll_to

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


# ------------------------------------------------- the other recipe features
#
# One short clip per help feature (app/help/topics.ts) that had none: the
# search page (personalised, filters, compare, favourites, sources), the
# compare page (read, manage) and a recipe page (scores, nutrition, servings,
# save, report). The recipe-page clips open `rid` from texts_recipes.py, a
# Living Lab recipe of the clip's language, like Improve.

RW = 'recipeWrangler.'


async def settle_search(page, action, timeout=12000):
    """Run `action` and wait for the recipe search it starts (`/search` for a
    question, `/param_search` for filters and the profile switch), if any."""
    try:
        async with page.expect_response(lambda r: re.search(r'/(param_)?search(\?|$)', r.url) is not None,
                                        timeout=timeout):
            await action()
    except Exception:
        pass
    await page.wait_for_timeout(900)


def cards(page):
    return page.locator('article:has([aria-label]), [class*="recipe-card"]').filter(
        has=page.locator('a[href*="/recipe-wrangler/"]'))


def card_button(page, lang, n, key_on, key_off):
    """The nth card's compare or heart button, found by its label in either state."""
    names = (L(lang, RW + 'recipe.' + key_on), L(lang, RW + 'recipe.' + key_off))
    return page.locator(f'button[aria-label="{names[0]}"], button[aria-label="{names[1]}"]').nth(n)


async def clip_personalized(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    toggle = page.locator('[data-flows="recipes-personalized-toggle"]').first
    await d.caption(1, t['c1'], hold=300)
    await d.point(toggle)
    d.rec.mark('poster')
    await d.wait(2600)
    await d.caption(2, t['c2'], hold=500)
    await settle_search(page, lambda: d.click(toggle))
    await d.wait(1800)
    await d.caption(3, t['c3'], hold=500)
    await settle_search(page, lambda: d.click(toggle))
    await d.wait(2200)


async def clip_filters(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="recipes-filters-button"]').first)
    panel = page.locator('.recipe-filters').first
    await panel.wait_for(timeout=20000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    allergens = panel.locator(':scope > div').filter(has_text=L(lang, RW + 'filters.excludeAllergens')).locator('button')
    await scroll_to(d, panel, offset=170)
    await settle_search(page, lambda: d.click(allergens.nth(t.get('allergen', 1))))
    diets = panel.locator(':scope > div').filter(has_text=L(lang, RW + 'filters.dietTags')).locator('button')
    if await diets.count():
        await settle_search(page, lambda: d.click(diets.filter(has_text=L(lang, RW + 'filters.dietTagsOptions.vegetarian')).first))
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    sort = panel.locator(':scope > div').filter(has_text=L(lang, RW + 'filters.sortBy')).locator('button')
    await sort.nth(1).scroll_into_view_if_needed()
    await settle_search(page, lambda: d.click(sort.nth(1)))
    await d.wait(1200)
    await d.caption(4, t['c4'], hold=300)
    await scroll_to(d, page.locator('[data-flows="recipes-filters-button"]').first, offset=200)
    d.rec.mark('poster')
    await d.wait(1600)
    clear = page.get_by_role('button', name=L(lang, RW + 'filters.clearAll'), exact=True)
    await settle_search(page, lambda: d.click(clear.first))
    await d.wait(2000)


async def clip_compare(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=500)
    first = card_button(page, lang, 0, 'addToComparison', 'removeFromComparison')
    await scroll_to(d, first, offset=260)
    await d.click(first)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    for n in (1, 2):
        await d.click(card_button(page, lang, n, 'addToComparison', 'removeFromComparison'))
        await d.wait(500)
    await d.wait(700)
    await d.caption(3, t['c3'], hold=300)
    go = page.locator('[data-flows="recipes-compare-button"]').first
    await d.click(go)
    await d.hide_caption()
    await d.fast(True, t['fast'])      # the page shows its empty state while the recipes load
    table = page.locator('[data-flows="recipes-compare-table"]').first
    await table.wait_for(timeout=30000)
    await d.wait(600)
    await d.fast(False)
    await d.wait(1200)
    d.rec.mark('poster')
    await d.wait(2600)


async def clip_favorites(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=500)
    heart = card_button(page, lang, 0, 'addToFavorites', 'removeFromFavorites')
    await scroll_to(d, heart, offset=260)
    await d.click(heart)
    await d.wait(700)
    await d.click(card_button(page, lang, 1, 'addToFavorites', 'removeFromFavorites'))
    await d.wait(1100)
    await d.caption(2, t['c2'], hold=300)
    # The toggle above the results: a bordered button with the red heart and the count.
    only = page.locator('button.min-h-10.rounded-lg').filter(has=page.locator('.text-red-500')).first
    await scroll_to(d, only, offset=200)
    await d.click(only)
    await d.wait(2200)
    d.rec.mark('poster')
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    await d.click(only)
    await d.wait(3600)   # the spoken line is longer than the caption takes to read


async def prepare_favorites(page, t):
    """Not recorded: the guest's favourites live on the server, so a re-take
    finds the first two hearts already on; turn them off first."""
    lang = LANG_HINT.get('lang', 'en')
    off = L(lang, RW + 'recipe.removeFromFavorites')
    for _ in range(6):
        on = page.locator(f'button[aria-label="{off}"]')
        if not await on.count():
            break
        await on.first.click()
        await page.wait_for_timeout(700)


async def clip_sources(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=300)
    coll = page.locator('[data-flows="recipes-collections-first-card"]').first
    await scroll_to(d, page.get_by_text('Recipe Collections', exact=True).first, offset=120)
    await d.wait(1600)
    await d.caption(2, t['c2'], hold=300)
    await scroll_to(d, page.get_by_text('Food Composition Tables', exact=True).first, offset=120)
    await d.point(page.locator('[data-flows="recipes-fctables-first-card"]').first)
    await d.wait(1600)
    await d.caption(3, t['c3'], hold=300)
    await scroll_to(d, coll, offset=200)
    await d.click(coll)
    await page.wait_for_url('**/recipe-wrangler/collections/**', timeout=30000)
    await page.wait_for_timeout(2500)
    d.rec.mark('poster')
    await d.wait(2600)


async def prepare_compare(page, t):
    """Not recorded: three recipes in the comparison, then the compare page."""
    lang = LANG_HINT.get('lang', 'en')
    for n in range(3):
        await card_button(page, lang, n, 'addToComparison', 'removeFromComparison').click()
        await page.wait_for_timeout(300)
    await page.locator('[data-flows="recipes-compare-button"]').first.click()
    await page.locator('[data-flows="recipes-compare-table"]').first.wait_for(timeout=30000)
    await page.wait_for_timeout(1500)


async def clip_compare_read(d: Director, t, lang, phone):
    page = d.page
    table = page.locator('[data-flows="recipes-compare-table"]').first
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=300)
    rows = table.locator('tbody tr')
    await d.point(rows.nth(0))
    await d.wait(1800)
    await d.caption(2, t['c2'], hold=300)
    for n in (2, 4):
        if await rows.count() > n:
            await scroll_to(d, rows.nth(n), offset=300)
            await d.point(rows.nth(n))
            await d.wait(1200)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    name = table.locator('thead a[href*="/recipe-wrangler/"]').first
    await scroll_to(d, table, offset=160)
    await d.click(name)
    await page.wait_for_selector('[data-flows="recipes-detail-nutriscore"]', timeout=60000)
    await d.wait(2400)


async def clip_compare_manage(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=300)
    back = page.get_by_role('link', name=L(lang, RW + 'backToRecipes')).first
    await d.click(back)
    await page.wait_for_selector('[data-flows="recipes-search-input"]', timeout=60000)
    await d.wait(1200)
    await d.caption(2, t['c2'], hold=300)
    nxt = card_button(page, lang, 3, 'addToComparison', 'removeFromComparison')
    await scroll_to(d, nxt, offset=260)
    await d.click(nxt)
    await d.wait(700)
    await d.click(page.locator('[data-flows="recipes-compare-button"]').first)
    await d.fast(True, t['fast'])
    await page.locator('[data-flows="recipes-compare-table"]').first.wait_for(timeout=30000)
    await d.wait(600)
    await d.fast(False)
    await d.wait(1800)
    await d.caption(3, t['c3'], hold=300)
    clear = page.locator('[data-flows="recipes-compare-clear-all"]').first
    await d.point(clear)
    d.rec.mark('poster')
    await d.wait(900)
    await d.click(clear)
    await d.wait(2400)


async def clip_scores(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    strip = page.locator('[data-flows="recipes-detail-nutriscore"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, strip, offset=240)
    await d.point(strip.locator('span.w-7').first)
    await d.wait(2200)
    help_btn = strip.locator('button:has([class*="circle-help"])')
    if await help_btn.count():
        await d.caption(2, t['c2'], hold=300)
        await d.click(help_btn.first)
        await d.wait(1200)
        d.rec.mark('poster')
        await d.wait(2600)
        await page.keyboard.press('Escape')
        await d.wait(700)
    await d.caption(3, t['c3'], hold=300)
    sus = page.get_by_text(L(lang, RW + 'detail.sustainability.label'), exact=True).first
    if await sus.count():
        await d.point(sus)
        await d.wait(1600)
    cost = page.get_by_text(L(lang, RW + 'recipe.cost.label'), exact=True).first
    if await cost.count():
        await d.point(cost)
        await d.wait(1600)
    await d.wait(800)


async def clip_nutrition(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    box = page.locator('[data-flows="recipes-detail-nutrition"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, box, offset=140)
    await d.wait(1600)
    await d.caption(2, t['c2'], hold=300)
    per100 = box.get_by_role('tab', name=L(lang, RW + 'detail.basisPer100g'), exact=True).first
    if await per100.count():
        await d.click(per100)
        await d.wait(1800)
        await d.click(box.get_by_role('tab', name=L(lang, RW + 'detail.basisPerServing'), exact=True).first)
        await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    view = box.get_by_role('button').filter(
        has_text=re.compile('^(%s|%s)$' % (re.escape(L(lang, RW + 'detail.chartView')), re.escape(L(lang, RW + 'detail.gridView'))))).first
    await d.click(view)
    await d.wait(1400)
    d.rec.mark('poster')
    await d.wait(2200)


async def clip_servings(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    servings = page.locator('[data-flows="recipes-detail-servings"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, servings, offset=200)
    plus = servings.get_by_role('button', name=L(lang, RW + 'detail.scale.label')).last
    await d.click(plus)
    await d.wait(700)
    await d.click(plus)
    await d.wait(2200)
    await d.caption(2, t['c2'], hold=300)
    sub = page.locator('[data-flows="recipes-detail-substitute"]').first
    await d.click(sub)
    result = page.locator('[data-flows="recipes-substitute-result"]').first
    await d.fast(True, t['fast'])
    await result.wait_for(timeout=90000)
    await d.fast(False)
    await d.wait(800)
    await d.caption(3, t['c3'], hold=300)
    await d.point(result)
    d.rec.mark('poster')
    await d.wait(3000)
    await page.keyboard.press('Escape')
    await d.wait(800)


async def clip_save(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    save = page.locator('[data-flows="recipes-detail-save"]').first
    title = (await page.locator('h1').first.inner_text()).strip()
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, save, offset=240)
    if L(lang, RW + 'recipe.saved') in await save.inner_text():
        await save.click()            # a re-take: start unsaved
        await page.wait_for_timeout(800)
    await d.click(save)
    await d.wait(1600)
    d.rec.mark('poster')
    await d.caption(2, t['c2'], hold=300)
    await page.goto(f'{BASE}/library', wait_until='domcontentloaded')
    await page.wait_for_function("document.getElementById('__nuxt')?.__vue_app__", timeout=60000)
    await page.wait_for_timeout(2500)
    hit = page.get_by_text(title, exact=False).first
    if await hit.count():
        await d.point(hit)
    await d.wait(2600)


async def clip_report(d: Director, t, lang, phone):
    page = d.page
    await d.title('RecipeWrangler', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await page.evaluate('window.scrollTo({top: 0, behavior: "smooth"})')
    await d.wait(600)
    await d.click(page.get_by_role('button', name=L(lang, 'report.trigger')).first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=15000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    reasons = dialog.locator('[role="group"] button')
    await d.click(reasons.nth(t.get('reason', 1)))   # 1: the amounts look wrong
    await d.wait(800)
    await d.caption(3, t['c3'], hold=300)
    await d.type(dialog.locator('textarea').first, t['detail'], delay=38)
    d.rec.mark('poster')
    await d.wait(800)
    # Shown, not sent: a real report would land in the curators' queue.
    await d.point(dialog.get_by_role('button', name=L(lang, 'report.send')).first)
    await d.wait(2200)
    await d.click(dialog.get_by_role('button', name=L(lang, 'common.cancel')).first)
    await d.wait(1200)


DETAIL = {'path': '/recipe-wrangler/{rid}', 'ready': '[data-flows="recipes-detail-nutriscore"]'}
COMPARE = dict(LIST, prepare=prepare_compare)

CLIPS.update({
    'recipes-personalized': dict(LIST, run=clip_personalized),
    'recipes-filters': dict(LIST, run=clip_filters),
    'recipes-compare': dict(LIST, run=clip_compare),
    'recipes-favorites': dict(LIST, prepare=prepare_favorites, run=clip_favorites),
    'recipes-sources': dict(LIST, run=clip_sources),
    'recipes-compare-read': dict(COMPARE, run=clip_compare_read),
    'recipes-compare-manage': dict(COMPARE, run=clip_compare_manage),
    'recipe-scores': dict(DETAIL, run=clip_scores),
    'recipe-nutrition': dict(DETAIL, run=clip_nutrition),
    'recipe-servings': dict(DETAIL, run=clip_servings),
    'recipe-save': dict(DETAIL, run=clip_save),
    'recipe-report': dict(DETAIL, run=clip_report),
})
