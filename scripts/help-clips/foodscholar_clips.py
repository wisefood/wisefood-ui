"""The other FoodScholar help clips: one per help feature that had none.

Registered into clips.CLIPS like the FoodChat and recipe clips; texts are in
texts_foodscholar.py, button labels come from the UI's locale files.

Two clips would otherwise leave something behind on the demo, so they don't:
- `foodscholar-rate` answers the rating request in the browser (the page shows
  "thanks"), so test ratings never reach the answer-quality data;
- `foodscholar-article-save` copies the link with clipboard permission granted.
Saves (guides, articles) belong to the recording guest and are undone first on
a re-take.
"""
import json, os, re, time

from lib import BASE, Director
from clips import (ANSWER, CLIPS, LANG_HINT, Retake, answer_clarification, open_page,
                   prepare_sources, qa_input, scroll_to, wait_answer)

HERE = os.path.dirname(os.path.abspath(__file__))
LOCALES = os.path.join(HERE, '..', '..', 'app', 'i18n', 'locales')
_LOCALE: dict = {}


def L(lang: str, key: str) -> str:
    if lang not in _LOCALE:
        _LOCALE[lang] = json.load(open(os.path.join(LOCALES, f'{lang}.json'), encoding='utf-8'))
    v = _LOCALE[lang]
    for part in key.split('.'):
        v = v[part]
    return v


def lang_now() -> str:
    return LANG_HINT.get('lang', 'en')


async def wait_new_answer(d: Director, before: str, timeout=180):
    """Wait for the latest answer to be a new one, then for it to settle."""
    page = d.page
    t0 = time.time()
    while time.time() - t0 < timeout:
        el = page.locator(ANSWER)
        if await el.count() and (await el.first.inner_text()) != before:
            break
        if await answer_clarification(d):
            await d.wait(800)
        await d.wait(500)
    return await wait_answer(d, nth=0, need_citation=False, timeout=timeout)


# ---------------------------------------------------------------- ask page

async def clip_check_claim(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="foodscholar-qa-intents"] button').first)
    panel = page.locator('[data-flows="foodscholar-qa-tool-claim"]').first
    await panel.wait_for(timeout=20000)
    await d.wait(1000)
    await d.caption(2, t['c2'], hold=300)
    shuffle = panel.get_by_role('button', name=L(lang, 'foodScholarLearn.tools.shuffle'))
    if await shuffle.count():
        await d.click(shuffle.first)
        await d.wait(1000)
    claims = panel.locator('button:not([aria-label])').filter(has_not_text=L(lang, 'foodScholarLearn.tools.shuffle'))
    await d.click(claims.first)
    await d.wait(900)
    await d.caption(3, t['c3'], hold=500)
    await page.keyboard.press('Enter')
    await d.hide_caption()
    await d.fast(True, t['fast'])
    verdict = page.locator('[data-flows="foodscholar-qa-claim-verdict"]').first
    await wait_answer(d, need_citation=False, timeout=200)
    try:
        await verdict.wait_for(timeout=20000)
    except Exception:
        raise Retake('no verdict row')
    await d.fast(False)
    await d.caption(4, t['c4'], hold=300)
    await scroll_to(d, verdict, offset=200)
    await d.point(verdict)
    d.rec.mark('poster')
    await d.wait(3400)


async def clip_follow_up(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    ups = page.locator('[data-flows="foodscholar-qa-followups"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, ups, offset=300)
    await d.wait(600)
    before = await page.locator(ANSWER).first.inner_text()
    await d.click(ups.locator('button').first)
    await d.hide_caption()
    await d.fast(True, t['fast'])
    ans = await wait_new_answer(d, before)
    await d.fast(False)
    await d.caption(2, t['c2'], hold=300)
    await ans.evaluate('e => e.scrollIntoView({behavior: "smooth", block: "start"})')
    await page.evaluate('window.scrollBy({top: -110, behavior: "smooth"})')
    d.rec.mark('poster')
    await d.wait(2600)
    await d.caption(3, t['c3'], hold=300)
    new = page.locator('[data-flows="foodscholar-qa-new-thread"]').first
    await d.click(new)
    await d.wait(2400)


async def prepare_rate(page, t):
    # Answer the rating in the browser: test ratings stay out of the real data.
    async def fake(route):
        if route.request.method == 'POST':
            await route.fulfill(status=200, content_type='application/json', body='"ok"')
        else:
            await route.continue_()
    await page.route('**/feedback', fake)
    await prepare_sources(page, t)


async def clip_rate(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    question = page.get_by_text(L(lang, 'foodScholarHome.qa.feedback.helpfulQuestion'), exact=True).first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, question, offset=320)
    await d.point(question)
    await d.wait(1400)
    row = question.locator('xpath=..')
    await d.click(row.get_by_role('button', name=L(lang, 'foodScholarHome.common.no'), exact=True).first)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    why = page.get_by_text(L(lang, 'foodScholarHome.qa.feedback.whatWentWrong'), exact=True).first
    await why.wait_for(timeout=10000)
    box = why.locator('xpath=..')
    reasons = box.locator('button')
    await d.click(reasons.nth(t.get('reason', 1)))
    await d.wait(500)
    await d.type(box.locator('textarea').first, t['comment'], delay=38)
    d.rec.mark('poster')
    await d.click(box.get_by_role('button', name=L(lang, 'foodScholarHome.qa.feedback.submit')).first)
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    await d.wait(2400)


async def clip_advanced(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="foodscholar-qa-advanced"]:visible').first)
    panel = page.locator('[data-flows="foodscholar-qa-advanced-panel"]:visible').first
    await panel.wait_for(timeout=20000)
    await d.wait(1000)
    await d.caption(2, t['c2'], hold=300)
    await scroll_to(d, panel, offset=260)
    await d.point(panel, steps=20)
    d.rec.mark('poster')
    await d.wait(3200)
    await d.caption(3, t['c3'], hold=300)
    inp = await qa_input(page)
    await d.type(inp, t['q'])
    await page.keyboard.press('Enter')
    await d.hide_caption()
    await d.fast(True, t['fast'])
    ans = await wait_answer(d, need_citation=False, timeout=200)
    await d.fast(False)
    await scroll_to(d, ans, offset=200)
    await d.wait(2600)


async def clip_library(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="foodscholar-tab-library"]:visible').first)
    nav = page.locator('[data-flows="foodscholar-library-nav"]').first
    await nav.wait_for(timeout=20000)
    await d.wait(1200)
    await d.caption(2, t['c2'], hold=300)
    await scroll_to(d, nav, offset=260)
    await d.point(nav, steps=20)
    await d.wait(2400)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    box = page.locator('[data-flows="foodscholar-library-search"] input, [data-flows="foodscholar-library-search"] textarea').first
    await scroll_to(d, box, offset=260)
    await d.type(box, t['query'])
    await page.keyboard.press('Enter')
    await d.hide_caption()
    await d.fast(True, t['fast'])
    first = page.locator('[data-flows="foodscholar-catalog-first-result"], [data-flows="foodscholar-catalog-summary"]').first
    try:
        await first.wait_for(timeout=60000)
    except Exception:
        pass
    await d.wait(800)
    await d.fast(False)
    await d.wait(2600)


# ---------------------------------------------------------------- catalog

RESULTS = re.compile(r'\d[\d,.]*\s+\S+$')


async def clip_catalog_filters(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=500)
    await d.click(page.locator('[data-flows="foodscholar-catalog-filters-toggle"]').first)
    panel = page.locator('[data-flows="foodscholar-catalog-filters-panel"]').first
    await panel.wait_for(timeout=20000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    topic = panel.locator('button').filter(has_text=re.compile(r'\d\s*$')).first
    await d.click(topic)
    await d.wait(2200)
    second = panel.locator('button').filter(has_text=re.compile(r'\d\s*$')).nth(6)
    if await second.count():
        await second.scroll_into_view_if_needed()
        await d.click(second)
        await d.wait(2000)
    await d.caption(3, t['c3'], hold=300)
    active = page.get_by_text(L(lang, 'foodScholarCatalog.activeFilters'), exact=False).first
    if await active.count():
        await scroll_to(d, active, offset=220)
        await d.point(active)
        await d.wait(1200)
    d.rec.mark('poster')
    reset = page.get_by_role('button', name=L(lang, 'foodScholarCatalog.actions.resetAllFilters')).first
    if await reset.count():
        await d.point(reset)
        await d.wait(1200)
    await d.caption(4, t['c4'], hold=300)
    sort = page.get_by_text(L(lang, 'foodScholarCatalog.sort.label'), exact=False).first
    if await sort.count():
        await scroll_to(d, sort, offset=260)
        await d.point(sort)
    await d.wait(2400)


async def clip_catalog_summary(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    box = page.locator('[data-flows="foodscholar-catalog-search"] input, [data-flows="foodscholar-catalog-search"] textarea').first
    await d.caption(1, t['c1'], hold=500)
    await d.type(box, t['query'])
    await page.keyboard.press('Enter')
    await d.hide_caption()
    await d.fast(True, t['fast'])
    await page.wait_for_selector('[data-flows="foodscholar-catalog-summary"] .answer-reveal-ltr', timeout=150000)
    summary = page.locator('[data-flows="foodscholar-catalog-summary"]').first
    last, stable = -1, 0
    while stable < 4:
        n = await summary.evaluate('e => e.innerText.length')
        stable = stable + 1 if n == last else 0
        last = n
        await d.wait(500)
    await d.fast(False)
    await d.caption(2, t['c2'], hold=300)
    await scroll_to(d, summary, offset=110)
    more = summary.get_by_text(L(lang, 'foodScholarCatalog.summary.clickToReadMore'), exact=False)
    if await more.count():
        await d.click(more.first)
        await d.wait(1400)
    d.rec.mark('poster')
    await d.wait(2000)
    await d.caption(3, t['c3'], hold=300)
    related = page.get_by_text(L(lang, 'foodScholarCatalog.summary.relatedTopics'), exact=False).first
    if await related.count():
        await scroll_to(d, related, offset=240)
        chips = related.locator('xpath=following::button[1]')
        if await chips.count():
            await d.point(chips.first)
            await d.wait(900)
            await d.click(chips.first)
            await d.wait(2600)
            return
    await d.wait(2000)


# ---------------------------------------------------------------- guides

async def clip_guides_find(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.click(page.locator('[data-flows="foodscholar-guides-tab-catalog"]').first)
    box = page.locator('input[placeholder^="Search guides"]').first
    await box.wait_for(timeout=30000)
    await d.wait(800)
    await d.caption(1, t['c1'], hold=500)
    await d.type(box, t['query'], delay=70)
    await d.wait(1800)
    await d.caption(2, t['c2'], hold=300)
    await box.fill('')
    await d.wait(600)
    country = page.locator('button').filter(has_text=re.compile('^\\s*(%s)\\b' % '|'.join(t['country_names']))).first
    if await country.count():
        await scroll_to(d, country, offset=300)
        await d.click(country)
        await d.wait(1800)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    links = page.locator('a[href*="/guides/"]')
    pick = None
    for i in range(await links.count()):
        href = await links.nth(i).get_attribute('href') or ''
        if re.search(r'/foodscholar/guides/[^/]+/guides/[^/]+', href) and await links.nth(i).is_visible():
            pick = links.nth(i)
            break
    if pick is None:
        raise Retake('no guide card')
    await scroll_to(d, pick, offset=300)
    await d.click(pick)
    await page.wait_for_selector('[data-flows="foodscholar-guide-save"]', timeout=60000)
    await d.wait(2600)


async def prepare_guide(page, t):
    """Not recorded: open the first guide of the clip's country; unsave it."""
    await page.goto(f"{BASE}/foodscholar/guides/{t['slug']}", wait_until='domcontentloaded')
    await page.wait_for_function("document.getElementById('__nuxt')?.__vue_app__", timeout=60000)
    links = page.locator('a[href*="/guides/"]')
    for _ in range(60):
        for i in range(await links.count()):
            href = await links.nth(i).get_attribute('href') or ''
            if re.search(r'/foodscholar/guides/[^/]+/guides/[^/]+', href):
                await page.goto(ORIGIN_OF(page) + href if href.startswith('/') else href, wait_until='domcontentloaded')
                save = page.locator('[data-flows="foodscholar-guide-save"]').first
                await save.wait_for(timeout=60000)
                await page.wait_for_timeout(2500)
                if 'saved' in ((await save.get_attribute('aria-pressed')) or '').lower() or (await save.get_attribute('aria-pressed')) == 'true':
                    await save.click()
                    await page.wait_for_timeout(1000)
                rules = page.locator('input[placeholder^="Search rules"]').first
                if await rules.count():
                    for word in t['rule_words']:
                        await rules.fill(word)
                        await page.wait_for_timeout(1800)
                        if not await page.get_by_text('No guideline rules match', exact=False).count():
                            t['rule_query'] = word
                            break
                    await rules.fill('')
                    await page.wait_for_timeout(1200)
                await page.evaluate('window.scrollTo(0, 0)')
                return
        await page.wait_for_timeout(500)
    raise RuntimeError('no guide link on the country page')


def ORIGIN_OF(page) -> str:
    m = re.match(r'(https?://[^/]+)', page.url)
    return m.group(1) if m else ''


async def clip_guides_read(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=2400)
    rules = page.locator('input[placeholder^="Search rules"]').first
    await d.caption(2, t['c2'], hold=300)
    if await rules.count():
        await d.point(rules)
        await d.wait(1400)
        listing = rules.locator('xpath=following::ul[1] | following::ol[1]').first
        if await listing.count():
            await d.point(listing)
        await d.wait(1600)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    save = page.locator('[data-flows="foodscholar-guide-save"]').first
    await scroll_to(d, save, offset=240)
    await d.click(save)
    await d.wait(2400)


# ---------------------------------------------------------------- textbooks

async def clip_textbooks_inside(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    box = page.locator('[data-flows="foodscholar-textbooks-search"] input, [data-flows="foodscholar-textbooks-search"] textarea').first
    await d.type(box, t['query'])
    await page.keyboard.press('Enter')
    first = page.locator('[data-flows="foodscholar-textbooks-first-card"]').first
    await first.wait_for(timeout=60000)
    await d.wait(900)
    await d.caption(1, t['c1'], hold=300)
    card = page.locator('a[href*="/foodscholar/textbooks/urn"]').locator('visible=true').nth(t.get('card', 0))
    await scroll_to(d, card, offset=300)
    await d.click(card)
    await page.wait_for_selector('[data-flows="foodscholar-textbook-save"]', timeout=60000)
    await d.wait(1400)
    await d.caption(2, t['c2'], hold=300)
    # Excerpts when the book has them, else what the book covers.
    inside = page.get_by_text('Inside this textbook', exact=False)
    about = page.get_by_text('About this textbook', exact=False)
    target = inside.first if await inside.count() else about.first
    if await target.count():
        await scroll_to(d, target, offset=120)
        await d.point(target)
        await d.wait(1200)
    d.rec.mark('poster')
    await d.wait(2400)
    await d.caption(3, t['c3'], hold=300)
    pdf = page.get_by_text('Download PDF', exact=False).first
    save = page.locator('[data-flows="foodscholar-textbook-save"]').first
    await scroll_to(d, save, offset=240)
    if await pdf.count() and await pdf.is_visible():
        await d.point(pdf)
        await d.wait(1200)
    await d.point(save)
    await d.wait(2200)


async def prepare_textbook(page, t):
    """Not recorded: find which result of the query is a book with excerpts
    ("Inside this textbook"); the clip opens that one."""
    for i in range(6):
        await open_page(page, '/foodscholar/textbooks', '[data-flows="foodscholar-textbooks-search"]')
        box = page.locator('[data-flows="foodscholar-textbooks-search"] input, [data-flows="foodscholar-textbooks-search"] textarea').first
        await box.fill(t['query'])
        await page.keyboard.press('Enter')
        await page.locator('[data-flows="foodscholar-textbooks-first-card"]').first.wait_for(timeout=60000)
        await page.wait_for_timeout(1200)
        cards = page.locator('a[href*="/foodscholar/textbooks/urn"]').locator('visible=true')
        if await cards.count() <= i:
            break
        await cards.nth(i).click()
        await page.wait_for_selector('[data-flows="foodscholar-textbook-save"]', timeout=60000)
        await page.wait_for_timeout(2500)
        if await page.get_by_text('Inside this textbook', exact=False).count():
            t['card'] = i
            break
    await open_page(page, '/foodscholar/textbooks', '[data-flows="foodscholar-textbooks-search"]')


# ---------------------------------------------------------------- hierarchy

async def best_option(page, query: str):
    """The search result to open: the exact match, else the shortest one that
    contains the query (a concept such as "vitamin d deficiency" rather than a
    study title, which has no Narrow or Ask buttons)."""
    options = page.locator('[role="option"]')
    best, best_len = None, 10 ** 6
    for i in range(min(await options.count(), 10)):
        text = (await options.nth(i).inner_text()).strip().lower()
        if text == query.lower():
            return options.nth(i)
        if query.lower() in text and len(text) < best_len:
            best, best_len = options.nth(i), len(text)
    if best is None and await options.count():
        best = options.first
    return best


async def pick_graph_item(d: Director, query: str, on_camera=True):
    page = d.page
    box = page.locator('[data-flows="foodscholar-graph-search"] input').first
    if on_camera:
        await d.type(box, query, delay=80)
    else:
        await box.click()
        await page.keyboard.type(query, delay=30)
    await page.wait_for_timeout(1800)
    pick = await best_option(page, query)
    if pick is None:
        await page.keyboard.press('Enter')
    elif on_camera:
        await d.click(pick)
    else:
        await pick.click()
    await page.wait_for_timeout(2200)


async def clip_hierarchy_search(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=500)
    box = page.locator('[data-flows="foodscholar-graph-search"] input').first
    await d.type(box, t['query'], delay=90)
    await d.wait(1600)
    await d.caption(2, t['c2'], hold=300)
    options = page.locator('[role="option"]')
    if await options.count():
        await d.point(options.first)
        await d.wait(700)
    await pick_graph_item_after_typing(d, t['query'])
    tree = page.locator('[data-flows="foodscholar-graph-tree"]').first
    if await tree.count():
        await d.point(tree)
    d.rec.mark('poster')
    await d.wait(3000)


async def pick_graph_item_after_typing(d: Director, query: str):
    page = d.page
    pick = await best_option(page, query)
    if pick is not None:
        await d.click(pick)
    else:
        await page.keyboard.press('Enter')
    await d.wait(2200)


async def prepare_hierarchy_item(page, t):
    class _D:
        def __init__(self, p): self.page = p
        async def wait(self, ms): await self.page.wait_for_timeout(ms)
    await pick_graph_item(_D(page), t['query'], on_camera=False)


async def clip_hierarchy_ask(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    await d.caption(1, t['c1'], hold=300)
    scope = page.locator('[data-flows="foodscholar-graph-scope"]').first
    await d.click(scope)
    await d.wait(2400)
    d.rec.mark('poster')
    await d.caption(2, t['c2'], hold=300)
    ask = page.get_by_role('button', name=L(lang, 'graph.inspector.askAbout')).first
    if not await ask.count():
        ask = page.get_by_text(L(lang, 'graph.inspector.askAbout'), exact=False).first
    await d.click(ask)
    await page.wait_for_url(re.compile(r'/foodscholar(\?|$)'), timeout=30000)
    await page.wait_for_selector('[data-flows="foodscholar-qa-input"]', timeout=30000)
    await d.wait(1500)
    if not await page.locator(ANSWER).count():
        inp = await qa_input(page)
        if (await inp.input_value()).strip():
            await d.click(page.locator('[data-flows="foodscholar-qa-submit"]:visible').first)
    await d.hide_caption()
    await d.fast(True, t['fast'])
    await wait_answer(d, need_citation=False, timeout=200)
    await d.fast(False)
    await d.caption(3, t['c3'], hold=300)
    await d.wait(2800)


# ---------------------------------------------------------------- article

async def prepare_article(page, t):
    """Not recorded: open the first study of the catalog; unsave it."""
    await page.context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=ORIGIN_OF(page))
    first = page.locator('a[href*="/foodscholar/urn:article:"]').first
    await first.wait_for(timeout=60000)
    href = await first.get_attribute('href')
    await page.goto(ORIGIN_OF(page) + href if href.startswith('/') else href, wait_until='domcontentloaded')
    save = page.locator('[data-flows="foodscholar-article-save"]').first
    await save.wait_for(timeout=60000)
    await page.wait_for_timeout(2500)
    if L(lang_now(), 'foodScholarArticle.actions.saved') in (await save.inner_text()):
        await save.click()
        await page.wait_for_timeout(1200)
    await page.evaluate('window.scrollTo(0, 0)')


async def clip_article_save(d: Director, t, lang, phone):
    page = d.page
    await d.title('FoodScholar', t['title'])
    save = page.locator('[data-flows="foodscholar-article-save"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, save, offset=240)
    await d.click(save)
    await d.wait(1800)
    d.rec.mark('poster')
    await d.caption(2, t['c2'], hold=300)
    copy = page.get_by_role('button', name=L(lang, 'foodScholarArticle.actions.copyLink')).first
    if not await copy.count():
        copy = page.get_by_text(L(lang, 'foodScholarArticle.actions.copyLink'), exact=False).first
    await d.click(copy)
    await d.wait(2600)


ASK = {'path': '/foodscholar', 'ready': '[data-flows="foodscholar-qa-input"]'}
CATALOG = {'path': '/foodscholar/catalog', 'ready': '[data-flows="foodscholar-catalog-search"]'}

CLIPS.update({
    'foodscholar-check-claim': dict(ASK, run=clip_check_claim),
    'foodscholar-follow-up': dict(ASK, prepare=prepare_sources, run=clip_follow_up),
    'foodscholar-rate': dict(ASK, prepare=prepare_rate, run=clip_rate),
    'foodscholar-advanced': dict(ASK, run=clip_advanced),
    'foodscholar-library': dict(ASK, run=clip_library),
    'foodscholar-catalog-filters': dict(CATALOG, run=clip_catalog_filters),
    'foodscholar-catalog-summary': dict(CATALOG, run=clip_catalog_summary),
    'foodscholar-guides-find': {'path': '/foodscholar/guides', 'ready': '[data-flows="foodscholar-guides-tab-catalog"]',
                                'run': clip_guides_find},
    'foodscholar-guides-read': {'path': '/foodscholar/guides', 'ready': '[data-flows="foodscholar-guides-tab-map"]',
                                'prepare': prepare_guide, 'run': clip_guides_read},
    'foodscholar-textbooks-inside': {'path': '/foodscholar/textbooks', 'ready': '[data-flows="foodscholar-textbooks-search"]',
                                     'prepare': prepare_textbook, 'run': clip_textbooks_inside},
    'foodscholar-hierarchy-search': {'path': '/foodscholar/hierarchy', 'ready': '[data-flows="foodscholar-graph-search"]',
                                     'run': clip_hierarchy_search},
    'foodscholar-hierarchy-ask': {'path': '/foodscholar/hierarchy', 'ready': '[data-flows="foodscholar-graph-search"]',
                                  'prepare': prepare_hierarchy_item, 'run': clip_hierarchy_ask},
    'foodscholar-article-save': dict(CATALOG, prepare=prepare_article, run=clip_article_save),
})
